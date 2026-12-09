const N = n => Array(n).fill(null);
const col = (d, k) => d.map(c => c[k]);
const hl2 = d => d.map(c => (c.h + c.l) / 2), hlc3 = d => d.map(c => (c.h + c.l + c.c) / 3), ohlc4 = d => d.map(c => (c.o + c.h + c.l + c.c) / 4);
const first = a => { let i = 0; while (i < a.length && a[i] == null) i++; return i; };
function sma(a, n) { const out = N(a.length), f = first(a); let s = 0; for (let i = f; i < a.length; i++) { s += a[i]; if (i - f >= n) s -= a[i - n]; if (i - f >= n - 1) out[i] = s / n; } return out; }
function ema(a, n) { const out = N(a.length), k = 2 / (n + 1), f = first(a); let e = null, s = 0; for (let i = f; i < a.length; i++) { if (e === null) { s += a[i]; if (i - f === n - 1) { e = s / n; out[i] = e; } } else { e = a[i] * k + e * (1 - k); out[i] = e; } } return out; }
function rma(a, n) { const out = N(a.length), f = first(a); let e = null, s = 0; for (let i = f; i < a.length; i++) { if (e === null) { s += a[i]; if (i - f === n - 1) { e = s / n; out[i] = e; } } else { e = (e * (n - 1) + a[i]) / n; out[i] = e; } } return out; }
function wma(a, n) { const out = N(a.length), f = first(a), den = n * (n + 1) / 2; for (let i = f + n - 1; i < a.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += a[i - j] * (n - j); out[i] = s / den; } return out; }
const zip = (a, b, fn) => a.map((v, i) => v == null || b[i] == null ? null : fn(v, b[i]));
const map = (a, fn) => a.map(v => v == null ? null : fn(v));
function hma(a, n) { const h = Math.max(1, Math.floor(n / 2)); return wma(zip(wma(a, h), wma(a, n), (x, y) => 2 * x - y), Math.max(1, Math.round(Math.sqrt(n)))); }
function vwma(c, v, n) { const pv = sma(zip(c, v, (x, y) => x * y), n), vv = sma(v, n); return zip(pv, vv, (x, y) => y ? x / y : null); }
function dema(a, n) { const e1 = ema(a, n), e2 = ema(e1, n); return zip(e1, e2, (x, y) => 2 * x - y); }
function tema(a, n) { const e1 = ema(a, n), e2 = ema(e1, n), e3 = ema(e2, n); return e1.map((x, i) => x == null || e2[i] == null || e3[i] == null ? null : 3 * x - 3 * e2[i] + e3[i]); }
function extreme(a, n, better) { const out = N(a.length), f = first(a), q = []; let head = 0; for (let i = f; i < a.length; i++) { while (q.length > head && !better(a[q[q.length - 1]], a[i])) q.pop(); q.push(i); if (q[head] <= i - n) head++; if (i - f >= n - 1) out[i] = a[q[head]]; if (head > 1024) { q.splice(0, head); head = 0; } } return out; }
const highest = (a, n) => extreme(a, n, (x, y) => x > y), lowest = (a, n) => extreme(a, n, (x, y) => x < y);
function stdev(a, n) { const out = N(a.length), m = sma(a, n); for (let i = 0; i < a.length; i++) if (m[i] != null) { let v = 0; for (let j = i - n + 1; j <= i; j++) v += (a[j] - m[i]) ** 2; out[i] = Math.sqrt(v / n); } return out; }
const shift = (a, n) => a.map((_, i) => i - n >= 0 && i - n < a.length ? a[i - n] : null);
const change = (a, n = 1) => a.map((v, i) => i >= n && v != null && a[i - n] != null ? v - a[i - n] : null);
function trueRange(d) { return d.map((c, i) => i === 0 ? c.h - c.l : Math.max(c.h - c.l, Math.abs(c.h - d[i - 1].c), Math.abs(c.l - d[i - 1].c))); }
const atr = (d, n) => rma(trueRange(d), n);
function rsi(a, n = 14) { const out = N(a.length), f = first(a); let g = 0, l = 0; for (let i = f + 1; i < a.length; i++) { const ch = a[i] - a[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0), k = i - f;
  if (k <= n) { g += up / n; l += dn / n; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; } if (k >= n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return out; }
function macd(c, f = 12, s = 26, g = 9) { const line = zip(ema(c, f), ema(c, s), (x, y) => x - y), signal = ema(line, g); return { line, signal, hist: zip(line, signal, (x, y) => x - y) }; }
function bollinger(c, n = 20, k = 2) { const mid = sma(c, n), sd = stdev(c, n); return { mid, up: zip(mid, sd, (m, s) => m + k * s), lo: zip(mid, sd, (m, s) => m - k * s) }; }
function vwap(d) { let pv = 0, vv = 0, day = null; return d.map(c => { const k = Math.floor(c.t / 86400000); if (k !== day) { day = k; pv = 0; vv = 0; } pv += (c.h + c.l + c.c) / 3 * c.v; vv += c.v; return vv ? pv / vv : null; }); }
function stoch(d, n = 14, smooth = 1, dn = 3) { const hh = highest(col(d, 'h'), n), ll = lowest(col(d, 'l'), n), raw = d.map((c, i) => hh[i] == null ? null : hh[i] === ll[i] ? 50 : 100 * (c.c - ll[i]) / (hh[i] - ll[i])), k = sma(raw, smooth); return { k, d: sma(k, dn) }; }
function stochRsi(c, rn = 14, sn = 14, kn = 3, dn = 3) { const r = rsi(c, rn), hh = highest(r, sn), ll = lowest(r, sn), raw = r.map((v, i) => hh[i] == null ? null : hh[i] === ll[i] ? 50 : 100 * (v - ll[i]) / (hh[i] - ll[i])), k = sma(raw, kn); return { k, d: sma(k, dn) }; }
function cci(d, n = 20) { const tp = hlc3(d), m = sma(tp, n); return tp.map((v, i) => { if (m[i] == null) return null; let md = 0; for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - m[i]); md /= n; return md ? (v - m[i]) / (.015 * md) : 0; }); }
function willr(d, n = 14) { const hh = highest(col(d, 'h'), n), ll = lowest(col(d, 'l'), n); return d.map((c, i) => hh[i] == null ? null : hh[i] === ll[i] ? -50 : -100 * (hh[i] - c.c) / (hh[i] - ll[i])); }
function adx(d, n = 14) { const pdm = d.map((c, i) => { if (!i) return 0; const up = c.h - d[i - 1].h, dn = d[i - 1].l - c.l; return up > dn && up > 0 ? up : 0; }), mdm = d.map((c, i) => { if (!i) return 0; const up = c.h - d[i - 1].h, dn = d[i - 1].l - c.l; return dn > up && dn > 0 ? dn : 0; });
  const a = atr(d, n), pdi = zip(rma(pdm, n), a, (x, y) => y ? 100 * x / y : 0), mdi = zip(rma(mdm, n), a, (x, y) => y ? 100 * x / y : 0), dx = zip(pdi, mdi, (x, y) => x + y ? 100 * Math.abs(x - y) / (x + y) : 0); return { adx: rma(dx, n), pdi, mdi }; }
function obv(d) { let s = 0; return d.map((c, i) => { if (i) s += c.c > d[i - 1].c ? c.v : c.c < d[i - 1].c ? -c.v : 0; return s; }); }
function mfi(d, n = 14) { const tp = hlc3(d), out = N(d.length); for (let i = n; i < d.length; i++) { let p = 0, m = 0; for (let j = i - n + 1; j <= i; j++) { const f = tp[j] * d[j].v; if (tp[j] > tp[j - 1]) p += f; else if (tp[j] < tp[j - 1]) m += f; } out[i] = m === 0 ? 100 : 100 - 100 / (1 + p / m); } return out; }
const roc = (a, n) => a.map((v, i) => i >= n && v != null && a[i - n] != null && a[i - n] !== 0 ? 100 * (v / a[i - n] - 1) : null);
function cmf(d, n = 20) { const mfv = d.map(c => c.h === c.l ? 0 : ((c.c - c.l) - (c.h - c.c)) / (c.h - c.l) * c.v), a = sma(mfv, n), b = sma(col(d, 'v'), n); return zip(a, b, (x, y) => y ? x / y : 0); }
function ao(d) { const m = hl2(d); return zip(sma(m, 5), sma(m, 34), (x, y) => x - y); }
function trix(c, n = 15) { const e = ema(ema(ema(c, n), n), n); return e.map((v, i) => i && v != null && e[i - 1] != null && e[i - 1] !== 0 ? 100 * (v / e[i - 1] - 1) : null); }
function aroon(d, n = 14) { const up = N(d.length), dn = N(d.length); for (let i = n; i < d.length; i++) { let hi = i - n, lo = i - n; for (let j = i - n; j <= i; j++) { if (d[j].h >= d[hi].h) hi = j; if (d[j].l <= d[lo].l) lo = j; } up[i] = 100 * (n - (i - hi)) / n; dn[i] = 100 * (n - (i - lo)) / n; } return { up, dn }; }
function donchian(d, n = 20) { const up = highest(col(d, 'h'), n), lo = lowest(col(d, 'l'), n); return { up, lo, mid: zip(up, lo, (x, y) => (x + y) / 2) }; }
function keltner(d, n = 20, an = 10, k = 2) { const mid = ema(col(d, 'c'), n), a = atr(d, an); return { mid, up: zip(mid, a, (m, x) => m + k * x), lo: zip(mid, a, (m, x) => m - k * x) }; }
function psar(d, step = .02, max = .2) { const out = N(d.length); if (d.length < 2) return out; let up = d[1].c >= d[0].c, ep = up ? d[1].h : d[1].l, sar = up ? d[0].l : d[0].h, af = step; out[1] = sar;
  for (let i = 2; i < d.length; i++) { sar = sar + af * (ep - sar); if (up) { sar = Math.min(sar, d[i - 1].l, d[i - 2].l); if (d[i].l < sar) { up = false; sar = ep; ep = d[i].l; af = step; } else if (d[i].h > ep) { ep = d[i].h; af = Math.min(max, af + step); } }
    else { sar = Math.max(sar, d[i - 1].h, d[i - 2].h); if (d[i].h > sar) { up = true; sar = ep; ep = d[i].h; af = step; } else if (d[i].l < ep) { ep = d[i].l; af = Math.min(max, af + step); } } out[i] = sar; } return out; }
function supertrend(d, n = 10, k = 3) { const a = atr(d, n), line = N(d.length), dir = N(d.length); let fu = null, fl = null, up = true;
  for (let i = 0; i < d.length; i++) { if (a[i] == null) continue; const m = (d[i].h + d[i].l) / 2, bu = m + k * a[i], bl = m - k * a[i];
    if (fu === null) { fu = bu; fl = bl; up = d[i].c >= m; } else { const pc = d[i - 1].c; fu = bu < fu || pc > fu ? bu : fu; fl = bl > fl || pc < fl ? bl : fl; if (up && d[i].c < fl) up = false; else if (!up && d[i].c > fu) up = true; }
    line[i] = up ? fl : fu; dir[i] = up ? 1 : -1; } return { line, dir }; }
function ichimoku(d, a = 9, b = 26, c = 52, disp = 26) { const mid = n => zip(highest(col(d, 'h'), n), lowest(col(d, 'l'), n), (x, y) => (x + y) / 2), tenkan = mid(a), kijun = mid(b);
  return { tenkan, kijun, spanA: shift(zip(tenkan, kijun, (x, y) => (x + y) / 2), disp), spanB: shift(mid(c), disp), chikou: shift(col(d, 'c'), -disp) }; }

const P = (k, label, def, min = 1, max = 500, step = 1) => ({ k, label, def, min, max, step });
const SRC = { k: 'src', label: 'Source', def: 'close', options: ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'] };
const source = (d, s) => s === 'open' ? col(d, 'o') : s === 'high' ? col(d, 'h') : s === 'low' ? col(d, 'l') : s === 'hl2' ? hl2(d) : s === 'hlc3' ? hlc3(d) : s === 'ohlc4' ? ohlc4(d) : col(d, 'c');
const L = (name, vals, extra = {}) => ({ name, vals, ...extra });
const ma1 = (id, name, fn) => ({ id, name, cat: 'Trend', params: [P('n', 'Length', 20), SRC], calc: (d, p) => ({ lines: [L(name, fn(source(d, p.src), p.n))] }) });
const LIST = [
  ma1('sma', 'Simple moving average (SMA)', sma), ma1('ema', 'Exponential moving average (EMA)', ema), ma1('wma', 'Weighted moving average (WMA)', wma), ma1('hma', 'Hull moving average (HMA)', hma), ma1('dema', 'Double EMA (DEMA)', dema), ma1('tema', 'Triple EMA (TEMA)', tema),
  { id: 'vwma', name: 'Volume-weighted moving average (VWMA)', cat: 'Trend', params: [P('n', 'Length', 20)], calc: (d, p) => ({ lines: [L('VWMA', vwma(col(d, 'c'), col(d, 'v'), p.n))] }) },
  { id: 'vwap', name: 'VWAP (daily)', cat: 'Trend', params: [], calc: d => ({ lines: [L('VWAP', vwap(d), { dash: [5, 3] })] }) },
  { id: 'bb', name: 'Bollinger Bands', cat: 'Volatility', params: [P('n', 'Length', 20), P('k', 'Deviations', 2, .5, 10, .1), SRC], calc: (d, p) => { const b = bollinger(source(d, p.src), p.n, p.k); return { lines: [L('Upper', b.up), L('Middle', b.mid, { dash: [3, 3] }), L('Lower', b.lo)], fill: [0, 2] }; } },
  { id: 'kc', name: 'Keltner Channels', cat: 'Volatility', params: [P('n', 'Length', 20), P('an', 'ATR length', 10), P('k', 'Multiplier', 2, .5, 10, .1)], calc: (d, p) => { const b = keltner(d, p.n, p.an, p.k); return { lines: [L('Upper', b.up), L('Middle', b.mid, { dash: [3, 3] }), L('Lower', b.lo)], fill: [0, 2] }; } },
  { id: 'dc', name: 'Donchian Channels', cat: 'Volatility', params: [P('n', 'Length', 20)], calc: (d, p) => { const b = donchian(d, p.n); return { lines: [L('Upper', b.up), L('Middle', b.mid, { dash: [3, 3] }), L('Lower', b.lo)], fill: [0, 2] }; } },
  { id: 'env', name: 'Envelope', cat: 'Volatility', params: [P('n', 'Length', 20), P('pct', 'Percent', 2.5, .1, 50, .1)], calc: (d, p) => { const m = sma(col(d, 'c'), p.n); return { lines: [L('Upper', map(m, v => v * (1 + p.pct / 100))), L('Middle', m, { dash: [3, 3] }), L('Lower', map(m, v => v * (1 - p.pct / 100)))], fill: [0, 2] }; } },
  { id: 'psar', name: 'Parabolic SAR', cat: 'Trend', params: [P('step', 'Step', .02, .001, 1, .001), P('max', 'Maximum', .2, .01, 1, .01)], calc: (d, p) => ({ lines: [L('SAR', psar(d, p.step, p.max), { dots: true })] }) },
  { id: 'st', name: 'Supertrend', cat: 'Trend', params: [P('n', 'ATR length', 10), P('k', 'Multiplier', 3, .5, 20, .1)], calc: (d, p) => { const s = supertrend(d, p.n, p.k); return { lines: [L('Supertrend', s.line, { dir: s.dir })] }; } },
  { id: 'ichi', name: 'Ichimoku Cloud', cat: 'Trend', params: [P('a', 'Conversion', 9), P('b', 'Base', 26), P('c', 'Span B', 52), P('disp', 'Displacement', 26)], calc: (d, p) => { const i = ichimoku(d, p.a, p.b, p.c, p.disp); return { lines: [L('Conversion', i.tenkan), L('Base', i.kijun), L('Span A', i.spanA), L('Span B', i.spanB), L('Lagging', i.chikou, { dash: [2, 3] })], fill: [2, 3] }; } },
  { id: 'vol', name: 'Volume', cat: 'Volume', params: [], special: 'volume', calc: () => ({ lines: [] }) },
  { id: 'rsi', name: 'Relative Strength Index (RSI)', cat: 'Momentum', pane: true, params: [P('n', 'Length', 14), SRC], range: [0, 100], guides: [30, 70], calc: (d, p) => ({ lines: [L('RSI', rsi(source(d, p.src), p.n))] }) },
  { id: 'macd', name: 'MACD', cat: 'Momentum', pane: true, params: [P('f', 'Fast', 12), P('s', 'Slow', 26), P('g', 'Signal', 9)], guides: [0], calc: (d, p) => { const m = macd(col(d, 'c'), p.f, p.s, p.g); return { lines: [L('MACD', m.line), L('Signal', m.signal)], hist: m.hist }; } },
  { id: 'stoch', name: 'Stochastic', cat: 'Momentum', pane: true, params: [P('n', 'Length', 14), P('sm', 'Smoothing', 1), P('dn', '%D length', 3)], range: [0, 100], guides: [20, 80], calc: (d, p) => { const s = stoch(d, p.n, p.sm, p.dn); return { lines: [L('%K', s.k), L('%D', s.d)] }; } },
  { id: 'srsi', name: 'Stochastic RSI', cat: 'Momentum', pane: true, params: [P('rn', 'RSI length', 14), P('sn', 'Stochastic length', 14), P('kn', '%K', 3), P('dn', '%D', 3)], range: [0, 100], guides: [20, 80], calc: (d, p) => { const s = stochRsi(col(d, 'c'), p.rn, p.sn, p.kn, p.dn); return { lines: [L('%K', s.k), L('%D', s.d)] }; } },
  { id: 'cci', name: 'Commodity Channel Index (CCI)', cat: 'Momentum', pane: true, params: [P('n', 'Length', 20)], guides: [-100, 100], calc: (d, p) => ({ lines: [L('CCI', cci(d, p.n))] }) },
  { id: 'willr', name: 'Williams %R', cat: 'Momentum', pane: true, params: [P('n', 'Length', 14)], range: [-100, 0], guides: [-80, -20], calc: (d, p) => ({ lines: [L('%R', willr(d, p.n))] }) },
  { id: 'roc', name: 'Rate of Change (ROC)', cat: 'Momentum', pane: true, params: [P('n', 'Length', 9)], guides: [0], calc: (d, p) => ({ lines: [L('ROC', roc(col(d, 'c'), p.n))] }) },
  { id: 'mom', name: 'Momentum', cat: 'Momentum', pane: true, params: [P('n', 'Length', 10)], guides: [0], calc: (d, p) => ({ lines: [L('Momentum', change(col(d, 'c'), p.n))] }) },
  { id: 'ao', name: 'Awesome Oscillator', cat: 'Momentum', pane: true, params: [], guides: [0], calc: d => ({ lines: [], hist: ao(d) }) },
  { id: 'trix', name: 'TRIX', cat: 'Momentum', pane: true, params: [P('n', 'Length', 15)], guides: [0], calc: (d, p) => ({ lines: [L('TRIX', trix(col(d, 'c'), p.n))] }) },
  { id: 'adx', name: 'ADX and Directional Movement', cat: 'Trend', pane: true, params: [P('n', 'Length', 14)], range: [0, 100], guides: [25], calc: (d, p) => { const a = adx(d, p.n); return { lines: [L('ADX', a.adx), L('+DI', a.pdi), L('−DI', a.mdi)] }; } },
  { id: 'aroon', name: 'Aroon', cat: 'Trend', pane: true, params: [P('n', 'Length', 14)], range: [0, 100], guides: [30, 70], calc: (d, p) => { const a = aroon(d, p.n); return { lines: [L('Up', a.up), L('Down', a.dn)] }; } },
  { id: 'atr', name: 'Average True Range (ATR)', cat: 'Volatility', pane: true, params: [P('n', 'Length', 14)], calc: (d, p) => ({ lines: [L('ATR', atr(d, p.n))] }) },
  { id: 'sd', name: 'Standard deviation', cat: 'Volatility', pane: true, params: [P('n', 'Length', 20)], calc: (d, p) => ({ lines: [L('StdDev', stdev(col(d, 'c'), p.n))] }) },
  { id: 'bbw', name: 'Bollinger Band Width', cat: 'Volatility', pane: true, params: [P('n', 'Length', 20), P('k', 'Deviations', 2, .5, 10, .1)], calc: (d, p) => { const b = bollinger(col(d, 'c'), p.n, p.k); return { lines: [L('Width', b.mid.map((m, i) => m ? (b.up[i] - b.lo[i]) / m : null))] }; } },
  { id: 'bbp', name: 'Bollinger %B', cat: 'Volatility', pane: true, params: [P('n', 'Length', 20), P('k', 'Deviations', 2, .5, 10, .1)], guides: [0, 1], calc: (d, p) => { const b = bollinger(col(d, 'c'), p.n, p.k); return { lines: [L('%B', d.map((c, i) => b.up[i] == null || b.up[i] === b.lo[i] ? null : (c.c - b.lo[i]) / (b.up[i] - b.lo[i])))] }; } },
  { id: 'obv', name: 'On-Balance Volume (OBV)', cat: 'Volume', pane: true, params: [], calc: d => ({ lines: [L('OBV', obv(d))] }) },
  { id: 'mfi', name: 'Money Flow Index (MFI)', cat: 'Volume', pane: true, params: [P('n', 'Length', 14)], range: [0, 100], guides: [20, 80], calc: (d, p) => ({ lines: [L('MFI', mfi(d, p.n))] }) },
  { id: 'cmf', name: 'Chaikin Money Flow (CMF)', cat: 'Volume', pane: true, params: [P('n', 'Length', 20)], guides: [0], calc: (d, p) => ({ lines: [L('CMF', cmf(d, p.n))] }) },
];
const BY = Object.fromEntries(LIST.map(x => [x.id, x]));
function cleanParams(def, given = {}) { const out = {}; for (const p of def.params) { let v = given[p.k]; if (p.options) out[p.k] = p.options.includes(v) ? v : p.def; else { v = Number(v); if (!Number.isFinite(v)) v = p.def; v = Math.min(p.max, Math.max(p.min, v)); out[p.k] = p.step >= 1 ? Math.round(v) : v; } } return out; }

const LIMIT = { chars: 400, tokens: 200, depth: 24, look: 1000 };
const FN = {
  sma: [2, (a, n) => sma(a, n)], ema: [2, (a, n) => ema(a, n)], wma: [2, (a, n) => wma(a, n)], rma: [2, (a, n) => rma(a, n)], hma: [2, (a, n) => hma(a, n)], rsi: [2, (a, n) => rsi(a, n)], stdev: [2, (a, n) => stdev(a, n)],
  highest: [2, (a, n) => highest(a, n)], lowest: [2, (a, n) => lowest(a, n)], sum: [2, (a, n) => map(sma(a, n), v => v * n)], change: [2, (a, n) => change(a, n)], roc: [2, (a, n) => roc(a, n)], ref: [2, (a, n) => shift(a, n)],
  abs: [1, a => map(a, Math.abs)], sqrt: [1, a => map(a, v => v < 0 ? null : Math.sqrt(v))], log: [1, a => map(a, v => v <= 0 ? null : Math.log(v))], exp: [1, a => map(a, Math.exp)],
  max: [2, (a, b) => zip(a, b, Math.max), true], min: [2, (a, b) => zip(a, b, Math.min), true], pow: [2, (a, b) => zip(a, b, Math.pow), true], if: [3, null],
};
const PERIOD = new Set(['sma', 'ema', 'wma', 'rma', 'hma', 'rsi', 'stdev', 'highest', 'lowest', 'sum', 'change', 'roc', 'ref']);
function tokenize(src) { const out = []; let i = 0; const s = String(src); if (s.length > LIMIT.chars) throw new Error(`A formula can be at most ${LIMIT.chars} characters.`);
  while (i < s.length) { const ch = s[i]; if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; const t = s.slice(i, j); if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) throw new Error(`"${t}" is not a number.`); out.push({ t: 'num', v: Number(t) }); i = j; continue; }
    if (/[a-zA-Z_]/.test(ch)) { let j = i; while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++; out.push({ t: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue; }
    const two = s.slice(i, i + 2); if (['>=', '<=', '==', '!='].includes(two)) { out.push({ t: 'op', v: two }); i += 2; continue; }
    if ('+-*/(),<>'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
    throw new Error(`"${ch}" can't be used in a formula.`); }
  if (out.length > LIMIT.tokens) throw new Error('This formula is too long.'); return out; }
function parse(src) { const tk = tokenize(src); let i = 0, depth = 0; const peek = () => tk[i], eat = v => { if (tk[i] && tk[i].t === 'op' && tk[i].v === v) { i++; return true; } return false; };
  const need = v => { if (!eat(v)) throw new Error(`Expected "${v}"${tk[i] ? ` before "${tk[i].v}"` : ' at the end'}.`); };
  const expr = () => { if (++depth > LIMIT.depth) throw new Error('This formula is nested too deeply.'); let a = sum(); const t = peek(); if (t && t.t === 'op' && ['<', '>', '<=', '>=', '==', '!='].includes(t.v)) { i++; a = { op: t.v, a, b: sum() }; } depth--; return a; };
  const sum = () => { let a = prod(); for (;;) { if (eat('+')) a = { op: '+', a, b: prod() }; else if (eat('-')) a = { op: '-', a, b: prod() }; else return a; } };
  const prod = () => { let a = unary(); for (;;) { if (eat('*')) a = { op: '*', a, b: unary() }; else if (eat('/')) a = { op: '/', a, b: unary() }; else return a; } };
  const unary = () => eat('-') ? { op: 'neg', a: unary() } : atom();
  const atom = () => { const t = tk[i]; if (!t) throw new Error('The formula ends too early.'); if (t.t === 'num') { i++; return { num: t.v }; }
    if (t.t === 'id') { i++; if (eat('(')) { const def = FN[t.v]; if (!def) throw new Error(`There is no function called "${t.v}".`); const args = []; if (!eat(')')) { do args.push(expr()); while (eat(',')); need(')'); }
        if (args.length !== def[0]) throw new Error(`${t.v}() takes ${def[0]} value${def[0] === 1 ? '' : 's'}, not ${args.length}.`); return { fn: t.v, args }; }
      if (!['open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4'].includes(t.v)) throw new Error(`"${t.v}" is not a price series. Use open, high, low, close, volume, hl2, hlc3 or ohlc4.`); return { series: t.v }; }
    if (eat('(')) { const e = expr(); need(')'); return e; } throw new Error(`"${t.v}" is not expected here.`); };
  const tree = expr(); if (i < tk.length) throw new Error(`"${tk[i].v}" is not expected here.`); return tree; }
function run(tree, d) { const n = d.length, series = { open: col(d, 'o'), high: col(d, 'h'), low: col(d, 'l'), close: col(d, 'c'), volume: col(d, 'v'), hl2: hl2(d), hlc3: hlc3(d), ohlc4: ohlc4(d) };
  const constOf = t => t.num !== undefined ? t.num : t.op === 'neg' && t.a.num !== undefined ? -t.a.num : null;
  const ev = t => { if (t.num !== undefined) return Array(n).fill(t.num); if (t.series) return series[t.series];
    if (t.fn) { if (t.fn === 'if') { const c = ev(t.args[0]), a = ev(t.args[1]), b = ev(t.args[2]); return c.map((v, i) => v == null ? null : v ? a[i] : b[i]); }
      const def = FN[t.fn]; if (PERIOD.has(t.fn)) { const k = constOf(t.args[1]); if (k === null || !Number.isInteger(k) || k < (t.fn === 'ref' || t.fn === 'change' || t.fn === 'roc' ? 0 : 1) || k > LIMIT.look) throw new Error(`The length in ${t.fn}() must be a whole number from 1 to ${LIMIT.look}.`); return def[1](ev(t.args[0]), k); }
      return def[1](...t.args.map(ev)); }
    if (t.op === 'neg') return map(ev(t.a), v => -v); const a = ev(t.a), b = ev(t.b);
    switch (t.op) { case '+': return zip(a, b, (x, y) => x + y); case '-': return zip(a, b, (x, y) => x - y); case '*': return zip(a, b, (x, y) => x * y); case '/': return a.map((x, i) => x == null || b[i] == null || b[i] === 0 ? null : x / b[i]);
      case '<': return zip(a, b, (x, y) => +(x < y)); case '>': return zip(a, b, (x, y) => +(x > y)); case '<=': return zip(a, b, (x, y) => +(x <= y)); case '>=': return zip(a, b, (x, y) => +(x >= y)); case '==': return zip(a, b, (x, y) => +(x === y)); default: return zip(a, b, (x, y) => +(x !== y)); } };
  return ev(tree).map(v => v == null || !Number.isFinite(v) ? null : v); }
function check(src) { try { const t = parse(src); run(t, [{ t: 0, o: 1, h: 2, l: .5, c: 1.5, v: 10 }, { t: 1, o: 1.5, h: 2.5, l: 1, c: 2, v: 12 }]); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } }
const formula = (src, d) => run(parse(src), d);

export const LIST_ALL = LIST, BY_ID = BY, FUNCTIONS = Object.keys(FN);
export { LIST, BY, cleanParams, formula, check, LIMIT };
export const math = { sma, ema, rma, wma, hma, vwma, dema, tema, highest, lowest, stdev, trueRange, atr, rsi, macd, bollinger, vwap, stoch, stochRsi, cci, willr, adx, obv, mfi, roc, cmf, ao, trix, aroon, donchian, keltner, psar, supertrend, ichimoku, change, shift };
