import { setNodeChip, offlineWord } from '../core/node-chip.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el, ext } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { createBackoff, retryLabel } from '../core/retry.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { formatMicro, isPublicAddress, normalizeAddress, isTxid } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { normalizeNetwork } from '../data/chain-reader.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { tokensPanel, tokensPage, tokenPage, holdingsPanel, tname } from './explorer-tokens.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { seriesChart, attachCharts, sparkLine, chartRange, onChartRange } from '../core/chart.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { exchangesShell, attachExchanges } from './explorer-exchanges.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { holdersPage, attachHolders } from './explorer-holders.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { labelBadge, claimBadge, claimOf, claim, unclaim, richTable, richSummary, entityCards, exchangeTotals, exchangeStrip, labelEvents, claimsPanel, attachClaims, entityDetail, distributionPanel, lockBox } from './explorer-entities.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

function indexGap() { const c = cache.status?.coverage; if (!c || !(c.bodiesMissing > 0) || !(c.blocks > 0)) return '';
  const have = Math.max(0, c.blocks - c.bodiesMissing), pct = Math.floor(have / c.blocks * 100); return ` · counts only the ${pct}% of blocks indexed so far (${num(c.bodiesMissing)} older blocks still missing), so the full history can be larger`; }
const FINALITY = 18, TARGET_SECONDS = 30;
let timers = [];
const cache = { status: null, blocks: null, labels: new Map() };

export function noid(micro, { max = 6 } = {}) {
  if (micro === null || micro === undefined || micro === '' || !/^\d{1,30}$/.test(String(micro))) return '—';
  const s = formatMicro(BigInt(micro)); const [w, f] = s.split('.');
  const trimmed = f.slice(0, max).replace(/0+$/, '');
  return w + (trimmed ? '.' + trimmed : '');
}
const short = (h, a = 10, b = 6) => (h && h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h || '—');
export function ago(ts, now = Date.now() / 1000) {
  if (!Number.isFinite(ts)) return '—';
  const d = Math.max(0, Math.round(now - ts));
  return d < 60 ? `${d}s ago` : d < 3600 ? `${Math.floor(d / 60)}m ${d % 60}s ago` : d < 86400 ? `${Math.floor(d / 3600)}h ${Math.floor(d % 3600 / 60)}m ago` : `${Math.floor(d / 86400)}d ago`;
}
const num = v => (Number.isFinite(v) ? v.toLocaleString() : '—');
const link = (kind, id, label) => `<a class="xp-link mono" href="#Explorer/${kind}/${esc(id)}">${esc(label ?? short(id))}</a>`;
const prov = p => provenanceBadge(p === 'node-verified' ? 'node-verified' : p === 'explorer-indexed' ? 'explorer-indexed' : 'unknown');

export function ring(conf, size = 40) {
  const c = Math.max(0, Math.min(FINALITY, conf ?? 0)), r = size / 2 - 4, circ = 2 * Math.PI * r, done = c >= FINALITY;
  return `<svg class="xp-ring${done ? ' final' : ''}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${done ? 'Final' : `${c} of ${FINALITY} confirmations`}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="xp-ring-bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="xp-ring-fg" stroke-dasharray="${(circ * c / FINALITY).toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle">${done ? '✓' : c}</text></svg>`;
}

export function lineChart(values, { w = 560, h = 150, target = null, label = 'chart', unit = '' } = {}) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => Number.isFinite(v));
  if (pts.length < 2) return `<p class="muted">Not enough data yet.</p>`;
  const max = Math.max(...pts.map(p => p[1]), target ?? 0) * 1.12 || 1, n = values.length - 1 || 1;
  const X = i => (i / n * (w - 8) + 4).toFixed(1), Y = v => (h - 6 - v / max * (h - 14)).toFixed(1);
  const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i)},${Y(v)}`).join('');
  const area = `${d}L${X(pts[pts.length - 1][0])},${h - 6}L${X(pts[0][0])},${h - 6}Z`;
  const avg = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return `<svg class="xp-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}: average ${avg.toFixed(1)}${unit} over ${pts.length} blocks">
    <defs><linearGradient id="xpg-${label.replace(/\W/g, '')}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="s0"/><stop offset="1" class="s1"/></linearGradient></defs>
    <path d="${area}" fill="url(#xpg-${label.replace(/\W/g, '')})"/>${target !== null ? `<line x1="0" x2="${w}" y1="${Y(target)}" y2="${Y(target)}" class="xp-target"/>` : ''}<path d="${d}" class="xp-line"/></svg>`;
}
export function barChart(values, { w = 560, h = 150, label = 'bars' } = {}) {
  const vals = values.map(v => (Number.isFinite(v) ? v : 0)); if (!vals.length) return `<p class="muted">Not enough data yet.</p>`;
  const max = Math.max(...vals, 1), bw = (w - 8) / vals.length;
  return `<svg class="xp-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}: max ${max} per block">${vals.map((v, i) => { const bh = Math.max(1, v / max * (h - 12)); return `<rect x="${(4 + i * bw).toFixed(1)}" y="${(h - 4 - bh).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${bh.toFixed(1)}" class="xp-bar"/>`; }).join('')}</svg>`;
}
const STOPS = [[10, 34, 28], [18, 120, 80], [72, 244, 158], [62, 230, 255], [155, 123, 255], [255, 199, 90]];
export function heatColor(t) {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i;
  const c = STOPS[i].map((a, k) => Math.round(a + (STOPS[i + 1][k] - a) * f));
  return `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`;
}
export function heatmap(counts, capacity) {
  if (!Array.isArray(counts) || !counts.length) return `<p class="muted">State map unavailable.</p>`;
  const cols = counts.length <= 256 ? 32 : 64, rows = Math.ceil(counts.length / cols), cell = 12, gap = 2;
  const max = Math.max(1, ...counts.filter(Number.isFinite));
  const W = cols * (cell + gap), H = rows * (cell + gap);
  return `<svg class="xp-heat" viewBox="0 0 ${W} ${H}" role="img" aria-label="Live State map: ${counts.length} segments, busiest holds ${max.toLocaleString()} live outputs">${counts.map((v, i) => `<rect x="${(i % cols) * (cell + gap)}" y="${Math.floor(i / cols) * (cell + gap)}" width="${cell}" height="${cell}" rx="2" fill="${v ? heatColor(Math.sqrt(v / max)) : '#0b1511'}"><title>Segment ${i}: ${Number(v).toLocaleString()} live outputs${capacity ? ` of ${Number(capacity).toLocaleString()} slots` : ''}</title></rect>`).join('')}</svg>`;
}

const BAL_RANGES = [['7d', '7 d'], ['30d', '30 d'], ['90d', '90 d'], ['all', 'All']], BAL_SPAN = { '7d': 7, '30d': 30, '90d': 90, all: null };
function balanceChart(hist, range = chartRange('balance', BAL_RANGES.map(x => x[0]), 'all')) {
  const last = hist.at(-1)?.[0] ?? 0, days = BAL_SPAN[range], h = days === null ? hist : hist.filter(p => p[0] >= last - days * 86400);
  const use = h.length > 1 ? h : hist.slice(-2);
  return seriesChart({ key: 'balance', label: 'Balance', unit: ' NOID', values: use.map(p => Number(p[1]) / 1e6), times: use.map(p => p[0]), mode: 'line', caption: 'now', ranges: BAL_RANGES, range });
}
const CHAIN_RANGES = [['120', '1 h'], ['720', '6 h'], ['2880', '24 h'], ['8640', '3 d']];
function renderChain(key, p, range) {
  const box = el(key === 'blocktime' ? 'xp-c-interval' : 'xp-c-txs'); if (!box) return;
  const hs = p.map(x => x.h).filter(Number.isFinite), xs = hs.length ? '#' + num(hs[0]) : '', xe = hs.length ? '#' + num(hs.at(-1)) : '';
  const common = { per: 'blocks', mode: 'line', caption: 'latest block', xStart: xs, xEnd: xe, target: 48, ranges: CHAIN_RANGES, range };
  setHTML(box, key === 'blocktime' ? seriesChart({ key, label: 'Block time', unit: ' s', digits: 1, values: p.filter(x => Number.isFinite(x.interval)).map(x => x.interval), ...common })
    : seriesChart({ key, label: 'Transactions per block', digits: 0, zero: true, values: p.map(x => x.txs ?? 0), ...common }));
  attachCharts(box);
}
const MEMO = new Map(), MEMO_NAMES = new Set(['charts', 'exchanges', 'richlist', 'entities', 'labels', 'markets', 'network']);
let lastBackup = null;
const BACKUP_TEXT = r => r.backup === 'saved-copy' ? `Saved copy · ${r.savedAt ? new Date(r.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'recent'}` : `Backup · ${String(r.source || 'public data').replace(/\s*\(backup\)$/i, '')}`;
async function getWithRetry(url) {
  try { return await apiGet(url); }
  catch (e) { if (/Paranoid mode/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1200)); return apiGet(url); }
}
async function xp(name, qs = '') {
  const url = `/api/explorer/${name}${qs ? '?' + qs : ''}`;
  const track = p => p.then(r => { lastBackup = r?.backup ? { text: BACKUP_TEXT(r) } : r?.gateway === 'online' ? null : lastBackup; return r; });
  if (!MEMO_NAMES.has(name)) return track(getWithRetry(url));
  const hit = MEMO.get(url); if (hit && Date.now() - hit.at < 30_000) return hit.p;
  const p = track(getWithRetry(url)); MEMO.set(url, { at: Date.now(), p }); p.catch(() => MEMO.delete(url)); if (MEMO.size > 60) MEMO.delete(MEMO.keys().next().value);
  return p;
}
function prefetchRanges() { for (const [r] of CHAIN_RANGES) if (r !== '720') xp('charts', 'blocks=' + r).catch(() => {}); }
function errBox(e) { return `<div class="xp-empty"><b>Unavailable</b><p class="muted">${esc(e.message)}</p></div>`; }

const USE_CASES = [
  ['arrived', '↙', 'Did my payment arrive?', 'Paste your public address to see received payments and confirmations.'],
  ['final', '✓', 'Is it final yet?', 'Paste a transaction ID. 18 confirmations = final (no reorg can undo it).'],
  ['payouts', '⛏', 'Track mining payouts', 'Paste a payout address to list coinbase rewards it received.'],
  ['latest', '⬡', 'Inspect the latest block', 'Open the newest block: miner, transactions, fees and proof class.'],
  ['health', '◎', 'Is the network healthy?', 'Block times vs the 30 s target, peers, sync and mempool pressure.'],
  ['pending', '◷', 'What is waiting to confirm?', 'Highest-fee transactions in the mempool right now.'],
  ['miners', '⚒', 'Who is mining NOID?', 'Share of the last 1,000 blocks by payout address, straight from block headers.'],
  ['integrity', '⛨', 'Can I trust this data?', 'Independent explorers checked against our node, plus every reorg we have seen.'],
];
export function hashrate(hs) {
  if (!Number.isFinite(hs) || hs <= 0) return '—';
  const u = ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s', 'EH/s']; let i = 0; while (hs >= 1000 && i < u.length - 1) { hs /= 1000; i++; }
  return `${hs.toFixed(hs >= 100 ? 0 : hs >= 10 ? 1 : 2)} ${u[i]}`;
}
const MINER_COLORS = ['#35f0a1', '#3fd2ff', '#9b7bff', '#ff5fd2', '#ffb347', '#f4f06a', '#6affd8', '#ff7a7a'];
export function minerBars(m) {
  if (!m || !m.window || !Array.isArray(m.miners) || !m.miners.length) return '<p class="muted">No blocks indexed yet.</p>';
  const top = m.miners.slice(0, 8), rest = m.miners.slice(8), restBlocks = rest.reduce((a, x) => a + x.blocks, 0);
  const rows = top.map((x, i) => ({ label: link('address', x.address, short(x.address, 8, 4)) + ' ' + labelBadge(cache.labels.get(x.address)) + claimBadge(claimOf(x.address)), blocks: x.blocks, share: x.share, color: MINER_COLORS[i % MINER_COLORS.length] }));
  if (restBlocks) rows.push({ label: `<span class="muted">${num(rest.length)} other address${rest.length === 1 ? '' : 'es'}</span>`, blocks: restBlocks, share: restBlocks / m.window, color: '#5a6b64' });
  let acc = 0; const C = 2 * Math.PI * 42;
  const donut = `<div class="ov-donut"><svg viewBox="0 0 100 100" role="img" aria-label="Share of the last ${num(m.window)} blocks by payout address"><circle class="ring" cx="50" cy="50" r="42"/>${rows.map(x => { const len = Math.max(0, x.share * C - 1.2), seg = `<circle cx="50" cy="50" r="42" stroke="${x.color}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-acc * C + C / 4).toFixed(2)}"/>`; acc += x.share; return seg; }).join('')}</svg>
   <div class="ov-donut-c"><b>${num(m.miners.length)}</b><span>payout addresses</span></div></div>`;
  return `${donut}<ul class="xp-miners">${rows.map(x => `<li><div class="xp-miner-head">${x.label}<b>${(x.share * 100).toFixed(1)}%</b></div><svg viewBox="0 0 100 8" class="xp-minerbar" aria-hidden="true" preserveAspectRatio="none"><rect width="100" height="8" rx="4" class="bg"/><rect width="${Math.max(0.8, x.share * 100).toFixed(2)}" height="8" rx="4" fill="${x.color}"/></svg><small>${num(x.blocks)} of ${num(m.window)} blocks</small></li>`).join('')}</ul>
  <p class="muted">Payout addresses come from verified block headers. A pool usually mines to one address, so a large share can be many miners.${m.miners[0]?.share > 0.4 ? ' <b>One address found over 40% of recent blocks.</b>' : ''}</p>`;
}
export function integrity(c, reorgs) {
  const check = !c ? '<p class="muted">The first independent check runs a few minutes after the node starts.</p>'
    : `<ul class="xp-health">${c.agree.map(x => `<li><span class="xp-dot ok"></span><b>${esc(x)}</b> agrees on block ${link('block', String(c.height), '#' + num(c.height))}</li>`).join('')}${c.disagree.map(x => `<li><span class="xp-dot bad"></span><b>${esc(x)}</b> reports a different block #${num(c.height)}. One side may be on a fork.</li>`).join('')}${c.unreachable.map(x => `<li><span class="xp-dot warn"></span>${esc(x)} did not answer</li>`).join('')}</ul>
      <p class="muted">Checked <span data-ts="${esc(Math.floor(Date.parse(c.checkedAt) / 1000))}">${ago(Math.floor(Date.parse(c.checkedAt) / 1000))}</span> on a final block (18+ confirmations). Agreement from independent operators shows our node follows the same chain as everyone else.</p>`;
  const list = reorgs?.recent || [];
  const log = list.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>When</th><th>From block</th><th>Depth</th></tr></thead><tbody>${list.map(x => `<tr><td data-ts="${esc(Math.floor(x.at / 1000))}">${ago(Math.floor(x.at / 1000))}</td><td>#${num(x.fromHeight)}</td><td>${num(x.depth)} block${x.depth === 1 ? '' : 's'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No reorgs seen since this index started. Short reorgs (1–2 blocks) are normal on proof-of-work chains; that is why we wait 18 confirmations.</p>';
  return `<h3 class="xp-sub">Independent check</h3>${check}<h3 class="xp-sub">Reorg log${reorgs?.total ? ` · ${num(reorgs.total)} total` : ''}</h3>${log}`;
}
function shell(inner) {
  return `<section class="xp" aria-labelledby="xp-title">
  <div class="xp-hero"><div><div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Explorer</div><h1 id="xp-title">NOID Explorer</h1><p class="muted">Live blocks, transactions and balances, with every figure's source shown.</p></div>
   <div class="xp-source" id="xp-source"><span class="xp-pulse" aria-hidden="true"></span><span>Connecting…</span></div></div>
  <form class="xp-search" id="xp-search" role="search" novalidate><label class="visually-hidden" for="xp-q">Search block height, block hash, transaction ID or address</label>
   <input id="xp-q" autocomplete="off" spellcheck="false" placeholder="Block height · block hash · transaction ID · o1… address"/><button class="btn primary" type="submit">Search</button></form>
  <p class="error" id="xp-search-error" role="alert"></p>
  <nav class="xp-tabs" aria-label="Explorer sections">${[['', 'Overview'], ['blocks', 'Blocks'], ['txs', 'Transactions'], ['tokens', 'Tokens'], ['exchanges', 'Exchanges'], ['holders', 'Holders'], ['richlist', 'Rich list']].map(([k, t]) => `<a href="#Explorer${k ? '/' + k : ''}" data-tab="${k}">${t}</a>`).join('')}<a href="#Explorer/mempool" data-tab="mempool">Mempool</a><a href="#Explorer/pools" data-tab="pools">Pools</a></nav>
  <div id="xp-body">${inner}</div></section>`;
}
function dashboardSkeleton() {
  const upd = '<span class="xp-upd"></span>';
  const kpi = (id, label) => `<article class="xp-stat ov-kpi" id="${id}"><div class="ov-kpi-top"><span>${label}</span><i class="ov-live" aria-hidden="true"></i></div><strong>—</strong><small>&nbsp;</small><div class="ov-kpi-chart"></div></article>`;
  return `<div class="ov-hero">${kpi('ov-k-tip', 'BLOCK HEIGHT')}${kpi('ov-k-time', 'BLOCK TIME')}${kpi('ov-k-hash', 'NETWORK HASHRATE')}${kpi('ov-k-pool', 'MEMPOOL')}</div>
  <div class="ov-strip"><div class="xp-stats ov-mini" id="xp-stats">${['Tip height', 'Last block', 'Avg block time', 'Peers', 'Mempool', 'Circulating', 'State fill', 'Block reward'].map(t => `<article class="xp-stat"><span>${t}</span><strong>—</strong><small>&nbsp;</small></article>`).join('')}</div>
  <div class="xp-stats xp-stats-4 ov-mini" id="xp-net">${['Est. hashrate', 'Transactions · 24 h', 'Fees · 24 h', 'Fee floor'].map(t => `<article class="xp-stat"><span>${t.toUpperCase()}</span><strong>—</strong><small>&nbsp;</small></article>`).join('')}</div></div>
  <div class="ov-grid ov-8-4">
   <div class="ov-col">
    <section class="xp-panel"><div class="xp-panel-head"><h2>Live chain</h2><span class="fine-label">NEWEST FIRST · RING = CONFIRMATIONS / 18</span>${upd}</div><div class="xp-chainstream" id="xp-stream"><p class="muted">Loading blocks…</p></div></section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Chain activity</h2>${upd}</div>
     <div class="ov-charts"><div><h3 class="xp-sub">Block time <small>seconds · target 30 s</small></h3><div id="xp-c-interval"></div></div><div><h3 class="xp-sub">Transactions per block</h3><div id="xp-c-txs"></div></div></div></section>
   </div>
   <div class="ov-col">
    <section class="xp-panel" id="xp-health"><div class="xp-panel-head"><h2>Network health</h2>${upd}</div><div id="xp-health-body"><p class="muted">Loading…</p></div></section>
    <section class="xp-panel" id="xp-integrity"><div class="xp-panel-head"><h2>Chain integrity</h2><span class="fine-label">CROSS-CHECKED</span></div><div id="xp-integrity-body"><p class="muted">Loading…</p></div></section>
   </div>
  </div>
  <section class="xp-panel" id="xp-tokens"><div class="xp-panel-head"><h2>Top tokens</h2><a class="fine-label xp-more" href="#Explorer/tokens">ALL TOKENS →</a>${upd}</div><div id="xp-tokens-body"><p class="muted">Loading…</p></div></section>
  <div class="ov-grid ov-8-4">
   <section class="xp-panel"><div class="xp-panel-head"><h2>Latest blocks</h2><a class="fine-label xp-more" href="#Explorer/blocks">ALL BLOCKS →</a></div><div id="xp-blocks"><p class="muted">Loading…</p></div></section>
   <section class="xp-panel"><div class="xp-panel-head"><h2>Latest transactions</h2><a class="fine-label xp-more" href="#Explorer/txs">ALL TRANSACTIONS →</a></div><div id="xp-txs"><p class="muted">Loading…</p></div></section>
   <section class="xp-panel" id="xp-mempool"><div class="xp-panel-head"><h2>Waiting to confirm</h2><span class="fine-label">MEMPOOL · BY FEE RATE</span></div><div id="xp-mempool-body"><p class="muted">Loading…</p></div></section>
  </div>
  <div class="ov-grid ov-6-6">
   <section class="xp-panel" id="xp-miners"><div class="xp-panel-head"><h2>Who is mining</h2><span class="fine-label">LAST 1,000 BLOCKS · BY PAYOUT ADDRESS</span></div><div id="xp-miners-body"><p class="muted">Loading…</p></div></section>
   <section class="xp-panel ov-scroll" id="xp-pools"><div class="xp-panel-head"><h2>Mining pools</h2><span class="fine-label">BALANCES FROM OUR NODE · NAMES MARKED IF NOT PROVEN</span></div><div id="xp-pools-body"><p class="muted">Loading…</p></div></section>
  </div>
  <section class="xp-panel xp-ex-full" id="xp-exchanges"><div class="xp-panel-head"><h2>Exchanges</h2><a class="fine-label xp-more" href="#Explorer/exchanges">FULL HISTORY →</a></div><div id="xp-ex-body"><p class="muted">Loading…</p></div></section>
  <section class="xp-panel" id="xp-rich"><div class="xp-panel-head"><h2>Rich list</h2><span><a class="fine-label xp-more" href="#Explorer/holders">HOLDERS AND MAP →</a> <a class="fine-label xp-more" href="#Explorer/richlist">FULL LIST →</a></span></div><div id="xp-rich-body"><p class="muted">Loading…</p></div></section>
  <div class="ov-grid ov-4-4-4">
   <section class="xp-panel ov-scroll" id="xp-team"><div class="xp-panel-head"><h2>Team &amp; fund wallets</h2><span class="fine-label">FROM CONSENSUS RULES</span></div><div id="xp-team-body"><p class="muted">Loading…</p></div></section>
   <section class="xp-panel ov-scroll" id="xp-new"><div class="xp-panel-head"><h2>Newly identified</h2><span class="fine-label">AUTO-DISCOVERED</span></div><div id="xp-new-body"><p class="muted">Loading…</p></div></section>
   <section class="xp-panel"><div class="xp-panel-head"><h2>Live State map</h2><span class="fine-label">EACH CELL = ONE STATE SEGMENT · BRIGHTER = MORE LIVE OUTPUTS</span></div><div id="xp-heat"><p class="muted">Loading…</p></div><div class="xp-legend" aria-hidden="true"><span>empty</span><i class="xp-scale"></i><span>busiest</span></div></section>
  </div>
  <div class="ov-grid ov-6-6">
   <section class="xp-panel" id="xp-mine"><div class="xp-panel-head"><h2>My addresses</h2><span class="fine-label">SAVED IN THIS BROWSER ONLY</span></div><div id="xp-mine-body"></div></section>
   <section class="xp-panel"><div class="xp-panel-head"><h2>History coverage</h2><span class="fine-label">GAPS FILL AUTOMATICALLY</span></div><div id="xp-coverage"><p class="muted">Loading…</p></div></section>
  </div>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Common questions</h2><span class="fine-label">TAP ONE TO START</span></div><div class="xp-usecases">${USE_CASES.map(([k, i, t, d]) => `<button class="xp-usecase" data-usecase="${k}"><span aria-hidden="true">${i}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div></section>`;
}

function fillHero(s, blocks, charts, net) {
  const set = (id, v, sub, chart) => { const n = el(id); if (!n) return; setHTML(n.querySelector('strong'), v); setHTML(n.querySelector('small'), sub); if (chart !== undefined) setHTML(n.querySelector('.ov-kpi-chart'), chart); };
  const pts = charts?.points || [], ints = pts.map(p => p.interval).filter(Number.isFinite), txs = pts.map(p => p.txs);
  const ts = (blocks || []).map(b => b.timestamp).filter(Number.isFinite), hourAgo = (ts[0] ?? 0) - 3600;
  const lastHour = ts.filter(t => t > hourAgo).length;
  if (s) set('ov-k-tip', num(s.chain?.height ?? null), blocks?.[0] ? `Last block <span data-ts="${esc(blocks[0].timestamp)}">${ago(blocks[0].timestamp)}</span> · ${provenanceBadge('node-verified')}` : provenanceBadge('node-verified'), txs.length > 1 ? sparkLine(txs.slice(-60)) : undefined);
  if (ints.length > 1) { const recent = ints.slice(-30), avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    set('ov-k-time', `${avg.toFixed(1)}<em>s</em>`, `Average of the last ${recent.length} blocks · target 30 s${lastHour ? ` · ${lastHour} blocks this hour` : ''}`, sparkLine(ints.slice(-60))); }
  if (net) { const ms = net.miners?.miners || [], win = net.miners?.window || 0, top = ms.slice(0, 5); let x = 0;
    const bar = win && top.length ? `<svg class="ov-share" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="Top ${top.length} payout addresses found ${(top.reduce((a, m) => a + m.share, 0) * 100).toFixed(0)}% of the last ${num(win)} blocks"><rect class="bg" width="100" height="10" rx="5"/>${top.map((m, i) => { const w = m.share * 100, r = `<rect x="${x.toFixed(2)}" width="${Math.max(0.6, w - 0.6).toFixed(2)}" height="10" fill="${MINER_COLORS[i % MINER_COLORS.length]}"/>`; x += w; return r; }).join('')}</svg><span class="ov-share-l">Top ${top.length} miners · ${(top.reduce((a, m) => a + m.share, 0) * 100).toFixed(0)}% of the last ${num(win)} blocks</span>` : undefined;
    set('ov-k-hash', hashrate(net.hashrate?.estimateHs), net.hashrate ? 'Estimated from difficulty and block times' : 'Needs 10+ recent blocks', bar); }
  if (s?.mempool) { const m = s.mempool, f = m.capacity ? Math.min(1, m.size / m.capacity) : 0;
    set('ov-k-pool', `${num(m.size)}<em>tx</em>`, `${(f * 100).toFixed(1)}% full · fee floor ${noid(String(m.feeFloorMicro ?? ''))} NOID`, `<svg class="ov-meter" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="bg" width="100" height="6" rx="3"/><rect class="fg${f > 0.8 ? ' hot' : ''}" width="${Math.max(1, f * 100).toFixed(1)}" height="6" rx="3"/></svg>`); }
}
function miniLine(vals, target = null) {
  const v = vals.filter(Number.isFinite); if (v.length < 2) return '';
  const max = Math.max(...v, target ?? 0) * 1.1 || 1, min = Math.min(...v, target ?? Infinity) * 0.9, w = 200, h = 44, Y = x => (h - 2 - (x - min) / (max - min || 1) * (h - 4)).toFixed(1);
  const pts = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${Y(x)}`).join(' ');
  return `<svg class="ov-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${target !== null ? `<line class="tgt" x1="0" x2="${w}" y1="${Y(target)}" y2="${Y(target)}"/>` : ''}<polygon points="0,${h} ${pts} ${w},${h}"/><polyline points="${pts}"/></svg>`;
}
function miniBars(vals) {
  const v = vals.map(x => (Number.isFinite(x) ? x : 0)); if (!v.length) return '';
  const max = Math.max(...v, 1), w = 200, h = 44, bw = w / v.length;
  return `<svg class="ov-bars" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${v.map((x, i) => `<rect x="${(i * bw + 0.4).toFixed(1)}" y="${(h - Math.max(1.5, x / max * (h - 2))).toFixed(1)}" width="${Math.max(0.8, bw - 0.8).toFixed(1)}" height="${Math.max(1.5, x / max * (h - 2)).toFixed(1)}"/>`).join('')}</svg>`;
}

function fillStatus(s, blocks) {
  const tip = s.chain?.height ?? null, last = blocks?.[0];
  const avg = (() => { const t = (blocks || []).map(b => b.timestamp).filter(Number.isFinite); return t.length > 2 ? (t[0] - t[t.length - 1]) / (t.length - 1) : null; })();
  const tiles = [
    [num(tip), 'node-verified', 'Live'], [last ? `<span data-ts="${esc(last.timestamp)}" data-lastblock="1">${ago(last.timestamp)}</span>` : '—', null, last ? `Block #${num(last.height)}` : 'No blocks yet'],
    [avg ? `${avg.toFixed(1)} s` : '—', null, `Target ${TARGET_SECONDS} s`], [num(s.peers), null, 'Connected peers'],
    [s.mempool ? `${num(s.mempool.size)}` : '—', null, s.mempool ? `fee floor ${noid(String(s.mempool.feeFloorMicro ?? ''))} NOID` : 'Mempool'],
    [s.chain ? `${noid(s.chain.circulatingMicro, { max: 0 })}` : '—', null, 'Circulating NOID (live State)'],
    [s.state ? `${(s.state.fillPct ?? 0).toFixed(3)}%` : '—', null, s.state ? `${num(s.state.active)} live outputs` : 'State fill'],
    [s.mining ? `${noid(String(s.mining.rewardMicro ?? ''))}` : '—', null, 'NOID per block']];
  setHTML(el('xp-stats'), tiles.map(([v, p, label], i) => `<article class="xp-stat"><span>${['TIP HEIGHT', 'LAST BLOCK', 'AVG BLOCK TIME', 'PEERS', 'MEMPOOL', 'CIRCULATING', 'STATE FILL', 'BLOCK REWARD'][i]}</span><strong>${v}</strong><small>${label}</small></article>`).join(''));
  const synced = s.node?.synced;
  setHTML(el('xp-health-body'), `<ul class="xp-health">
   <li><span class="xp-dot ${s.nodeOnline ? 'ok' : 'bad'}"></span>Node ${s.nodeOnline ? 'online' : 'offline'}${s.node ? ` · ${synced ? 'synced' : esc(s.node.stage || 'syncing')}` : ''}</li>
   <li><span class="xp-dot ${s.peers > 2 ? 'ok' : s.peers > 0 ? 'warn' : 'bad'}"></span>${num(s.peers)} connected peers</li>
   <li><span class="xp-dot ${avg && Math.abs(avg - TARGET_SECONDS) < 12 ? 'ok' : 'warn'}"></span>Average block time ${avg ? avg.toFixed(1) + ' s' : '—'} (target 30 s)</li>
   <li><span class="xp-dot ${s.mempool && s.mempool.capacity && s.mempool.size / s.mempool.capacity > 0.8 ? 'warn' : 'ok'}"></span>Mempool ${num(s.mempool?.size)} / ${num(s.mempool?.capacity)}</li>
   <li><span class="xp-dot ok"></span>Finality: 18 blocks (~9 min) · proof backend ${esc(s.node?.backend || '—')}</li></ul>`);
  const c = s.coverage || {}, total = Math.max(1, c.blocks || 0), pct = v => Math.round((v || 0) / total * 1000) / 10;
  setHTML(el('xp-coverage'), `<div class="xp-cov">
   <div><span>Headers (node-verified)</span><b>${num(c.blocks)} blocks · from #${num(c.lowestHeader)}</b></div><svg viewBox="0 0 100 6" class="xp-covbar" aria-hidden="true"><rect width="100" height="6" rx="3" class="bg"/><rect width="${c.lowestHeader === 0 ? 100 : pct(c.blocks)}" height="6" rx="3" class="node"/></svg>
   <div><span>Block contents</span><b>${num(c.bodiesFromNode)} (${pct(c.bodiesFromNode)}%)</b></div><svg viewBox="0 0 100 6" class="xp-covbar" aria-hidden="true"><rect width="100" height="6" rx="3" class="bg"/><rect width="${pct(c.bodiesFromNode)}" height="6" rx="3" class="node"/></svg>
   <div><span>Filled from community explorers (hash-checked)</span><b>${num(c.bodiesFromExplorer)} (${pct(c.bodiesFromExplorer)}%)</b></div><svg viewBox="0 0 100 6" class="xp-covbar" aria-hidden="true"><rect width="100" height="6" rx="3" class="bg"/><rect width="${pct(c.bodiesFromExplorer)}" height="6" rx="3" class="exp"/></svg>${Object.entries(c.explorerSources || {}).map(([k, v]) => `<div class="xp-cov-src"><span>· ${esc(k)}</span><b>${num(v)}</b></div>`).join('')}
   <div><span>Still being filled</span><b>${num(c.bodiesMissing)}</b></div>
   <p class="muted">Nodes keep full block contents for 42 blocks. This index stores every block it sees, back-fills headers to genesis from the node, and fills older contents from NOID Scan and NOID Explorer only when the block hash matches our node. Contents of the earliest blocks (before about #107,800) were not archived by any explorer we checked; their headers are still verified.</p></div>`);
}
function fillBlocks(tip, blocks) {
  setHTML(el('xp-stream'), (blocks || []).slice(0, 12).map((b, i) => `<a class="xp-block${i === 0 ? ' newest' : ''}${b.finality === 'final' ? ' final' : ''}" href="#Explorer/block/${esc(String(b.height))}" aria-label="Block ${esc(String(b.height))}">
    <span class="xp-block-h">#${num(b.height)}</span>${ring(b.confirmations)}<span class="xp-block-meta"><span data-ts="${esc(b.timestamp)}">${ago(b.timestamp)}</span><span>${b.txCount ?? '—'} tx · ${noid(b.feesMicro)} fee</span></span></a>`).join('') || '<p class="muted">No blocks indexed yet.</p>');
  setHTML(el('xp-blocks'), `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Height</th><th>Age</th><th>Tx</th><th>Miner</th><th>Status</th></tr></thead><tbody>${(blocks || []).slice(0, 10).map(b => `<tr><td>${link('block', String(b.height), '#' + num(b.height))}</td><td data-ts="${esc(b.timestamp)}">${ago(b.timestamp)}</td><td>${b.txCount ?? '—'}</td><td>${b.miner ? link('address', b.miner, short(b.miner, 8, 4)) : '—'}</td><td>${b.finality === 'final' ? '<span class="xp-final">Final</span>' : `<span class="xp-confirming">${b.confirmations}/18</span>`}</td></tr>`).join('')}</tbody></table></div>`);
}
async function loadDashboard() {
  const [st, bl, ch, hm, mp, nw, rl, en, lb, mk] = await Promise.allSettled([xp('status'), xp('blocks', 'limit=24'), xp('charts', 'blocks=240'), xp('statemap'), xp('mempool'), xp('network'), xp('richlist', 'limit=15'), xp('entities'), xp('labels'), xp('markets', 'limit=8&sort=liquidity')]);
  if (ctxNow?.current() !== 'Explorer' || (ctxNow.params || []).length) return;
  if (st.status === 'rejected') { retry.fail(); return offline(st.reason); }
  retry.ok();
  if (!el('xp-net')) setHTML(el('xp-body'), dashboardSkeleton());
  cache.status = st.value; if (bl.status === 'fulfilled') cache.blocks = bl.value.blocks;
  sourceBadge(true, st.value);
  fillStatus(st.value, cache.blocks); fillBlocks(st.value.chain?.height, cache.blocks); fillLatestTxs();
  fillHero(st.value, cache.blocks, ch.status === 'fulfilled' ? ch.value : null, nw.status === 'fulfilled' ? nw.value : null);
  const now = Math.floor(Date.now() / 1000); document.querySelectorAll('#xp-body .xp-upd').forEach(n => { n.dataset.ts = String(now); n.dataset.upd = '1'; n.textContent = 'updated ' + ago(now); });
  if (ch.status === 'fulfilled') {
    setTimeout(prefetchRanges, 1500);
    for (const key of ['blocktime', 'txs']) { const r = chartRange(key, CHAIN_RANGES.map(x => x[0]), '720');
      if (r === '720') renderChain(key, ch.value.points || [], r); else xp('charts', 'blocks=' + r).then(v => renderChain(key, v.points || [], r)).catch(() => {}); }
  }
  if (lb.status === 'fulfilled') { cache.labels = new Map((lb.value.labels || []).map(l => [l.address, l])); setHTML(el('xp-new-body'), labelEvents(lb.value.events)); refreshAgo(); }
  else setHTML(el('xp-new-body'), errBox(lb.reason));
  fillEntities(rl, en);
  setHTML(el('xp-tokens-body'), mk.status === 'fulfilled' ? tokensPanel(mk.value) : errBox(mk.reason)); fillAssetMedia(el('xp-tokens-body'));
  if (nw.status === 'fulfilled') fillNetwork(nw.value); else { setHTML(el('xp-miners-body'), errBox(nw.reason)); setHTML(el('xp-integrity-body'), errBox(nw.reason)); }
  setHTML(el('xp-heat'), hm.status === 'fulfilled' ? heatmap(hm.value.liveCounts, hm.value.bucketCapacity) : errBox(hm.reason));
  setHTML(el('xp-mempool-body'), mp.status === 'fulfilled' ? (mp.value.top?.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Fee</th><th>Rate</th><th>Pages</th></tr></thead><tbody>${mp.value.top.map(t => `<tr><td class="mono">${esc(short(t.txid))}</td><td>${noid(String(t.feeMicro ?? ''))}</td><td>${num(t.feeRate)}</td><td>${num(t.pages)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Mempool is empty. The next block has room.</p>') : errBox(mp.reason));
}
let lastRich = null;
function fillEntities(rl, en) {
  if (rl.status === 'fulfilled') { lastRich = rl.value; setHTML(el('xp-rich-body'), distributionPanel(rl.value.distribution) + richTable(rl.value, { compact: true }) + richSummary(rl.value)); } else setHTML(el('xp-rich-body'), errBox(rl.reason));
  if (en.status === 'fulfilled') {
    const list = en.value.entities || [];
    setHTML(el('xp-ex-body'), exchangeStrip(exchangeTotals(list), en.value.flowsComplete) + '<h3 class="xp-sub">NOID on exchanges · balance history (7 days)</h3><div id="xp-ex-hist" class="xp-ex-hist"><p class="muted">Loading history…</p></div>' + entityCards(list, ['exchange']));
    xp('exchanges', 'range=7d').then(x => { const box = el('xp-ex-hist'); if (!box) return; const sr = x.total?.series || [];
      setHTML(box, sr.length >= 2 ? seriesChart({ key: 'ex-dash', label: 'NOID on exchanges', unit: ' NOID', digits: 0, values: sr.map(p => Number(p[1]) / 1e6), times: sr.map(p => p[0]), caption: 'all exchanges', target: 84 }) + '<p class="muted"><a class="xp-link" href="#Explorer/exchanges">Per-exchange history and longer ranges →</a></p>' : '<p class="muted">History builds from snapshots every 10 minutes.</p>'); attachCharts(box); }).catch(() => { const box = el('xp-ex-hist'); if (box) setHTML(box, '<p class="muted">History unavailable right now.</p>'); });
    setHTML(el('xp-pools-body'), entityCards(list, ['pool']) + '<p class="muted">A pool is named only when its own list of found blocks matches the rewards on chain, or it pays block rewards to many miners. Solo miners are never named.</p>');
    setHTML(el('xp-team-body'), entityCards(list, ['team', 'service', 'burn']));
  } else ['xp-ex-body', 'xp-pools-body', 'xp-team-body'].forEach(id => setHTML(el(id), errBox(en.reason)));
  fillMine();
}
function fillMine() {
  const box = el('xp-mine-body'); if (!box) return;
  const bal = new Map((lastRich?.rows || []).map(r => [r.address, r.balanceMicro]));
  setHTML(box, claimsPanel(bal)); attachClaims(box, () => { fillMine(); if (lastRich) setHTML(el('xp-rich-body'), richTable(lastRich, { compact: true }) + richSummary(lastRich)); });
}
function refreshAgo() { tickAgo(); }
function tickAgo() { const t = Date.now() / 1000; document.querySelectorAll('#xp-body [data-ts]').forEach(n => { const ts = Number(n.dataset.ts); if (n.dataset.upd) { const stale = t - ts > 45; n.classList.toggle('stale', stale); n.textContent = 'updated ' + ago(ts) + (stale ? ' · stale, retrying' : ''); } else if (n.dataset.lastblock) { const slow = t - ts > 180; n.textContent = ago(ts); n.closest('.xp-stat')?.classList.toggle('xp-slow', slow); const sm = n.closest('.xp-stat')?.querySelector('small'); if (sm) sm.dataset.note = slow ? 'No new block for over 3 minutes' : ''; } else n.textContent = ago(ts); }); }
const txKind = t => t.coinbase ? '<span class="xp-tag cb">Block reward</span>' : t.contract ? '<span class="xp-tag ct">Contract</span>' : '<span class="xp-tag">Transfer</span>';
function txTable(txs, { compact = false } = {}) {
  if (!(txs || []).length) return '<p class="muted">No transactions indexed yet.</p>';
  const status = t => t.finality === 'final' ? '<span class="xp-final">Final</span>' : `<span class="xp-confirming">${t.confirmations}/18</span>`;
  if (compact) return `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Block</th><th>Amount (NOID)</th></tr></thead><tbody>${txs.map(t => `<tr><td>${link('tx', t.txid, short(t.txid, 8, 4))} ${txKind(t)}</td><td>${link('block', String(t.height), '#' + num(t.height))}</td><td>${t.outputSumMicro != null ? noid(t.outputSumMicro) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Block</th><th>Type</th><th>Amount (NOID)</th><th>Fee (NOID)</th><th>Status</th></tr></thead><tbody>${txs.map(t => `<tr><td>${link('tx', t.txid, short(t.txid, 10, 6))}</td><td>${link('block', String(t.height), '#' + num(t.height))}</td><td>${txKind(t)}</td><td>${t.outputSumMicro != null ? noid(t.outputSumMicro) : '—'}</td><td>${t.coinbase ? '—' : t.feeMicro != null ? noid(t.feeMicro) : '—'}</td><td>${status(t)}</td></tr>`).join('')}</tbody></table></div>`;
}
async function fillLatestTxs() { const box = el('xp-txs'); if (!box) return; try { const r = await xp('txs', 'limit=10'); setHTML(box, txTable(r.txs, { compact: true })); } catch { setHTML(box, '<p class="muted">Transactions are not available right now.</p>'); } }
const mempoolTable = m => (m.top?.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Fee</th><th>Rate</th><th>Pages</th></tr></thead><tbody>${m.top.map(t => `<tr><td class="mono"><a class="xp-link mono" href="#Explorer/tx/${esc(t.txid)}">${esc(short(t.txid))}</a></td><td>${noid(String(t.feeMicro ?? ''))}</td><td>${num(t.feeRate)}</td><td>${num(t.pages)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Mempool is empty. The next block has room.</p>');
async function showMempool() {
  try {
    const [m, st] = await Promise.all([xp('mempool'), xp('status').catch(() => null)]); sourceBadge(true, st || { nodeOnline: true });
    const mp = st?.mempool;
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Mempool</nav>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Waiting to confirm</h2><span class="fine-label">MEMPOOL · BY FEE RATE${st?.chain?.height ? ' · TIP #' + num(st.chain.height) : ''}</span></div>
     ${mp ? `<div class="xp-stats xp-stats-3"><article class="xp-stat"><span>IN MEMPOOL</span><strong>${num(mp.size)}</strong><small>of ${num(mp.capacity)} capacity</small></article><article class="xp-stat"><span>FEE FLOOR</span><strong>${noid(String(mp.feeFloorMicro ?? ''))}</strong><small>NOID, minimum accepted</small></article><article class="xp-stat"><span>FULLNESS</span><strong>${mp.capacity ? Math.round(100 * mp.size / mp.capacity) + '%' : '—'}</strong><small>Of the mempool</small></article></div>` : ''}
     ${mempoolTable(m)}<div class="action-row"><button class="btn subtle" id="xp-mp-refresh">↻ Refresh</button></div></section>`);
    el('xp-mp-refresh').onclick = () => showMempool();
  } catch (e) { detailError(e); }
}
async function showPools() {
  try {
    const en = await xp('entities'); sourceBadge(true, { nodeOnline: true });
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Pools</nav>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Mining pools</h2><span class="fine-label">BALANCES FROM OUR NODE · NAMES MARKED IF NOT PROVEN</span></div>${entityCards(en.entities || [], ['pool'])}
     <p class="muted">A pool is named only when its own list of found blocks matches the rewards on chain, or it pays block rewards to many miners. Solo miners are never named.</p></section>`);
  } catch (e) { detailError(e); }
}
async function showList(kind, before = null) {
  const isTx = kind === 'txs', name = isTx ? 'Transactions' : 'Blocks';
  try {
    const r = await xp(kind, `limit=${isTx ? 25 : 30}${before ? '&before=' + before : ''}`); sourceBadge(true, { nodeOnline: true });
    const rows = isTx ? r.txs : r.blocks, last = rows?.length ? rows[rows.length - 1].height : null;
    const body = isTx ? txTable(rows) : (rows || []).length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Height</th><th>Age</th><th>Tx</th><th>Fees (NOID)</th><th>Miner</th><th>Status</th></tr></thead><tbody>${rows.map(b => `<tr><td>${link('block', String(b.height), '#' + num(b.height))}</td><td data-ts="${esc(b.timestamp)}">${ago(b.timestamp)}</td><td>${b.txCount ?? '—'}</td><td>${b.feesMicro != null ? noid(b.feesMicro) : '—'}</td><td>${b.miner ? link('address', b.miner, short(b.miner, 8, 4)) : '—'}</td><td>${b.finality === 'final' ? '<span class="xp-final">Final</span>' : `<span class="xp-confirming">${b.confirmations}/18</span>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No blocks indexed yet.</p>';
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › ${name}</nav>
    <section class="xp-panel"><div class="xp-panel-head"><h2>${name}</h2><span class="fine-label">${before ? 'BELOW #' + num(before) : 'NEWEST FIRST'} · TIP #${num(r.tip)}</span></div>${body}
     <div class="action-row">${before ? '<button class="btn subtle" data-list-before="">↑ Newest</button>' : ''}${last > 0 && rows.length ? `<button class="btn subtle" data-list-before="${last}">Older →</button>` : ''}</div></section>`);
    el('xp-body').querySelectorAll('[data-list-before]').forEach(b => b.onclick = () => { showList(kind, b.dataset.listBefore ? Number(b.dataset.listBefore) : null); window.scrollTo({ top: 0 }); });
  } catch (e) { detailError(e); }
}
async function showHolders() {
  try { const r = await xp('holders'); sourceBadge(true, { nodeOnline: true }); if (!el('xp-body')) return;
    setHTML(el('xp-body'), holdersPage(r, prov('node-verified'))); attachHolders(el('xp-body')); }
  catch (e) { if (el('xp-body')) setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Holders</nav><section class="xp-panel"><p class="error">Holder figures need our node right now (${esc(e.message)}).</p><button class="btn subtle" id="xh-retry" type="button">Try again</button></section>`); const b = el('xh-retry'); if (b) b.onclick = showHolders; }
}
async function showRichlist(page = 1) {
  try {
    const per = 100, r = await xp('richlist', `limit=${per}&offset=${(page - 1) * per}`); sourceBadge(true, { nodeOnline: true });
    const pages = Math.max(1, Math.ceil((r.holders || 0) / per));
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Rich list</nav>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Rich list</h2><span class="fine-label">PAGE ${page} OF ${pages} · ${prov('node-verified')}</span></div>${distributionPanel(r.distribution)}${richSummary(r)}${richTable(r)}
     <div class="action-row">${page > 1 ? `<button class="btn subtle" data-rich-page="${page - 1}">← Previous</button>` : ''}${page < pages ? `<button class="btn subtle" data-rich-page="${page + 1}">Next →</button>` : ''}</div></section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>My addresses</h2><span class="fine-label">SAVED IN THIS BROWSER ONLY</span></div><div id="xp-mine-body"></div></section>`);
    lastRich = r; fillMine();
    el('xp-body').querySelectorAll('[data-rich-page]').forEach(b => b.onclick = () => showRichlist(Number(b.dataset.richPage)));
  } catch (e) { detailError(e); }
}
async function showEntity(id) {
  try {
    const e = await xp('entity', 'id=' + encodeURIComponent(id)); sourceBadge(true, { nodeOnline: true });
    const tip = cache.status?.chain?.height ?? (await xp('status').catch(() => null))?.chain?.height ?? null;
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › ${esc(e.entity)}</nav>${entityDetail(e, tip)}`);
    const box = el('xp-entchart');
    if (box && e.history?.length >= 2) { setHTML(box, seriesChart({ key: 'entity-balance', label: `${e.entity} balance`, unit: ' NOID', digits: 0, values: e.history.map(p => Number(p[1]) / 1e6), times: e.history.map(p => p[0]), caption: 'now', target: 120 })); attachCharts(box); }
  } catch (e) { detailError(e); }
}
function fillNetwork(n) {
  const d = n.last24h || {};
  const tiles = [
    [hashrate(n.hashrate?.estimateHs), n.hashrate ? 'Estimated from difficulty and block times' : 'Needs 10+ recent blocks'],
    [d.blocks ? num(d.transactions) : '—', !d.blocks ? 'No blocks in the last 24 h' : d.complete ? `${num(d.blocks)} blocks, all contents held` : `Partial: ${num(d.blocksWithoutContents)} of ${num(d.blocks)} blocks still filling`],
    [d.blocks ? `${noid(d.feesMicro)} NOID` : '—', d.blocks ? (d.complete ? 'Paid by senders in the last 24 h' : 'So far, from blocks with contents') : 'No blocks in the last 24 h'],
    [n.feeFloorMicro === null || n.feeFloorMicro === undefined ? '—' : `${noid(String(n.feeFloorMicro))} NOID`, 'Minimum fee the mempool accepts']];
  setHTML(el('xp-net'), tiles.map(([v, l], i) => `<article class="xp-stat"><span>${['EST. HASHRATE', 'TRANSACTIONS · 24 H', 'FEES · 24 H', 'FEE FLOOR'][i]}</span><strong>${v}</strong><small>${l}</small></article>`).join(''));
  setHTML(el('xp-miners-body'), minerBars(n.miners));
  setHTML(el('xp-integrity-body'), integrity(n.consensus, n.reorgs));
}
function sourceBadge(online, s) {
  const top = el('network-status');
  const b = online && lastBackup;
  if (top) setNodeChip(b ? 'sync' : online ? (s?.nodeOnline ? 'ok' : 'sync') : 'down', b ? 'SYNCING' : online ? (s?.nodeOnline ? 'SYNCED' : 'SYNCING') : offlineWord());
  const n = el('xp-source'); if (!n) return;
  n.dataset.state = b ? 'warn' : online ? (s?.nodeOnline ? 'ok' : 'warn') : 'down';
  setHTML(n, `<span class="xp-pulse" aria-hidden="true"></span><span>${b ? esc(b.text) + ' · our node is restarting' : online ? (s?.nodeOnline ? 'Live · own node' : 'Gateway up · node catching up') : 'Node not connected'}</span>${online && !b ? provenanceBadge('node-verified') : provenanceBadge('explorer-indexed')}`);
}
async function offline(e) {
  sourceBadge(false);
  let net = '';
  try { const r = await apiGet('/api/network'); const n = normalizeNetwork(r.data); net = `<p>NOID Scan reports tip height <b>${n.tipHeight === null ? 'not available' : n.tipHeight.toLocaleString()}</b> ${provenanceBadge('explorer-indexed', r.fetchedAt)}</p>`; } catch {}
  setHTML(el('xp-body'), `<section class="xp-panel xp-offline"><h2>Our node explorer is not connected right now</h2><p class="muted">${esc(e?.message || 'Gateway unavailable')}. Nothing on this page is guessed: while the node is away, use the third-party summary below. History collected so far is kept, and gaps are filled automatically when the node returns.</p>${net}<div class="action-row">${ext('https://parano1d-scan.com/', 'Open NOID Scan', 'btn subtle aslink')}${ext('https://noidexplorer.org/', 'Open NOID Explorer', 'btn subtle aslink')}<button class="btn subtle" data-go="Assets">Check a balance (explorer)</button><button class="btn primary" type="button" id="xp-retry-now">Retry now</button></div><p class="fine-label" id="xp-retry" role="status">${esc(retryLabel(retry.remainingMs()))}</p></section>`);
  const b = el('xp-retry-now'); if (b) b.onclick = () => { b.disabled = true; el('xp-retry').textContent = 'Retrying…'; loadDashboard(); };
}

async function showBlock(id) {
  try {
    const r = await xp('block', 'id=' + encodeURIComponent(id)); const b = r.block; sourceBadge(true, { nodeOnline: true }); const H = Number(b.height); if (!Number.isSafeInteger(H)) throw new Error('Malformed block');
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Block #${num(b.height)}</nav>
    <section class="xp-panel xp-detail"><div class="xp-detail-head">${ring(b.confirmations, 64)}<div><h2>Block #${num(b.height)}</h2><p class="muted">${b.finality === 'final' ? 'Final: 18+ confirmations' : `${b.confirmations} of 18 confirmations`} · <span data-ts="${esc(b.timestamp)}">${ago(b.timestamp)}</span></p></div><div class="xp-nav">${H > 0 ? `<a class="btn subtle aslink" href="#Explorer/block/${H - 1}">← #${num(H - 1)}</a>` : ''}<a class="btn subtle aslink" href="#Explorer/block/${H + 1}">#${num(H + 1)} →</a></div></div>
    <dl class="xp-kv"><dt>Hash</dt><dd class="mono">${esc(b.hash)}</dd><dt>Previous</dt><dd>${b.height > 0 ? link('block', b.prevHash, b.prevHash) : 'Genesis'}</dd><dt>Miner</dt><dd>${b.miner ? link('address', b.miner, b.miner) : '—'}</dd>
     <dt>Time</dt><dd>${Number.isFinite(b.timestamp) ? new Date(b.timestamp * 1000).toLocaleString() : '—'}</dd><dt>Transactions</dt><dd>${b.txCount ?? '—'}</dd><dt>Fees</dt><dd>${noid(b.feesMicro)} NOID</dd><dt>Reward</dt><dd>${noid(String(b.rewardMicro ?? ''))} NOID</dd>
     <dt>Proof class</dt><dd>${esc(b.proofClass || '—')}</dd><dt>Size</dt><dd>${num(b.bytes)} bytes</dd><dt>Live outputs (State)</dt><dd>${num(b.activeSlots)}</dd><dt>State root</dt><dd class="mono">${esc(b.stateRoot || '—')}</dd>
     <dt>Sources</dt><dd>Header ${prov(b.headerProvenance)} · Contents ${prov(b.bodyProvenance)}</dd></dl></section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Transactions</h2></div>${r.transactions.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>#</th><th>Transaction</th><th>Type</th><th>Output</th><th>Fee</th></tr></thead><tbody>${r.transactions.map(t => `<tr><td>${t.position}</td><td>${link('tx', t.txid)}</td><td>${t.coinbase ? '<span class="xp-tag cb">Coinbase</span>' : t.contract ? `<span class="xp-tag ct">Contract ${esc(t.contract)}</span>` : '<span class="xp-tag">Payment</span>'}</td><td>${noid(t.outputSumMicro)}</td><td>${noid(String(t.feeMicro ?? ''))}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${b.bodyProvenance === 'unknown' ? 'Contents for this pruned block are still being filled from the explorer archive.' : 'No transactions.'}</p>`}</section>`);
  } catch (e) { detailError(e); }
}
async function showTx(id) {
  try {
    const r = await xp('tx', 'id=' + id); sourceBadge(true, { nodeOnline: true });
    if (r.pending) return setHTML(el('xp-body'), `<section class="xp-panel"><h2>Pending transaction</h2><p class="muted mono">${esc(id)}</p><p>It is in the mempool and has not been mined yet.</p></section>`);
    const t = r.tx;
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › ${link('block', String(t.height), 'Block #' + num(t.height))} › Transaction</nav>
    <section class="xp-panel xp-detail"><div class="xp-detail-head">${ring(t.confirmations, 64)}<div><h2>${t.coinbase ? 'Coinbase reward' : t.contract ? 'Contract ' + esc(t.contract) : 'Payment'}</h2><p class="muted">${t.finality === 'final' ? 'Final. It cannot be reversed by a reorg.' : `${t.confirmations} of 18 confirmations. Final in about ${Math.max(0, 18 - t.confirmations) * 30 / 60 | 0} min.`}</p></div>${prov(t.provenance)}</div>
    <dl class="xp-kv"><dt>Transaction ID</dt><dd class="mono">${esc(t.txid)}</dd><dt>Block</dt><dd>${link('block', String(t.height), '#' + num(t.height))} · position ${t.position}</dd><dt>From</dt><dd>${t.inputOwner ? link('address', t.inputOwner, t.inputOwner) : t.coinbase ? 'New coins (block reward)' : '—'}</dd>
     <dt>Total in</dt><dd>${noid(t.inputSumMicro)} NOID</dd><dt>Total out</dt><dd>${noid(t.outputSumMicro)} NOID</dd><dt>Fee</dt><dd>${noid(String(t.feeMicro ?? ''))} NOID</dd><dt>Pages</dt><dd>${t.pages ?? '—'}</dd></dl></section>
    <section class="xp-panel" id="xp-proof"><div class="xp-panel-head"><h2>Checked in this browser</h2><button class="mini" id="xp-proof-go" type="button">Check now</button></div><p class="muted" id="xp-proof-out">This page can check the payment itself: the same block headers from our node and the public Parano1d node, their proof of work and links, and the payment inside the block’s transaction root. About 20 small requests.</p></section>
    <div class="xp-grid2"><section class="xp-panel"><div class="xp-panel-head"><h2>Inputs</h2></div>${r.inputs.length ? `<ul class="xp-io">${r.inputs.map(i => `<li><span>Slot ${num(i.slot)}</span><b>${noid(String(i.amountMicro ?? ''))} NOID</b></li>`).join('')}</ul>` : '<p class="muted">No inputs (new coins).</p>'}</section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>Outputs</h2></div><ul class="xp-io">${r.outputs.map(o => `<li><span>${o.owner ? link('address', o.owner, short(o.owner, 12, 6)) : 'Unknown owner'}</span><b>${noid(String(o.amountMicro ?? ''))} NOID</b></li>`).join('')}</ul></section></div>`);
    el('xp-proof-go').onclick = () => proofCheck(t.txid); if (/[?&]check\b/.test(location.hash)) proofCheck(t.txid);
  } catch (e) { detailError(e); }
}
async function proofCheck(txid) {
  const out = el('xp-proof-out'), go = el('xp-proof-go'); if (!out) return;
  if (isParanoid()) { out.textContent = 'Parano1d mode uses our node only, so the second source (the public node) isn\u2019t asked and this check isn\u2019t made.'; return; }
  go.disabled = true; out.className = 'muted'; out.textContent = 'Checking in this browser…'; const t0 = performance.now();
  const rpc = async (src, method, params) => { const r = await fetch('/api/chain-rpc', { redirect: 'error', method: 'POST', cache: 'no-store', credentials: 'omit', headers: { 'content-type': 'application/json', ...(src === 'public' ? { 'x-p1w-source': 'public' } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'paranoid_' + method, params }) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message || 'error'); return j.result; };
  try {
    const { checkPayment } = await import('../core/chain-proof.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
    const r = await checkPayment(txid, { read: rpc, txidsOf: async h => (await xp('block', 'id=' + h)).transactions.map(x => x.txid) });
    const ms = Math.round(performance.now() - t0);
    if (r.ok) { out.className = 'xp-proof-ok'; out.textContent = `Checked in this browser · block ${r.height.toLocaleString('en-US')} with ${r.confirmations} block${r.confirmations === 1 ? '' : 's'} on top. Our node and the public node gave the same headers; their proof of work and links check out; the payment is in the block\u2019s transaction root. (${ms} ms)`; }
    else { out.className = /disagree|proof of work|doesn\u2019t link|doesn't link|doesn.t match its header/.test(r.reason) ? 'xp-proof-bad' : 'muted'; out.textContent = 'Not checked in this browser: ' + r.reason; }
  } catch { out.className = 'muted'; out.textContent = 'Not checked in this browser: the sources could not be reached right now.'; }
  finally { go.disabled = false; }
}
async function showAddress(id, page = 1) {
  try {
    const r = await xp('address', `id=${id}&page=${page}`); sourceBadge(true, { nodeOnline: true });
    if (!cache.status) cache.status = await xp('status').catch(() => null);
    const cb = r.history.filter(h => h.coinbase), cbSum = cb.reduce((s, h) => s + BigInt(h.receivedMicro || '0'), 0n);
    setHTML(el('xp-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Address</nav>
    <section class="xp-panel xp-detail"><div class="xp-detail-head"><div class="xp-addr-icon" aria-hidden="true">◎</div><div><h2>${r.label ? esc(r.label.entity) : 'Address'}</h2><p class="mono xp-break">${esc(r.address)}</p><p class="xp-labels">${labelBadge(r.label)}${claimBadge(claimOf(r.address))}</p></div>
      <div class="xp-nav">${claimOf(r.address) ? `<button class="btn subtle" id="xp-unclaim">Remove from My addresses</button>` : `<button class="btn subtle" id="xp-claim-this">★ Save to My addresses</button>`}</div></div>
     ${(() => { const m = /locked until block ([\d,]{1,12})/i.exec(r.label?.role || ''); return m ? lockBox({ lockedMicro: r.balanceMicro, unlockHeight: Number(m[1].replace(/,/g, '')), tip: cache.status?.chain?.height ?? null }) : ''; })()}
     <div class="xp-stats xp-stats-3"><article class="xp-stat"><span>BALANCE</span><strong><img class="noid-ico" src="/brand/noid-coin-128.png" alt="" width="16" height="16"/>${r.balanceMicro === null ? '—' : noid(r.balanceMicro)} NOID</strong><small>${prov(r.balanceProvenance)} current live State</small></article>
      <article class="xp-stat"><span>LIVE OUTPUTS</span><strong>${num(r.liveOutputs)}</strong><small>Unspent pieces of balance</small></article>
      <article class="xp-stat"><span>INDEXED TRANSACTIONS</span><strong>${num(r.total)}</strong><small>${cb.length ? `${cb.length} mining rewards on this page · ${noid(cbSum.toString())} NOID` : 'Payments seen by the index'}${indexGap()}</small></article></div>
     ${(r.balanceHistory || []).length > 1 ? `<h3 class="xp-sub">Balance history</h3><div id="xp-balchart">${balanceChart(r.balanceHistory)}</div>` : ''}
     <p class="muted">${esc(r.coverageNote)}</p></section>
    <section class="xp-panel" id="xp-holdings"><div class="xp-panel-head"><h2>Holdings</h2><span class="fine-label">TOKENS &amp; NFTS · VERIFIED</span></div><div id="xp-holdings-body"><p class="muted">Loading…</p></div></section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>History</h2><span class="fine-label">PAGE ${r.page} OF ${r.pages}</span></div>${r.history.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Transaction</th><th>Block</th><th>Received</th><th>Sent</th><th>Status</th></tr></thead><tbody>${r.history.map(h => `<tr><td>${link('tx', h.txid)}${h.coinbase ? ' <span class="xp-tag cb">Reward</span>' : ''}</td><td>${link('block', String(h.height), '#' + num(h.height))}</td><td class="xp-in">${h.receivedMicro !== '0' ? '+' + noid(h.receivedMicro) : '—'}</td><td class="xp-out">${h.spentMicro !== '0' ? '−' + noid(h.spentMicro) : '—'}</td><td>${(h.confirmations ?? 0) >= 18 ? '<span class="xp-final">Final</span>' : `<span class="xp-confirming">${h.confirmations}/18</span>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No indexed transactions for this address yet.</p>'}
     <div class="action-row">${r.page > 1 ? `<button class="btn subtle" data-addr-page="${r.page - 1}">← Newer</button>` : ''}${r.page < r.pages ? `<button class="btn subtle" data-addr-page="${r.page + 1}">Older →</button>` : ''}</div></section>`);
    el('xp-body').querySelectorAll('[data-addr-page]').forEach(b => b.onclick = () => showAddress(id, Number(b.dataset.addrPage)));
    fillHoldings(r.address); attachCharts(el('xp-body'));
    const c = el('xp-claim-this'); if (c) c.onclick = () => { try { claim(r.address, ''); } catch {} showAddress(id, page); };
    const u = el('xp-unclaim'); if (u) u.onclick = () => { unclaim(r.address); showAddress(id, page); };
  } catch (e) { detailError(e); }
}
const tstate = { sort: 'liquidity', stage: 'all', q: '' };
async function showTokens() {
  try {
    const qs = new URLSearchParams({ limit: '500', sort: tstate.sort, stage: tstate.stage }); if (tstate.q) qs.set('q', tstate.q.toLowerCase());
    const d = await xp('markets', qs.toString()); sourceBadge(true, { nodeOnline: true });
    if (ctxNow?.current() !== 'Explorer') return;
    setHTML(el('xp-body'), tokensPage(d, { sort: tstate.sort, stageF: tstate.stage, q: tstate.q })); fillAssetMedia(el('xp-body'));
    el('xp-body').querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { tstate.sort = b.dataset.sort; showTokens(); });
    el('xp-body').querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { tstate.stage = b.dataset.stage; showTokens(); });
    const f = el('xp-tq'); let t = null; f.oninput = () => { clearTimeout(t); t = setTimeout(() => { tstate.q = f.value.replace(/[^a-zA-Z0-9 ._-]/g, '').slice(0, 64); showTokens().then(() => { const g = el('xp-tq'); if (g) { g.focus(); g.setSelectionRange(g.value.length, g.value.length); } }); }, 300); };
  } catch (e) { detailError(e); }
}
async function showToken(id, interval = null) {
  try {
    interval = interval || chartRange('price', ['1m', '5m', '15m', '1h', '4h'], null);
    let d = await xp('market', `id=${id}&interval=${interval || '15m'}`); sourceBadge(true, { nodeOnline: true });
    if (!interval) { interval = '15m'; if ((d.candles || []).length < 12) { for (const iv of ['5m', '1m']) { const t = await xp('market', `id=${id}&interval=${iv}`); if ((t.candles || []).length >= 12 || iv === '1m') { d = t; interval = iv; break; } } } }
    if (ctxNow?.current() !== 'Explorer') return;
    setHTML(el('xp-body'), tokenPage(d, interval)); attachCharts(el('xp-body')); fillAssetMedia(el('xp-body')); document.title = tname(d.summary) + ' · NOID Explorer';
    onChartRange(el('xp-body').querySelector('.ch[data-chart="price"]'), 'price', iv => showToken(id, iv));
  } catch (e) { detailError(e); }
}
async function fillHoldings(id) {
  const box = el('xp-holdings-body'); if (!box) return;
  try { const h = await xp('holdings', 'id=' + id); if (el('xp-holdings-body')) { setHTML(el('xp-holdings-body'), holdingsPanel(h)); fillAssetMedia(el('xp-holdings-body')); } }
  catch (e) { if (el('xp-holdings-body')) setHTML(el('xp-holdings-body'), errBox(e)); }
}
function detailError(e) {
  if (/not connected|offline|gateway/i.test(e.message)) return offline(e);
  setHTML(el('xp-body'), `<section class="xp-panel"><nav class="xp-crumbs"><a href="#Explorer">Explorer</a></nav><h2>Not found</h2><p class="muted">${esc(e.message)}</p></section>`);
}

export function classify(q) {
  const v = String(q || '').trim();
  if (/^\d{1,12}$/.test(v)) return ['block', String(Number(v))];
  if (isPublicAddress(v)) return ['address', normalizeAddress(v)];
  if (/^[a-f0-9]{64}$/i.test(v)) return ['hash', v.toLowerCase()];
  return null;
}
async function search(q) {
  const err = el('xp-search-error'); err.textContent = '';
  const c = classify(q);
  if (!c) {
    const name = String(q || '').trim();
    if (/^[a-zA-Z0-9 ._-]{2,32}$/.test(name)) {
      try { const r = await xp('markets', 'limit=20&q=' + encodeURIComponent(name.toLowerCase())); const exact = (r.markets || []).filter(m => (m.label || '').toLowerCase() === name.toLowerCase());
        if (exact.length === 1) { location.hash = `#Explorer/token/${exact[0].assetId}`; return; }
        if ((r.markets || []).length) { tstate.q = name; location.hash = '#Explorer/tokens'; return; } } catch {  }
    }
    err.textContent = 'Enter a block height, a 64-character hash or transaction ID, an o1… address or a token name. Never a private key.'; return;
  }
  if (c[0] !== 'hash') { location.hash = `#Explorer/${c[0]}/${c[1]}`; return; }
  try { const r = await xp('search', 'q=' + c[1]); location.hash = `#Explorer/${r.type === 'block' ? 'block' : 'tx'}/${c[1]}`; }
  catch { try { await xp('market', 'id=' + c[1]); location.hash = `#Explorer/token/${c[1]}`; } catch { location.hash = `#Explorer/tx/${c[1]}`; } }
}
function useCase(k) {
  const q = el('xp-q');
  const hint = { arrived: 'Paste your public o1… address', final: 'Paste a 64-character transaction ID', payouts: 'Paste your mining payout o1… address' }[k];
  if (hint) { q.placeholder = hint; q.value = ''; q.focus(); q.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (k === 'latest') { const h = cache.blocks?.[0]?.height ?? cache.status?.chain?.height; if (Number.isSafeInteger(Number(h))) location.hash = `#Explorer/block/${Number(h)}`; return; }
  if (k === 'pending') { location.hash = '#Explorer/mempool'; return; }
  el({ health: 'xp-health', miners: 'xp-miners', integrity: 'xp-integrity' }[k] || 'xp-health')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function clearTimers() { timers.forEach(clearInterval); timers = []; }
const retry = createBackoff(); let ctxNow = null;

export default {
  title: 'Explorer',
  render: ctx => {
    const [kind] = ctx.params || [];
    if (kind === 'exchanges') return shell(exchangesShell());
    return shell(['block', 'tx', 'address', 'richlist', 'holders', 'entity', 'tokens', 'token', 'blocks', 'txs', 'mempool', 'pools'].includes(kind) ? '<section class="xp-panel"><p class="muted">Loading…</p></section>' : dashboardSkeleton());
  },
  attach(ctx) {
    clearTimers(); ctxNow = ctx;
    const [kind, id] = ctx.params || [];
    el('xp-search').onsubmit = e => { e.preventDefault(); search(el('xp-q').value); };
    el('xp-body').addEventListener('click', e => { const b = e.target.closest('[data-usecase]'); if (b) useCase(b.dataset.usecase); });
    document.querySelectorAll('.xp-tabs a').forEach(a => { const on = a.dataset.tab !== undefined && a.dataset.tab === (kind === 'token' ? 'tokens' : kind || ''); if (on) a.setAttribute('aria-current', 'page');
      if (a.dataset.jump) a.onclick = e => { e.preventDefault(); if ((ctx.params || []).length) { location.hash = '#Explorer'; setTimeout(() => el(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }), 900); } else el(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }); }; });
    if (kind === 'block' && /^(\d{1,12}|[a-f0-9]{64})$/.test(id || '')) showBlock(id);
    else if (kind === 'tx' && isTxid(id)) showTx(id);
    else if (kind === 'address' && isPublicAddress(id || '')) showAddress(normalizeAddress(id));
    else if (kind === 'richlist') showRichlist();
    else if (kind === 'holders') showHolders();
    else if (kind === 'blocks' || kind === 'txs') showList(kind);
    else if (kind === 'mempool') showMempool();
    else if (kind === 'pools') showPools();
    else if (kind === 'entity' && /^[a-z0-9-]{1,48}$/.test(id || '')) showEntity(id);
    else if (kind === 'tokens') showTokens();
    else if (kind === 'exchanges') attachExchanges(ctx);
    else if (kind === 'token' && /^[a-f0-9]{64}$/.test(id || '')) showToken(id);
    else if (kind) detailError(new Error('That link is not a valid block, transaction, address or token.'));
    else {
      if (cache.status && cache.blocks) { sourceBadge(true, cache.status); fillStatus(cache.status, cache.blocks); fillBlocks(null, cache.blocks); }
      loadDashboard();
      timers.push(setInterval(() => { if (ctx.current() !== 'Explorer' || (ctx.params || []).length) return clearTimers(); if (document.visibilityState === 'visible' && retry.due()) loadDashboard(); }, 10000));
    }
    timers.push(setInterval(() => { if (ctx.current() !== 'Explorer') return clearTimers(); tickAgo(); const r = el('xp-retry'); if (r && !el('xp-retry-now')?.disabled) r.textContent = retryLabel(retry.remainingMs()); }, 1000));
  },
};
