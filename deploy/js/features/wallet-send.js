import { whilePaying } from '../core/payment-busy.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { load, KEYS } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { engine } from '../engine/engine.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { parseEscrow, escrowCall } from '../engine/escrow.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { localNodeReady, paymentContextLocally, sendLocally } from '../core/local-verifier.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const JOURNAL = 'p1w_pending_v1', KEEP_MS = 6 * 3600_000;
const RANK = { authorized: 1, submitted: 2, confirmed: 3, completed: 3, failed: 3 }, mem = new Map();
const SETTLED = new Set(['confirmed', 'completed', 'failed']);
export const isSettled = p => SETTLED.has(p?.state);
const better = (a, b) => (RANK[b?.state] || 0) >= (RANK[a?.state] || 0) ? { ...a, ...b } : { ...a, ...b, state: a.state, submittedAt: a.submittedAt ?? b.submittedAt, confirmedAt: a.confirmedAt ?? b.confirmedAt };
export function pendingList() {
  let stored = []; try { const v = JSON.parse(localStorage.getItem(JOURNAL) || '[]'); stored = Array.isArray(v) ? v.filter(p => p && /^[0-9a-f]{64}$/.test(p.txid)) : []; } catch {}
  const out = new Map(stored.map(p => [p.txid, p]));
  for (const [id, m] of mem) out.set(id, out.has(id) ? better(out.get(id), m) : m);
  return [...out.values()].sort((a, b) => (b.at || 0) - (a.at || 0));
}
function savePending(list) {
  for (let keep = 50; keep >= 5; keep = Math.floor(keep / 2)) { try { localStorage.setItem(JOURNAL, JSON.stringify(list.slice(0, keep))); return true; } catch {} }
  return false;
}
function upsert(p) { const cur = pendingList().find(x => x.txid === p.txid), next = cur ? better(cur, p) : p; mem.set(p.txid, next); const l = pendingList().filter(x => x.txid !== p.txid); l.unshift(next); savePending(l); }
export const reservedSlots = owner => pendingList().filter(p => p.owner === owner && !isSettled(p) && Date.now() - p.at < KEEP_MS).flatMap(p => [...(p.inputs || []), ...(p.outputs || [])]);

const paranoidOn = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
const DEADLINE_MS = p => p === '/api/wallet/submit' ? 45_000 : 60_000;
async function post(path, body, extra = {}) {
  let r;
  try { r = await fetch(path, { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(DEADLINE_MS(path)), headers: { 'content-type': 'application/json', ...(paranoidOn() ? { 'x-p1w-paranoid': 'on' } : {}), ...extra }, body: JSON.stringify(body) }); }
  catch (x) { if (x?.name === 'TimeoutError' || x?.name === 'AbortError') throw new Error('Our node did not answer in time (HTTP 504). Nothing new was signed or sent.'); throw x; }
  const j = await r.json().catch(() => ({ ok: false, error: 'Bad response from the site' }));
  if (!r.ok || !j.ok) throw new Error(j.error || `Request failed (HTTP ${r.status})`);
  return j;
}
const NODE_DOWN = /restarting|not connected|offline|unreachable|HTTP 5\d\d|Failed to fetch|NetworkError/i;
async function payContext(owner) {
  const local = await localNodeReady().catch(() => false);
  if (local && paranoidOn()) return paymentContextLocally(owner);
  try { return await post('/api/wallet/context', { owner }); }
  catch (x) {
    if (local) return paymentContextLocally(owner);
    if (NODE_DOWN.test(x.message)) throw Object.assign(new Error('Our nodes aren\u2019t answering right now, so this payment can\u2019t be prepared here. Nothing was sent.'), { nodeDown: true });
    throw x;
  }
}
async function sendSigned(intent_hex, txid) {
  const local = await localNodeReady().catch(() => false);
  if (local && paranoidOn()) return { ...(await sendLocally(intent_hex, txid)), via: 'this-device' };
  try { return await post('/api/wallet/submit', { intent_hex, txid }); }
  catch (x) { if (local) return { ...(await sendLocally(intent_hex, txid)), via: 'this-device' }; throw x; }
}
function progress(title, text) {
  modal(`<div class="eyebrow">SENDING</div><h2>${esc(title)}</h2><div class="ws-spin" aria-hidden="true"></div><p class="muted" id="ws-step" role="status">${esc(text)}</p>`, { label: title });
}
const step = t => { const n = el('ws-step'); if (n) n.textContent = t; };

export async function planNoid(owner, to, units, { allowMax = false } = {}) {
  const ctx = await payContext(owner);
  const ask = u => engine({ op: 'plan_payment', owner, to, amount_micronoid: String(u), anchor_hex: ctx.anchor_hex, slots: ctx.slots, empty: ctx.empty, fees: ctx.fees, reserved: reservedSlots(owner) });
  let plan = await ask(units), asked = null;
  if (!plan.ok) {
    const m = /have (\d+), need (\d+)/.exec(plan.error || '');
    if (allowMax && m && BigInt(units) <= BigInt(m[1])) {
      const mx = await maxNoid(owner);
      if (mx.units > 0n) { const again = await ask(mx.units); if (again.ok) { plan = again; asked = BigInt(units); units = mx.units; } }
    }
    if (!plan.ok) throw new Error(m ? `Not enough NOID: the amount plus the network fee is ${formatMicro(BigInt(m[2]))} NOID, and this wallet can spend ${formatMicro(BigInt(m[1]))} NOID. Use Max to send everything minus the fee.` : plan.error);
  }
  const out = plan.review.outputs || [];
  if (!out.length || out[0].address !== to || out[0].amount_micronoid !== String(units)) throw new Error('The prepared payment differs from your request. Nothing was signed.');
  if (out.slice(1).some(o => o.address !== owner)) throw new Error('Change would not return to this wallet. Nothing was signed.');
  const fee = BigInt(plan.fee_micronoid);
  return { operation: plan.operation, review: plan.review, fee, units: BigInt(units), total: BigInt(units) + fee, height: ctx.height, ...(asked !== null ? { maxAdjusted: { asked } } : {}) };
}

export async function planEscrow(owner, escrow) {
  const e = parseEscrow(escrow.openingHex);
  if (e.address !== escrow.address || (escrow.seller && e.seller !== escrow.seller) || (escrow.buyer && e.buyer !== escrow.buyer)) throw new Error('This lockbox doesn\u2019t match the order. Nothing was signed.');
  const ctx = await payContext(e.address), height = Number(ctx.height) + 1;
  if (!Number.isSafeInteger(height)) throw new Error('Our node didn\u2019t report the current block. Try again in a minute.');
  const slot = (ctx.slots || []).filter(x => x.owner === e.address && Number(x.value) > 0).sort((a, b) => Number(b.value) - Number(a.value))[0];
  if (!slot) throw new Error('The lockbox is empty: the payment isn\u2019t confirmed yet, or it was already released or refunded.');
  const reserved = new Set(reservedSlots(owner)), out = (ctx.empty || []).find(x => !reserved.has(x));
  if (out === undefined) throw new Error('Refresh to obtain an available output slot.');
  const fee = BigInt((ctx.fees || [])[0] ?? -1); if (fee < 0n) throw new Error('Our node didn\u2019t report the network fee. Try again in a minute.');
  const { operation, signer, recipient, release } = escrowCall(e, { input: { slot_index: slot.slot_index, amount: slot.value, creation_id: slot.creation_id }, outSlot: out, fee, anchorHex: ctx.anchor_hex, height });
  if (signer !== owner) throw new Error(release ? 'Before the deadline only the buyer\u2019s wallet can act, and only to pay the seller.' : 'The deadline has passed: only the seller\u2019s wallet can act now, and only to refund the buyer.');
  if (recipient === owner) throw new Error('A lockbox can never pay the wallet that signs. Nothing was signed.');
  const r = await engine({ op: 'review', operation });
  if (!r.ok) throw new Error((r.error || 'The payment could not be checked.') + ' Nothing was signed.');
  const v = r.review, o = (v.outputs || [])[0];
  if (v.authority !== owner || v.contract_address !== e.address || !o || o.address !== recipient || (v.outputs || []).length !== 1) throw new Error('The prepared payment differs from the lockbox terms. Nothing was signed.');
  return { operation, review: v, fee, amount: BigInt(o.amount_micronoid), to: recipient, height, deadline: e.deadline, release };
}

export async function walletProof(walletId, owner, message) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('parano1d-world:wallet-proof:v1\n' + message)));
  const anchor = Array.from(d, b => b.toString(16).padStart(2, '0')).join('');
  const plan = await engine({ op: 'plan_payment', owner, to: owner, amount_micronoid: '1', anchor_hex: anchor, slots: [{ slot_index: 1, value: 1, creation_id: 1, owner, empty: false }], empty: [2, 3], fees: [0], reserved: [] });
  const out = plan.review?.outputs || [];
  if (!plan.ok || plan.fee_micronoid !== '0' || out.length !== 1 || out[0].address !== owner || out[0].amount_micronoid !== '1' || !plan.operation.pages_hex.startsWith(anchor)) throw new Error('The proof could not be prepared. Nothing was signed.');
  const auth = await V.authorizeOperation(walletId, plan.operation, plan.review.txid);
  return { pages_hex: plan.operation.pages_hex, intent_hex: auth.intent_hex };
}

export async function maxNoid(owner) {
  const ctx = await payContext(owner);
  const base = { op: 'plan_payment', owner, to: owner, anchor_hex: ctx.anchor_hex, slots: ctx.slots, empty: ctx.empty, fees: ctx.fees, reserved: reservedSlots(owner) };
  const probe = await engine({ ...base, amount_micronoid: '9007199254740991' });
  const have = BigInt((/have (\d+)/.exec(probe.error || '') || [])[1] ?? 0);
  const fees = (ctx.fees || []).map(f => BigInt(f));
  if (have <= 0n || !fees.length) return { units: 0n, fee: fees[0] ?? 0n, inputs: 0, have };
  for (let k = 1; k <= fees.length; k++) {
    const units = have - fees[k - 1]; if (units <= 0n) return { units: 0n, fee: fees[k - 1], inputs: k, have };
    const plan = await engine({ ...base, amount_micronoid: String(units) });
    if (plan.ok) return { units, fee: BigInt(plan.fee_micronoid), inputs: plan.inputs, have };
  }
  throw new Error('This wallet has too many small coins to send in one payment. Send a smaller amount first.');
}

export async function combineSnapshot(owner) {
  const ctx = await payContext(owner), { coinStates } = await import('../core/coin-space.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  return { coins: coinStates(ctx.slots, owner, reservedSlots(owner), (ctx.fees || []).length), maxInputs: (ctx.fees || []).length, height: ctx.height ?? null };
}
export async function planCombine(owner) {
  const ctx = await payContext(owner), reserved = new Set(reservedSlots(owner)), fees = (ctx.fees || []).map(f => BigInt(f));
  const coins = (ctx.slots || []).filter(x => x && !x.empty && x.owner === owner && !reserved.has(x.slot_index) && /^\d{1,20}$/.test(String(x.value)) && BigInt(x.value) > 0n)
    .sort((a, b) => (BigInt(a.value) < BigInt(b.value) ? -1 : BigInt(a.value) > BigInt(b.value) ? 1 : 0));
  if (coins.length < 2) throw new Error(coins.length ? 'Nothing to combine: this wallet holds one coin.' : 'Nothing to combine: this wallet has no coins that are free to spend.');
  const base = { op: 'plan_payment', owner, to: owner, anchor_hex: ctx.anchor_hex, empty: ctx.empty, fees: ctx.fees, reserved: [...reserved] };
  for (let k = Math.min(coins.length, fees.length); k >= 2; k--) {
    const pick = coins.slice(0, k), sum = pick.reduce((t, x) => t + BigInt(x.value), 0n), units = sum - fees[k - 1];
    if (units <= 0n) continue;
    const plan = await engine({ ...base, slots: pick, amount_micronoid: String(units) });
    if (!plan.ok) continue;
    const out = plan.review?.outputs || [], ins = plan.review?.input_refs || [];
    if (out.length !== 1 || out[0].address !== owner || out[0].amount_micronoid !== String(units) || ins.length !== k) continue;
    const fee = BigInt(plan.fee_micronoid);
    if (fee + units !== sum) continue;
    return { operation: plan.operation, review: plan.review, fee, units, total: units + fee, height: ctx.height, coins: k, of: coins.length };
  }
  throw new Error('These coins are too small to combine: the network fee would use them up.');
}

const TX_EPOCH_BLOCKS = 144;
function windowOf(plan) {
  const h = Number(plan.height), refs = (plan.review.input_refs || []).filter(i => Number.isSafeInteger(i?.slot_index)).map(i => ({ slot: i.slot_index, cid: i.creation_id ?? null }));
  return { ...(Number.isSafeInteger(h) && h > 0 ? { validThrough: h + TX_EPOCH_BLOCKS } : {}), ...(refs.length ? { inputRefs: refs } : {}) };
}
export const authorizeAndSubmit = args => whilePaying(() => authorizeAndSubmitInner(args));
async function authorizeAndSubmitInner({ walletId, owner, to, units, plan, note = '', kind = 'NOID', label = '', noidOut, home = false, lock = null }) {
  { const lp = await import('../core/large-payment.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), fee = BigInt(plan.fee ?? plan.review?.fee_micronoid ?? 0), noid = BigInt(noidOut ?? (kind === 'NOID' ? units : 0));
    if (!(await lp.largePaymentPause(noid + fee, `${formatMicro(noid + fee).replace(/\.?0+$/, '')} NOID including the fee`))) return { ok: false, cancelled: true, error: 'Cancelled. Nothing was signed or sent.' }; }
  progress('Signing on this device', 'Your wallet engine is authorizing the payment. This takes about 10–20 seconds; keep this tab open.');
  let auth;
  try { auth = await V.authorizeOperation(walletId, plan.operation, plan.review.txid, lock); }
  catch (x) { return failed(x.message + ' Nothing was sent.'); }
  const rec = { txid: auth.txid, owner, to, units: String(units), fee: String(plan.fee ?? plan.review.fee_micronoid ?? '0'), kind, label, note, intent_hex: auth.intent_hex, at: Date.now(), state: 'authorized', home: Boolean(home),
    noid: String(noidOut ?? (kind === 'NOID' ? units : 0)),
    inputs: (plan.review.input_refs || []).map(i => i.slot_index), outputs: (plan.review.outputs || []).map(o => o.slot_index), ...windowOf(plan) };
  rec.held = heldOf(plan, rec); upsert(rec);
  step('Submitting the signed payment to the network…');
  return { ...(await submit(rec)), signed: true };
}
export async function sweepWithKey({ masterHex, owner, to, label = 'Gift card claim' }) {
  if (!/^[0-9a-f]{64}$/.test(masterHex)) throw new Error('This claim code is not valid.');
  const m = await maxNoid(owner);
  if (m.units <= 0n) throw new Error(m.have > 0n ? 'The card holds less than the network fee, so it can\u2019t be moved.' : 'This card is empty: it was already claimed, or not funded yet.');
  const plan = await planNoid(owner, to, m.units);
  progress('Claiming on this device', 'Your browser is authorizing the move with the card\u2019s key. This takes about 10\u201320 seconds; keep this tab open.');
  const r = await engine({ op: 'authorize', master_hex: masterHex, operation: plan.operation, expected_txid: plan.review.txid });
  if (!r.ok) return failed((r.error || 'Authorization failed.') + ' Nothing was sent.');
  const rec = { txid: r.txid, owner, to, units: String(m.units), fee: String(plan.fee), kind: 'NOID', label, note: '', intent_hex: r.intent_hex, at: Date.now(), state: 'authorized',
    inputs: (plan.review.input_refs || []).map(i => i.slot_index), outputs: (plan.review.outputs || []).map(o => o.slot_index), ...windowOf(plan) };
  upsert(rec); step('Submitting the claim to the network\u2026');
  return submit(rec);
}
export function heldOf(plan, rec) { try { const outs = plan.review?.outputs || []; if (rec.kind !== 'NOID' || !outs.length || !outs.every(o => /^\d{1,20}$/.test(String(o.amount_micronoid ?? '')))) return null;
  return String(outs.reduce((a, o) => a + BigInt(o.amount_micronoid), 0n) + BigInt(rec.fee || 0)); } catch { return null; } }
async function submit(rec) {
  try {
    const r = await sendSigned(rec.intent_hex, rec.txid);
    upsert({ ...rec, state: 'submitted', submittedAt: Date.now(), lastSendAt: Date.now(), alreadyKnown: Boolean(r.already_known) });
    if (rec.home) sentHome(rec); else done(rec); return { ok: true, txid: rec.txid };
  } catch (x) {
    upsert({ ...rec, state: 'authorized', lastSendAt: Date.now(), lastError: x.message });
    return failed(`${x.message} The signed payment is saved on this device and its coins stay reserved. It is sent again by itself every minute while this site is open: the same signed bytes, never a second payment. “Retry identical payment” does the same at once.`);
  }
}
const short = a => `${String(a).slice(0, 6)}…${String(a).slice(-4)}`;
const masked = () => { try { return load(KEYS.mask, false) === true; } catch { return false; } };
export function whatOf(rec) {
  if (rec.kind === 'combine') return 'Combined coins';
  if (rec.kind === 'NOID') return masked() ? 'NOID' : formatMicro(BigInt(rec.units)).replace(/\.?0+$/, '') + ' NOID';
  return rec.label || (rec.kind === 'nft' ? 'NFT' : 'Tokens');
}
export function banner(text, tone = 'ok') {
  let box = document.querySelector('.p1w-banners');
  if (!box) { box = document.createElement('div'); box.className = 'p1w-banners'; document.body.append(box); }
  const b = document.createElement('div'); b.className = `p1w-banner ${tone}`; b.setAttribute('role', 'status'); b.textContent = text;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'p1w-banner-x'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×'; x.onclick = () => b.remove(); b.append(x);
  box.append(b); while (box.children.length > 3) box.firstElementChild.remove(); setTimeout(() => b.remove(), 9000);
}
function sentHome(rec) {
  closeModal(); location.hash = '#Wallet';
  banner(`Sent ${whatOf(rec)} · confirming · to ${short(rec.to)} · tx ${rec.txid.slice(0, 6)}…${rec.txid.slice(-4)}`);
}
export function pendingFor(owner) {
  const list = pendingList().filter(p => p.owner === owner && !isSettled(p) && Date.now() - p.at < KEEP_MS);
  let micro = 0n, spend = 0n, change = false; for (const p of list) { try { const own = BigInt(p.noid ?? (p.kind === 'NOID' ? p.units : 0)) + BigInt(p.fee || 0), held = p.held ? BigInt(p.held) : own; spend += own; micro += held > own ? held : own; if (held > own) change = true; } catch {} }
  return { count: list.length, micro, spend, change };
}
export function confirmingFor(owner) {
  return pendingList().filter(p => p.owner === owner && p.state === 'confirmed' && !p.final && Number.isSafeInteger(p.conf) && p.conf < FINALITY && Date.now() - (p.confirmedAt || p.at) < 3 * 3600_000).map(p => ({ txid: p.txid, conf: Math.max(1, p.conf), what: whatOf(p) }));
}
function done(rec) {
  modal(`<div class="txs txs-done"><div class="txs-ok" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="m15 27 7.5 7.5L37.5 19"/></svg></div>
   <div class="eyebrow">SUBMITTED · CONFIRMING</div><h2>${esc(rec.kind === 'NOID' ? formatMicro(BigInt(rec.units)) + ' NOID' : rec.label || 'Transfer')} sent to the network</h2>
   <div class="txs-card"><div class="input-label">TO</div><div class="address-display mono">${esc(rec.to.slice(0, 10))}…${esc(rec.to.slice(-8))}</div>
   <dl class="vx-review txs-dl"><dt>Transaction</dt><dd class="mono">${esc(rec.txid.slice(0, 16))}…</dd><dt>Status</dt><dd><span class="txs-live" aria-hidden="true"></span>Waiting for a block</dd></dl></div>
   <p class="muted">It is confirmed when a block includes it (usually within a few minutes). The receipt is saved and checked automatically in Activity.</p>
   <div class="txs-actions"><a class="btn primary" href="#Explorer/tx/${esc(rec.txid)}">View in Explorer</a><button class="btn subtle" id="ws-close">Done</button></div></div>`, { label: 'Payment submitted' });
  el('ws-close').onclick = closeModal;
}
function failed(msg) {
  modal(`<div class="eyebrow">NOT SENT</div><h2>The payment did not go through</h2><p class="error" role="alert">${esc(msg)}</p><button class="btn subtle" id="ws-close">Close</button>`, { label: 'Payment failed' });
  el('ws-close').onclick = closeModal; return { ok: false, error: msg };
}

const BACKOFF = [60_000, 180_000, 600_000, 1_800_000];
export const FINALITY = 18, RESEND_UNSENT_MS = 60_000, RESEND_SENT_MS = 5 * 60_000;
const confOf = r => { const c = Number(r?.confirmations ?? r?.tx?.confirmations ?? r?.data?.confirmations); return Number.isSafeInteger(c) && c >= 0 ? c : null; };
const nextCheck = (p, now) => { const age = now - (p.submittedAt || p.at); if (age < 25 * 60_000) return now + 30_000; const n = Math.min((p.checks || 0), BACKOFF.length - 1); return now + BACKOFF[n]; };
const kindWord = p => p.kind === 'combine' ? 'Combine coins' : p.kind === 'NOID' ? 'Payment' : p.kind === 'nft' ? 'NFT transfer' : 'Token transfer';
export async function reconcile({ now = Date.now(), force = false } = {}) {
  const list = pendingList(); let changed = false; const ctxs = new Map();
  const ctxOf = owner => { if (!ctxs.has(owner)) ctxs.set(owner, payContext(owner).catch(() => null)); return ctxs.get(owner); };
  for (const p of list) {
    if (p.state === 'confirmed' && !p.final && now - (p.confirmedAt || p.at) < 3 * 3600_000 && (force || !p.nextConfAt || now >= p.nextConfAt)) {
      let c = null; try { c = confOf(await apiGet('/api/explorer/tx?id=' + p.txid, { timeoutMs: 8000 })); } catch {}
      if (c !== null && c !== p.conf) { p.conf = c; if (c >= FINALITY) p.final = true; mem.set(p.txid, { ...p }); changed = true; }
      p.nextConfAt = now + 30_000; continue; }
    if (isSettled(p) || (!force && p.nextCheckAt && now < p.nextCheckAt)) continue;
    let r = null; try { r = await apiGet('/api/explorer/tx?id=' + p.txid, { timeoutMs: 8000 }); } catch {}
    if (r?.ok !== false && (r?.data || r?.tx || r?.height)) {
      const h = Number(r?.height ?? r?.data?.height ?? r?.tx?.height), c0 = confOf(r);
      Object.assign(p, { state: 'confirmed', confirmedAt: now, conf: c0 ?? 1, final: c0 !== null && c0 >= FINALITY, ...(Number.isSafeInteger(h) && h > 0 ? { block: h } : {}) }); mem.set(p.txid, { ...p }); changed = true;
      import('../core/notify.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(n => n.notify(`${kindWord(p)} confirmed`, `${whatOf(p)} · in a block`, 'p1w-conf', p.kind === 'NOID' ? 'sent-noid' : p.kind === 'nft' ? 'sent-nft' : 'sent-token')).catch(() => {});
      banner(`${kindWord(p)} confirmed · ${whatOf(p)} · to ${short(p.to)} · in a block`); continue;
    }
    const refs = p.inputRefs || [];
    if (p.validThrough && refs.length) {
      const ctx = await ctxOf(p.owner), tip = Number(ctx?.height);
      if (ctx && Number.isSafeInteger(tip) && tip > p.validThrough + 6) {
        const shared = list.some(o => o !== p && o.owner === p.owner && o.state !== 'failed' && (o.inputs || []).some(i => refs.some(x => x.slot === i)));
        if (!shared) {
          const coins = (ctx.slots || []).filter(c => c && c.owner === p.owner && !c.empty);
          const here = refs.filter(x => coins.some(c => c.slot_index === x.slot && (x.cid === null || String(c.creation_id) === String(x.cid))));
          const out = here.length === refs.length ? 'failed' : here.length === 0 ? 'completed' : null;
          if (out) { Object.assign(p, { state: out, settledAt: now, block: tip }); mem.set(p.txid, { ...p }); changed = true;
            banner(out === 'failed' ? `${kindWord(p)} didn\u2019t go through · ${whatOf(p)} · the coins are back in your balance` : `${kindWord(p)} completed · ${whatOf(p)} · its coins are spent`, out === 'failed' ? 'warn' : 'ok'); continue; }
        }
      }
    }
    if (p.intent_hex && (p.state === 'authorized' || p.state === 'submitted')) {
      const since = now - (p.lastSendAt || p.submittedAt || p.at), due = p.state === 'authorized' ? since >= RESEND_UNSENT_MS : since >= RESEND_SENT_MS;
      let open = true; if (p.validThrough) { const ctx = await ctxOf(p.owner), tip = Number(ctx?.height); if (Number.isSafeInteger(tip) && tip > p.validThrough) open = false; }
      if (due && open) { p.lastSendAt = now; p.resends = (p.resends || 0) + 1;
        try { const r2 = await sendSigned(p.intent_hex, p.txid); if (p.state === 'authorized') { Object.assign(p, { state: 'submitted', submittedAt: now, alreadyKnown: Boolean(r2?.already_known), lastError: undefined }); banner(`${kindWord(p)} sent · ${whatOf(p)} · confirming`); } }
        catch (x) { p.lastError = String(x.message || x).slice(0, 160); } } }
    p.nextCheckAt = nextCheck(p, now); if (p.state === 'authorized') p.nextCheckAt = Math.min(p.nextCheckAt, now + RESEND_UNSENT_MS); if (now - (p.submittedAt || p.at) >= 25 * 60_000) p.checks = (p.checks || 0) + 1; mem.set(p.txid, { ...p }); changed = true;
  }
  const kept = list.filter(p => !isSettled(p) || now - (p.confirmedAt || p.settledAt || p.at) < 24 * 3600_000).filter(p => now - p.at < 3 * 24 * 3600_000);
  if (changed || kept.length !== list.length) savePending(kept);
  return kept;
}
export function stateText(p) {
  if (p.state === 'confirmed' && !p.final && Number.isSafeInteger(p.conf) && p.conf < FINALITY) return `Confirming · ${Math.max(1, p.conf)} of ${FINALITY}${p.block ? ` · block ${p.block.toLocaleString('en-US')}` : ''}`;
  if (p.state === 'confirmed') return p.block ? `In block ${p.block.toLocaleString('en-US')}` : 'Finalized · in a block';
  if (p.state === 'completed') return `Completed · its coins are spent in your balance${p.block ? ` (block ${p.block.toLocaleString('en-US')})` : ''}`;
  if (p.state === 'failed') return `Didn\u2019t go through · the coins are back in your balance${p.block ? ` (block ${p.block.toLocaleString('en-US')})` : ''}`;
  return p.state === 'submitted' ? 'Pending · waiting for a block' : 'Pending · signed, not yet accepted';
}
export const stateTag = p => p.state === 'failed' ? 'failed' : isSettled(p) ? 'done' : 'pending';
export function pendingHtml(list) {
  if (!list.length) return '';
  const rows = [...list].sort((a, b) => (isSettled(a) - isSettled(b)) || ((b.at || 0) - (a.at || 0)));
  return `<div class="ws-pending"><div class="card-label">FROM THIS DEVICE</div><ul>${rows.slice(0, 8).map(p => `<li><span><b>${esc(p.kind === 'NOID' ? formatMicro(BigInt(p.units)).replace(/\.?0+$/, '') + ' NOID' : p.label || 'Transfer')}</b> → <span class="mono">${esc(p.to.slice(0, 8))}…${esc(p.to.slice(-6))}</span></span>
    <span class="ws-state ${esc(stateTag(p))}">${esc(stateText(p))}</span>
    ${p.state === 'authorized' ? `<button class="mini" data-resubmit="${esc(p.txid)}">Retry identical payment</button>` : `<a class="mini" href="#Explorer/tx/${esc(p.txid)}">Explorer</a>`}</li>`).join('')}</ul></div>`;
}
export function bindPending(root, after) {
  root.querySelectorAll('[data-resubmit]').forEach(b => b.onclick = async () => { const p = pendingList().find(x => x.txid === b.dataset.resubmit); if (!p) return; progress('Resubmitting', 'Sending the same signed payment again (no new authorization)…'); await submit(p); after?.(); });
}

export async function planLock(owner, { asset_id, units, unlock_height }) {
  const base = await planNative(owner, { action: 'transfer_token', asset_id, units: String(units), recipient: owner });
  const r = await engine({ op: 'plan_lock', operation: base.operation, asset_id, units: String(units), unlock_height: Number(unlock_height) });
  if (!r.ok) throw new Error(r.error + ' Nothing was signed.');
  return { operation: r.operation, review: { ...r.review, fee_micronoid: String(base.fee) }, fee: base.fee, lock: r.lock };
}
export async function planNative(owner, request, { market = false } = {}) {
  const r = await post('/api/wallet/native', { owner, request }, market && ['buy_nft', 'list_nft', 'cancel_listing'].includes(request?.action) ? { 'x-p1w-client': 'parano1d-world-web-market' } : {});
  const plan = r.plan, review = plan?.review || {};
  if (!plan || plan.owner !== owner) throw new Error('The prepared transfer is for another wallet. Nothing was signed.');
  const fee = BigInt(review.fee_micronoid || '0');
  if (fee > 1_000_000n) throw new Error('The network fee for this transfer is unusually high. Nothing was signed.');
  const operation = { native_plan: plan, expected_request: request, expected_chain: plan.chain_id, expected_parent_hash: review.parent_hash, maximum_fee_micronoid: String(fee) };
  const check = await engine({ op: 'review', operation });
  if (!check.ok) throw new Error(check.error + ' Nothing was signed.');
  return { operation, review: { ...check.review, fee_micronoid: String(fee) }, fee };
}
