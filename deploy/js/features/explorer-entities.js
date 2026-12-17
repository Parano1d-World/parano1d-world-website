import { esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load, save } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, looksLikeSecret } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const MAX_CLAIMS = 50;
const short = (h, a = 10, b = 6) => (h && h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h || '—');
const KIND = { team: ['Team', '◆'], pool: ['Mining pool', '⛏'], exchange: ['Exchange', '⇄'], service: ['Service', '●'], burn: ['Burn', '✕'] };
const CONF = {
  consensus: ['Consensus', 'Written into Parano1d consensus rules, so it cannot be wrong'],
  verified: ['Verified', 'Proven on chain'],
  owner: ['Owner proof', 'Added by the site owner with written evidence'],
  'explorer-tag': ['Explorer tag', 'Named by another explorer. Balances and history come from our node, but the name itself is not proven yet'],
  high: ['On-chain pattern', 'A strong on-chain pattern; not confirmed by the entity itself'],
};

const fmt = (micro, max = 2) => { if (micro === null || micro === undefined || micro === '') return '—'; let v; try { v = BigInt(micro); } catch { return '—'; }
  const neg = v < 0n; if (neg) v = -v; const whole = v / 1000000n, frac = Number(v % 1000000n) / 1e6;
  const n = Number(whole) + frac; return (neg ? '−' : '') + n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : max }); };
export const signed = micro => { if (micro === null || micro === undefined) return '<span class="muted">—</span>'; let v; try { v = BigInt(micro); } catch { return '<span class="muted">—</span>'; }
  return v === 0n ? '<span class="xp-delta">0</span>' : `<span class="xp-delta ${v > 0n ? 'up' : 'down'}">${v > 0n ? '+' : ''}${fmt(micro)}</span>`; };
const pct = v => (Number.isFinite(v) ? `${v < 0.01 && v > 0 ? '<0.01' : v.toFixed(v >= 10 ? 1 : 2)}%` : '—');
const addrLink = (a, text) => `<a class="xp-link mono" href="#Explorer/address/${esc(a)}">${esc(text ?? short(a))}</a>`;

export const TARGET_SECONDS = 30;
function lastDep(d) { if (!d || !Number.isFinite(d.ts)) return '<span class="muted">None seen in our index</span>';
  const when = new Date(d.ts * 1000).toLocaleDateString(), old = Date.now() / 1000 - d.ts > 7 * 86400;
  return old ? `${esc(when)} <span class="xp-tag">No deposits since then: this may be an old address</span>` : esc(when); }
export function lockBox({ lockedMicro, unlockHeight, balanceMicro = null, tip = null }) {
  if (!unlockHeight) return '';
  const left = Number.isFinite(tip) ? Math.max(0, unlockHeight - tip) : null, days = left === null ? null : left * TARGET_SECONDS / 86400;
  const when = left === null ? '' : left === 0 ? 'Unlocked' : `${left.toLocaleString('en-US')} blocks left · about ${days >= 2 ? Math.round(days).toLocaleString('en-US') + ' days' : Math.round(days * 24) + ' hours'}${days >= 2 ? ` (≈ ${new Date(Date.now() + left * TARGET_SECONDS * 1000).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })})` : ''}`;
  let spendable = null; try { if (balanceMicro !== null && lockedMicro !== null) spendable = (BigInt(balanceMicro) - BigInt(lockedMicro)).toString(); } catch {}
  const pctDone = Number.isFinite(tip) ? Math.min(100, tip / unlockHeight * 100) : 0;
  return `<div class="xp-lock" role="group" aria-label="Time lock"><div class="xp-lock-head"><span class="xp-lock-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span><b>Time-locked</b><span class="muted">until block ${unlockHeight.toLocaleString('en-US')}</span></div>
   <div class="xp-lock-grid"><div><span>LOCKED</span><strong>${fmt(lockedMicro, 0)} <small>NOID</small></strong></div>${balanceMicro !== null && spendable !== null ? `<div><span>SPENDABLE NOW</span><strong>${fmt(spendable, 0)} <small>NOID</small></strong></div>` : ''}<div><span>UNLOCKS</span><strong>${left === 0 ? 'Now' : '#' + unlockHeight.toLocaleString('en-US')}</strong></div></div>
   <svg class="xp-lockbar" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label="${esc(when || 'Unlock progress unknown')}"><rect class="bg" width="100" height="6" rx="3"/><rect class="fg" width="${pctDone.toFixed(2)}" height="6" rx="3"/></svg>
   <small class="muted">${esc(when)}</small></div>`;
}

export function labelBadge(l, { link = true } = {}) {
  if (!l?.entity) return '';
  const [kindName, icon] = KIND[l.kind] || KIND.service;
  const title = `${kindName}${l.role ? ' · ' + l.role : ''} · verified`;
  const inner = `<span aria-hidden="true">${icon}</span>${esc(l.entity)}<i class="xp-conf c-verified" aria-label="verified">✓</i>`;
  return link && l.entityId ? `<a class="xp-label k-${esc(l.kind)}" href="#Explorer/entity/${esc(l.entityId)}" title="${esc(title)}">${inner}</a>` : `<span class="xp-label k-${esc(l.kind)}" title="${esc(title)}">${inner}</span>`;
}
export function claimBadge(c) { return c ? `<span class="xp-label k-mine" title="Your private note. Saved only in this browser."><span aria-hidden="true">★</span>${esc(c.note || 'Mine')}</span>` : ''; }

export function sparkline(points, { w = 120, h = 28 } = {}) {
  const v = (points || []).map(p => Number(p[1])).filter(Number.isFinite);
  if (v.length < 2) return '<span class="muted xp-spark-empty">collecting</span>';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (x - lo) / span * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg class="xp-spark ${v[v.length - 1] >= v[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="7-day balance trend"><polyline points="${pts}" fill="none"/></svg>`;
}

export function loadClaims() {
  const raw = load(KEYS.claims, []); if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.filter(c => c && isPublicAddress(c.address)).map(c => ({ address: normalizeAddress(c.address), note: cleanNote(c.note), at: Number(c.at) || 0 }))
    .filter(c => !seen.has(c.address) && seen.add(c.address)).slice(0, MAX_CLAIMS);
}
export function cleanNote(n) { const s = String(n ?? '').replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, 32); return looksLikeSecret(s) ? '' : s; }
export function claim(address, note = '') {
  const a = String(address || '').trim();
  if (looksLikeSecret(a) || looksLikeSecret(String(note))) throw new Error('That looks like a private key or seed. Only paste a public o1… address, never a key.');
  if (!isPublicAddress(a)) throw new Error('Enter a public o1… address.');
  const list = loadClaims().filter(c => c.address !== normalizeAddress(a));
  if (list.length >= MAX_CLAIMS) throw new Error(`You can save up to ${MAX_CLAIMS} addresses.`);
  list.unshift({ address: normalizeAddress(a), note: cleanNote(note), at: Date.now() });
  save(KEYS.claims, list); return list;
}
export function unclaim(address) { const list = loadClaims().filter(c => c.address !== address); save(KEYS.claims, list); return list; }
export const claimOf = a => loadClaims().find(c => c.address === a) || null;
export function walletSuggestions() { const have = new Set(loadClaims().map(c => c.address)); return listAccounts().filter(a => !have.has(a.address)); }

export function richTable(r, { compact = false } = {}) {
  if (!r?.rows?.length) return '<p class="muted">No balances checked yet. The rich list fills as each address is checked.</p>';
  const mine = new Map(loadClaims().map(c => [c.address, c]));
  const maxShare = Math.max(...r.rows.map(x => x.sharePct || 0), 0.0001);
  return `<div class="xp-tablewrap"><table class="xp-table xp-rich"><thead><tr><th>#</th><th>Address</th><th class="num">Balance (NOID)</th><th class="num">Share</th>${compact ? '' : '<th class="num">24 h</th>'}</tr></thead><tbody>${r.rows.map(x => {
    const c = mine.get(x.address);
    return `<tr class="${c ? 'mine' : ''}${x.label ? ' labelled' : ''}"><td class="rank">${x.rank}</td><td>${addrLink(x.address, short(x.address, compact ? 8 : 12, compact ? 4 : 6))} ${labelBadge(x.label)}${claimBadge(c)}${x.newInTop100Since ? `<span class="xp-new" title="Entered the top 100 on ${esc(new Date(x.newInTop100Since * 1000).toLocaleDateString())}">NEW</span>` : ''}</td>
      <td class="num">${fmt(x.balanceMicro)}</td><td class="num">${compact ? '' : `<svg class="xp-share" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" class="bg"/><rect width="${Math.max(2, (x.sharePct || 0) / maxShare * 100).toFixed(1)}" height="6" class="fg"/></svg>`}${pct(x.sharePct)}</td>${compact ? '' : `<td class="num">${signed(x.change24hMicro)}</td>`}</tr>`; }).join('')}</tbody></table></div>`;
}
export function richSummary(r) {
  if (!r) return '';
  return `<p class="muted">${Number(r.holders || 0).toLocaleString('en-US')} addresses with a balance · ${r.coveragePct === null ? 'share of supply unknown' : `they hold ${pct(r.coveragePct)} of circulating NOID`}. Live balances; names appear only for public entities (exchanges, pools, team wallets) with proof. Private wallets are never named.</p>`;
}
export function entityCards(list, kinds) {
  const rows = (list || []).filter(e => kinds.includes(e.kind));
  if (!rows.length) return `<p class="muted">${kinds.includes('exchange') ? 'No exchange wallet is proven yet. Exchanges are added when a withdrawal or deposit proves which wallet is theirs.' : 'None identified yet.'}</p>`;
  return `<div class="xp-entities">${rows.map(e => `<a class="xp-entity k-${esc(e.kind)}" href="#Explorer/entity/${esc(e.id)}">
    <div class="xp-entity-head"><b>${esc(e.entity)}</b>${labelBadge({ entity: (KIND[e.kind] || KIND.service)[0], kind: e.kind }, { link: false })}${e.confidence === 'explorer-tag' ? '<small class="xp-conf" title="Named by another explorer; not proven yet">Name not proven</small>' : ''}</div>
    <strong class="xp-entity-bal">${e.balanceMicro === null ? '<span class="muted">Checking…</span>' : `${fmt(e.balanceMicro, 0)} <small>NOID</small>`}</strong>
    ${e.unlockHeight ? `<div class="xp-entity-row xp-entity-lock"><span><svg class="xp-mini-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Locked</span><span>${fmt(e.lockedMicro, 0)} until #${Number(e.unlockHeight).toLocaleString('en-US')}</span></div>` : ''}
    <div class="xp-entity-row"><span>24 h</span>${signed(e.change24hMicro)}</div>
    ${e.kind === 'exchange' ? `<div class="xp-entity-row" title="Only payments to and from the wallets listed here. Customer deposits usually arrive at separate deposit addresses first, so incoming can read low or zero."><span>In / out 24 h*</span><span><span class="xp-delta up">+${fmt(e.inflow24hMicro, 0)}</span> / <span class="xp-delta down">−${fmt(e.outflow24hMicro, 0)}</span></span></div>` : ''}
    <div class="xp-entity-foot">${sparkline(e.spark)}<small>${e.addresses} address${e.addresses === 1 ? '' : 'es'}</small></div></a>`).join('')}</div>`;
}
export function exchangeTotals(list) {
  const ex = (list || []).filter(e => e.kind === 'exchange'); if (!ex.length) return null;
  const sum = k => ex.reduce((s, e) => { try { return e[k] === null ? s : s + BigInt(e[k]); } catch { return s; } }, 0n);
  return { count: ex.length, balance: sum('balanceMicro').toString(), change: ex.some(e => e.change24hMicro === null) ? null : sum('change24hMicro').toString(), inflow: sum('inflow24hMicro').toString(), outflow: sum('outflow24hMicro').toString() };
}
export function exchangeStrip(t, flowsComplete) {
  if (!t) return '';
  return `<div class="xp-stats xp-stats-4">${[['ON EXCHANGES', `${fmt(t.balance, 0)}`, `${t.count} exchange${t.count === 1 ? '' : 's'} · NOID`], ['CHANGE · 24 H', signed(t.change), t.change === null ? 'Needs 24 h of snapshots' : 'Net balance change'],
    ['INFLOW · 24 H', `<span class="xp-delta up">+${fmt(t.inflow, 0)}</span>`, 'Deposited (may be sold)'], ['OUTFLOW · 24 H', `<span class="xp-delta down">−${fmt(t.outflow, 0)}</span>`, flowsComplete ? 'Withdrawn to wallets' : 'Partial: some blocks still filling']]
    .map(([k, v, s]) => `<article class="xp-stat"><span>${k}</span><strong>${v}</strong><small>${s}</small></article>`).join('')}</div>`;
}
export function labelEvents(ev) {
  if (!ev?.length) return '<p class="muted">New entities appear here as they are proven.</p>';
  return `<ul class="xp-events">${ev.slice(0, 8).map(e => `<li><span data-ts="${esc(String(e.at))}"></span><b>${esc(e.entity)}</b> ${addrLink(e.address, short(e.address, 8, 4))}</li>`).join('')}</ul>`;
}
export function claimsPanel(balances = new Map()) {
  const list = loadClaims(), sugg = walletSuggestions();
  return `<form class="xp-claim" id="xp-claim-form" novalidate><label class="visually-hidden" for="xp-claim-addr">Public o1… address</label><input id="xp-claim-addr" class="mono" autocomplete="off" spellcheck="false" placeholder="Public o1… address"/>
    <label class="visually-hidden" for="xp-claim-note">Private note</label><input id="xp-claim-note" maxlength="32" autocomplete="off" placeholder="Note (only you see it)"/><button class="btn primary" type="submit">Save</button></form>
   <p class="error" id="xp-claim-error" role="alert"></p>
   ${sugg.length ? `<div class="xp-claim-sugg"><span class="muted">From your wallet:</span>${sugg.map(a => `<button class="btn subtle" type="button" data-claim="${esc(a.address)}" data-note="${esc(a.nickname)}">+ ${esc(a.nickname)} <span class="mono">${esc(short(a.address, 6, 4))}</span></button>`).join('')}</div>` : ''}
   ${list.length ? `<ul class="xp-claims">${list.map(c => `<li>${claimBadge(c)}${addrLink(c.address, short(c.address, 12, 6))}<b>${balances.has(c.address) ? fmt(balances.get(c.address)) + ' NOID' : ''}</b><button class="btn subtle" type="button" data-unclaim="${esc(c.address)}" aria-label="Remove ${esc(c.note || c.address)}">Remove</button></li>`).join('')}</ul>`
    : '<p class="muted">Save addresses you want to follow. They are highlighted in the rich list and kept only in this browser. Nothing is sent to our servers, and we never label private wallets.</p>'}`;
}
export function attachClaims(root, onChange) {
  const f = root.querySelector('#xp-claim-form');
  if (f) f.onsubmit = e => { e.preventDefault(); const err = root.querySelector('#xp-claim-error');
    try { claim(root.querySelector('#xp-claim-addr').value, root.querySelector('#xp-claim-note').value); err.textContent = ''; onChange(); } catch (x) { err.textContent = x.message; } };
  root.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { try { claim(b.dataset.claim, b.dataset.note); onChange(); } catch {} });
  root.querySelectorAll('[data-unclaim]').forEach(b => b.onclick = () => { unclaim(b.dataset.unclaim); onChange(); });
}
export function entityDetail(e, tip = null) {
  const kind = (KIND[e.kind] || KIND.service)[0];
  const known = e.addresses.filter(a => a.balanceMicro !== null), total = known.length ? known.reduce((s, a) => s + BigInt(a.balanceMicro), 0n).toString() : null;
  return `<section class="xp-panel xp-detail"><div class="xp-detail-head"><div class="xp-addr-icon" aria-hidden="true">${(KIND[e.kind] || KIND.service)[1]}</div><div><h2>${esc(e.entity)}</h2><p class="muted">${esc(kind)} · ${e.addresses.length} known address${e.addresses.length === 1 ? '' : 'es'}</p></div></div>
   <div class="xp-stats xp-stats-4">${[['BALANCE', total === null ? '—' : fmt(total, 0), known.length < e.addresses.length ? `NOID · ${known.length} of ${e.addresses.length} addresses checked` : 'NOID across known addresses'], ['IN · 24 H', `<span class="xp-delta up">+${fmt(e.flows24h.inMicro, 0)}</span>`, e.kind === 'exchange' ? 'To these wallets only; deposits usually land on separate addresses first' : 'From outside wallets'],
     ['OUT · 24 H', `<span class="xp-delta down">−${fmt(e.flows24h.outMicro, 0)}</span>`, 'To outside wallets'], ['NET · 7 D', signed((BigInt(e.flows7d.inMicro) - BigInt(e.flows7d.outMicro)).toString()), `${e.flows7d.txs} transfers`]]
     .map(([k, v, s]) => `<article class="xp-stat"><span>${k}</span><strong>${v}</strong><small>${s}</small></article>`).join('')}</div>
   ${e.unlockHeight ? lockBox({ lockedMicro: e.lockedMicro, unlockHeight: e.unlockHeight, balanceMicro: total, tip }) : ''}
   <h3 class="xp-sub">Balance history</h3><div id="xp-entchart">${e.history?.length >= 2 ? '' : '<p class="muted">Collecting: this balance is recorded every 10 minutes, so the graph fills in over the next hours.</p>'}</div></section>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Addresses</h2><span class="fine-label">LIVE</span></div><div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Address</th><th>Role</th>${e.kind === 'exchange' ? '<th>Last deposit seen</th>' : ''}<th class="num">Balance</th></tr></thead><tbody>
   ${e.addresses.map(a => `<tr><td>${addrLink(a.address, short(a.address, 12, 6))}</td><td>${esc(a.label?.role || '—')}${a.unlockHeight ? `<span class="xp-tag lock">Locked until #${Number(a.unlockHeight).toLocaleString('en-US')}</span>` : ''}</td>${e.kind === 'exchange' ? `<td>${lastDep(a.lastDeposit)}</td>` : ''}<td class="num">${fmt(a.balanceMicro)}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Recent transfers</h2></div>${e.recent.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Block</th><th>Direction</th><th class="num">NOID</th></tr></thead><tbody>${e.recent.map(t => `<tr><td><a class="xp-link mono" href="#Explorer/tx/${esc(t.txid)}">${esc(short(t.txid))}</a></td><td><a class="xp-link" href="#Explorer/block/${esc(String(t.height))}">#${Number(t.height).toLocaleString('en-US')}</a></td><td><span class="xp-tag ${t.direction === 'in' ? 'cb' : 'ct'}">${t.direction === 'in' ? 'In' : t.direction === 'out' ? 'Out' : 'Internal'}</span></td><td class="num">${fmt(t.amountMicro)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No transfers in the indexed history.</p>'}</section>`;
}

export function distributionPanel(dist) {
  if (!dist?.circulatingMicro) return '';
  const C = Number(dist.circulatingMicro); if (!(C > 0)) return '';
  const k = n => Number(dist.byKind?.[n] || 0);
  const segs = [['Exchanges', k('exchange'), 'ex'], ['Team & funds', k('team'), 'team'], ['Mining pools', k('pool'), 'pool'], ['Services', k('service') + k('burn'), 'svc'],
    ['Other large holders', Number(dist.top100UnlabelledMicro || 0), 'top'], ['Everyone else', 0, 'rest']];
  segs[5][1] = Math.max(0, C - segs.slice(0, 5).reduce((s, x) => s + x[1], 0));
  let x = 0;
  const bar = segs.map(([name, v, cls]) => { const w = Math.min(100 - x, v / C * 100); const r = `<rect x="${x.toFixed(3)}" width="${Math.max(0, w).toFixed(3)}" height="10" class="d-${cls}"><title>${esc(name)}: ${pct(w)}</title></rect>`; x += w; return r; }).join('');
  return `<div class="xp-dist"><svg viewBox="0 0 100 10" preserveAspectRatio="none" class="xp-distbar" role="img" aria-label="Share of circulating NOID by holder type">${bar}</svg>
   <ul class="xp-dist-legend">${segs.map(([name, v, cls]) => `<li><i class="d-${cls}" aria-hidden="true"></i>${esc(name)}<b>${pct(Math.min(100, v / C * 100))}</b></li>`).join('')}</ul>
   <p class="muted">Top 10 addresses hold <b>${pct(Math.min(100, Number(dist.top10Micro) / C * 100))}</b>, top 100 hold <b>${pct(Math.min(100, Number(dist.top100Micro) / C * 100))}</b> of circulating NOID.</p></div>`;
}
