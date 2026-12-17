import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const n0 = v => Number(v || 0).toLocaleString('en-US');
const noid = micro => { const v = Number(micro || 0) / 1e6; return v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
const pct = (v, d = 2) => (Number.isFinite(v) ? (v < 0.01 && v > 0 ? '<0.01' : v.toFixed(d)) + '%' : '—');
const shortA = a => a.slice(0, 6) + '…' + a.slice(-5);
const day = s => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const KIND = { exchange: ['ex', 'Exchange'], team: ['team', 'Team or fund'], pool: ['pool', 'Mining pool'], service: ['svc', 'Service'], burn: ['svc', 'Service'] };

function change(c, since) {
  if (!c) return `<small>${since ? 'Counting since ' + esc(new Date(since * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : 'Not enough history yet'}</small>`;
  const up = c.holders > 0, dn = c.holders < 0;
  return `<small class="xh-chg ${up ? 'up' : dn ? 'dn' : ''}">${up ? '+' : ''}${n0(c.holders)}${Number.isFinite(c.pct) ? ` (${up ? '+' : ''}${c.pct.toFixed(2)}%)` : ''}</small>`;
}
const stat = (label, value, sub) => `<div class="xp-stat"><span>${label}</span><strong>${value}</strong>${sub || ''}</div>`;

function growthSvg(r) {
  const A = r.addresses?.byDay || [], Hh = r.history || []; if (A.length < 2 && Hh.length < 2) return '<p class="muted">The growth chart fills in as our node reads more days.</p>';
  const W = 1000, H = 320, L = 56, R = 14, T = 16, B = 30, days = [...new Set([...A.map(x => x[0]), ...Hh.map(x => x[0])])].sort(), ix = new Map(days.map((d, i) => [d, i]));
  const mx = Math.max(1, ...A.map(x => x[1]), ...Hh.map(x => x[1])), X = i => L + (days.length > 1 ? i / (days.length - 1) : 0.5) * (W - L - R), Y = v => T + (1 - v / mx) * (H - T - B);
  const path = s => s.map((p, i) => `${i ? 'L' : 'M'}${X(ix.get(p[0])).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `<line class="xh-grid" x1="${L}" x2="${W - R}" y1="${Y(mx * f).toFixed(1)}" y2="${Y(mx * f).toFixed(1)}"/><text class="xh-ax" x="${L - 8}" y="${(Y(mx * f) + 4).toFixed(1)}" text-anchor="end">${n0(Math.round(mx * f))}</text>`).join('');
  const ticks = [0, Math.floor((days.length - 1) / 2), days.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i, k, a) => `<text class="xh-ax" x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="${k === 0 ? 'start' : k === a.length - 1 ? 'end' : 'middle'}">${esc(day(days[i]))}</text>`).join('');
  return `<svg class="xh-growth" viewBox="0 0 ${W} ${H}" role="img" aria-label="Addresses ever used and holders with a balance, by day" data-days="${esc(JSON.stringify(days))}" data-a="${esc(JSON.stringify(A))}" data-h="${esc(JSON.stringify(Hh.map(x => [x[0], x[1]])))}" data-l="${L}" data-r="${R}">
    ${grid}${A.length > 1 ? `<path class="xh-area" d="${path(A)}L${X(ix.get(A.at(-1)[0])).toFixed(1)} ${H - B}L${X(ix.get(A[0][0])).toFixed(1)} ${H - B}Z"/><path class="xh-line a" d="${path(A)}"/>` : ''}
    ${Hh.length > 1 ? `<path class="xh-line h" d="${path(Hh)}"/>` : Hh.length === 1 ? `<circle class="xh-dot h" cx="${X(ix.get(Hh[0][0])).toFixed(1)}" cy="${Y(Hh[0][1]).toFixed(1)}" r="5"/>` : ''}
    <line class="xh-cur" id="xh-cur" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>${ticks}</svg>`;
}

function squarify(items, x, y, w, h) {
  const out = [], total = items.reduce((a, i) => a + i.v, 0); if (!(total > 0) || w <= 0 || h <= 0) return out;
  const scale = w * h / total, rest = items.map(i => ({ ...i, a: i.v * scale })).filter(i => i.a > 0);
  const worst = (row, side) => { const s = row.reduce((a, i) => a + i.a, 0), mx = Math.max(...row.map(i => i.a)), mn = Math.min(...row.map(i => i.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); };
  while (rest.length) {
    const side = Math.min(w, h), row = [rest.shift()];
    while (rest.length && worst([...row, rest[0]], side) <= worst(row, side)) row.push(rest.shift());
    const s = row.reduce((a, i) => a + i.a, 0), thick = s / side; let o = 0;
    for (const i of row) { const len = i.a / thick; out.push(w >= h ? { ...i, x, y: y + o, w: thick, h: len } : { ...i, x: x + o, y, w: len, h: thick }); o += len; }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
  }
  return out;
}
function mapSvg(r, W = 1000, H = 600, cls0 = 'xh-wide') {
  const top = r.map?.top || []; if (!top.length) return '<p class="muted">The map appears once our node has read the balances.</p>';
  const circ = Number(r.circulatingMicro || 0) || Number(r.knownMicro || 0);
  const items = top.map(t => ({ v: Number(t.balanceMicro), t }));
  if (Number(r.map.restMicro) > 0) items.push({ v: Number(r.map.restMicro), rest: true });
  if (Number(r.map.unknownMicro) > 0) items.push({ v: Number(r.map.unknownMicro), unknown: true });
  const tiles = squarify(items.sort((a, b) => b.v - a.v), 0, 0, W, H);
  return `<svg class="xh-map ${cls0}" viewBox="0 0 ${W} ${H}" role="list" aria-label="Distribution map: each tile is one holder, sized by its share of the supply">${tiles.map(q => {
    const share = circ ? q.v / circ * 100 : null, big = q.w > 92 && q.h > 46, mid = q.w > 54 && q.h > 26;
    const cls = q.rest ? 'rest' : q.unknown ? 'unk' : q.t.label ? (KIND[q.t.label.kind]?.[0] || 'svc') : 'top';
    const name = q.rest ? `${n0(r.map.restHolders)} other holders` : q.unknown ? 'Not read yet' : q.t.label ? q.t.label.entity : '#' + q.t.rank;
    const tip = q.rest ? `${n0(r.map.restHolders)} other holders · ${noid(q.v)} NOID · ${pct(share)}` : q.unknown ? `Supply our node has not matched to an address yet · ${noid(q.v)} NOID · ${pct(share)}` : `#${q.t.rank} ${q.t.label ? q.t.label.entity + ' · ' : ''}${shortA(q.t.address)} · ${noid(q.v)} NOID · ${pct(share)}`;
    const inner = `<rect x="${(q.x + 1.5).toFixed(1)}" y="${(q.y + 1.5).toFixed(1)}" width="${Math.max(0, q.w - 3).toFixed(1)}" height="${Math.max(0, q.h - 3).toFixed(1)}" rx="${Math.min(10, q.w / 6, q.h / 6).toFixed(1)}"/>${big ? `<text class="xh-t1" x="${(q.x + 12).toFixed(1)}" y="${(q.y + 26).toFixed(1)}">${esc(name.length > q.w / 9 ? name.slice(0, Math.max(3, Math.floor(q.w / 9) - 1)) + '…' : name)}</text><text class="xh-t2" x="${(q.x + 12).toFixed(1)}" y="${(q.y + 46).toFixed(1)}">${esc(pct(share))}${q.w > 150 ? ' · ' + esc(noid(q.v)) : ''}</text>` : mid ? `<text class="xh-t3" x="${(q.x + q.w / 2).toFixed(1)}" y="${(q.y + q.h / 2 + 4).toFixed(1)}" text-anchor="middle">${esc(pct(share, 1))}</text>` : ''}<title>${esc(tip)}</title>`;
    return q.t ? `<a role="listitem" class="xh-tile ${cls}" href="#Explorer/address/${esc(q.t.address)}" data-tip="${esc(tip)}" aria-label="${esc(tip)}">${inner}</a>` : `<g role="listitem" class="xh-tile ${cls}" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}">${inner}</g>`;
  }).join('')}</svg>`;
}

function brackets(r) {
  const label = b => b.toNoid === null ? `${n0(b.fromNoid)}+` : b.fromNoid === 0 ? `Under ${n0(b.toNoid)}` : `${n0(b.fromNoid)} – ${n0(b.toNoid)}`;
  return `<div class="xp-tablewrap"><table class="xp-table xh-br"><thead><tr><th>Balance (NOID)</th><th class="num">Holders</th><th>Share of holders</th><th class="num">NOID held</th><th>Share of supply</th></tr></thead><tbody>${(r.brackets || []).map(b => `<tr><td><b>${label(b)}</b></td><td class="num">${n0(b.holders)}</td>
    <td><span class="xh-bar"><i data-w="${Math.min(100, b.holdersPct).toFixed(2)}"></i></span><small>${pct(b.holdersPct, 1)}</small></td><td class="num">${noid(b.sumMicro)}</td>
    <td><span class="xh-bar s"><i data-w="${Math.min(100, b.supplyPct ?? 0).toFixed(2)}"></i></span><small>${pct(b.supplyPct, 1)}</small></td></tr>`).join('')}</tbody></table></div>`;
}

export function holdersPage(r, provLabel = '') {
  const a = r.addresses || {}, c = r.concentration || {};
  return `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Holders</nav>
  <div class="xp-stats xh-stats">
    ${stat('HOLDERS', n0(r.holders), '<small>Addresses with a balance now</small>')}
    ${stat('24 HOURS', r.change?.d1 ? (r.change.d1.holders > 0 ? '+' : '') + n0(r.change.d1.holders) : '—', change(r.change?.d1, r.trackedSince))}
    ${stat('7 DAYS', r.change?.d7 ? (r.change.d7.holders > 0 ? '+' : '') + n0(r.change.d7.holders) : '—', change(r.change?.d7, r.trackedSince))}
    ${stat('30 DAYS', r.change?.d30 ? (r.change.d30.holders > 0 ? '+' : '') + n0(r.change.d30.holders) : '—', change(r.change?.d30, r.trackedSince))}
    ${stat('ADDRESSES EVER USED', n0(a.total), `<small>${a.complete ? 'Since the first block' : `Reading history: block ${n0(Math.max(0, a.indexedToHeight))} of ${n0(a.tipHeight)}`}</small>`)}
    ${stat('NEW ADDRESSES · 7 DAYS', a.complete ? '+' + n0(a.new7d) : '—', `<small>${a.complete ? '+' + n0(a.new24h) + ' in 24 hours · +' + n0(a.new30d) + ' in 30 days' : 'Shown when the history is read'}</small>`)}
    ${stat('TOP 10 HOLD', pct(c.top10Pct), '<small>Of the circulating supply</small>')}
    ${stat('TOP 100 HOLD', pct(c.top100Pct), '<small>Of the circulating supply</small>')}
  </div>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Growth</h2><span class="fine-label">${provLabel}</span></div>
    <div class="xh-legend"><span class="a">Addresses ever used</span><span class="h">Holders with a balance</span><b id="xh-read" aria-live="polite"></b></div>
    <div class="xh-growth-w">${growthSvg(r)}</div>
    <p class="muted small">Addresses ever used counts every address in a settled block since the first one. Holders with a balance is read hourly${r.trackedSince ? ', starting ' + esc(new Date(r.trackedSince * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })) : ''}; one person can use many addresses.</p></section>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Distribution map</h2><a class="fine-label xp-more" href="#Explorer/richlist">RICH LIST ›</a></div>
    <p class="muted small">Each tile is one address, sized by its share of the circulating supply. Tap a tile to open it.</p>
    <p class="xh-tip" id="xh-tip" aria-live="polite">The 100 largest addresses hold ${pct(c.top100Pct)}.</p>
    <div class="xh-map-w">${mapSvg(r)}${mapSvg(r, 600, 900, 'xh-tall')}</div>
    <div class="xh-legend m"><span class="top">Holder</span><span class="ex">Exchange</span><span class="team">Team or fund</span><span class="pool">Mining pool</span><span class="rest">All other holders</span>${Number(r.map?.unknownMicro) > 0 ? '<span class="unk">Not read yet</span>' : ''}</div>
    <p class="muted small">Names appear only for public entities our node has verified. Private wallets are never named.</p></section>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Holders by size</h2></div>${brackets(r)}</section>`;
}

export function attachHolders(root = el('xp-body')) {
  if (!root) return;
  root.querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
  const tip = el('xh-tip');
  root.querySelectorAll('.xh-tile').forEach(t => { const show = () => { if (tip) tip.textContent = t.dataset.tip; root.querySelectorAll('.xh-tile.on').forEach(x => x.classList.remove('on')); t.classList.add('on'); };
    t.addEventListener('pointerenter', show); t.addEventListener('focus', show); });
  const g = root.querySelector('.xh-growth'), read = el('xh-read'), cur = el('xh-cur');
  if (g && read) {
    let days = [], A = new Map(), Hh = new Map(); try { days = JSON.parse(g.dataset.days); A = new Map(JSON.parse(g.dataset.a)); Hh = new Map(JSON.parse(g.dataset.h)); } catch {}
    const L = Number(g.dataset.l), R = Number(g.dataset.r), W = 1000;
    const at = e => { const b = g.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, i = Math.max(0, Math.min(days.length - 1, Math.round((x - L) / (W - L - R) * (days.length - 1)))), d = days[i]; if (!d) return;
      const X = L + (days.length > 1 ? i / (days.length - 1) : 0.5) * (W - L - R); cur.setAttribute('x1', X); cur.setAttribute('x2', X); cur.setAttribute('visibility', 'visible');
      read.textContent = `${day(d)}${A.has(d) ? ' · ' + n0(A.get(d)) + ' addresses' : ''}${Hh.has(d) ? ' · ' + n0(Hh.get(d)) + ' holders' : ''}`; };
    g.addEventListener('pointermove', at); g.addEventListener('pointerdown', at); g.addEventListener('pointerleave', () => { cur.setAttribute('visibility', 'hidden'); read.textContent = ''; });
  }
}
