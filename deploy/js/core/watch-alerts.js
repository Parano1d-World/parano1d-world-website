import { notify, kindOn } from './notify.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load } from './store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const TX_KEY = 'p1w_watch_tx_v1', STK_KEY = 'p1w_watch_stake_v1', HEX = /^[0-9a-f]{64}$/, ADDR = /^o1[a-z0-9]{20,140}$/;
const read = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const hideAmounts = () => load(KEYS.mask, false) === true;
const fmt = (micro, dp = 2) => { let x; try { x = BigInt(String(micro)); } catch { return '0'; } const w = x / 1000000n, f = (x % 1000000n).toString().padStart(6, '0').slice(0, dp).replace(/0+$/, ''); return w.toLocaleString('en-US') + (f ? '.' + f : ''); };

export function alertNow(title, body, kind, href = '') {
  if (kind && !kindOn(kind)) return;
  if (typeof document === 'undefined') return;
  if (document.visibilityState !== 'visible') { notify(title, body, 'p1w-' + kind, kind); return; }
  let box = document.getElementById('p1w-alerts'); if (!box) { box = document.createElement('div'); box.id = 'p1w-alerts'; box.className = 'p1w-alerts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
  const a = document.createElement(href ? 'a' : 'div'); a.className = 'p1w-alert'; if (href) a.href = href;
  const b = document.createElement('b'); b.textContent = title; const s = document.createElement('span'); s.textContent = body; a.append(b, s);
  const x = document.createElement('button'); x.type = 'button'; x.className = 'p1w-alert-x'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '×'; x.onclick = e => { e.preventDefault(); e.stopPropagation(); a.remove(); }; a.append(x);
  box.append(a); setTimeout(() => a.remove(), 9000);
}

export function watchTx(txid, { title = 'Trade confirmed', body = 'Your swap is in a block.', kind = 'trade-done' } = {}) {
  if (!HEX.test(txid || '')) return;
  const all = read(TX_KEY) || {}; all[txid] = { at: Date.now(), title: String(title).slice(0, 60), body: String(body).slice(0, 120), kind }; write(TX_KEY, all); kickTx();
}
let txTimer = null;
async function checkTx() {
  const all = read(TX_KEY) || {}; let left = 0;
  for (const [txid, w] of Object.entries(all)) {
    if (!HEX.test(txid) || Date.now() - (w.at || 0) > 45 * 60e3) { delete all[txid]; continue; }
    try { const r = await apiGet('/api/explorer/tx?id=' + txid); const t = (r.data || r).tx; if (t && Number.isSafeInteger(t.height) && t.height > 0) { delete all[txid]; alertNow(w.title, w.body, w.kind, '#Explorer/tx/' + txid); continue; } } catch {}
    left++;
  }
  write(TX_KEY, all); if (!left) { clearInterval(txTimer); txTimer = null; }
}
function kickTx() { if (txTimer) return; txTimer = setInterval(checkTx, 20000); setTimeout(checkTx, 4000); }

export function rememberStake(me) {
  if (!me || !ADDR.test(me.address || '')) return [];
  const all = read(STK_KEY) || {}, prev = all[me.address] || null, tip = Number(me.height) || 0, fired = [];
  const locks = (me.locks || []).filter(o => o.active).map(o => ({ k: `${o.slot}:${o.creationId}`, u: String(o.units), h: Number(o.unlockHeight) }));
  const count = Number(me.payouts?.count) || 0, total = String(me.payouts?.totalMicro || '0');
  if (prev) {
    for (const o of prev.locks || []) if (o.h <= tip && !locks.some(x => x.k === o.k)) fired.push(['stake-unlock', 'Staked ONE unlocked', hideAmounts() ? 'A lock reached its unlock block and is spendable again.' : `${fmt(o.u, 0)} ONE is spendable again.`]);
    if (count > (prev.count || 0)) { let d = 0n; try { d = BigInt(total) - BigInt(prev.total || '0'); } catch {} if (d > 0n) fired.push(['stake-reward', 'Staking reward received', hideAmounts() ? 'A payout from the O1 Network Fund arrived.' : `+${fmt(d, 4)} NOID from the O1 Network Fund.`]); }
  }
  all[me.address] = { locks, count, total, at: Date.now() }; write(STK_KEY, all);
  for (const [k, t, b] of fired) alertNow(t, b, k, '#Staking');
  return fired;
}
let stkTimer = null;
export function startStakeWatch(getAddress) {
  if (stkTimer) return;
  const tick = async () => { const a = getAddress(); const all = read(STK_KEY) || {}; if (!ADDR.test(a || '') || !all[a] || document.visibilityState !== 'visible') return;
    const remembered = all[a]; if (!(remembered.locks || []).length && !(remembered.count > 0)) return;
    try { const r = await apiGet('/api/explorer/staking?id=' + encodeURIComponent(a)); rememberStake(r.data || r); } catch {} };
  stkTimer = setInterval(tick, 4 * 60e3); setTimeout(tick, 15000);
}
export function resumeWatches() { if (Object.keys(read(TX_KEY) || {}).length) kickTx(); }
