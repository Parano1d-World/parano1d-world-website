import { offensive } from '../core/word-filter.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { xShare } from '../core/share-x.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { dragSort } from '../core/drag-sort.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { safeLabel } from '../core/token-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const WINDOWS = [['1d', '24 hours'], ['5d', '5 days'], ['7d', '7 days'], ['14d', '14 days'], ['30d', '30 days'], ['6w', '6 weeks'], ['all', 'All time']];
const TABS = [['overview', 'Overview', 'grid'], ['influencers', 'Influencers', 'user'], ['compare', 'Compare', 'swords'], ['posts', 'Posts', 'posts'], ['analytics', 'Analytics', 'chart']];
const METRICS = [['posts', 'Posts'], ['engagement', 'Engagement'], ['likes', 'Likes'], ['reposts', 'Reposts'], ['replies', 'Replies']];
const RANKS = [['influence', 'Influence'], ['reposts', 'Reposts'], ['likes', 'Likes'], ['posts', 'Posts'], ['replies', 'Replies'], ['engagement', 'Engagement']];
const SECTIONS = [['leaders', 'Top post & top voices'], ['h2h', 'Head to head'], ['topinf', 'Top influencers'], ['activity', 'Social activity vs. price'], ['topposts', 'Top $NOID posts'], ['topics', 'Topics'], ['rising', 'Rising this week']];
const FEEDS = [['top', 'Top posts'], ['latest', 'Latest'], ['project', 'Project'], ['saved', 'Saved']];
const PEOPLE = [['top', 'Top 50'], ['new', 'New voices'], ['all', 'All authors']];
const KEY = 'p1w_social_v2';
const prefs = () => { let v = {}; try { v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
  const ids = SECTIONS.map(x => x[0]), order = Array.isArray(v.order) ? v.order.filter(x => ids.includes(x)) : [];
  return { tab: TABS.some(t => t[0] === v.tab) ? v.tab : 'overview', people: PEOPLE.some(x => x[0] === v.people) ? v.people : 'top', saved: Array.isArray(v.saved) ? v.saved.filter(x => x && idOk(x.id) && handleOk(x.handle)).slice(0, 200) : [],
    window: WINDOWS.some(w => w[0] === v.window) ? v.window : '7d', rank: RANKS.some(s => s[0] === v.rank) ? v.rank : 'influence', metric: METRICS.some(m => m[0] === v.metric) ? v.metric : 'posts', lag: v.lag === 1 ? 1 : 0,
    order: [...new Set([...order, ...ids])], hidden: Array.isArray(v.hidden) ? v.hidden.filter(x => ids.includes(x)) : [], feed: FEEDS.some(f => f[0] === v.feed) ? v.feed : 'top',
    muted: Array.isArray(v.muted) ? v.muted.filter(handleOk).slice(0, 200) : [], alert: v.alert === true, seen: v.seen && typeof v.seen === 'object' ? v.seen : {} }; };
const setPrefs = ch => { try { localStorage.setItem(KEY, JSON.stringify({ ...prefs(), ...ch })); } catch {} };
const n = v => Number(v || 0).toLocaleString('en-US');
const ago = iso => { const s = (Date.now() - Date.parse(iso)) / 1000; return s < 3600 ? `${Math.max(1, Math.round(s / 60))}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d`; };
const initials = s => (String(s || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();
const handleOk = h => /^[A-Za-z0-9_]{1,15}$/.test(h || '');
const idOk = id => /^\d{1,25}$/.test(String(id || ''));
const hue = h => [...String(h)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const avatar = (v, size = 'md') => `<span class="so-av so-av-${size}" data-av="${v.avatar && handleOk(v.handle) ? esc(v.handle) : ''}" data-hue="${hue(v.handle)}"><span>${esc(initials(v.name || v.handle))}</span></span>`;
const ext = 'target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"';
const postUrl = (h, id) => (handleOk(h) && idOk(id) ? `https://x.com/${h}/status/${id}` : null);
const repostUrl = id => (idOk(id) ? `https://x.com/intent/retweet?tweet_id=${id}` : null);
const ICON = {
  x: '<path class="sx-xm" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/>',
  posts: '<path d="M4 5.5h16v10.5H9.5L5 19.5V16H4z"/>',
  likes: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  reposts: '<path d="M7 7h10l-3-3M17 17H7l3 3"/><path d="M17 7v5M7 17v-5"/>',
  replies: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>',
  engagement: '<path d="m13 3-8 11h6l-1 7 8-11h-6z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  userplus: '<circle cx="10" cy="8" r="4"/><path d="M3 20c1.4-3.8 4-5.6 7-5.6 2 0 3.7.6 5 2M18 12v6M15 15h6"/>',
  swords: '<path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M6 18l3-3M18 18l-3-3M5 19l2 2M19 19l-2 2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
  fire: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-5-3-9-2 1-4 3-4 6-1-1-2-2-2-4-2 2-3 4-3 7a6 6 0 0 0 6 6z"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  crown: '<path d="M4 18h16l-2-10-4 4-2-6-2 6-4-4z"/>',
  shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c1.6 0 2.7-1 3.6-2.4M13.4 9.4C14.3 8 15.4 7 17 7h3M17 4l3 3-3 3"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
};
const icon = k => k === 'x' ? `<svg class="sx-ic sx-x" viewBox="0 0 24 24" aria-hidden="true">${ICON.x}</svg>` : `<svg class="sx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;
const scoreOf = v => Number.isFinite(v.influence) ? v.influence : Math.round(v.likes + 2 * v.reposts + 2 * (v.quotes || 0) + 1.5 * v.replies + 3 * v.posts);
const engOf = x => x.likes + x.reposts + x.replies + (x.quotes || 0);
const valOf = (v, k) => (k === 'engagement' ? v.engagement : k === 'influence' ? scoreOf(v) : v[k]);
const reportHref = (h, id) => { const u = postUrl(h, id); return u ? `mailto:support@koajent.com?subject=${encodeURIComponent('Report post ' + id)}&body=${encodeURIComponent(`Post: ${u}\n\nWhat is wrong with it:\n`)}` : null; };

let uid = 0;
function spark(vals, cls, { w = 120, h = 40, area = true } = {}) {
  if (!vals || vals.length < 2) return `<svg class="sx-spark ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><line x1="0" x2="${w}" y1="${h - 3}" y2="${h - 3}" class="sx-flat"/></svg>`;
  const mx = Math.max(...vals), mn = Math.min(...vals), sp = mx - mn || 1, id = 'sg' + (++uid);
  const pts = vals.map((v, i) => [i / (vals.length - 1) * w, 3 + (h - 6) * (1 - (v - mn) / sp)]), d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg class="sx-spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="s1" offset="0"/><stop class="s2" offset="1"/></linearGradient></defs>${area ? `<path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#${id})"/>` : ''}<path class="ln" d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}
function wave() {
  const W = 640, H = 220; let s = `<svg class="sx-wave" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sxw" x1="0" y1="0" x2="1" y2="0"><stop class="w0" offset="0"/><stop class="w1" offset=".55"/><stop class="w2" offset="1"/></linearGradient></defs><g stroke="url(#sxw)">`;
  for (let k = 0; k < 26; k++) { const a = 18 + k * 2.2, ph = k * 0.23, y0 = 70 + k * 3.2; let d = '';
    for (let x = 0; x <= W; x += 8) { const y = y0 + Math.sin(x / 95 + ph) * a * Math.sin(x / W * Math.PI) + Math.cos(x / 41 - ph) * 6; d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1); }
    s += `<path d="${d}" class="${k % 3 ? 'dt' : 'ln'}"/>`; }
  return s + '</g></svg>';
}

const engDaily = d => d.daily.likes.map((x, i) => x + d.daily.reposts[i] + d.daily.replies[i]);
const KPIS = [['posts', 'Total posts', 'edit', 'c-posts'], ['engagement', 'Engagement', 'engagement', 'c-likes'], ['reposts', 'Reposts', 'reposts', 'c-reposts'], ['newvoices', 'New voices', 'userplus', 'c-replies']];
function kpiVals(d, k) {
  const t = d.totals, p = d.previous;
  if (k === 'engagement') return { now: t.likes + t.reposts + t.replies, before: p ? p.likes + p.reposts + p.replies : null, series: engDaily(d) };
  if (k === 'newvoices') return { now: d.newCount || 0, before: d.newPrev ?? null, series: d.newDaily || [] };
  return { now: t[k] || 0, before: p ? p[k] : null, series: d.daily[k] };
}
function kpisHtml(d) {
  return KPIS.map(([k, l, ic, c]) => { const v = kpiVals(d, k), ch = v.before ? (v.now - v.before) / v.before * 100 : null;
    return `<button type="button" class="sx-kpi ${c}" data-kpi="${k}" aria-label="${esc(l)}: ${n(v.now)}. Open details"><div class="sx-kpi-h">${icon(ic)}<span>${l}</span></div><div class="sx-kpi-b"><div><b data-count="${v.now}">0</b>${ch === null ? '' : `<small class="sx-chg ${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '↗' : '↘'} ${Math.abs(ch).toFixed(1)}%</small>`}</div>${spark(v.series.slice(-42), c)}</div></button>`; }).join('');
}
const fmtDay = s => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
function metaLine(d) {
  const SPAN = { '1d': 'Last 24 hours', '5d': 'Last 5 days', '7d': 'Last 7 days', '14d': 'Last 14 days', '30d': 'Last 30 days', '6w': 'Last 6 weeks' }[d.window];
  const a = d.dayList[0], b = d.dayList.at(-1), yr = b.slice(0, 4), since = d.collectingSince ? new Date(d.collectingSince).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  return `${SPAN || `${fmtDay(a)} – ${fmtDay(b)}, ${yr}`}${d.covered === false && since ? ` (collecting since ${since})` : ''} · ${d.tracked} tracked account${d.tracked === 1 ? '' : 's'} · ${d.voices.length} voice${d.voices.length === 1 ? '' : 's'} mentioning ${esc(d.query)}${d.previous ? ` · change vs the ${SPAN ? SPAN.toLowerCase().replace('last', 'previous') : 'previous period'}` : d.previousNote ? ` · ${esc(d.previousNote.toLowerCase())} for a comparison` : ''} · charts by UTC day`;
}
function comboHtml(days, bars, price, metricLabel, events = []) {
  const W = 760, H = 260, L = 54, R = 34, T = 12, B = 26, iw = W - L - R, ih = H - T - B, nD = days.length;
  const bmax = Math.max(1, ...bars), pv = price.filter(x => x != null), pmn = pv.length ? Math.min(...pv) : 0, pmx = pv.length ? Math.max(...pv) : 1, psp = (pmx - pmn) || pmx || 1;
  const x = i => L + (i + 0.5) * iw / nD, bw = Math.max(1.5, iw / nD * 0.56), yb = v => T + ih - v / bmax * ih, yp = v => T + ih - (v - pmn) / psp * ih * 0.92 - ih * 0.04;
  let s = `<svg class="sx-combo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily ${esc(metricLabel.toLowerCase())} with the NOID price"><defs><linearGradient id="sxp" x1="0" y1="0" x2="0" y2="1"><stop class="p1" offset="0"/><stop class="p2" offset="1"/></linearGradient></defs>`;
  for (let k = 0; k <= 4; k++) { const y = T + ih * k / 4; s += `<line class="sxg" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/>`;
    if (pv.length) s += `<text class="sxa" x="${L - 8}" y="${y + 4}" text-anchor="end">$${(pmn + psp * (1 - k / 4) / 0.92 - psp * 0.04 / 0.92).toFixed(pmx < 1 ? 3 : 2)}</text>`;
    s += `<text class="sxa" x="${W - R + 8}" y="${y + 4}">${bmax < 8 ? (bmax * (1 - k / 4)).toFixed(1).replace(/\.0$/, '') : n(Math.round(bmax * (1 - k / 4)))}</text>`; }
  bars.forEach((v, i) => { if (v > 0) s += `<rect class="sxb" x="${(x(i) - bw / 2).toFixed(1)}" y="${yb(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(T + ih - yb(v)).toFixed(1)}" rx="1.5"/>`; });
  const pts = price.map((v, i) => (v == null ? null : [x(i), yp(v)])).filter(Boolean);
  if (pts.length > 1) { const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    s += `<path d="${d} L${pts.at(-1)[0]} ${T + ih} L${pts[0][0]} ${T + ih}Z" fill="url(#sxp)"/><path class="sxl" d="${d}"/><circle class="sxe" cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="4.5"/>`; }
  events.forEach((e, k) => { const xx = x(e.i).toFixed(1); s += `<g class="sxev k-${esc(e.kind)}"><line x1="${xx}" x2="${xx}" y1="${T + 14}" y2="${T + ih}"/><circle cx="${xx}" cy="${T + 7}" r="8"/><text x="${xx}" y="${T + 11}" text-anchor="middle">${k + 1}</text><title>${esc(fmtDay(days[e.i]))}: ${esc(e.text)}</title></g>`; });
  const ticks = nD > 1 ? [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(f * (nD - 1))) : [0];
  [...new Set(ticks)].forEach(i => { s += `<text class="sxa" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(fmtDay(days[i]))}</text>`; });
  return s + `<line class="sxx" x1="0" x2="0" y1="${T}" y2="${T + ih}" visibility="hidden"/></svg><div class="sx-tip" hidden></div>`;
}
function pearson(a, b) {
  const pairs = a.map((v, i) => [v, b[i]]).filter(([u, w]) => Number.isFinite(u) && Number.isFinite(w)); const k = pairs.length; if (k < 5) return { r: null, k };
  const ma = pairs.reduce((s, p) => s + p[0], 0) / k, mb = pairs.reduce((s, p) => s + p[1], 0) / k;
  let num = 0, da = 0, db = 0; for (const [u, w] of pairs) { num += (u - ma) * (w - mb); da += (u - ma) ** 2; db += (w - mb) ** 2; }
  return { r: da && db ? num / Math.sqrt(da * db) : null, k };
}
function corrHtml(metricVals, change, lag, metricLabel) {
  const b = lag ? change.slice(1).concat([NaN]) : change, { r, k } = pearson(metricVals, b);
  const pos = r === null ? 50 : (r + 1) * 50;
  return `<div class="sx-corr-h"><span>Price correlation</span><div class="pf-tabs" role="group" aria-label="Pairing"><button type="button" data-lag="0" class="${lag ? '' : 'on'}">Same day</button><button type="button" data-lag="1" class="${lag ? 'on' : ''}">Next day</button></div></div>
   <b class="sx-r">${r === null ? '—' : (r >= 0 ? '+' : '') + r.toFixed(2)}</b>
   <div class="sx-gauge"><i class="sx-gauge-m" data-pos="${pos.toFixed(1)}"></i></div><div class="sx-gauge-l"><span>−1</span><span>0</span><span>+1</span></div>
   <p class="sx-note">${r === null ? 'Not enough paired days yet.' : `Pearson r between daily ${esc(metricLabel.toLowerCase())} and the ${lag ? 'next' : 'same'} day’s price change (%). ${k} paired days.`} Descriptive only: it doesn’t show cause and predicts nothing.</p>`;
}
const scoreSeries = v => v.series.likes.map((x, i) => Math.round(x + 2 * v.series.reposts[i] + 1.5 * v.series.replies[i] + 3 * v.series.posts[i]));
const seriesOf = (v, m) => (m === 'influence' ? scoreSeries(v) : m === 'engagement' ? v.series.likes.map((x, i) => x + v.series.reposts[i] + v.series.replies[i]) : v.series[m]);
function inflRow(v, d, rank, metric, open) {
  const total = ['engagement', 'influence'].includes(metric) ? 0 : d.totals[metric] || 0, share = ['engagement', 'influence'].includes(metric) ? null : total ? (v[metric] / total * 100) : 0;
  const mx = Math.max(1, ...v.days);
  return `<li class="sx-inf${rank <= 3 ? ' top top' + rank : ''}${open ? ' open' : ''}" data-h="${esc(v.handle)}">
   <button type="button" class="sx-inf-row" aria-expanded="${open}"><span class="sx-rank">${String(rank).padStart(2, '0')}</span>${avatar(v, 'md')}<span class="sx-who"><b>${esc(v.name)}</b><small>@${esc(v.handle)}</small></span>
    ${spark(seriesOf(v, metric), 'c-' + (metric === 'engagement' ? 'likes' : metric === 'influence' ? 'engagement' : metric), { w: 120, h: 34 })}
    <span class="sx-val"><b>${n(valOf(v, metric))}</b><small>${esc(RANKS.find(r => r[0] === metric)[1])}</small></span><span class="sx-chev" aria-hidden="true">▾</span></button>
   ${open ? `<div class="sx-inf-more">
     <div class="sx-chips">${['influence', 'posts', 'likes', 'reposts', 'replies', 'engagement'].map(k => `<span class="c-${k === 'influence' ? 'engagement' : k}">${icon(k === 'influence' ? 'engagement' : k)}<b>${n(valOf(v, k))}</b><small>${esc(RANKS.find(r => r[0] === k)[1])}</small></span>`).join('')}${share !== null ? `<span class="c-share"><b>${share.toFixed(1)}%</b><small>of all ${esc(metric)}</small></span>` : ''}</div>
     <div class="sx-heat-w"><small>Posting days</small><div class="sx-heat">${v.days.map((c, i) => `<i class="h${c === 0 ? 0 : Math.min(4, Math.ceil(c / mx * 4))}" title="${esc(fmtDay(d.days[i] || d.days.at(-1)))}: ${c} post${c === 1 ? '' : 's'}"></i>`).join('')}</div></div>
     <div class="sx-tops">${v.top.map(x => postCard(v, x, true)).join('')}</div>
     <a class="sx-profile" href="https://x.com/${esc(v.handle)}" ${ext}>View profile on X ↗</a></div>` : ''}</li>`;
}
const textHtml = t => esc(t).replace(/\$NOID\b/gi, m => `<b class="sx-cash">${m}</b>`);
const isSaved = id => prefs().saved.some(x => x.id === id);
function postCard(f, x, compact = false) {
  const u = postUrl(f.handle, x.id), rp = repostUrl(x.id), rep = reportHref(f.handle, x.id);
  return `<article class="sx-post${compact ? ' compact' : ''}" data-pid="${esc(x.id)}"><div class="sx-post-h">${avatar(f, 'sm')}<div><b>${esc(f.name)}</b><small>@${esc(f.handle)} · ${esc(fmtDay(x.at.slice(0, 10)))}</small></div>
    ${idOk(x.id) && handleOk(f.handle) ? `<button type="button" class="sx-save${isSaved(x.id) ? ' on' : ''}" data-save="${esc(x.id)}" data-sh="${esc(f.handle)}" aria-pressed="${isSaved(x.id)}" aria-label="${isSaved(x.id) ? 'Remove from saved' : 'Save this post'}">${icon('bookmark')}</button>` : ''}
    <details class="sx-pm"><summary aria-label="More for this post">⋯</summary><div class="sx-pm-l">${rep ? `<a href="${esc(rep)}">Report post</a>` : ''}<button type="button" data-mute="${esc(f.handle)}">Hide @${esc(f.handle)}</button></div></details></div>
   <p class="sx-text">${textHtml(x.text)}</p>
   <div class="sx-post-f"><span title="Replies">${icon('replies')}${n(x.replies)}</span><span title="Reposts">${icon('reposts')}${n(x.reposts)}</span><span title="Likes">${icon('likes')}${n(x.likes)}</span>${x.quotes ? `<span title="Quotes">${icon('posts')}${n(x.quotes)}</span>` : ''}
    <b class="sx-int">${n(engOf(x))} interactions</b></div>
   ${compact ? '' : `<div class="sx-post-a"><button type="button" class="sx-btn" data-copy="${esc(x.id)}">${icon('copy')}Copy excerpt</button>${u ? `<a class="sx-btn" href="${esc(u)}" ${ext}>${icon('x')}Find on X</a>` : ''}${rp ? `<a class="sx-btn" href="${esc(rp)}" ${ext}>${icon('reposts')}Repost</a>` : ''}</div>`}</article>`;
}
function paintClock(d) {
  const off = -new Date().getTimezoneOffset() / 60, shift = Number.isInteger(off) ? off : 0, g = Array.from({ length: 7 }, () => new Array(24).fill(0));
  (d.clock || []).forEach((row, day) => row.forEach((c, h) => { const t = day * 24 + h + shift, w = ((t % 168) + 168) % 168; g[Math.floor(w / 24)][w % 24] += c; }));
  const mx = Math.max(1, ...g.flat()), DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], hh = h => String(h).padStart(2, '0') + ':00';
  let best = [0, 0]; g.forEach((r, i) => r.forEach((c, h) => { if (c > g[best[0]][best[1]]) best = [i, h]; }));
  el('sx-clock-note').textContent = `${shift === 0 && off !== 0 ? 'UTC' : 'Your time'} · hourly totals across ${d.dayList.length} days`;
  const read = (i, h) => `${DAYS[i]} ${hh(h)}–${hh((h + 1) % 24)} · ${n(g[i][h])} post${g[i][h] === 1 ? '' : 's'}`;
  setHTML(el('sx-clock'), `<p class="sx-clock-r" id="sx-clock-r" aria-live="polite">${d.totals.posts ? read(best[0], best[1]) : 'No posts in this window'}</p>
    <div class="sx-clock"><span></span>${Array.from({ length: 24 }, (_, h) => `<span class="sx-cl-h">${h % 4 === 0 ? String(h).padStart(2, '0') : ''}</span>`).join('')}
    ${g.map((r, i) => `<span class="sx-cl-d">${DAYS[i]}</span>${r.map((c, h) => `<button type="button" class="h${c === 0 ? 0 : Math.min(4, Math.ceil(c / mx * 4))}${i === best[0] && h === best[1] && c ? ' on' : ''}" data-c="${i},${h}" aria-label="${read(i, h)}"></button>`).join('')}`).join('')}</div>
    <div class="sx-clock-f"><small>Tap a cell for details</small><small class="sx-leg">Less <i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i> More</small></div>`);
  el('sx-clock').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const [i, h] = b.dataset.c.split(',').map(Number); el('sx-clock').querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); el('sx-clock-r').textContent = read(i, h); });
}
function paintNew(d) {
  const list = d.newVoices || [];
  el('sx-new-note').textContent = `First $NOID mention in these ${d.dayList.length} days`; el('sx-new-n').textContent = n(d.newCount || 0);
  setHTML(el('sx-new'), list.length ? `<ul class="sx-new">${list.slice(0, 6).map(v => { const u = postUrl(v.handle, v.id);
    return `<li>${avatar(v, 'sm')}<span class="sx-who"><b>${esc(v.name)}</b><small>@${esc(v.handle)} · ${n(v.posts)} post${v.posts === 1 ? '' : 's'}</small></span><span class="sx-seen">First seen ${esc(fmtDay(v.firstAt.slice(0, 10)))}</span>${u ? `<a class="sx-btn" href="${esc(u)}" ${ext} aria-label="View ${esc(v.name)}'s first post on X">↗</a>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted">No new accounts in this window.</p>');
}
function paintReach(d) {
  const perDay = d.dayList.length <= 30, r = perDay ? d.dayList.map((x, i) => [x, d.daily.voices?.[i] || 0]) : (d.reach || []), w = 360, h = 150, top = 16, bot = 18, mx = Math.max(1, ...r.map(x => x[1])), bw = r.length ? w / r.length : 0;
  el('sx-reach-n').textContent = n(d.totals.voices || 0);
  const fmt = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  setHTML(el('sx-reach'), r.length ? `<svg class="sx-reach" viewBox="0 0 ${w} ${h}" role="img" aria-label="Distinct accounts mentioning $NOID per week">
    ${r.map(([wk, c], i) => { const bh = Math.max(c ? 3 : 0, (h - top - bot - 10) * c / mx), x = i * bw + bw * 0.08, y = h - bot - bh; return `<rect class="sxr${i === r.length - 1 ? ' now' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.84).toFixed(1)}" height="${bh.toFixed(1)}" rx="4"><title>${perDay ? '' : 'Week of '}${fmt(wk)}: ${c} account${c === 1 ? '' : 's'}</title></rect>${r.length <= 12 ? `<text class="sx-bv" x="${(x + bw * 0.42).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle">${c}</text>` : ''}`; }).join('')}
    <text x="0" y="${h - 3}" class="sx-ax">${fmt(r[0][0])}</text><text x="${w}" y="${h - 3}" class="sx-ax" text-anchor="end">${fmt(r.at(-1)[0])}</text></svg>` : '<p class="muted">No weeks yet.</p>');
}
function h2hHtml(d, a, b) {
  if (!a || !b) return '<p class="muted">Two influencers are needed for a head-to-head.</p>';
  const opts = sel => d.voices.map(v => `<option value="${esc(v.handle)}"${v.handle === sel ? ' selected' : ''}>#${v.rank} ${esc(v.name)}</option>`).join('');
  const side = (v, k) => `<div class="sx-vs-side ${k}"><span class="sx-vs-img so-av" data-av="${v.avatar && handleOk(v.handle) ? esc(v.handle) : ''}" data-hue="${hue(v.handle)}"><span>${esc(initials(v.name || v.handle))}</span></span>
    <div class="sx-vs-who"><span class="sx-vs-pick"><b>${esc(v.name)}</b><span class="sx-vs-chev" aria-hidden="true">▾</span><select data-pick="${k === 'l' ? 'a' : 'b'}" aria-label="${k === 'l' ? 'First' : 'Second'} influencer">${opts(v.handle)}</select></span><small>@${esc(v.handle)} · #${v.rank}</small></div></div>`;
  const row = (k, l) => { const x = valOf(a, k), y = valOf(b, k), m = Math.max(x, y, 1); return `<div class="sx-vr${k === 'engagement' ? ' tot' : ''}"><b class="l">${n(x)}</b><span class="sx-vb l"><i data-w="${(x / m * 100).toFixed(1)}"></i></span><span class="sx-vl">${l}</span><span class="sx-vb r"><i data-w="${(y / m * 100).toFixed(1)}"></i></span><b class="r">${n(y)}</b></div>`; };
  return `<div class="sx-vs">${side(a, 'l')}<span class="sx-vsg" role="img" aria-label="versus"><i></i></span>${side(b, 'r')}</div>
   <div class="sx-vrows">${row('posts', 'Posts')}${row('likes', 'Likes')}${row('reposts', 'Reposts')}${row('replies', 'Replies')}${row('influence', 'Influence')}${row('engagement', 'Engagement')}</div>`;
}
function perPostHtml(a, b) {
  if (!a || !b) return '';
  const pp = v => v.posts ? (v.likes + v.reposts + v.replies) / v.posts : 0;
  return `<div class="sx-pp">${[a, b].map((v, i) => `<div class="${i ? 'r' : 'l'}">${avatar(v, 'md')}<b>${esc(v.name)}</b><strong>${pp(v).toFixed(2)}</strong></div>`).join('')}</div>
   <p class="sx-fine">Average likes, reposts and replies combined for each post in the selected period.</p>`;
}
let data = null, raw = null, prices = null, pair = null, openSet = new Set(), newTokens = null, feedMore = false, peopleMore = false, timer = 0, ctxRef = null;
async function loadPrices() {
  if (prices?.size) return prices;
  const day = t => new Date(+t).toISOString().slice(0, 10), m = new Map();
  try { const r = await apiGet('/api/explorer/usd?range=3m', { timeoutMs: 12000 }), d = r.data || r;
    for (const c of d.candles || []) if (c && +c.c > 0 && Number.isFinite(+c.t)) m.set(day(c.t), +c.c); } catch {}
  if (!m.size) try { const r = await apiGet('/api/explorer/noidusdt?v=candles&range=all&period=1440', { timeoutMs: 12000 }), d = r.data || r;
    for (const c of d.candles || []) if (Array.isArray(c) && +c[4] > 0) m.set(day(c[0]), +c[4]); } catch {}
  prices = m; return prices;
}
async function loadNewTokens() {
  if (newTokens) return newTokens;
  try { const r = await apiGet('/api/explorer/markets?limit=500&sort=new', { timeoutMs: 12000 }), d = r.data || r;
    const list = (d.markets || []).filter(m => m?.firstSeen?.t > 0 && m.label && !offensive(m.label)).map(m => ({ t: +m.firstSeen.t, name: safeLabel(m.label, { max: 24 }) }));
    const per = new Map(); list.forEach(x => { const k = new Date(x.t).toISOString().slice(0, 10); per.set(k, (per.get(k) || 0) + 1); });
    newTokens = list.filter(x => per.get(new Date(x.t).toISOString().slice(0, 10)) <= 3); } catch { newTokens = []; }
  return newTokens;
}
function cleanFeed(d) {
  if (!d || typeof d !== 'object') return d;
  const muted = new Set(prefs().muted.map(h => h.toLowerCase()));
  const okUser = v => v && !offensive(v.handle) && !offensive(v.name) && !muted.has(String(v.handle || '').toLowerCase()), okPost = p => p && !offensive(p.text);
  const out = { ...d };
  if (Array.isArray(d.voices)) out.voices = d.voices.filter(okUser).map(v => ({ ...v, top: Array.isArray(v.top) ? v.top.filter(okPost) : v.top }));
  if (Array.isArray(d.topPosts)) out.topPosts = d.topPosts.filter(p => okUser(p) && okPost(p));
  if (Array.isArray(d.newVoices)) out.newVoices = d.newVoices.filter(okUser);
  if (Array.isArray(d.featured)) out.featured = d.featured.filter(okUser).map(f => ({ ...f, posts: Array.isArray(f.posts) ? f.posts.filter(okPost) : f.posts }));
  if (d.feed && typeof d.feed === 'object') out.feed = Object.fromEntries(Object.entries(d.feed).map(([k, list]) => [k, Array.isArray(list) ? list.filter(p => okUser(p) && okPost(p)) : []]));
  if (Array.isArray(d.topics)) out.topics = d.topics.filter(t => !offensive(t.tag));
  return out;
}
async function load(ctx, quiet = false) {
  const p = prefs(), box = el('sx-body'); if (!box) return; if (!quiet) box.classList.add('loading');
  try { const [r] = await Promise.all([apiGet(`/api/explorer/social?window=${p.window}&sort=reposts`, { timeoutMs: 15000 }), loadPrices(), loadNewTokens()]); raw = r.data || r; }
  catch { if (!quiet && el('sx-views')) setHTML(el('sx-views'), '<p class="error">Social data isn’t available right now. Try again in a minute.</p>'); box.classList.remove('loading'); return; }
  if (ctx.current() !== 'Social' || !el('sx-body')) return;
  prepare(); pair = null; paint(); box.classList.remove('loading'); alertNewPosts();
}
function prepare() {
  const p = prefs(); data = cleanFeed(raw); if (!data) return;
  const by = v => valOf(v, p.rank);
  data.voices = [...data.voices].sort((x, y) => by(y) - by(x) || y.engagement - x.engagement || x.handle.localeCompare(y.handle)).map((v, i) => ({ ...v, rank: i + 1 })); data.sort = p.rank;
}
async function alertNewPosts() {
  const p = prefs(), seen = { ...p.seen }; let changed = false; const first = Object.keys(seen).length === 0;
  for (const f of data?.featured || []) { const top = (f.posts || [])[0]; if (!top || !idOk(top.id)) continue; const was = seen[f.handle];
    if (was !== top.id) { if (p.alert && !first && was && BigInt(top.id) > BigInt(was)) { try { const { alertNow } = await import('../core/watch-alerts.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); alertNow(`New post from @${f.handle}`, String(top.text || '').slice(0, 140), 'social-post', '#Social'); } catch {} }
      seen[f.handle] = top.id; changed = true; } }
  if (changed) setPrefs({ seen });
}
const say = t => { const s = el('sx-status'); if (s) { s.textContent = ''; s.textContent = t; } };
const allPosts = () => { const d = data || {}, m = new Map(); [...(d.feed?.top || []), ...(d.feed?.latest || []), ...(d.topPosts || []), ...(d.featured || []).flatMap(f => f.posts.map(x => ({ ...x, handle: f.handle, name: f.name, avatar: f.avatar }))), ...d.voices?.flatMap(v => v.top.map(x => ({ ...x, handle: v.handle, name: v.name, avatar: v.avatar }))) || [], ...prefs().saved].forEach(x => { if (x && idOk(x.id) && !m.has(x.id)) m.set(x.id, x); }); return m; };

const MEDAL = r => r <= 3 ? `<span class="sx-medal m${r}" aria-label="Rank ${r}">${r}</span>` : `<span class="sx-medal">${r}</span>`;
function voiceRow(v, metric, extra = '') {
  return `<li><button type="button" class="sx-vrow" data-prof="${esc(v.handle)}">${MEDAL(v.rank)}${avatar(v, 'sm')}<span class="sx-who"><b>${esc(v.name)}</b><small>@${esc(v.handle)}</small></span>${extra || spark(seriesOf(v, metric === 'quotes' ? 'posts' : metric), 'c-' + (metric === 'influence' ? 'engagement' : metric === 'engagement' ? 'likes' : metric), { w: 80, h: 26, area: false })}<span class="sx-vv"><b>${n(valOf(v, metric))}</b></span></button></li>`;
}
function topInfHtml(d) {
  const p = prefs(), list = d.voices.slice(0, 5);
  return list.length ? `<ol class="sx-vlist">${list.map(v => voiceRow(v, p.rank)).join('')}</ol><button type="button" class="sx-wide" data-tab-go="influencers">View all ${n(d.voices.length)} influencers</button>` : '<p class="muted">No influencers in this window yet.</p>';
}
function leadersHtml(d) {
  const ranked = [...d.voices].sort((x, y) => scoreOf(y) - scoreOf(x) || y.engagement - x.engagement || x.handle.localeCompare(y.handle)), five = ranked.slice(0, 5);
  const all = ranked.reduce((s, v) => s + scoreOf(v), 0) || 1, tp = (d.topPosts || [])[0], lead = five[0];
  const breakdown = x => `<div class="sx-bd">${[['likes', 'Likes'], ['reposts', 'Reposts'], ['replies', 'Replies'], ['quotes', 'Quotes']].map(([k, l]) => `<span class="c-${k === 'quotes' ? 'posts' : k}">${icon(k === 'quotes' ? 'posts' : k)}<b>${n(x[k] || 0)}</b><small>${l}</small></span>`).join('')}</div>`;
  const post = tp ? (() => { const u = postUrl(tp.handle, tp.id), rep = reportHref(tp.handle, tp.id); return `<article class="sx-hero sx-hero-post"><div class="sx-hero-k">${icon('fire')}Top post · most engagement</div>
      <div class="sx-post-h">${avatar(tp, 'md')}<div><b>${esc(tp.name)}</b><small>@${esc(tp.handle)} · ${esc(fmtDay(tp.at.slice(0, 10)))}</small></div>
       <details class="sx-pm"><summary aria-label="More for this post">⋯</summary><div class="sx-pm-l">${rep ? `<a href="${esc(rep)}">Report post</a>` : ''}<button type="button" data-mute="${esc(tp.handle)}">Hide @${esc(tp.handle)}</button></div></details></div>
      <p class="sx-text sx-hero-t">${textHtml(tp.text)}</p><div class="sx-hero-n"><b data-count="${engOf(tp)}">0</b><small>interactions</small></div>${breakdown(tp)}
      ${u ? `<div class="sx-acts"><a class="sx-btn primary" href="${esc(u)}" ${ext}>View on X ↗</a></div>` : ''}</article>`; })() : '<article class="sx-hero"><p class="muted">No posts mentioning $NOID in this window yet.</p></article>';
  const hero = lead ? `<article class="sx-hero sx-hero-voice"><div class="sx-hero-k">${icon('trophy')}Top influencer · biggest overall reach</div>
      <div class="sx-hv">${avatar(lead, 'xl')}<div><b class="sx-hv-n">${esc(lead.name)}</b><small>@${esc(lead.handle)}</small></div></div>
      <div class="sx-hero-n"><b data-count="${scoreOf(lead)}">0</b><small>influence · ${(scoreOf(lead) / all * 100).toFixed(1)}% of all</small></div>${breakdown(lead)}
      <div class="sx-hv-f"><span>${n(lead.posts)} post${lead.posts === 1 ? '' : 's'} about $NOID</span>${spark(scoreSeries(lead), 'c-engagement', { w: 200, h: 44 })}</div>
      <div class="sx-acts"><button type="button" class="sx-btn" data-prof="${esc(lead.handle)}">Profile</button><a class="sx-btn" href="https://x.com/${esc(lead.handle)}" ${ext}>View on X ↗</a></div></article>` : '<article class="sx-hero"><p class="muted">No influencers in this window yet.</p></article>';
  const cards = five.map((v, i) => `<li><button type="button" class="sx-5 r${i + 1}" data-prof="${esc(v.handle)}"><span class="sx-5-r">${MEDAL(i + 1)}</span>${avatar(v, i === 0 ? 'lg' : 'md')}<b>${esc(v.name)}</b><small>@${esc(v.handle)}</small>
      <span class="sx-5-s"><b>${n(scoreOf(v))}</b><small>influence</small></span><span class="sx-5-bar"><i data-w="${(scoreOf(v) / (scoreOf(five[0]) || 1) * 100).toFixed(1)}"></i></span>
      <span class="sx-5-m">${n(v.likes)} likes · ${n(v.reposts)} reposts · ${n(v.replies)} replies</span></button></li>`).join('');
  return `<div class="sx-lead">${post}${hero}</div>${five.length ? `<ol class="sx-five">${cards}</ol>` : ''}
    <p class="sx-fine">Influence = likes + 2 × reposts + 2 × quotes + 1.5 × replies + 3 for each post about $NOID, over ${d.dayList.length} day${d.dayList.length === 1 ? '' : 's'}. It measures activity, not quality or advice.</p>`;
}
function topPostsHtml(d) {
  const tp = (d.topPosts || []).slice(0, 4); if (!tp.length) return '<p class="muted">No posts mentioning $NOID in this window yet.</p>';
  const [a, ...rest] = tp;
  return `${postCard(a, a, true)}<ul class="sx-mini">${rest.map(x => `<li>${avatar(x, 'xs')}<span class="sx-mini-t">${textHtml(String(x.text).split('\n')[0].slice(0, 90))}</span><b>${n(engOf(x))}</b></li>`).join('')}</ul>`;
}
function feedList(d, which) {
  const q = (el('sx-pq')?.value || '').trim().toLowerCase();
  let list = which === 'project' ? d.featured.flatMap(f => f.posts.map(x => ({ f, x }))).sort((a, b) => Date.parse(b.x.at) - Date.parse(a.x.at))
    : which === 'saved' ? prefs().saved.map(x => ({ f: x, x })).sort((a, b) => Date.parse(b.x.at) - Date.parse(a.x.at))
    : (d.feed?.[which] || (which === 'top' ? d.topPosts : [])).map(x => ({ f: x, x }));
  if (which === 'saved') { const muted = new Set(prefs().muted.map(h => h.toLowerCase())); list = list.filter(({ f, x }) => !muted.has(f.handle.toLowerCase()) && !offensive(x.text)); }
  if (q) list = list.filter(({ f, x }) => String(x.text).toLowerCase().includes(q) || f.handle.toLowerCase().includes(q) || String(f.name).toLowerCase().includes(q));
  return list;
}
const FEED_NOTE = { top: 'Ranked by likes, reposts, replies and quotes.', latest: 'Newest first.', project: 'From the accounts we follow, newest first.', saved: 'Posts you saved on this device, across every range.' };
function feedHtml(d, which) {
  const list = feedList(d, which), shown = feedMore ? list : list.slice(0, 10);
  if (!list.length) return which === 'saved' ? `<div class="sx-empty">${icon('bookmark')}<b>No saved posts yet</b><p>Tap the bookmark on a post to save it here.</p><button type="button" class="sx-btn" data-feed="top">Show top posts</button></div>` : '<p class="muted">No posts here in this range yet.</p>';
  return `<div class="sx-feed">${shown.map(({ f, x }) => postCard(f, x)).join('')}</div>${list.length > 10 ? `<button type="button" class="sx-wide" id="sx-feed-more">${feedMore ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}`;
}
function peopleHtml(d) {
  const p = prefs(), q = (el('sx-iq')?.value || '').trim().toLowerCase(), match = v => !q || v.handle.toLowerCase().includes(q) || String(v.name).toLowerCase().includes(q);
  if (p.people === 'new') { const list = (d.newVoices || []).filter(match); return list.length ? `<div class="sx-th"><span>Account</span><span>First seen</span></div><ol class="sx-vlist plain">${list.map(v => `<li><button type="button" class="sx-vrow" data-prof="${esc(v.handle)}">${avatar(v, 'sm')}<span class="sx-who"><b>${esc(v.name)}</b><small>@${esc(v.handle)}</small></span><span class="sx-vv"><b>${esc(fmtDay(v.firstAt.slice(0, 10)))}</b><small>${n(v.posts)} post${v.posts === 1 ? '' : 's'}</small></span></button></li>`).join('')}</ol>` : '<p class="muted">No new accounts in this range.</p>'; }
  let list = d.voices.filter(match); if (p.people === 'all') list = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name), 'en', { sensitivity: 'base' }));
  const shown = peopleMore || q ? list : list.slice(0, 20);
  return list.length ? `<div class="sx-th"><span>Account</span><span>${esc(RANKS.find(r => r[0] === p.rank)[1])}</span></div><ol class="sx-vlist">${shown.map(v => voiceRow(v, p.rank)).join('')}</ol>${list.length > shown.length || peopleMore ? `<button type="button" class="sx-wide" id="sx-people-more">${peopleMore ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}` : '<p class="muted">No account matches.</p>';
}
function topicsHtml(d) {
  const t = d.topics || []; if (!t.length) return '<p class="muted">No other tags or accounts mentioned with $NOID in this range yet.</p>';
  const mx = Math.max(1, ...t.map(x => x.posts));
  const href = x => x.kind === 'account' ? `https://x.com/${encodeURIComponent(x.tag.slice(1))}` : `https://x.com/search?q=${encodeURIComponent(x.tag)}&f=live`;
  return `<ul class="sx-topics">${t.map(x => { const d1 = x.thisWeek - x.lastWeek, tr = d1 > 0 ? `<span class="sx-tr up">↑ ${d1}</span>` : d1 < 0 ? `<span class="sx-tr down">↓ ${-d1}</span>` : '<span class="sx-tr">=</span>';
    return `<li><a href="${esc(href(x))}" ${ext}><span class="sx-tg k-${esc(x.kind)}">${esc(x.tag)}</span><span class="sx-tb"><i data-w="${(x.posts / mx * 100).toFixed(1)}"></i></span><span class="sx-tn"><b>${n(x.posts)}</b><small>post${x.posts === 1 ? '' : 's'} · ${n(x.voices)} account${x.voices === 1 ? '' : 's'}</small></span>${tr}</a></li>`; }).join('')}</ul>
   <p class="sx-fine">Tags and accounts written in the same posts as $NOID. The arrow compares the last 7 days with the 7 days before.</p>`;
}
function risingHtml(d) {
  const sum = (a, f, t) => a.slice(Math.max(0, f), t).reduce((s, x) => s + x, 0), rows = d.voices.map(v => { const s = scoreSeries(v), L = s.length; return { v, now: sum(s, L - 7, L), before: sum(s, L - 14, L - 7) }; })
    .filter(r => r.now > r.before).sort((a, b) => (b.now - b.before) - (a.now - a.before) || b.now - a.now).slice(0, 5);
  return rows.length ? `<ul class="sx-rise">${rows.map(({ v, now, before }) => `<li><button type="button" class="sx-vrow" data-prof="${esc(v.handle)}">${avatar(v, 'sm')}<span class="sx-who"><b>${esc(v.name)}</b><small>@${esc(v.handle)}</small></span>${spark(scoreSeries(v).slice(-14), 'c-posts', { w: 90, h: 30 })}<span class="sx-rv"><b>+${n(now - before)}</b><small>${n(now)} this week · ${n(before)} before</small></span></button></li>`).join('')}</ul>`
    : '<p class="muted">No account grew its influence this week compared with the week before.</p>';
}
function eventsFor(d, days, bars, price) {
  const ev = [], idx = new Map(days.map((x, i) => [x, i]));
  for (const t of newTokens || []) { const i = idx.get(new Date(t.t).toISOString().slice(0, 10)); if (i !== undefined) ev.push({ i, kind: 'token', text: `New token on the network: ${t.name}` }); }
  price.forEach((v, i) => { if (i && v != null && price[i - 1] != null) { const c = (v - price[i - 1]) / price[i - 1] * 100; if (Math.abs(c) >= 15) ev.push({ i, kind: c > 0 ? 'up' : 'down', text: `NOID price ${c > 0 ? '+' : ''}${c.toFixed(1)}% on the day` }); } });
  const mx = Math.max(0, ...bars); if (mx > 0 && days.length > 2) { const i = bars.indexOf(mx); ev.push({ i, kind: 'peak', text: `Busiest day in this view: ${n(mx)}` }); }
  return ev.sort((a, b) => a.i - b.i).slice(0, 12);
}
function paintCombo(boxId, withExtras) {
  const d = data, p = prefs(), m = METRICS.find(x => x[0] === p.metric), days = d.dayList.slice(-Math.min(d.dayList.length, 120)), off = d.dayList.length - days.length;
  const bars = (m[0] === 'engagement' ? engDaily(d) : d.daily[m[0]]).slice(off), price = days.map(day => prices?.get(day) ?? null), events = withExtras ? eventsFor(d, days, bars, price) : [];
  const box = el(boxId); if (!box) return;
  box.className = 'sx-combo-w c-' + m[0]; setHTML(box, `<div class="sx-legend"><span class="lp">$NOID price · USD</span><span class="lb c-${m[0]}">${m[1]}</span>${events.length ? '<span class="le">Events</span>' : ''}</div>${comboHtml(days, bars, price, m[1], events)}`);
  if (withExtras) {
    setHTML(el('sx-events'), events.length ? `<ol class="sx-events">${events.map(e => `<li class="k-${esc(e.kind)}"><b>${esc(fmtDay(days[e.i]))}</b><span>${esc(e.text)}</span></li>`).join('')}</ol>` : '');
    const change = price.map((v, i) => (i && v != null && price[i - 1] != null ? (v - price[i - 1]) / price[i - 1] * 100 : NaN));
    setHTML(el('sx-corr'), corrHtml(bars.map(Number), change, p.lag, m[1]));
    document.querySelectorAll('[data-lag]').forEach(b => b.onclick = () => { setPrefs({ lag: +b.dataset.lag }); paintCombo('sx-combo', true); touch(); });
  }
  const svg = box.querySelector('svg'), tip = box.querySelector('.sx-tip'), cx = svg.querySelector('.sxx'), vb = svg.viewBox.baseVal;
  const show = ev => { const r = svg.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width * vb.width, L = 54, iw = vb.width - 54 - 34, i = Math.max(0, Math.min(days.length - 1, Math.floor((fx - L) / iw * days.length)));
    const xx = L + (i + 0.5) * iw / days.length; cx.setAttribute('x1', xx); cx.setAttribute('x2', xx); cx.setAttribute('visibility', 'visible'); tip.hidden = false;
    const evs = events.filter(e => e.i === i).map(e => `<span>• ${esc(e.text)}</span>`).join('');
    setHTML(tip, `<b>${esc(fmtDay(days[i]))} · ${n(bars[i])} ${esc(m[1].toLowerCase())}</b><span>${price[i] == null ? 'no price' : '$' + price[i].toFixed(4)}</span>${evs}`);
    tip.style.left = Math.min(82, Math.max(18, xx / vb.width * 100)) + '%'; };
  svg.onpointermove = show; svg.onpointerdown = show; svg.onpointerleave = () => { tip.hidden = true; cx.setAttribute('visibility', 'hidden'); };
}
function paint() {
  const d = data, p = prefs(); if (!d || !el('sx-body')) return;
  el('sx-sample').hidden = !d.sample; el('sx-demo').hidden = !d.sample;
  el('sx-range').value = p.window;
  { const s = el('sx-since'), since = d.collectingSince && !d.sample ? new Date(d.collectingSince).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;
    if (s) { s.hidden = !since; s.textContent = since ? `Collecting since ${since}` : ''; } }
  { const pz = el('sx-paused'); if (pz) { pz.hidden = !d.paused; pz.textContent = d.paused || ''; } }
  setHTML(el('sx-kpis'), kpisHtml(d)); el('sx-meta').textContent = metaLine(d);
  const WN = { '1d': 'the last 24 hours', '5d': 'the last 5 days', '7d': 'the last 7 days', '14d': 'the last 14 days', '30d': 'the last 30 days', '6w': 'the last 6 weeks', all: 'all time' }[p.window] || 'lately', top3 = [...d.voices].sort((x, y) => scoreOf(y) - scoreOf(x)).slice(0, 3).filter(v => handleOk(v.handle));
  setHTML(el('sx-share'), d.sample ? '' : `${xShare(`$NOID on X in ${WN}: ${n(d.totals.posts)} posts, ${n(d.totals.likes)} likes, ${n(d.totals.reposts)} reposts. Social Pulse on Parano1d World.`, '#Social', 'Share these trends')}
    ${top3.length ? xShare(`Top $NOID voices on X in ${WN}: ${top3.map((v, i) => `${i + 1}. @${v.handle}`).join(' ')}. Ranked on Parano1d World.`, '#Social', 'Share top influencers') : ''}`);
  showTab(p.tab, false); layout();
  setHTML(el('sx-leaders'), leadersHtml(d));
  const by = h => d.voices.find(v => v.handle === h); if (!pair || !by(pair[0]) || !by(pair[1])) pair = d.voices.length > 1 ? [d.voices[0].handle, d.voices[1].handle] : null;
  const a = pair && by(pair[0]), b = pair && by(pair[1]);
  ['sx-h2h', 'sx-h2h-c'].forEach(id => { if (el(id)) setHTML(el(id), h2hHtml(d, a, b)); });
  setHTML(el('sx-pp'), perPostHtml(a, b));
  document.querySelectorAll('[data-rk]').forEach(s => { s.value = p.rank; });
  ['sx-topinf', 'sx-topinf-c'].forEach(id => { if (el(id)) setHTML(el(id), topInfHtml(d)); });
  document.querySelectorAll('[data-mt]').forEach(s => { s.value = p.metric; });
  paintCombo('sx-combo-o', false);
  setHTML(el('sx-topposts'), topPostsHtml(d));
  setHTML(el('sx-topics'), topicsHtml(d)); setHTML(el('sx-rising'), risingHtml(d));
  document.querySelectorAll('[data-people]').forEach(x => { x.classList.toggle('on', x.dataset.people === p.people); x.setAttribute('aria-pressed', String(x.dataset.people === p.people)); });
  const nv = el('sx-people-new'); if (nv) nv.textContent = `New voices · ${n(d.newCount || 0)}`;
  setHTML(el('sx-people'), peopleHtml(d)); if (el('sx-people-more')) el('sx-people-more').onclick = () => { peopleMore = !peopleMore; paint(); };
  document.querySelectorAll('[data-feed]').forEach(x => { x.classList.toggle('on', x.dataset.feed === p.feed); x.setAttribute('aria-pressed', String(x.dataset.feed === p.feed)); });
  el('sx-feed-note').textContent = FEED_NOTE[p.feed]; setHTML(el('sx-feed'), feedHtml(d, p.feed)); if (el('sx-feed-more')) el('sx-feed-more').onclick = () => { feedMore = !feedMore; paint(); };
  el('sx-alert').checked = p.alert;
  paintCombo('sx-combo', true); paintClock(d); paintNew(d); paintReach(d);
  el('sx-source').textContent = `${d.dataSource}${d.updatedAt ? ' · updated ' + new Date(d.updatedAt).toLocaleString() : ''}`;
  wireDynamic(); touch();
}
function wireDynamic() {
  const d = data;
  document.querySelectorAll('[data-pick]').forEach(s => s.onchange = () => { const i = s.dataset.pick === 'a' ? 0 : 1, o = pair[1 - i]; pair[i] = s.value; if (pair[0] === pair[1]) pair[1 - i] = d.voices.find(v => v.handle !== s.value)?.handle || o; paint(); });
  document.querySelectorAll('[data-mute]').forEach(b => b.onclick = () => mute(b.dataset.mute));
  document.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => profile(b.dataset.prof));
  document.querySelectorAll('[data-tab-go]').forEach(b => b.onclick = () => { showTab(b.dataset.tabGo, true); });
  document.querySelectorAll('[data-save]').forEach(b => b.onclick = () => toggleSave(b.dataset.save));
  document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { const x = allPosts().get(b.dataset.copy); if (!x) return; const u = postUrl(x.handle, x.id);
    try { await navigator.clipboard.writeText(`${x.text}${u ? '\n' + u : ''}`); b.classList.add('done'); say('Copied.'); setTimeout(() => b.classList.remove('done'), 1200); } catch { say('Copying isn’t allowed here.'); } });
  document.querySelectorAll('[data-kpi]').forEach(b => b.onclick = () => kpiSheet(b.dataset.kpi));
  document.querySelectorAll('#sx-views [data-feed]').forEach(b => b.onclick = () => { setPrefs({ feed: b.dataset.feed }); feedMore = false; paint(); });
}
function touch() {
  document.querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
  document.querySelectorAll('.sx-gauge-m').forEach(i => { i.style.left = i.dataset.pos + '%'; });
  document.querySelectorAll('[data-hue]').forEach(s => s.style.setProperty('--h', s.dataset.hue));
  document.querySelectorAll('[data-av]').forEach(s => { const h = s.dataset.av; if (!h || s.dataset.loaded) return; s.dataset.loaded = '1'; const img = new Image(); img.alt = ''; img.decoding = 'async';
    img.onload = () => { s.classList.add('has-img'); s.appendChild(img); }; img.src = '/api/social/avatar?h=' + encodeURIComponent(h); });
  countUp();
}
function toggleSave(id) {
  const p = prefs(); if (p.saved.some(x => x.id === id)) { setPrefs({ saved: p.saved.filter(x => x.id !== id) }); say('Removed from saved.'); }
  else { const x = allPosts().get(id); if (!x) return; setPrefs({ saved: [{ id: x.id, handle: x.handle, name: x.name, avatar: Boolean(x.avatar), text: String(x.text).slice(0, 600), at: x.at, likes: x.likes, reposts: x.reposts, replies: x.replies, quotes: x.quotes || 0 }, ...p.saved].slice(0, 200) }); say('Saved on this device.'); }
  paint();
}
function mute(h) {
  if (!handleOk(h)) return; const p = prefs(); if (!p.muted.includes(h)) setPrefs({ muted: [...p.muted, h] });
  closeModal(); prepare(); paint(); paintMuted(); say(`@${h} is hidden in this browser. Undo it in Customize.`);
}
function profile(h) {
  const d = data, v = d.voices.find(x => x.handle === h) || (d.newVoices || []).find(x => x.handle === h); if (!v) return;
  const full = d.voices.find(x => x.handle === h), mx = full ? Math.max(1, ...full.days) : 1;
  modal(`<div class="sx-sheet"><div class="sx-sheet-h">${avatar(v, 'lg')}<div><b>${esc(v.name)}</b><small>@${esc(v.handle)}</small></div>${full ? `<strong>#${full.rank}</strong>` : ''}</div>
    ${full ? `<p class="sx-sub">Ranked by ${esc(prefs().rank)} · ${esc(fmtDay(d.dayList[0]))} – ${esc(fmtDay(d.dayList.at(-1)))}</p>
    <dl class="sx-dl">${[['Influence', scoreOf(full)], ['Posts', full.posts], ['Likes', full.likes], ['Reposts', full.reposts], ['Replies', full.replies], ['Quotes', full.quotes || 0], ['Engagement', full.engagement]].map(([k, x]) => `<dt>${k}</dt><dd>${n(x)}</dd>`).join('')}</dl>
    <div class="sx-heat-w"><small>Posting days</small><div class="sx-heat">${full.days.map((c, i) => `<i class="h${c === 0 ? 0 : Math.min(4, Math.ceil(c / mx * 4))}" title="${c} post${c === 1 ? '' : 's'}"></i>`).join('')}</div></div>
    ${full.top.length ? `<div class="sx-tops">${full.top.map(x => postCard(full, x, true)).join('')}</div>` : ''}` : `<p class="sx-sub">First mentioned $NOID ${esc(fmtDay(v.firstAt.slice(0, 10)))}.</p>`}
    <div class="sx-sheet-f">${full ? `<button type="button" class="sx-go" id="sx-p-cmp">${icon('swords')}Compare</button>` : ''}<a class="sx-btn" href="https://x.com/${esc(v.handle)}" ${ext}>${icon('x')}View profile</a><button type="button" class="sx-btn" data-mute="${esc(v.handle)}">Hide @${esc(v.handle)}</button></div></div>`, { label: `Influencer profile: ${v.name}` });
  if (el('sx-p-cmp')) el('sx-p-cmp').onclick = () => { const other = d.voices.find(x => x.handle !== h)?.handle; pair = [h, other]; closeModal(); paint(); showTab('compare', true); };
  document.querySelectorAll('.modal [data-mute]').forEach(b => b.onclick = () => mute(b.dataset.mute));
  touch();
}
function kpiSheet(k) {
  const d = data, v = kpiVals(d, k), [, label] = KPIS.find(x => x[0] === k), days = d.dayList;
  const what = { posts: 'All captured posts mentioning $NOID, including repeat authors.', engagement: 'Likes, reposts and replies combined.', reposts: 'Number of times captured posts were reposted.', newvoices: 'Accounts first seen mentioning $NOID within this period.' }[k];
  modal(`<div class="sx-sheet"><div class="sx-sheet-k">${esc(label)}</div><strong class="sx-sheet-n">${n(v.now)}</strong><p class="sx-sub">${esc(what)}</p>
    <p class="sx-sub">${esc(fmtDay(days[0]))} – ${esc(fmtDay(days.at(-1)))}${v.before !== null ? ` · ${n(v.before)} in the previous period` : ''}</p>
    ${k === 'engagement' ? `<dl class="sx-dl">${[['Likes', d.totals.likes], ['Reposts', d.totals.reposts], ['Replies', d.totals.replies]].map(([a, b]) => `<dt>${a}</dt><dd>${n(b)}</dd>`).join('')}</dl>` : ''}
    <dl class="sx-dl days">${days.map((day, i) => [day, v.series[i] || 0]).reverse().slice(0, 60).map(([day, c]) => `<dt>${esc(fmtDay(day))}</dt><dd>${n(c)}</dd>`).join('')}</dl>
    <button type="button" class="sx-go" id="sx-k-go">${k === 'newvoices' ? 'See new voices' : 'Explore analytics'}</button></div>`, { label });
  el('sx-k-go').onclick = () => { closeModal(); if (k === 'newvoices') { setPrefs({ people: 'new' }); paint(); showTab('influencers', true); } else showTab('analytics', true); };
}
function exportCsv() {
  const d = data; if (!d) return; const q = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const rows = [['Day', 'Posts', 'Engagement', 'Likes', 'Reposts', 'Replies', 'Unique accounts', 'New voices', 'NOID close (USD)'].map(q).join(',')];
  d.dayList.forEach((day, i) => rows.push([day, d.daily.posts[i], d.daily.likes[i] + d.daily.reposts[i] + d.daily.replies[i], d.daily.likes[i], d.daily.reposts[i], d.daily.replies[i], d.daily.voices?.[i] ?? '', d.newDaily?.[i] ?? '', prices?.get(day) ?? ''].map(q).join(',')));
  rows.push('', ['Rank', 'Account', 'Name', 'Posts', 'Likes', 'Reposts', 'Replies', 'Quotes', 'Engagement', 'Influence'].map(q).join(','));
  d.voices.forEach(v => rows.push([v.rank, '@' + v.handle, v.name, v.posts, v.likes, v.reposts, v.replies, v.quotes || 0, v.engagement, scoreOf(v)].map(q).join(',')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\r\n')], { type: 'text/csv' })); a.download = `noid-social-pulse-${prefs().window}-${d.dayList.at(-1)}${d.sample ? '-sample' : ''}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); say('Exported.');
}
function showTab(t, scroll) {
  if (!TABS.some(x => x[0] === t)) t = 'overview'; setPrefs({ tab: t });
  document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('[data-view]').forEach(v => { v.hidden = v.dataset.view !== t; });
  const k = el('sx-kpis'), mr = el('sx-metarow'); if (k) k.hidden = !['overview', 'analytics'].includes(t); if (mr) mr.hidden = t !== 'overview';
  el('sx-cu-b').hidden = t !== 'overview'; if (t !== 'overview') { el('sx-cu').hidden = true; el('sx-cu-b').setAttribute('aria-expanded', 'false'); }
  if (scroll) el('sx-tabs')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function layout() {
  const p = prefs(), host = el('sx-secs'); if (!host) return;
  p.order.forEach(id => { const s = host.querySelector(`[data-sec="${id}"]`); if (s) { host.appendChild(s); s.hidden = p.hidden.includes(id); } });
}
function paintCustom() {
  const p = prefs(), box = el('sx-cu-l'); if (!box) return;
  setHTML(box, p.order.map(id => `<li class="sx-cu" data-id="${id}"><button type="button" class="wl-drag" aria-label="Move ${esc(SECTIONS.find(s => s[0] === id)[1])} (drag, or use the arrow keys)">⋮⋮</button><span>${esc(SECTIONS.find(s => s[0] === id)[1])}</span>
    <label class="sx-sw"><input type="checkbox" data-show="${id}"${p.hidden.includes(id) ? '' : ' checked'}/><i aria-hidden="true"></i><span class="sr-only">Show ${esc(SECTIONS.find(s => s[0] === id)[1])}</span></label></li>`).join(''));
  dragSort(box, 'li.sx-cu', ids => { setPrefs({ order: ids }); layout(); });
  box.querySelectorAll('[data-show]').forEach(c => c.onchange = () => { const h = new Set(prefs().hidden); c.checked ? h.delete(c.dataset.show) : h.add(c.dataset.show); setPrefs({ hidden: [...h] }); layout(); });
  paintMuted();
}
function paintMuted() {
  const m = prefs().muted, box = el('sx-cu-m'); if (!box) return;
  setHTML(box, m.length ? `<p class="sx-cu-t">Hidden accounts</p><ul class="sx-muted">${m.map(h => `<li><span>@${esc(h)}</span><button type="button" class="sx-btn" data-unmute="${esc(h)}">Show again</button></li>`).join('')}</ul>` : '');
  box.querySelectorAll('[data-unmute]').forEach(b => b.onclick = () => { setPrefs({ muted: prefs().muted.filter(x => x !== b.dataset.unmute) }); prepare(); paint(); paintMuted(); });
}
function countUp() {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-count]').forEach(b => { if (b.dataset.done === b.dataset.count) return; b.dataset.done = b.dataset.count; const to = +b.dataset.count; if (still || !to) { b.textContent = n(to); return; }
    const t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); b.textContent = n(Math.round(to * e)); if (k < 1 && b.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); });
}
const card = (id, ic, title, body, head = '', sub = '') => `<section class="sx-card" id="sx-s-${id}"><div class="sx-card-h"><div><h2>${icon(ic)}<span>${title}</span></h2>${sub ? `<p class="sx-sub">${sub}</p>` : ''}</div>${head}</div>${body}</section>`;
const rankSel = id => `<select class="sx-sel" data-rk aria-label="Rank by" id="${id}">${RANKS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
const metricSel = () => `<select class="sx-sel" data-mt aria-label="Chart metric">${METRICS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>`;
const h2hHead = `<div class="sx-h-btns"><button type="button" class="sx-btn sx-top2" data-top2>${icon('crown')}Top two</button><button type="button" class="sx-btn sx-ib" data-shuffle aria-label="Shuffle pair">${icon('shuffle')}</button></div>`;

export default {
  title: 'Social',
  render: () => `<div class="sx sx-pulse">
  <header class="sx-head">${wave()}<div class="sx-head-t"><div class="eyebrow sx-eyebrow">$NOID <span>/</span> SOCIAL <span class="sx-demo" id="sx-demo" hidden>● Sample data</span></div>
    <h1>${icon('x')}<span>Social <em>Pulse</em></span><svg class="sx-beat" viewBox="0 0 120 24" aria-hidden="true"><path d="M0 12h38l5-9 7 18 6-14 4 5h60"/></svg></h1><p>The people, posts and topics behind $NOID on X. Community activity only: not advice, and it predicts nothing.</p></div>
   <div class="sx-tools"><label class="sx-range">${icon('calendar')}<select id="sx-range" aria-label="Range">${WINDOWS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><small class="sx-since" id="sx-since" hidden></small><button type="button" class="sx-btn sx-ib" id="sx-export" aria-label="Export this range (CSV)" title="Export (CSV)">${icon('download')}</button></div></header>
  <p class="so-sample sx-paused" id="sx-paused" role="status" hidden></p><p class="so-sample" id="sx-sample" role="note" hidden><b>SAMPLE DATA</b> Live posts start once the X API key is installed on our server. Every number below is made up for the preview.</p>
  <nav class="sx-tabs" id="sx-tabs" role="tablist" aria-label="Social Pulse">${TABS.map(([k, l, ic]) => `<button type="button" role="tab" data-tab="${k}" aria-controls="sx-v-${k}">${icon(ic)}<span>${l}</span></button>`).join('')}<button type="button" class="sx-btn sx-cu-b" id="sx-cu-b" aria-expanded="false" aria-controls="sx-cu">${icon('grid')}Customize</button></nav>
  <div id="sx-body">
   <div class="sx-cu-p" id="sx-cu" hidden><div class="sx-cu-h"><b>Arrange the Overview</b><small>Drag to reorder · switch off what you don't need · kept in this browser</small></div><ol class="sx-cu-l" id="sx-cu-l"></ol><div id="sx-cu-m"></div>
    <div class="sx-cu-f"><button type="button" class="sx-btn" id="sx-cu-reset">Reset layout</button><button type="button" class="sx-btn primary" id="sx-cu-done">Done</button></div></div>
   <div class="sx-kpis" id="sx-kpis"></div><div class="sx-metarow" id="sx-metarow"><p class="sx-meta" id="sx-meta"></p><div class="sx-share" id="sx-share"></div></div>
   <p class="sr-only" id="sx-status" role="status" aria-live="polite"></p>
   <div id="sx-views">
    <div data-view="overview" id="sx-v-overview" role="tabpanel"><div class="sx-secs" id="sx-secs">
     <div class="sx-sec-w" data-sec="leaders"><div id="sx-leaders"></div></div>
     <div class="sx-sec-w" data-sec="h2h">${card('h2h', 'swords', 'Head to head', '<div id="sx-h2h"></div>', h2hHead)}</div>
     <div class="sx-sec-w" data-sec="topinf">${card('topinf', 'trophy', 'Top influencers', '<div id="sx-topinf"></div>', rankSel('sx-rank-o'))}</div>
     <div class="sx-sec-w" data-sec="activity">${card('act-o', 'chart', 'Social activity vs. price', '<div class="sx-combo-w" id="sx-combo-o"></div><button type="button" class="sx-wide" data-tab-go="analytics">Explore analytics</button>', metricSel())}</div>
     <div class="sx-sec-w" data-sec="topposts">${card('tp', 'fire', 'Top $NOID posts', '<div id="sx-topposts"></div>', '<button type="button" class="sx-link" data-tab-go="posts">View all</button>')}</div>
     <div class="sx-sec-w" data-sec="topics">${card('topics', 'posts', 'Topics', '<div id="sx-topics"></div>', '', 'What else people mention alongside $NOID')}</div>
     <div class="sx-sec-w" data-sec="rising">${card('rising', 'pulse', 'Rising this week', '<div id="sx-rising"></div>', '', 'Accounts whose influence grew most against the week before')}</div>
    </div></div>
    <div data-view="influencers" id="sx-v-influencers" role="tabpanel" hidden>${card('people', 'user', 'Influencers', `<div class="pf-tabs sx-seg" role="group" aria-label="Who">${PEOPLE.map(([k, l]) => `<button type="button" data-people="${k}"${k === 'new' ? ' id="sx-people-new"' : ''}>${l}</button>`).join('')}</div>
      <div class="sx-search-r"><label class="sx-search">${icon('search')}<input id="sx-iq" type="search" placeholder="Search influencers" autocomplete="off" spellcheck="false" aria-label="Search influencers"/></label>${rankSel('sx-rank')}</div><div id="sx-people"></div>`)}</div>
    <div data-view="compare" id="sx-v-compare" role="tabpanel" hidden>${card('h2h-c', 'swords', 'Head to head', '<div id="sx-h2h-c"></div>', h2hHead)}
      ${card('pp', 'engagement', 'Engagement per post', '<div id="sx-pp"></div>')}${card('topinf-c', 'trophy', 'Top influencers', '<div id="sx-topinf-c"></div>', rankSel('sx-rank-c'))}</div>
    <div data-view="posts" id="sx-v-posts" role="tabpanel" hidden>${card('posts', 'posts', 'Posts', `<div class="pf-tabs sx-seg" role="group" aria-label="Posts">${FEEDS.map(([k, l]) => `<button type="button" data-feed="${k}">${l}</button>`).join('')}</div>
      <label class="sx-search">${icon('search')}<input id="sx-pq" type="search" placeholder="Search posts" autocomplete="off" spellcheck="false" aria-label="Search posts"/></label><p class="sx-fine" id="sx-feed-note"></p><div id="sx-feed"></div>
      <label class="sx-alert"><input type="checkbox" id="sx-alert"/> Notify me when the project accounts post</label>`)}</div>
    <div data-view="analytics" id="sx-v-analytics" role="tabpanel" hidden>
     <section class="sx-card sx-act"><div class="sx-card-h"><div><h2>${icon('chart')}<span>Social activity vs. price</span></h2><p class="sx-sub">Daily activity about $NOID (posts, engagement, likes, reposts or replies) beside the $NOID closing price, with events.</p></div>${metricSel()}</div>
      <div class="sx-act-b"><div><div class="sx-combo-w" id="sx-combo"></div><div id="sx-events"></div></div><div class="sx-corr" id="sx-corr"></div></div></section>
     <div class="sx-three"><section class="sx-card"><div class="sx-card-h"><div><h2>${icon('clock')}<span>When people post</span></h2><p class="sx-sub" id="sx-clock-note"></p></div></div><div id="sx-clock"></div></section>
      <section class="sx-card"><div class="sx-card-h"><div><h2>${icon('user')}<span>Reach over time</span></h2><p class="sx-sub">Unique accounts mentioning $NOID</p></div><b class="sx-count" id="sx-reach-n"></b></div><div id="sx-reach"></div></section>
      <section class="sx-card"><div class="sx-card-h"><div><h2>${icon('userplus')}<span>New voices</span></h2><p class="sx-sub" id="sx-new-note"></p></div><b class="sx-count" id="sx-new-n"></b></div><div id="sx-new"></div></section></div>
    </div>
   </div>
   <footer class="sx-foot"><span>Parano1d World · $NOID on X</span><details class="sx-about"><summary>About the data</summary><p>Public posts on X that mention $NOID, read by our server through X’s official API every 30 minutes; your browser never contacts X. Totals, rankings and charts count posts mentioning $NOID; the project accounts show all their recent posts. Likes, reposts, replies and quotes are each post’s public numbers at the last check. Influence = likes + 2 × reposts + 2 × quotes + 1.5 × replies + 3 for each post about $NOID. Engagement adds likes, reposts and replies. Events on the chart are facts from our node and the $NOID price. The price is $NOID’s daily close in USD. Correlation is descriptive only: it doesn’t show cause and predicts nothing. Posts with offensive words are not shown. Saved posts and hidden accounts stay in this browser. Use ⋯ on a post to report it or hide its account. To have an account removed, email <a href="mailto:support@koajent.com">support@koajent.com</a>.</p><p class="sx-src" id="sx-source"></p></details></footer>
  </div></div>`,
  attach(ctx) {
    ctxRef = ctx;
    el('sx-range').onchange = e => { setPrefs({ window: e.target.value }); openSet.clear(); feedMore = false; peopleMore = false; load(ctx); };
    el('sx-export').onclick = exportCsv;
    document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab, false);
      b.onkeydown = e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const all = [...document.querySelectorAll('[data-tab]')], i = all.indexOf(b), nx = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; showTab(nx.dataset.tab, false); nx.focus(); }; });
    document.querySelectorAll('[data-rk]').forEach(s => s.onchange = e => { setPrefs({ rank: e.target.value }); prepare(); paint(); });
    document.querySelectorAll('[data-mt]').forEach(s => s.onchange = e => { setPrefs({ metric: e.target.value }); paint(); });
    document.querySelectorAll('[data-people]').forEach(b => b.onclick = () => { setPrefs({ people: b.dataset.people }); peopleMore = false; paint(); });
    document.querySelectorAll('[data-top2]').forEach(b => b.onclick = () => { pair = null; paint(); });
    document.querySelectorAll('[data-shuffle]').forEach(b => b.onclick = () => { const v = data?.voices || []; if (v.length < 2) return; const i = Math.floor(Math.random() * v.length); let j = Math.floor(Math.random() * (v.length - 1)); if (j >= i) j++; pair = [v[i].handle, v[j].handle]; paint(); });
    el('sx-iq').oninput = () => { if (data) { setHTML(el('sx-people'), peopleHtml(data)); wireDynamic(); touch(); } };
    el('sx-pq').oninput = () => { if (data) { setHTML(el('sx-feed'), feedHtml(data, prefs().feed)); wireDynamic(); touch(); } };
    el('sx-alert').onchange = async e => { if (e.target.checked) { try { const N = await import('../core/notify.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); if (!N.notifyOn()) await N.setNotify(true); if (!N.notifyOn()) { e.target.checked = false; say('Notifications are blocked in this browser.'); return; } } catch { e.target.checked = false; return; } } setPrefs({ alert: e.target.checked }); };
    const cu = el('sx-cu'), cb = el('sx-cu-b'), openCu = on => { cu.hidden = !on; cb.setAttribute('aria-expanded', String(on)); if (on) paintCustom(); };
    cb.onclick = () => openCu(cu.hidden); el('sx-cu-done').onclick = () => openCu(false);
    el('sx-cu-reset').onclick = () => { setPrefs({ order: SECTIONS.map(s => s[0]), hidden: [] }); layout(); paintCustom(); };
    { const tb = document.querySelector('.topbar'), pos = tb ? getComputedStyle(tb).position : ''; document.querySelector('.sx')?.style.setProperty('--sx-top', (pos === 'sticky' || pos === 'fixed' ? tb.offsetHeight + 6 : 6) + 'px'); }
    showTab(prefs().tab, false);
    clearInterval(timer); timer = setInterval(() => { if (ctx.current() !== 'Social') { clearInterval(timer); return; } if (!document.hidden) load(ctx, true); }, 5 * 60e3);
    load(ctx);
  },
};
