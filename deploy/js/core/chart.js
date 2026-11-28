import { esc } from './dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from './html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const KEY = k => 'p1w_chart_mode_' + k;
const modeOf = (k, dflt) => { try { const v = localStorage.getItem(KEY(k)); return v === 'line' || v === 'candles' ? v : dflt; } catch { return dflt; } };
const fmt = (v, unit = '', digits) => {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v), d = digits ?? (a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 6);
  return v.toLocaleString(undefined, a > 0 && a < 1 && digits === undefined ? { maximumSignificantDigits: 5 } : { maximumFractionDigits: d, minimumFractionDigits: 0 }) + unit;
};

export function toCandles(values, times = null, target = 40) {
  const v = values.map(Number).filter(Number.isFinite); if (!v.length) return [];
  const size = Math.max(1, Math.ceil(v.length / target)), out = [];
  for (let i = 0; i < v.length; i += size) {
    const s = v.slice(i, i + size);
    out.push({ open: s[0], close: s.at(-1), high: Math.max(...s), low: Math.min(...s), n: s.length, time: times ? times[Math.min(times.length - 1, i + s.length - 1)] : null, from: i, to: i + s.length - 1 });
  }
  return out;
}

const geom = (c, zero) => { const lo = Math.min(...c.map(k => k.low)), hi = Math.max(...c.map(k => k.high)), pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.05 || 1; return { lo, hi, min: zero ? Math.min(0, lo) : lo - pad, max: hi + pad }; };
const W = 760, H = 220;
function svgFor(d, mode) {
  const c = d.candles; if (!c || c.length < 2) return `<p class="muted ch-empty">${esc(d.empty || 'Not enough data yet.')}</p>`;
  const { lo, hi, min, max } = geom(c, d.zero), X = i => (i + 0.5) * (W / c.length), Y = v => (4 + (max - v) / (max - min) * (H - 8));
  const grid = [0.25, 0.5, 0.75].map(f => `<line class="ch-grid" x1="0" x2="${W}" y1="${(4 + f * (H - 8)).toFixed(1)}" y2="${(4 + f * (H - 8)).toFixed(1)}"/>`).join('');
  let body;
  if (mode === 'line') {
    const pts = c.map((k, i) => `${X(i).toFixed(1)},${Y(k.close).toFixed(1)}`).join(' '), up = c.at(-1).close >= c[0].close;
    body = `<g class="ch-line ${up ? 'up' : 'down'}"><polygon points="${X(0).toFixed(1)},${H} ${pts} ${X(c.length - 1).toFixed(1)},${H}"/><polyline points="${pts}"/></g>`;
  } else {
    const bw = W / c.length;
    body = c.map((k, i) => { const x = X(i), up = k.close >= k.open, top = Y(Math.max(k.open, k.close)), bot = Y(Math.min(k.open, k.close));
      return `<g class="ch-c ${up ? 'up' : 'down'}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(k.high).toFixed(1)}" y2="${Y(k.low).toFixed(1)}"/><rect x="${(x - Math.max(1, bw * 0.3)).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(2, bw * 0.6).toFixed(1)}" height="${Math.max(1.2, bot - top).toFixed(1)}"/></g>`; }).join('');
  }
  const last = c.at(-1).close, span = (c.at(-1).time ?? 0) - (c[0].time ?? 0), lab = k => (k.time ? (span > 86400 ? new Date(k.time * 1000).toLocaleDateString([], { month: 'short', day: 'numeric' }) : new Date(k.time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) : '');
  return `<div class="ch-frame"><svg class="ch-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(d.label)}: ${c.length} ${mode === 'line' ? 'points' : 'candles'}, last ${esc(fmt(last, d.unit || '', d.digits))}, range ${esc(fmt(lo, '', d.digits))} to ${esc(fmt(hi, '', d.digits))}">${grid}${body}
   <line class="ch-last" x1="0" x2="${W}" y1="${Y(last).toFixed(1)}" y2="${Y(last).toFixed(1)}"/><g class="ch-hover" aria-hidden="true"><line class="ch-x" x1="0" x2="0" y1="0" y2="${H}"/><circle class="ch-dot" r="4" cx="-10" cy="-10"/></g></svg>
   <div class="ch-y" aria-hidden="true"><span>${esc(fmt(max, '', d.digits))}</span><span>${esc(fmt((max + min) / 2, '', d.digits))}</span><span>${esc(fmt(min, '', d.digits))}</span></div></div>
   <div class="ch-xl" aria-hidden="true"><span>${esc(lab(c[0]) || d.xStart || '')}</span><span>${esc(lab(c.at(-1)) || d.xEnd || '')}</span></div>`;
}

export function seriesChart(d) {
  const candles = d.candles || toCandles(d.values || [], d.times || null, d.target || 40);
  const data = { label: d.label, unit: d.unit || '', digits: d.digits, zero: !!d.zero, empty: d.empty, xStart: d.xStart, xEnd: d.xEnd, candles: candles.map(k => ({ open: k.open, high: k.high, low: k.low, close: k.close, time: k.time ?? null, n: k.n ?? null, from: k.from ?? null, to: k.to ?? null })), per: d.per || '' };
  const mode = d.price ? modeOf(d.key, d.mode || 'candles') : 'line';
  return `<div class="ch" data-chart="${esc(d.key)}" data-series="${esc(JSON.stringify(data))}">
   <div class="ch-bar"><div class="ch-read" aria-live="off"><b>${esc(fmt(candles.at(-1)?.close, data.unit, data.digits))}</b><span>${esc(d.caption || 'latest')}</span></div>
    ${d.ranges?.length ? `<div class="ch-ranges" role="group" aria-label="${esc(d.label)} timeframe">${d.ranges.map(([k, l]) => `<button type="button" data-range="${esc(k)}" aria-pressed="${k === d.range}">${esc(l)}</button>`).join('')}</div>` : ''}
    ${d.price ? `<div class="ch-toggle" role="group" aria-label="${esc(d.label)} chart style"><button type="button" data-mode="candles" aria-pressed="${mode === 'candles'}">Candles</button><button type="button" data-mode="line" aria-pressed="${mode === 'line'}">Line</button></div>` : ''}</div>
   <div class="ch-plot">${svgFor(data, mode)}</div></div>`.replace('class="ch"', `class="ch${d.price ? ' ch-price' : ''}"`);
}

const RKEY = k => 'p1w_chart_range_' + k;
export function chartRange(key, allowed, fallback) { try { const v = localStorage.getItem(RKEY(key)); return allowed.includes(v) ? v : fallback; } catch { return fallback; } }
export function onChartRange(root, key, fn) { root?.addEventListener('chartrange', e => { if (e.detail?.key === key) fn(e.detail.range); }); }

export function attachCharts(root) {
  for (const box of (root || document).querySelectorAll('.ch[data-series]')) {
    if (box.dataset.bound) continue; box.dataset.bound = '1';
    let data; try { data = JSON.parse(box.dataset.series); } catch { continue; }
    const key = box.dataset.chart, plot = box.querySelector('.ch-plot'), read = box.querySelector('.ch-read');
    const draw = mode => { setHTML(plot, svgFor(data, mode)); box.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode))); hover(); };
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { try { localStorage.setItem(KEY(key), b.dataset.mode); } catch {} draw(b.dataset.mode); });
    box.querySelectorAll('[data-range]').forEach(b => b.onclick = () => { try { localStorage.setItem(RKEY(key), b.dataset.range); } catch {}
      box.querySelectorAll('[data-range]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); box.classList.add('ch-loading');
      box.dispatchEvent(new CustomEvent('chartrange', { bubbles: true, detail: { key, range: b.dataset.range } })); });
    const latest = () => setHTML(read, `<b>${esc(fmt(data.candles.at(-1)?.close, data.unit, data.digits))}</b><span>latest</span>`);
    function hover() {
      const svg = plot.querySelector('svg'); if (!svg || data.candles.length < 2) return;
      const plotW = W, c = data.candles, g = svg.querySelector('.ch-hover'), xl = svg.querySelector('.ch-x'), dot = svg.querySelector('.ch-dot');
      const { min, max } = geom(c, data.zero), Y = v => 4 + (max - v) / (max - min) * (H - 8), vb = { width: W };
      svg.onpointermove = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * vb.width, i = Math.max(0, Math.min(c.length - 1, Math.floor(x / (plotW / c.length)))), k = c[i], cx = (i + 0.5) * (plotW / c.length);
        g.classList.add('on'); xl.setAttribute('x1', cx); xl.setAttribute('x2', cx); dot.setAttribute('cx', cx); dot.setAttribute('cy', Y(k.close));
        const when = k.time ? new Date(k.time * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : k.from !== null ? `${data.per || 'points'} ${k.from + 1}–${k.to + 1}` : '';
        const ohlc = box.classList.contains('ch-price') ? `O ${esc(fmt(k.open, '', data.digits))} · H ${esc(fmt(k.high, '', data.digits))} · L ${esc(fmt(k.low, '', data.digits))}` : '';
        setHTML(read, `<b>${esc(fmt(k.close, data.unit, data.digits))}</b><span>${ohlc}${ohlc && when ? ' · ' : ''}${when ? esc(when) : ''}</span>`); };
      svg.onpointerleave = () => { g.classList.remove('on'); latest(); };
    }
    hover();
  }
}

export function sparkLine(values) {
  const v = (values || []).filter(Number.isFinite); if (v.length < 2) return '';
  const min = Math.min(...v), max = Math.max(...v), w = 200, h = 44, Y = x => (h - 3 - (x - min) / (max - min || 1) * (h - 6)).toFixed(1);
  const pts = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${Y(x)}`).join(' ');
  return `<svg class="ch-spark ${v.at(-1) >= v[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`;
}
