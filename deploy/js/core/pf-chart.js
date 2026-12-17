import { setHTML } from './html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc } from './dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

let uid = 0;
const W = 1000;
const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');

export function drawArea(box, values, { h = 190, second = null, events = null, labels = null, fmt = null, label = 'Chart' } = {}) {
  if (!box) return;
  if (!values || values.length < 2) { setHTML(box, `<p class="pf-empty">Not enough history yet. It fills in as balances are checked.</p>`); return; }
  const id = 'pfg' + (++uid), pad = 10, mn = Math.min(...values), mx = Math.max(...values), span = mx - mn || Math.abs(mx) || 1;
  const y = v => pad + (h - 2 * pad) * (1 - (v - mn) / span), x = i => i / (values.length - 1) * W;
  const pts = values.map((v, i) => [x(i), y(v)]), line = path(pts), up = values.at(-1) >= values[0];
  let s = `<svg class="pf-svg ${up ? 'pf-up' : 'pf-down'}" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
   <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="pf-stop1" offset="0"/><stop class="pf-stop2" offset="1"/></linearGradient>
   <filter id="${id}f" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;
  for (let k = 1; k < 4; k++) s += `<line class="pf-grid" x1="0" x2="${W}" y1="${k * h / 4}" y2="${k * h / 4}" vector-effect="non-scaling-stroke"/>`;
  if (second && second.length === values.length) { const a = Math.min(...second), b = Math.max(...second) - a || 1;
    s += `<path class="pf-second" d="${path(second.map((v, i) => [x(i), pad + (h - 2 * pad) * (1 - (v - a) / b)]))}" vector-effect="non-scaling-stroke"/>`; }
  s += `<path d="${line} L${W} ${h} L0 ${h}Z" fill="url(#${id})"/><path class="pf-glow" d="${line}" filter="url(#${id}f)" vector-effect="non-scaling-stroke"/><path class="pf-line" d="${line}" vector-effect="non-scaling-stroke"/></svg>`;
  const dots = (events || []).filter(e => e.i >= 0 && e.i < pts.length).slice(-60);
  setHTML(box, `<div class="pf-plot">${s}${dots.map(e => `<span class="pf-ev ${e.delta >= 0 ? 'in' : 'out'}" data-i="${e.i}"></span>`).join('')}<span class="pf-end"></span><span class="pf-cross" hidden></span><span class="pf-dot" hidden></span><div class="pf-tip" hidden></div></div>${labels ? `<div class="pf-axis">${labels.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}`);
  const plot = box.querySelector('.pf-plot'), cross = plot.querySelector('.pf-cross'), dot = plot.querySelector('.pf-dot'), tip = plot.querySelector('.pf-tip');
  const place = (n, i) => { n.style.left = (pts[i][0] / W * 100) + '%'; n.style.top = (pts[i][1] / h * 100) + '%'; };
  plot.querySelectorAll('.pf-ev').forEach(n => place(n, +n.dataset.i)); place(plot.querySelector('.pf-end'), pts.length - 1);
  const show = i => { cross.hidden = dot.hidden = tip.hidden = false; cross.style.left = (pts[i][0] / W * 100) + '%'; place(dot, i);
    const [a, b] = fmt ? fmt(i) : [String(values[i]), '']; setHTML(tip, `${esc(a)}${b ? `<small>${esc(b)}</small>` : ''}`);
    const pct = pts[i][0] / W * 100; tip.style.left = Math.min(88, Math.max(12, pct)) + '%'; };
  const hide = () => { cross.hidden = dot.hidden = tip.hidden = true; };
  const at = ev => { const r = plot.getBoundingClientRect(); return Math.max(0, Math.min(pts.length - 1, Math.round((ev.clientX - r.left) / r.width * (pts.length - 1)))); };
  plot.onpointermove = ev => show(at(ev)); plot.onpointerdown = ev => show(at(ev)); plot.onpointerleave = hide;
}

export function sparkSvg(values) {
  if (!values || values.length < 2) return '<span class="pf-spark-none">—</span>';
  const h = 38, mn = Math.min(...values), mx = Math.max(...values), span = mx - mn || 1, up = values.at(-1) >= values[0];
  const pts = values.map((v, i) => [i / (values.length - 1) * 120, 3 + (h - 6) * (1 - (v - mn) / span)]);
  return `<svg class="pf-spark ${up ? 'pf-up' : 'pf-down'}" viewBox="0 0 120 ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="pf-line" d="${path(pts)}" vector-effect="non-scaling-stroke"/></svg>`;
}

export function axisLabels(times, period) {
  if (!times?.length) return null; const a = times[0], b = times.at(-1);
  const f = period === '1H' || period === '24H' ? { hour: 'numeric', minute: period === '1H' ? '2-digit' : undefined } : period === '1Y' || period === 'All' ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' };
  return [0, 1, 2, 3, 4].map(k => k === 4 ? 'Now' : new Date((a + (b - a) * k / 4) * 1000).toLocaleString('en-US', f));
}
