import { esc, el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { engine } from '../engine/engine.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { apiGet } from '../core/api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { parseEscrow, escrowCall } from '../engine/escrow.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { localNodeReady, paymentContextLocally, sendLocally } from '../core/local-verifier.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const JOURNAL = 'p1w_pending_v1', KEEP_MS = 6 * 3600_000;
const RANK = { authorized: 1, submitted: 2, confirmed: 3 }, mem = new Map();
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
export const reservedSlots = owner => pendingList().filter(p => p.owner === owner && p.state !== 'confirmed' && Date.now() - p.at < KEEP_MS).flatMap(p => [...(p.inputs || []), ...(p.outputs || [])]);

const paranoidOn = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
async function post(path, body, extra = {}) {
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json', ...(paranoidOn() ? { 'x-p1w-paranoid': 'on' } : {}), ...extra }, body: JSON.stringify(body) });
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

export async function planNoid(owner, to, units) {
  const ctx = await payContext(owner);
  const plan = await engine({ op: 'plan_payment', owner, to, amount_micronoid: String(units), anchor_hex: ctx.anchor_hex, slots: ctx.slots, empty: ctx.empty, fees: ctx.fees, reserved: reservedSlots(owner) });
  if (!plan.ok) { const m = /have (\d+), need (\d+)/.exec(plan.error || ''); throw new Error(m ? `Not enough NOID: the amount plus the network fee is ${formatMicro(BigInt(m[2]))} NOID, and this wallet can spend ${formatMicro(BigInt(m[1]))} NOID. Use Max to send everything minus the fee.` : plan.error); }
  const out = plan.review.outputs || [];
  if (!out.length || out[0].address !== to || out[0].amount_micronoid !== String(units)) throw new Error('The prepared payment differs from your request. Nothing was signed.');
  if (out.slice(1).some(o => o.address !== owner)) throw new Error('Change would not return to this wallet. Nothing was signed.');
  const fee = BigInt(plan.fee_micronoid);
  return { operation: plan.operation, review: plan.review, fee, total: BigInt(units) + fee, height: ctx.height };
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

export async function authorizeAndSubmit({ walletId, owner, to, units, plan, note = '', kind = 'NOID', label = '' }) {
  progress('Signing on this device', 'Your wallet engine is authorizing the payment. This takes about 10–20 seconds; keep this tab open.');
  let auth;
  try { auth = await V.authorizeOperation(walletId, plan.operation, plan.review.txid); }
  catch (x) { return failed(x.message + ' Nothing was sent.'); }
  const rec = { txid: auth.txid, owner, to, units: String(units), fee: String(plan.fee ?? plan.review.fee_micronoid ?? '0'), kind, label, note, intent_hex: auth.intent_hex, at: Date.now(), state: 'authorized',
    inputs: (plan.review.input_refs || []).map(i => i.slot_index), outputs: (plan.review.outputs || []).map(o => o.slot_index) };
  upsert(rec);
  step('Submitting the signed payment to the network…');
  return submit(rec);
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
    inputs: (plan.review.input_refs || []).map(i => i.slot_index), outputs: (plan.review.outputs || []).map(o => o.slot_index) };
  upsert(rec); step('Submitting the claim to the network\u2026');
  return submit(rec);
}
async function submit(rec) {
  try {
    const r = await sendSigned(rec.intent_hex, rec.txid);
    upsert({ ...rec, state: 'submitted', submittedAt: Date.now(), alreadyKnown: Boolean(r.already_known) });
    done(rec); return { ok: true, txid: rec.txid };
  } catch (x) {
    upsert({ ...rec, state: 'authorized', lastError: x.message });
    return failed(`${x.message} The signed payment is saved on this device; its coins stay reserved. Use “Retry identical payment” — it re-sends the same signed bytes, never a second payment.`);
  }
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

export async function reconcile() {
  const list = pendingList(); let changed = false;
  for (const p of list) {
    if (p.state === 'confirmed') continue;
    try { const r = await apiGet('/api/explorer/tx?id=' + p.txid, { timeoutMs: 8000 }); if (r?.ok !== false && (r?.data || r?.tx || r?.height)) { p.state = 'confirmed'; p.confirmedAt = Date.now(); mem.set(p.txid, { ...p }); changed = true; } } catch {}
  }
  const kept = list.filter(p => p.state !== 'confirmed' || Date.now() - (p.confirmedAt || p.at) < 24 * 3600_000).filter(p => Date.now() - p.at < 3 * 24 * 3600_000);
  if (changed || kept.length !== list.length) savePending(kept);
  return kept;
}
export function pendingHtml(list) {
  if (!list.length) return '';
  return `<div class="ws-pending"><div class="card-label">FROM THIS DEVICE</div><ul>${list.slice(0, 8).map(p => `<li><span><b>${esc(p.kind === 'NOID' ? formatMicro(BigInt(p.units)).replace(/\.?0+$/, '') + ' NOID' : p.label || 'Transfer')}</b> → <span class="mono">${esc(p.to.slice(0, 8))}…${esc(p.to.slice(-6))}</span></span>
    <span class="ws-state ${esc(p.state)}">${p.state === 'confirmed' ? 'Confirmed' : p.state === 'submitted' ? 'Submitted · confirming' : 'Signed · not yet accepted'}</span>
    ${p.state === 'authorized' ? `<button class="mini" data-resubmit="${esc(p.txid)}">Retry identical payment</button>` : `<a class="mini" href="#Explorer/tx/${esc(p.txid)}">Explorer</a>`}</li>`).join('')}</ul></div>`;
}
export function bindPending(root, after) {
  root.querySelectorAll('[data-resubmit]').forEach(b => b.onclick = async () => { const p = pendingList().find(x => x.txid === b.dataset.resubmit); if (!p) return; progress('Resubmitting', 'Sending the same signed payment again (no new authorization)…'); await submit(p); after?.(); });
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
