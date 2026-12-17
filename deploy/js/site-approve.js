import { applyTheme } from './core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from './core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from './core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { originWarnings, cleanNativeRequest } from './core/connect-rules.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { planNative } from './features/wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { tradeBlockedHere, TRADE_OFF_TEXT } from './core/regions.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { checkTrade } from './core/trade-check.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

applyTheme();
const host = window.p1wDesktopHost;
const KEY = 'p1w_desktop_sites_v1', $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) n.append(c); return n; };
const sites = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saveSites = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const fail = (code, message) => ({ error: { code, message } });
const short = a => a ? a.slice(0, 7) + '…' + a.slice(-5) : '—';
const shortId = id => id ? id.slice(0, 8) + '…' + id.slice(-4) : '—';
const units = v => { const b = BigInt(v), w = b / 1000000n, f = (b % 1000000n).toString().padStart(6, '0').replace(/0+$/, ''); return w.toLocaleString('en-US') + (f ? '.' + f : ''); };
const show = (...kids) => $('cx').replaceChildren(...kids.filter(Boolean));
const idle = () => show(h('section', { class: 'panel' }, h('p', { class: 'muted' }, 'Waiting for the site…')));

function siteCard(origin, what) {
  const warns = originWarnings(origin), host_ = new URL(origin).host;
  return h('section', { class: 'panel cx-site' }, h('span', { class: 'cx-ic', 'aria-hidden': 'true' }, host_.replace(/^www\./, '').slice(0, 1).toUpperCase()),
    h('div', {}, h('b', { id: 'cx-host' }, host_), h('span', { class: 'muted' }, what)), warns.length ? h('div', { class: 'cx-warn', role: 'alert' }, warns.map(w => h('p', {}, w))) : null);
}
const kv = (k, v) => h('div', { class: 'cx-kv' }, h('span', { class: 'muted' }, k), h('b', {}, v));
export function describe(q) {
  switch (q.action) {
    case 'trade': return [q.buy ? 'Buy a token' : 'Sell a token', q.buy ? [['You pay', units(q.gross_input) + ' NOID'], ['You receive at least', units(q.minimum_output) + ' of token ' + shortId(q.asset_id)]] : [['You pay', units(q.gross_input) + ' of token ' + shortId(q.asset_id)], ['You receive at least', units(q.minimum_output) + ' NOID']], [['Price protection', (q.slippage_bps === undefined ? 1 : q.slippage_bps / 100) + '% · fills at or above the minimum, or not at all'], ['Expires', 'at block ' + Number(q.valid_until).toLocaleString('en-US') + ' (about 15 minutes)']]];
    case 'buy_nft': return ['Buy an NFT', [['NFT', shortId(q.collection_id) + ' #' + q.serial], ['You pay at most', units(q.maximum_ask_micronoid) + ' NOID']], []];
    case 'list_nft': return ['List an NFT for sale', [['NFT', shortId(q.collection_id) + ' #' + q.serial], ['Asking price', units(q.ask_micronoid) + ' NOID']], [['Listing ends at block', String(q.expiry_height)]]];
    case 'cancel_listing': return ['Cancel an NFT listing', [['NFT', shortId(q.collection_id) + ' #' + q.serial]], []];
    case 'transfer_token': return ['Send tokens', [['Amount', units(q.units) + ' of token ' + shortId(q.asset_id)], ['To', short(q.recipient)]], []];
    case 'transfer_nft': return ['Send an NFT', [['NFT', shortId(q.collection_id) + ' #' + q.serial], ['To', short(q.recipient)]], []];
  }
  return null;
}

function pickAccounts(origin) {
  return new Promise(async resolve => {
    host.needUi(true);
    let list = []; try { list = (await V.wallets()).map(w => ({ address: w.addresses[0].address, name: w.nickname })); } catch {}
    const boxes = list.map((a, i) => h('label', { class: 'cx-pick' }, h('input', { type: 'radio', name: 'acc', value: a.address, checked: i === 0 }), h('span', {}, h('b', {}, a.name), h('span', { class: 'mono muted' }, short(a.address)))));
    show(siteCard(origin, 'wants to connect to your wallet'),
      list.length ? h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'CHOOSE THE WALLET TO SHARE'), ...boxes) : h('section', { class: 'panel' }, h('p', { class: 'cx-warnline' }, 'No wallet in this app yet. Create or restore one in the Wallet tab, then try again.')),
      h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'THIS SITE WILL BE ABLE TO'), h('ul', { class: 'cx-ticks' }, h('li', {}, 'See this wallet’s public address and balance'), h('li', {}, 'Ask you to approve trades (only if you turn that on)')),
        h('div', { class: 'card-label' }, 'IT WILL NEVER'), h('ul', { class: 'cx-crosses' }, h('li', {}, 'See your master key, password or PIN'), h('li', {}, 'Move funds without your approval each time'))),
      h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => resolve(null) }, 'Cancel'),
        list.length ? h('button', { class: 'btn primary', id: 'cx-ok', type: 'button', onclick: () => resolve(boxes.map(b => b.querySelector('input')).find(i => i.checked)?.value || null) }, 'Connect') : null));
  }).finally(() => { host.needUi(false); idle(); });
}

function trade(origin, owner, q) {
  return new Promise(async resolve => {
    host.needUi(true);
    const all = sites();
    const no = h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => resolve(null) }, 'Reject');
    if (all[origin]?.trades !== true) {
      show(siteCard(origin, 'asks you to approve a trade'), h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'TRADE APPROVALS ARE OFF FOR THIS SITE'),
        h('p', { class: 'muted' }, 'Turn them on to let this site ask for trades. Each request still opens this window with the exact amounts, checked by the wallet, and needs your PIN. Nothing is ever signed automatically. Trades can lose value; only approve what you understand.')),
        h('div', { class: 'cx-bar' }, no, h('button', { class: 'btn primary', id: 'cx-on', type: 'button', onclick: () => { const s = sites(); if (s[origin]) { s[origin].trades = true; saveSites(s); } resolve(trade(origin, owner, q)); } }, 'Turn on for this site')));
      return;
    }
    let note = null;
    if (q.action === 'trade') {
      let c; try { const amt = (BigInt(q.gross_input) / 1000000n) + '.' + String(BigInt(q.gross_input) % 1000000n).padStart(6, '0');
        const j = await apiGet(`/api/explorer/quote?id=${q.asset_id}&side=${q.buy ? 'buy' : 'sell'}&amount=${amt}&mode=in&slippageBps=${q.slippage_bps ?? 100}`); c = checkTrade(q, (j.data || j).quote); }
      catch (e) { c = { ok: false, error: e.message + ' Nothing was signed.' }; }
      if (!c.ok) { show(siteCard(origin, 'asked for a swap'), h('section', { class: 'panel rv-bad' }, h('p', { class: 'cx-warnline', id: 'cx-refused' }, c.error)), h('div', { class: 'cx-bar' }, h('button', { class: 'btn primary', id: 'cx-no', type: 'button', onclick: () => resolve(null) }, 'OK'))); return; }
      q = c.request; if (c.updated) note = 'Price updated: the market moved since the site quoted. These are this wallet’s numbers now.';
      if (c.warn) note = (note ? note + ' ' : '') + c.warn;
    }
    const ws = await V.wallets().catch(() => []), w = ws.find(x => x.addresses?.[0]?.address === owner);
    const status = h('p', { class: 'muted', id: 'cx-status', role: 'status' }, 'Preparing and checking the exact terms…');
    const ok = h('button', { class: 'btn primary', id: 'cx-ok', type: 'button', disabled: true }, 'Approve');
    const pwd = h('input', { type: 'password', id: 'cx-pass', autocomplete: 'current-password', placeholder: 'Wallet password' });
    const pin = h('input', { type: 'password', id: 'cx-pin', inputmode: 'numeric', autocomplete: 'off', maxlength: '6', placeholder: 'PIN' });
    const kpk = await V.keyPassphrase().catch(() => ({ on: false, every: false })), kp = h('input', { type: 'password', id: 'cx-kp', autocomplete: 'off', placeholder: 'Key passphrase' }); kp.hidden = !(kpk.on && (kpk.every || !V.state().unlocked));
    const d = describe(q), fee = h('div', {});
    show(siteCard(origin, 'asks you to approve a trade'), note ? h('p', { class: 'cx-warnline', id: 'cx-updated', role: 'status' }, note) : null, h('section', { class: 'panel' }, h('div', { class: 'card-label' }, d[0].toUpperCase()), ...d[1].map(([k, v]) => kv(k, v)), ...d[2].map(([k, v]) => kv(k, v)), kv('From', (w ? w.nickname + ' · ' : '') + short(owner)), fee, status),
      w ? h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'CONFIRM WITH'), V.state().unlocked ? null : pwd, kp, pin) : null,
      h('div', { class: 'cx-bar' }, no, w ? ok : null), h('p', { class: 'muted center' }, 'Checked by this wallet, not by the site. Your key never leaves this computer.'));
    if (!w) { status.textContent = 'This wallet’s key is not in this app, so it cannot sign here.'; return; }
    let plan = null;
    try { plan = await planNative(owner, q); fee.replaceWith(kv('Network fee', units(String(plan.fee)) + ' NOID')); status.textContent = 'Checked: the prepared transaction does exactly what is shown above.'; ok.disabled = false; }
    catch (e) { status.textContent = e.message; status.className = 'cx-warnline'; }
    ok.onclick = async () => {
      ok.disabled = true; no.disabled = true;
      try {
        const kv_ = kp.hidden ? null : kp.value; kp.value = '';
        if (!V.state().unlocked) await V.unlock(pwd.value, kv_);
        await V.confirmPin(pin.value, kv_);
        status.textContent = 'Signing on this computer… this takes about 10–20 seconds.';
        const auth = await V.authorizeOperation(w.id, plan.operation, plan.review.txid);
        status.textContent = 'Sending…';
        const r = await fetch('/api/wallet/submit', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ intent_hex: auth.intent_hex, txid: auth.txid }) });
        const j = await r.json().catch(() => null); if (!r.ok || !j?.ok) throw new Error(j?.error || 'The network did not accept it.');
        resolve(auth.txid);
      } catch (e) { status.textContent = e.message + ' Nothing was sent.'; status.className = 'cx-warnline'; ok.disabled = false; no.disabled = false; }
    };
  }).finally(() => { host.needUi(false); idle(); });
}

export async function answer(origin, method, params) {
  const all = sites(), acc = all[origin]?.accounts || [];
  switch (method) {
    case 'version': return { result: '2.5.3' };
    case 'accounts': return { result: acc.slice(0, 1) };
    case 'open': return { result: true };
    case 'disconnect': delete all[origin]; saveSites(all); return { result: true };
    case 'connect': {
      if (acc.length) return { result: acc.slice(0, 1) };
      const a = await pickAccounts(origin); if (!a) return fail(4001, 'You rejected the request.');
      const s = sites(); s[origin] = { accounts: [a], at: Date.now(), trades: false }; saveSites(s); return { result: [a] };
    }
    case 'balanceState': {
      if (!acc[0]) return fail(4100, 'Connect this site to the wallet first.');
      try { const r = await apiGet('/api/explorer/address?id=' + acc[0]); const b = /^\d{1,30}$/.test(String(r.balanceMicro)) ? String(r.balanceMicro) : null; if (b === null) throw new Error('Balance unavailable');
        return { result: { address: acc[0], total: b, spendable: b, pending: '0', pendingTxs: 0, readyAtBlock: null, stale: r.balanceProvenance !== 'node-verified' } }; }
      catch (e) { return fail(4900, e.message); }
    }
    case 'nativeRequest': {
      if (!acc[0]) return fail(4100, 'Connect this site to the wallet first.');
      if (tradeBlockedHere()) return fail(4900, TRADE_OFF_TEXT);
      const q = cleanNativeRequest(params?.request); if (!q) return fail(-32602, 'Invalid parameters.');
      const txid = await trade(origin, acc[0], q); return txid ? { result: { txid } } : fail(4001, 'You rejected the request.');
    }
    default: return fail(4200, 'unsupported method');
  }
}

if (host) { idle(); host.onRequest(async ({ id, origin, method, params }) => { let r; try { r = await answer(origin, method, params); } catch (e) { r = fail(4900, String(e?.message || e)); } host.reply(id, r); }); host.ready(); }
else show(h('section', { class: 'panel' }, h('h2', {}, 'Parano1d World'), h('p', { class: 'muted' }, 'This page is part of the Desktop Wallet.')));
