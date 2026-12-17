import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { groupBook, withTotals, sweep, topOfBook, imbalance, tradeStats, fmtPx, fmtAmt, fmtUsd, fmtPct, isStale, liveBars } from '../core/noid-market-math.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const RANGES = [['1d', '1D', 86_400_000], ['5d', '5D', 5 * 86_400_000], ['1m', '1M', 30 * 86_400_000], ['3m', '3M', 90 * 86_400_000], ['all', 'All', 0]];
const PERIODS = [[15, '15m', 900_000], [60, '1h', 3_600_000], [240, '4h', 14_400_000], [1440, '1D', 86_400_000]];
const okCombo = (r, p) => { const R = RANGES.find(x => x[0] === r), P = PERIODS.find(x => x[0] === p); return r === 'all' ? p >= 240 : R[2] / P[2] <= 2200 && R[2] / P[2] >= 6; };
const DEFAULT_P = { '1d': 15, '5d': 60, '1m': 240, '3m': 1440, all: 1440 };
const GROUPS = [0, 0.0001, 0.001, 0.01];
const KIND_KEY = 'p1w_dh_chart', readKind = () => { try { return localStorage.getItem(KIND_KEY) === 'line' ? 'line' : 'candles'; } catch { return 'candles'; } };
const S = { kind: readKind(), range: '1d', period: 15, view: 'price', tab: 'chart', side: 'both', unit: 'noid', group: 0, filter: 0, sum: null, book: null, trades: null, candles: null, circ: null,
  hover: null, geo: null, seen: null, fresh: new Set(), pick: null, timers: [], err: {} };
const alive = () => Boolean(el('nm-root'));
const cssVar = (n, fb) => { try { return getComputedStyle(el('nm-root')).getPropertyValue(n).trim() || fb; } catch { return fb; } };
const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dayTime = t => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const seg = (id, label, items, cur) => `<div class="nm-seg" id="${id}" role="radiogroup" aria-label="${esc(label)}">${items.map(([k, t]) => `<button type="button" role="radio" data-k="${esc(String(k))}" aria-checked="${String(k) === String(cur)}" class="${String(k) === String(cur) ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;
const skel = n => Array.from({ length: n }, () => '<div class="nm-skel"></div>').join('');

export function renderNoid() {
  return `<div class="pw9 nm" id="nm-root" data-tab="${S.tab}">
  <div class="nm-head"><div><a class="pw9-eyebrow dx-home" href="#Swap">← Markets</a><h1>NOID/USDT</h1></div>
   <div class="nm-upd" id="nm-upd" data-live="wait"><i aria-hidden="true"></i><span id="nm-upd-t">Loading…</span></div></div>

  <section class="nm-top" aria-label="NOID/USDT price and volume">
   <div class="nm-price"><b class="nm-px" id="nm-px">—</b><span class="nm-chg" id="nm-chg" data-dir="flat"></span>
    <div class="nm-bas" id="nm-bas">Bid — · Ask — · Spread —</div></div>
   <dl class="nm-stats" id="nm-stats">
    <div class="nm-big"><dt>24h volume</dt><dd id="nm-vol">—</dd><small id="nm-voln">—</small></div>
    <div><dt>24h trades</dt><dd id="nm-cnt">—</dd></div>
    <div><dt>24h high</dt><dd id="nm-hi">—</dd></div>
    <div><dt>24h low</dt><dd id="nm-lo">—</dd></div>
    <div><dt>Market cap</dt><dd id="nm-cap">—</dd></div>
    <div><dt>Circulating</dt><dd id="nm-circ">—</dd></div>
    <div class="nm-7d"><dt id="nm-7d-l">7-day volume</dt><dd id="nm-7d">—</dd><div class="nm-spark" id="nm-spark" aria-hidden="true"></div></div>
   </dl>
  </section>

  <div class="nm-tabs" role="tablist" aria-label="Section">${[['chart', 'Chart'], ['book', 'Book'], ['trades', 'Trades']].map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}" class="${S.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>

  <div class="nm-grid">
   <section class="nm-panel nm-chartp" data-p="chart" aria-label="Chart">
    <div class="nm-bar">${seg('nm-view', 'Chart', [['price', 'Price'], ['depth', 'Depth'], ['daily', 'Daily volume']], S.view)}
     <div class="nm-ctl" id="nm-ctl">${seg('nm-kind', 'Chart type', [['candles', 'Candles'], ['line', 'Line']], S.kind)}${seg('nm-period', 'Candle size', PERIODS.map(p => [p[0], p[1]]), S.period)}${seg('nm-range', 'Time range', RANGES.map(r => [r[0], r[1]]), S.range)}</div></div>
    <p class="nm-since" id="nm-since" hidden></p>
    <div class="nm-read" id="nm-read" aria-live="off">&nbsp;</div>
    <div class="nm-chart" id="nm-chart"><canvas id="nm-cv" aria-label="NOID/USDT chart"></canvas><div class="nm-empty" id="nm-empty">${skel(1)}</div></div>
   </section>

   <section class="nm-panel nm-bookp" data-p="book" aria-label="Order book">
    <div class="nm-bar"><h2>Order book</h2>${seg('nm-side', 'Sides', [['both', 'Both'], ['bids', 'Bids'], ['asks', 'Asks']], S.side)}</div>
    <div class="nm-bar nm-bar2">${seg('nm-unit', 'Amounts in', [['noid', 'NOID'], ['usdt', 'USDT']], S.unit)}
     <label class="nm-grp">Group <select id="nm-group" aria-label="Price grouping">${GROUPS.map(g => `<option value="${g}"${g === S.group ? ' selected' : ''}>${g ? g : 'None'}</option>`).join('')}</select></label></div>
    <div class="nm-imb" id="nm-imb" hidden><span class="nm-imb-b" id="nm-imb-b"></span><span class="nm-imb-a" id="nm-imb-a"></span></div><p class="nm-imbt" id="nm-imbt">&nbsp;</p>
    <div class="nm-bh"><span>Price (USDT)</span><span id="nm-bh-a">Amount (NOID)</span><span>Total</span></div>
    <div class="nm-book" id="nm-book">${skel(10)}</div>
    <p class="nm-sweep" id="nm-sweep">Tap a level to see the exact cost to buy or sell down to it.</p>
   </section>

   <section class="nm-panel nm-tradesp" data-p="trades" aria-label="Trades">
    <div class="nm-bar"><h2>Trades</h2>${seg('nm-filter', 'Size filter', [[0, 'All'], [100, '$100+'], [500, '$500+']], S.filter)}</div>
    <div class="nm-ts"><span id="nm-vwap">VWAP —</span><span id="nm-bsl">&nbsp;</span></div>
    <div class="nm-bs" id="nm-bs" hidden><span class="nm-bs-b" id="nm-bs-b"></span><span class="nm-bs-s" id="nm-bs-s"></span></div>
    <div class="nm-th"><span>Time</span><span>Side</span><span>Price</span><span>NOID</span><span>Value</span></div>
    <div class="nm-trades" id="nm-trades">${skel(10)}</div>
   </section>
  </div>
  <p class="market-disclosure">Market data for NOID/USDT is shown for information only, not advice. Parano1d World doesn't operate an exchange and nothing on this page places a trade.</p>
 </div>`;
}

function paintHead() {
  const s = S.sum, now = Date.now(), live = s && !isStale(s.at, now + 0) , tk = live ? s.ticker : null, top = S.book && !isStale(S.book.at, now) ? topOfBook(S.book) : null;
  const set = (id, v) => { const n = el(id); if (n && n.textContent !== v) n.textContent = v; };
  const px = S.trades && !isStale(S.trades.at, now) && S.trades.trades[0] ? S.trades.trades[0][2] : tk?.last ?? null;
  set('nm-px', px == null ? '—' : '$' + fmtPx(px));
  const chg = el('nm-chg'); if (chg) { const c = tk?.changePct; chg.textContent = c == null ? '' : (c > 0 ? '▲ ' : c < 0 ? '▼ ' : '') + fmtPct(c) + ' 24h'; chg.dataset.dir = c > 0 ? 'up' : c < 0 ? 'down' : 'flat'; }
  set('nm-bas', top && top.mid != null ? `Bid ${fmtPx(top.bid)} · Ask ${fmtPx(top.ask)} · Spread ${fmtPct(top.spreadPct, false)} (${fmtPx(top.spread)} USDT)` : 'Bid — · Ask — · Spread —');
  set('nm-vol', fmtUsd(tk?.volUsdt)); set('nm-voln', tk ? fmtAmt(tk.volNoid) + ' NOID' : '—'); set('nm-hi', tk ? fmtPx(tk.high) : '—'); set('nm-lo', tk ? fmtPx(tk.low) : '—');
  const st = S.trades && !isStale(S.trades.at, now) ? (S.trades.stats || tradeStats(S.trades.trades, now)) : null;
  set('nm-cnt', st && st.complete ? st.count.toLocaleString('en-US') : '—');
  set('nm-cap', S.circ && px ? fmtUsd(S.circ * px) : '—'); set('nm-circ', S.circ ? fmtAmt(S.circ) : '—');
  const days = live ? s.days : null, w = live ? s.week : null; set('nm-7d', w ? fmtUsd(w.usdt) : '—');
  set('nm-7d-l', w && !w.complete ? 'Volume since ' + new Date(w.firstAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '7-day volume');
  const sp = el('nm-spark'); if (sp) { const d = (days || []).slice(-30), mx = Math.max(1, ...d.map(x => x[1])); const key = d.map(x => x[1]).join(','); if (sp.dataset.k !== key) { sp.dataset.k = key; sp.replaceChildren(...d.map(x => { const i = document.createElement('i'); i.style.setProperty('--h', Math.max(4, x[1] / mx * 100) + '%'); i.title = new Date(x[0]).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' }) + ' (UTC day): ' + fmtUsd(x[1]); return i; })); } }
  const at = Math.max(S.book?.at || 0, S.trades?.at || 0, s?.at || 0), u = el('nm-upd');
  if (u) { const stale = isStale(at, now); u.dataset.live = !at ? (Object.keys(S.err).length ? 'off' : 'wait') : stale ? 'off' : 'on';
    set('nm-upd-t', !at ? (Object.keys(S.err).length ? 'Data unavailable' : 'Loading…') : stale ? 'Data unavailable · last update ' + clock(at) : 'Updated ' + Math.max(0, Math.round((now - at) / 1000)) + 's ago'); }
}

function paintBook() {
  const box = el('nm-book'); if (!box) return; const now = Date.now(), b = S.book;
  if (!b) { if (S.err.book) setHTML(box, '<p class="nm-na">Data unavailable</p>'); return; }
  if (isStale(b.at, now)) { setHTML(box, '<p class="nm-na">Data unavailable</p>'); el('nm-imb').hidden = true; el('nm-imbt').textContent = ' '; return; }
  const N = S.side === 'both' ? 12 : 26, asks = withTotals(groupBook(b.asks, S.group, 'asks')).slice(0, N), bids = withTotals(groupBook(b.bids, S.group, 'bids')).slice(0, N), top = topOfBook(b);
  if (!asks.length && !bids.length) { setHTML(box, '<p class="nm-na">The book is empty right now.</p>'); return; }
  const mx = Math.max(asks.at(-1)?.cumQ || 0, bids.at(-1)?.cumQ || 0) || 1, u = S.unit === 'usdt';
  const row = (r, side, i) => `<button type="button" class="nm-row ${side}${S.pick && S.pick.side === side && S.pick.i === i ? ' pick' : ''}" data-side="${side}" data-i="${i}" data-w="${(r.cumQ / mx * 100).toFixed(1)}"><span>${fmtPx(r.p)}</span><span>${u ? fmtAmt(r.q) : fmtAmt(r.a)}</span><span>${u ? fmtAmt(r.cumQ) : fmtAmt(r.cumA)}</span></button>`;
  setHTML(box, `${S.side !== 'bids' ? asks.map((r, i) => row(r, 'ask', i)).reverse().join('') : ''}
   <div class="nm-mid"><b>${top.mid != null ? fmtPx(top.mid) : '—'}</b><span>${top.mid != null ? 'Mid · spread ' + fmtPct(top.spreadPct, false) : 'One side of the book is empty'}</span></div>
   ${S.side !== 'asks' ? bids.map((r, i) => row(r, 'bid', i)).join('') : ''}`);
  box.querySelectorAll('.nm-row').forEach(n => { n.style.setProperty('--w', n.dataset.w + '%'); const f = () => { S.pick = { side: n.dataset.side, i: Number(n.dataset.i) }; paintSweep(); box.querySelectorAll('.nm-row.pick').forEach(x => x.classList.remove('pick')); n.classList.add('pick'); }; n.onclick = f; n.onmouseenter = f; });
  el('nm-bh-a').textContent = u ? 'Value (USDT)' : 'Amount (NOID)';
  const im = imbalance(b), bar = el('nm-imb'); bar.hidden = !im;
  if (im) { el('nm-imb-b').style.setProperty('--w', im.bidsPct.toFixed(1) + '%'); el('nm-imb-a').style.setProperty('--w', im.asksPct.toFixed(1) + '%'); el('nm-imbt').textContent = `${im.bidsPct.toFixed(0)} % bids · ${im.asksPct.toFixed(0)} % asks (within 10 % of mid)`; } else el('nm-imbt').textContent = ' ';
  paintSweep();
}
function paintSweep() {
  const n = el('nm-sweep'), b = S.book; if (!n) return;
  if (!b || !S.pick || isStale(b.at, Date.now())) { n.textContent = 'Tap a level to see the exact cost to buy or sell down to it.'; return; }
  const ask = S.pick.side === 'ask', lv = groupBook(ask ? b.asks : b.bids, S.group, ask ? 'asks' : 'bids'), r = sweep(lv, S.pick.i);
  n.textContent = r ? `${ask ? 'Buy' : 'Sell'} ${fmtAmt(r.noid)} NOID down to ${fmtPx(r.worst)}: ${ask ? 'costs' : 'returns'} ${fmtAmt(r.usdt)} USDT · average ${fmtPx(r.avg)} · book as of ${clock(b.at)}` : 'Tap a level to see the exact cost to buy or sell down to it.';
}

function paintTrades() {
  const box = el('nm-trades'); if (!box) return; const now = Date.now(), t = S.trades;
  if (!t || isStale(t.at, now)) { if (t || S.err.trades) { setHTML(box, '<p class="nm-na">Data unavailable</p>'); el('nm-bs').hidden = true; el('nm-vwap').textContent = 'VWAP —'; el('nm-bsl').textContent = ' '; } return; }
  const rows = t.trades.filter(x => x[2] * x[3] >= S.filter).slice(0, 60);
  setHTML(box, rows.length ? rows.map(([id, ms, p, a, s]) => `<div class="nm-tr ${s ? 'buy' : 'sell'}${S.fresh.has(id) ? ' new' : ''}"><span>${esc(clock(ms))}</span><span>${s ? 'Buy' : 'Sell'}</span><span>${fmtPx(p)}</span><span>${fmtAmt(a)}</span><span>${fmtUsd(p * a)}</span></div>`).join('') : '<p class="nm-na">No trades of that size in the recent list.</p>');
  const st = t.stats || tradeStats(t.trades, now), lab = st ? (st.complete ? '24h' : 'since ' + dayTime(st.since)) : '';
  el('nm-vwap').textContent = st && st.vwap != null ? `VWAP ${fmtPx(st.vwap)} (${lab})` : 'VWAP —';
  const bs = el('nm-bs'); bs.hidden = !(st && st.buyPct != null);
  if (st && st.buyPct != null) { el('nm-bs-b').style.setProperty('--w', st.buyPct.toFixed(1) + '%'); el('nm-bs-s').style.setProperty('--w', st.sellPct.toFixed(1) + '%');
    el('nm-bsl').textContent = `Buys ${fmtUsd(st.buyUsdt)} (${st.buyPct.toFixed(0)} %) · Sells ${fmtUsd(st.sellUsdt)} (${st.sellPct.toFixed(0)} %) · ${lab}`; } else el('nm-bsl').textContent = ' ';
}

function draw() {
  const cv = el('nm-cv'), box = el('nm-chart'), empty = el('nm-empty'); if (!cv || !box) return;
  const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const font = n => `${n}px ui-monospace, SFMono-Regular, Menlo, monospace`, muted = cssVar('--pw9m', '#7f9c8a'), line = cssVar('--pw9l', 'rgba(127,156,138,.25)'), up = cssVar('--up', '#19b36b'), dn = cssVar('--dn', '#e5484d');
  const say = t => { empty.hidden = false; empty.textContent = t; }; const now = Date.now();
  el('nm-ctl').hidden = S.view !== 'price'; const since = el('nm-since'); since.hidden = true; S.geo = null;
  if (S.view === 'depth') {
    const b = S.book; if (!b || isStale(b.at, now)) return say(b || S.err.book ? 'Data unavailable' : 'Loading the order book…');
    const top = topOfBook(b); if (top.mid == null) return say('The book is empty right now.');
    const lim = 0.15, bids = withTotals(b.bids.filter(x => x[0] >= top.mid * (1 - lim))), asks = withTotals(b.asks.filter(x => x[0] <= top.mid * (1 + lim)));
    if (!bids.length || !asks.length) return say('The book is empty right now.'); empty.hidden = true;
    const lo = top.mid * (1 - lim), hi = top.mid * (1 + lim), mx = Math.max(bids.at(-1).cumA, asks.at(-1).cumA), padB = 22, padT = 10, X = p => (p - lo) / (hi - lo) * w, Y = v => padT + (1 - v / mx) * (h - padT - padB);
    const area = (rows, col, edge) => { g.beginPath(); g.moveTo(X(rows[0].p), Y(0)); let last = 0; for (const r of rows) { g.lineTo(X(r.p), Y(last)); g.lineTo(X(r.p), Y(r.cumA)); last = r.cumA; } g.lineTo(X(edge), Y(last)); g.lineTo(X(edge), Y(0)); g.closePath(); g.fillStyle = col + '33'; g.fill(); g.strokeStyle = col; g.lineWidth = 1.8; g.stroke(); };
    area(bids, up, lo); area(asks, dn, hi);
    g.fillStyle = muted; g.font = font(10.5); for (const f of [0, .25, .5, .75, 1]) { const p = lo + (hi - lo) * f, t = fmtPx(p); g.fillText(t, Math.min(w - g.measureText(t).width - 2, Math.max(2, X(p) - 18)), h - 6); }
    g.fillText(fmtAmt(mx) + ' NOID', 4, padT + 10); g.strokeStyle = muted; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(top.mid), padT); g.lineTo(X(top.mid), h - padB); g.stroke(); g.setLineDash([]);
    el('nm-read').textContent = `Depth within 15 % of mid ${fmtPx(top.mid)} · bids ${fmtAmt(bids.at(-1).cumA)} NOID · asks ${fmtAmt(asks.at(-1).cumA)} NOID · as of ${clock(b.at)}`; return;
  }
  if (S.view === 'daily') {
    const s = S.sum, d = s && !isStale(s.at, now) ? s.days.slice(-30) : null; if (!d) return say(s || S.err.summary ? 'Data unavailable' : 'Loading daily volume…'); if (!d.length) return say('No daily volume yet.'); empty.hidden = true;
    const mx = Math.max(1, ...d.map(x => x[1])), padB = 22, padT = 16, bw = w / d.length; S.geo = { kind: 'daily', n: d.length, bw, d };
    d.forEach((x, i) => { const bh = Math.max(1, x[1] / mx * (h - padT - padB)); g.fillStyle = up; g.globalAlpha = S.hover === i ? 1 : 0.6; g.fillRect(i * bw + bw * 0.14, h - padB - bh, bw * 0.72, bh); }); g.globalAlpha = 1;
    g.fillStyle = muted; g.font = font(10.5); const fd = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
    for (const i of [0, Math.floor(d.length / 2), d.length - 1]) g.fillText(fd(d[i][0]), Math.min(w - 44, Math.max(0, i * bw)), h - 6); g.fillText(fmtUsd(mx), 4, 11);
    const k = S.hover != null && d[S.hover] ? S.hover : d.length - 1, today = k === d.length - 1;
    el('nm-read').textContent = `${fd(d[k][0])}${today ? ' (today so far, UTC)' : ''}: ${fmtUsd(d[k][1])} · ${fmtAmt(d[k][2])} NOID · ${d.length} day${d.length === 1 ? '' : 's'} shown`; return;
  }
  const C = S.candles && S.candles.range === S.range && S.candles.period === S.period ? S.candles : null;
  if (!C) return say(S.err.candles ? 'Data unavailable' : 'Loading the chart…'); const c = S.trades && !isStale(S.trades.at, Date.now()) ? liveBars(C.candles, C.barMs, S.trades.trades) : C.candles; if (c.length < 2) return say('No candles for this range yet.'); empty.hidden = true;
  const R = RANGES.find(x => x[0] === S.range);
  if (C.complete === false && C.firstAt) { since.hidden = false; since.textContent = `Since ${dayTime(C.firstAt)} (not a full ${R[1]} yet)`; }
  const padR = 62, padT = 8, volH = Math.round(h * 0.2), mainB = h - volH - 20, pw = w - padR, lo = Math.min(...c.map(b => b[3])), hi = Math.max(...c.map(b => b[2])), span = (hi - lo) || hi * 0.01, y = v => padT + (hi + span * 0.06 - v) / (span * 1.12) * (mainB - padT), x = i => (i + 0.5) / c.length * pw;
  g.font = font(10.5); g.fillStyle = muted; g.strokeStyle = line; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = lo + span * k / 4, yy = Math.round(y(v)) + 0.5; g.globalAlpha = .5; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, yy); g.lineTo(pw, yy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.fillText(fmtPx(v), pw + 6, yy + 4); }
  const vmax = Math.max(1, ...c.map(b => b[5])), cw = Math.max(1.5, Math.min(13, pw / c.length * 0.7));
  c.forEach((b, i) => { const X = Math.round(x(i)) + 0.5, upb = b[4] >= b[1], col = upb ? up : dn; g.fillStyle = col; g.strokeStyle = col;
    if (b[5] > 0) { const bh = Math.max(1, b[5] / vmax * (volH - 4)); g.globalAlpha = S.hover === i ? .9 : .35; g.fillRect(X - cw / 2, h - 18 - bh, cw, bh); g.globalAlpha = 1; }
    if (S.kind === 'line') return; g.beginPath(); g.moveTo(X, y(b[2])); g.lineTo(X, y(b[3])); g.stroke(); const top = y(Math.max(b[1], b[4])), bot = y(Math.min(b[1], b[4])); g.fillRect(X - cw / 2, top, cw, Math.max(1.5, bot - top)); });
  if (S.kind === 'line') { const lcol = c.at(-1)[4] >= c[0][1] ? up : dn, gr = g.createLinearGradient(0, padT, 0, mainB); gr.addColorStop(0, lcol + '55'); gr.addColorStop(1, lcol + '00');
    g.beginPath(); c.forEach((b, i) => i ? g.lineTo(x(i), y(b[4])) : g.moveTo(x(i), y(b[4]))); g.lineTo(x(c.length - 1), mainB); g.lineTo(x(0), mainB); g.closePath(); g.fillStyle = gr; g.fill();
    g.beginPath(); c.forEach((b, i) => i ? g.lineTo(x(i), y(b[4])) : g.moveTo(x(i), y(b[4]))); g.strokeStyle = lcol; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(); g.lineWidth = 1;
    if (S.hover != null && c[S.hover]) { g.fillStyle = lcol; g.beginPath(); g.arc(x(S.hover), y(c[S.hover][4]), 3.5, 0, Math.PI * 2); g.fill(); } }
  const last = c.at(-1), ly = y(last[4]), lc = last[4] >= c[0][1] ? up : dn; g.strokeStyle = lc; g.globalAlpha = .5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, ly + .5); g.lineTo(pw, ly + .5); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  g.fillStyle = lc; g.fillRect(pw + 2, ly - 9, padR - 4, 18); g.fillStyle = '#04140b'; g.font = 'bold ' + font(10.5); g.fillText(fmtPx(last[4]), pw + 5, ly + 4);
  g.fillStyle = muted; g.font = font(10); const ft = t => C.barMs >= 86_400_000 || R[2] > 5 * 86_400_000 || !R[2] ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }) : R[2] > 86_400_000 ? new Date(t).toLocaleString([], { day: 'numeric', hour: 'numeric' }) : new Date(t).toLocaleTimeString([], { hour: 'numeric' });
  for (const i of [0, Math.floor(c.length / 3), Math.floor(c.length * 2 / 3)]) g.fillText(ft(c[i][0]), Math.min(pw - 46, Math.max(0, x(i) - 14)), h - 4);
  if (S.hover != null && c[S.hover]) { const X = x(S.hover); g.strokeStyle = muted; g.globalAlpha = .6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X, padT); g.lineTo(X, h - 18); g.moveTo(0, y(c[S.hover][4])); g.lineTo(pw, y(c[S.hover][4])); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  S.geo = { kind: 'price', n: c.length, pw };
  const b = c[S.hover ?? c.length - 1] || last, ch = (b[4] / b[1] - 1) * 100;
  el('nm-read').textContent = `${dayTime(b[0])}  O ${fmtPx(b[1])}  H ${fmtPx(b[2])}  L ${fmtPx(b[3])}  C ${fmtPx(b[4])}  V ${fmtAmt(b[5])} NOID  ${fmtPct(ch)}`;
}
function wireChart() {
  const cv = el('nm-cv'); if (!cv) return;
  const at = e => { const G = S.geo; if (!G) return null; const r = cv.getBoundingClientRect(), xx = e.clientX - r.left, i = G.kind === 'daily' ? Math.floor(xx / G.bw) : Math.floor(xx / G.pw * G.n); return i >= 0 && i < G.n ? i : null; };
  const mv = e => { const i = at(e); if (i !== S.hover) { S.hover = i; draw(); } };
  cv.addEventListener('pointermove', mv); cv.addEventListener('pointerdown', mv);
  for (const ev of ['pointerleave', 'pointercancel']) cv.addEventListener(ev, () => { if (S.hover != null) { S.hover = null; draw(); } });
  let rt = 0; const onR = () => { clearTimeout(rt); rt = setTimeout(() => { if (alive()) draw(); else window.removeEventListener('resize', onR); }, 120); }; window.addEventListener('resize', onR);
}

const get = v => apiGet('/api/explorer/noidusdt?v=' + v, { timeoutMs: 9000 }).then(r => r.data || r);
async function load(kind) {
  try {
    if (kind === 'summary') S.sum = await get('summary');
    else if (kind === 'book') { S.book = await get('book'); }
    else if (kind === 'trades') { const t = await get('trades'); S.restAt = Date.now();
      const have = new Set(t.trades.map(tradeKey)), newest = t.trades[0] ? t.trades[0][1] : 0, keep = (S.pushed || []).filter(x => x[1] >= newest && !have.has(tradeKey(x)) && Date.now() - x[1] < 120_000);
      S.pushed = keep; if (keep.length) t.trades = [...keep, ...t.trades].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 200);
      if (S.seen) { S.fresh = new Set(t.trades.filter(x => !S.seen.has(x[0])).map(x => x[0])); } S.seen = new Set(t.trades.map(x => x[0])); S.trades = t; }
    else if (kind === 'candles') { const r = S.range, p = S.period, c = await get(`candles&range=${r}&period=${p}`); if (r === S.range && p === S.period) S.candles = c; }
    delete S.err[kind];
  } catch (e) { S.err[kind] = String(e?.message || e); }
  if (!alive()) return;
  paintHead(); if (kind === 'book') { paintBook(); if (S.view === 'depth') draw(); } if (kind === 'trades') { paintTrades(); if (S.view === 'price') draw(); } if (kind === 'candles' || kind === 'summary') draw();
}
function wireSeg(id, fn) { const box = el(id); if (!box) return; box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (b.disabled) return; box.querySelectorAll('[data-k]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); fn(b.dataset.k); }); }
function syncPeriods() { const box = el('nm-period'); if (!box) return; if (!okCombo(S.range, S.period)) S.period = DEFAULT_P[S.range];
  box.querySelectorAll('[data-k]').forEach(b => { const p = Number(b.dataset.k), ok = okCombo(S.range, p); b.disabled = !ok; b.classList.toggle('on', p === S.period); b.setAttribute('aria-checked', String(p === S.period)); }); }

const tradeKey = x => `${Math.floor(x[1] / 1000)}|${x[2]}|${x[3]}|${x[4]}`;
let es = null, esT = 0;
function onPushed(m) {
  if (!alive() || !S.trades || !m || typeof m !== 'object' || !Array.isArray(m.trades) || m.trades.length > 200) return;
  const have = new Set(S.trades.trades.map(tradeKey)), now = Date.now(), add = [];
  for (const x of m.trades) {
    if (!Array.isArray(x) || x.length !== 5 || !Number.isSafeInteger(x[0]) || !(x[2] > 0) || !(x[3] > 0) || !Number.isFinite(x[1]) || x[1] > now + 120_000 || (x[4] !== 0 && x[4] !== 1)) continue;
    const k = tradeKey(x); if (have.has(k) || S.seen?.has(x[0])) continue; have.add(k); add.push(x);
  }
  if (!add.length) return;
  S.pushed = [...add, ...(S.pushed || [])].slice(0, 100);
  S.trades = { ...S.trades, at: now, trades: [...add, ...S.trades.trades].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 200) };
  S.fresh = new Set(add.map(x => x[0])); for (const x of add) S.seen?.add(x[0]);
  paintHead(); paintTrades(); if (S.view === 'price') draw();
}
function closeStream() { clearTimeout(esT); esT = 0; if (es) { try { es.close(); } catch {} es = null; } S.live = false; }
function openStream() {
  clearTimeout(esT); esT = 0;
  if (es || !alive() || document.hidden || typeof EventSource === 'undefined') return;
  let me; try { me = es = new EventSource('/api/explorer/noidusdt-stream'); } catch { es = null; return; }
  me.addEventListener('hello', () => { if (es === me) S.live = true; });
  me.addEventListener('trades', e => { if (es !== me) return; S.live = true; let m = null; try { m = JSON.parse(e.data); } catch {} onPushed(m); });
  me.onerror = () => { if (es !== me) return; S.live = false; if (me.readyState === 2) { es = null; if (alive()) esT = setTimeout(openStream, 30_000); } };
}

export function attachNoid() {
  for (const t of S.timers) clearInterval(t); S.timers = []; closeStream(); Object.assign(S, { sum: null, book: null, trades: null, candles: null, hover: null, seen: null, fresh: new Set(), pick: null, err: {}, pushed: [], live: false, restAt: 0 });
  const root = el('nm-root'); if (!root) return;
  root.querySelectorAll('.nm-tabs [data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; root.dataset.tab = S.tab; root.querySelectorAll('.nm-tabs [data-tab]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); if (S.tab === 'chart') draw(); });
  wireSeg('nm-kind', k => { S.kind = k; try { localStorage.setItem(KIND_KEY, k); } catch {} draw(); });
  wireSeg('nm-view', k => { S.view = k; S.hover = null; draw(); });
  wireSeg('nm-range', k => { S.range = k; S.hover = null; syncPeriods(); draw(); load('candles'); });
  wireSeg('nm-period', k => { S.period = Number(k); S.hover = null; draw(); load('candles'); });
  wireSeg('nm-side', k => { S.side = k; S.pick = null; paintBook(); });
  wireSeg('nm-unit', k => { S.unit = k; paintBook(); });
  wireSeg('nm-filter', k => { S.filter = Number(k); paintTrades(); });
  el('nm-group').onchange = e => { S.group = Number(e.target.value) || 0; S.pick = null; paintBook(); };
  syncPeriods(); wireChart(); paintHead(); draw();
  apiGet('/api/explorer/network').then(r => { const c = Number((r.data || r).circulatingMicro); if (c > 0 && alive()) { S.circ = c / 1e6; paintHead(); } }, () => {});
  const onVis = () => { if (!alive()) { document.removeEventListener('visibilitychange', onVis); closeStream(); return; } if (document.hidden) closeStream(); else { openStream(); for (const k of ['trades', 'candles', 'summary', 'book']) load(k); } };
  document.addEventListener('visibilitychange', onVis);
  const every = (kind, ms) => { load(kind); S.timers.push(setInterval(() => { if (!alive()) { for (const t of S.timers) clearInterval(t); S.timers = []; closeStream(); document.removeEventListener('visibilitychange', onVis); return; }
    if (kind === 'trades' && S.live && Date.now() - S.restAt < 12_000) return;
    if (!document.hidden) load(kind); }, ms)); };
  every('summary', 15_000); every('book', 5_000); every('trades', 4_000); every('candles', 20_000);
  openStream();
  S.timers.push(setInterval(() => { if (alive()) { paintHead(); const now = Date.now(); if (S.book && isStale(S.book.at, now)) paintBook(); if (S.trades && isStale(S.trades.at, now)) paintTrades(); } }, 1000));
}
