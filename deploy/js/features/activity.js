import * as Sealed from '../core/sealed.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { heading, panel, esc, el, ext } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, unavailable } from '../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { normalizeActivity, pickHeight } from '../data/chain-reader.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isTxid } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { editAddress } from './shared.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { requestConsent, hasConsent } from './consent.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';

const RKEY = 'p1w_receipts_v1', RMAX = 2000, FINAL = 18;
const DIG = /^\d{1,20}$/;
export function loadReceipts() { try { const v = JSON.parse(Sealed.get(RKEY) || '[]'); return Array.isArray(v) ? v.filter(r => r && isTxid(r.txid) && typeof r.address === 'string').slice(0, RMAX) : []; } catch { return []; } }
function saveReceipts(list) { try { Sealed.set(RKEY, JSON.stringify(list.slice(0, RMAX))); } catch {} }
export function mergeReceipts(list, address, items, now = Date.now()) {
  const byKey = new Map(list.map(r => [r.address + r.txid, r]));
  for (const t of items) {
    if (!t.id) continue; const k = address + t.id, old = byKey.get(k);
    const r = { txid: t.id, address, height: t.height ?? old?.height ?? null, received: DIG.test(t.received || '') ? t.received : old?.received ?? null, spent: DIG.test(t.spent || '') ? t.spent : old?.spent ?? null,
      coinbase: t.coinbase === true || old?.coinbase === true, confirmations: Number.isSafeInteger(t.confirmations) ? t.confirmations : old?.confirmations ?? null, prov: t.prov || old?.prov || 'explorer-indexed',
      fee: DIG.test(t.fee || '') ? t.fee : old?.fee ?? null, savedAt: old?.savedAt || now, checkedAt: now, ts: old?.ts ?? null };
    r.status = r.confirmations === null ? 'unknown' : r.confirmations >= FINAL ? 'final' : 'confirming';
    byKey.set(k, r);
  }
  return [...byKey.values()].sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
}
export const dirOf = r => r.coinbase ? 'reward' : r.received && r.received !== '0' && (!r.spent || r.spent === '0') ? 'in' : r.spent && r.spent !== '0' && (!r.received || r.received === '0') ? 'out' : 'mixed';
export const net = r => { if (r.received == null && r.spent == null) return null; try { return BigInt(r.received || 0) - BigInt(r.spent || 0); } catch { return null; } };
export function sentParts(r) { try { if (r.coinbase || r.fee == null || !r.spent || r.spent === '0') return null; const total = BigInt(r.spent) - BigInt(r.received || 0), fee = BigInt(r.fee); if (total <= 0n || fee < 0n || fee > total) return null; return { sent: total - fee, fee, total }; } catch { return null; } }
export const amt = v => { if (v === null) return '—'; const neg = v < 0n; const s = formatMicro(neg ? -v : v).replace(/\.?0+$/, ''); return (neg ? '−' : '+') + s + ' NOID'; };
let rFilter = 'all', rWallet = 'all', rShown = 5;
export const PAGE_FIRST = 5, PAGE_MORE = 20;
function receiptsHtml(list) {
  const names = new Map(listAccounts().map(a => [a.address, a.nickname]));
  const matched = list.filter(r => (rWallet === 'all' || r.address === rWallet) && (rFilter === 'all' || (rFilter === 'pending' ? r.status !== 'final' : dirOf(r) === rFilter)));
  const shown = matched.slice(0, rShown), older = matched.length - shown.length;
  const months = new Map(); for (const r of shown) { const key = r.ts ? new Date(r.ts * 1000).toLocaleDateString([], { month: 'long', year: 'numeric' }) : r.height ? 'Block ' + Math.floor(r.height / 10000) * 10000 + '+' : 'Unknown'; if (!months.has(key)) months.set(key, []); months.get(key).push(r); }
  const wallets = [...new Set(list.map(r => r.address))];
  return `<div class="rc-bar"><div class="xp-seg" role="group" aria-label="Show">${[['all', 'All'], ['in', 'Received'], ['out', 'Sent'], ['reward', 'Rewards'], ['pending', 'Confirming']].map(([k, t]) => `<button class="xp-segbtn${rFilter === k ? ' on' : ''}" data-rf="${k}" aria-pressed="${rFilter === k}">${t}</button>`).join('')}</div>
   ${wallets.length > 1 ? `<label class="rc-wallet"><span class="visually-hidden">Wallet</span><select id="rc-wallet"><option value="all">All wallets</option>${wallets.map(a => `<option value="${esc(a)}"${rWallet === a ? ' selected' : ''}>${esc(names.get(a) || a.slice(0, 10) + '…')}</option>`).join('')}</select></label>` : ''}
   <button class="btn subtle" id="rc-export">Export CSV</button></div>
  ${shown.length ? [...months].map(([m, rs]) => `<h4 class="rc-month">${esc(m)}</h4><div class="explorer-tx-list">${rs.map(r => { const d = dirOf(r), v = net(r), sp = sentParts(r), plain = x => formatMicro(x).replace(/\.?0+$/, '') + ' NOID';
    return `<div class="explorer-tx rc-${d}"><div><b class="mono">${esc(r.txid.slice(0, 20))}…</b><small>${r.height === null ? 'Height not reported' : 'Block ' + r.height.toLocaleString()}${names.get(r.address) && wallets.length > 1 ? ' · ' + esc(names.get(r.address)) : ''}</small></div>
     <div class="rc-right"><b class="rc-amt ${v === null ? '' : v >= 0n ? 'up' : 'down'}">${d === 'reward' ? 'Reward ' : ''}${sp && sp.sent === 0n ? 'Combined coins' : sp ? 'Sent ' + plain(sp.sent) : amt(v)}</b>${sp ? `<small class="rc-fee">Network fee ${plain(sp.fee)} · total ${plain(sp.total)}</small>` : v !== null && v < 0n ? '<small class="rc-fee">with the network fee</small>' : ''}${r.status === 'final' ? '<span class="xp-final" title="18+ confirmations, checked live">✓ Verified · final</span>' : r.status === 'confirming' ? `<span class="xp-confirming">Confirming ${r.confirmations}/${FINAL}</span>` : '<span class="muted">Not verified</span>'}<button class="mini" data-tx="${esc(r.txid)}">Details</button></div></div>`; }).join('')}</div>`).join('')
    : '<p class="muted">No receipts match.</p>'}
  ${older > 0 ? `<button class="btn tx-more" id="rc-more" type="button">Show more · ${older.toLocaleString()} older</button>` : ''}`;
}
function exportCsv(list) {
  const rows = [['txid', 'wallet_address', 'block', 'received_noid', 'sent_noid', 'type', 'status', 'confirmations', 'saved_at']].concat(list.map(r => [r.txid, r.address, r.height ?? '', r.received ? formatMicro(BigInt(r.received)) : '', r.spent ? formatMicro(BigInt(r.spent)) : '', dirOf(r), r.status, r.confirmations ?? '', new Date(r.savedAt).toISOString()]));
  const blob = new Blob([rows.map(x => x.join(',')).join('\n')], { type: 'text/csv' }), u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = 'parano1d-receipts.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

const EMPTY = `<div class="activity-empty"><div class="empty-circle" aria-hidden="true">◷</div><h3>No activity loaded</h3><p class="muted center">Load activity to request recent indexed transactions. A payment draft is never a confirmed transfer.</p></div>`;

async function openTx(id) {
  if (!isTxid(id)) return;
  modal('<h2>Indexed transaction</h2><p class="muted">Loading explorer record…</p>', { label: 'Transaction details' });
  try {
    const n = await apiGet('/api/explorer/tx?id=' + id); const d = n.data || n;
    if (!d.tx && !d.pending) throw new Error('not in our node index');
    const h = Number.isSafeInteger(d.tx?.height) ? d.tx.height : null;
    modal(`<div class="eyebrow">TRANSACTION ${provenanceBadge(d.tx?.provenance || 'node-verified', n.fetchedAt)}</div><h2>Transaction details</h2><div class="address-display">${esc(id)}</div><p class="muted">${d.pending ? 'Waiting in our node\'s mempool.' : 'Block height: ' + (h === null ? 'not reported' : h.toLocaleString())}</p><p class="muted">From our node's index. Confirm in your wallet.</p><a href="#Explorer/tx/${id}">Open in Explorer →</a> <a class="mini" href="#Explorer/tx/${id}?check">Check it in this browser</a>`, { label: 'Transaction details' });
    return;
  } catch (nodeErr) { if (isParanoid()) { modal(`<h2>Details unavailable</h2><p class="error">Our node is not reachable, and Paranoid mode allows only our node.</p>`, { label: 'Details unavailable' }); return; } }
  try {
    const r = await apiGet('/api/transaction?id=' + id); const h = pickHeight(r.data?.data ?? r.data);
    modal(`<div class="eyebrow">TRANSACTION ${provenanceBadge('explorer-indexed', r.fetchedAt)}</div><h2>Transaction details</h2><div class="address-display">${esc(id)}</div><p class="muted">Block height: ${h === null ? 'not reported' : h.toLocaleString()}</p><p class="muted">Our node is not reachable, so this is NOID Scan's index (backup), not a wallet-verified receipt. Confirm in your wallet.</p>${ext('https://parano1d-scan.com/tx/' + id, 'Open on NOID Scan (backup)')}`, { label: 'Transaction details' });
  } catch (e) { modal(`<h2>Details unavailable</h2><p class="error">${esc(e.message)}</p>`, { label: 'Details unavailable' }); }
}
let inflight = null, lastAddr = null;
export function loadActivity(ctx, opts = {}) { if (inflight) return inflight; inflight = loadActivityNow(ctx, opts).finally(() => { inflight = null; }); return inflight; }
async function loadActivityNow(ctx, { silent = false } = {}) {
  const status = el('activity-result'), box = el('explorer-activity'); if (!status || !box) return;
  if (!ctx.state.address) { unavailable(status, 'Add a public address first.', 'Add address', () => editAddress(ctx)); if (!silent) editAddress(ctx); return; }
  if (!silent && !(await requestConsent())) return unavailable(status, 'Lookup not allowed. Nothing was sent.', 'Allow lookup', () => loadActivity(ctx));
  if (silent && !hasConsent()) return;
  status.textContent = 'Loading…';
  try {
    let r, a, own = false;
    for (let attempt = 0; ; attempt++) { try {
    try {
      const n = await apiGet('/api/explorer/address?id=' + encodeURIComponent(ctx.state.address)); const d = n.data || n;
      if (!Array.isArray(d.history)) throw new Error('no history from our node');
      if (!d.history.length && !isParanoid()) throw new Error('our node has no indexed history for this address yet');
      r = { fetchedAt: n.fetchedAt || new Date().toISOString(), historyComplete: false };
      a = { schema: 'node', items: d.history.map(t => ({ id: /^[a-f0-9]{64}$/.test(t.txid) ? t.txid : null, height: Number.isSafeInteger(t.height) ? t.height : null, prov: t.provenance === 'node-verified' ? 'node-verified' : 'explorer-indexed',
        received: t.receivedMicro, spent: t.spentMicro, fee: Number.isSafeInteger(t.feeMicro) && t.feeMicro >= 0 ? String(t.feeMicro) : null, coinbase: t.coinbase === true, confirmations: Number.isSafeInteger(t.confirmations) ? t.confirmations : null })) };
      own = true;
    } catch (nodeErr) {
      if (isParanoid()) throw new Error('our node is not reachable, and Paranoid mode allows only our node');
      r = await apiGet('/api/activity?address=' + encodeURIComponent(ctx.state.address)); a = normalizeActivity(r.data);
    }
    break; } catch (e) { if (attempt >= 1 || ctx.current() !== 'Activity') throw e; await new Promise(res => setTimeout(res, 1500)); own = false; } }
    if (ctx.current() !== 'Activity') return;
    status.textContent = `Updated ${new Date(r.fetchedAt).toLocaleString()} · ${own ? 'from our node' : 'our node unreachable, from NOID Scan (backup)'} · ${r.historyComplete ? 'complete' : 'history may be incomplete'}`;
    if (a.schema === 'unrecognized') { setHTML(box, panel('<p class="muted">The explorer answered, but no supported transaction list was found. No activity was inferred.</p>', 'settings-panel')); return; }
    if (!a.items.length) { setHTML(box, panel('<p class="muted">No transactions were returned. That does not prove the address never transacted.</p>', 'settings-panel')); return; }
    const all = mergeReceipts(loadReceipts(), ctx.state.address, a.items); saveReceipts(all);
    if (lastAddr !== ctx.state.address) { lastAddr = ctx.state.address; rShown = PAGE_FIRST; }
    const draw = () => { setHTML(box, panel(`<div class="asset-section-header"><h3>Receipts</h3><span class="small-chip">${all.length} saved · newest first · ${own ? 'checked by our node' : 'backup index'}</span></div>${receiptsHtml(all)}`, 'settings-panel'));
      box.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => openTx(b.dataset.tx));
      box.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { rFilter = b.dataset.rf; rShown = PAGE_FIRST; draw(); });
      const w = el('rc-wallet'); if (w) w.onchange = () => { rWallet = w.value; rShown = PAGE_FIRST; draw(); };
      const more = el('rc-more'); if (more) more.onclick = () => { rShown += PAGE_MORE; draw(); };
      el('rc-export').onclick = () => exportCsv(all); };
    draw();
  } catch (e) { unavailable(status, 'Could not load activity: ' + e.message, 'Try again', () => loadActivity(ctx)); }
}
export default {
  title: 'Activity',
  render: () => `${heading('WALLET / ACTIVITY', 'Payments & receipts.', 'Receipts load automatically from our own node once you allow it, are saved on this device and re-checked until final. If our node is unreachable, NOID Scan is used as a backup. History may be partial.')}
  ${panel(`<div class="asset-section-header"><h2>Activity</h2>${provenanceBadge('explorer-indexed')}</div><div class="action-row"><button class="btn primary" id="activity-refresh">↻ Load / refresh activity</button></div><p class="muted" id="activity-result" role="status" aria-live="polite">Not requested. Your public address is sent to NOID Scan only after you approve.</p><div id="explorer-activity" aria-live="polite">${EMPTY}</div>${ext('https://web.parano1d.org/', 'Wallet-verified activity: official web wallet')}`, 'large-empty')}`,
  attach(ctx) { el('activity-refresh').onclick = () => loadActivity(ctx); if (ctx.state.address && hasConsent()) loadActivity(ctx, { silent: true }); },
  poll: ctx => loadActivity(ctx, { silent: true }),
};
