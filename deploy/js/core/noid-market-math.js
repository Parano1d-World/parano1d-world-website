
export function groupBook(levels, step, side) {
  if (!(step > 0)) return levels.map(([p, a]) => [p, a]);
  const m = new Map(), f = side === 'asks' ? Math.ceil : Math.floor;
  for (const [p, a] of levels) { const k = Number((f(Number((p / step).toFixed(6))) * step).toPrecision(12)); m.set(k, (m.get(k) || 0) + a); }
  return [...m.entries()].sort((x, y) => side === 'asks' ? x[0] - y[0] : y[0] - x[0]);
}
export function withTotals(levels) { let ca = 0, cq = 0; return levels.map(([p, a]) => { ca += a; cq += p * a; return { p, a, q: p * a, cumA: ca, cumQ: cq }; }); }
export function sweep(levels, i) {
  if (!levels.length || i < 0 || i >= levels.length) return null; let noid = 0, usdt = 0;
  for (let k = 0; k <= i; k++) { noid += levels[k][1]; usdt += levels[k][0] * levels[k][1]; }
  return noid > 0 ? { noid, usdt, avg: usdt / noid, worst: levels[i][0] } : null;
}
export function topOfBook(book) {
  const bid = book?.bids?.[0]?.[0] ?? null, ask = book?.asks?.[0]?.[0] ?? null;
  if (bid == null || ask == null) return { bid, ask, mid: null, spread: null, spreadPct: null };
  const mid = (bid + ask) / 2; return { bid, ask, mid, spread: ask - bid, spreadPct: (ask - bid) / mid * 100 };
}
export function imbalance(book, pct = 10) {
  const { mid } = topOfBook(book); if (mid == null) return null;
  const sum = (rows, ok) => rows.reduce((s, [p, a]) => ok(p) ? s + p * a : s, 0);
  const b = sum(book.bids, p => p >= mid * (1 - pct / 100)), a = sum(book.asks, p => p <= mid * (1 + pct / 100)), t = a + b;
  return t > 0 ? { bidsPct: b / t * 100, asksPct: a / t * 100, bidsUsdt: b, asksUsdt: a } : null;
}
export function tradeStats(trades, now, windowMs = 86_400_000) {
  if (!Array.isArray(trades) || !trades.length) return null;
  const from = now - windowMs, oldest = trades.reduce((m, t) => Math.min(m, t[1]), Infinity), inWin = trades.filter(t => t[1] >= from);
  let buy = 0, sell = 0, noid = 0; for (const [, , p, a, s] of inWin) { const q = p * a; noid += a; if (s) buy += q; else sell += q; }
  const usdt = buy + sell;
  return { complete: oldest <= from, since: Math.max(oldest, from), count: inWin.length, usdt, noid, vwap: noid > 0 ? usdt / noid : null,
    buyUsdt: buy, sellUsdt: sell, buyPct: usdt > 0 ? buy / usdt * 100 : null, sellPct: usdt > 0 ? sell / usdt * 100 : null };
}
export function sumDays(days, n) { if (!Array.isArray(days) || days.length < n) return null; const d = days.slice(-n); return { usdt: d.reduce((s, x) => s + x[1], 0), noid: d.reduce((s, x) => s + x[2], 0), from: d[0][0] }; }

const grp = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPx = v => v == null || !Number.isFinite(v) ? '—' : v >= 1 ? grp(v, 4) : v >= 0.01 ? grp(v, 5) : v.toPrecision(4);
export const fmtAmt = v => v == null || !Number.isFinite(v) ? '—' : v >= 1e6 ? grp(v / 1e6, 2) + 'M' : v >= 1e4 ? grp(v / 1e3, 1) + 'K' : v >= 100 ? grp(v, 0) : grp(v, 2);
export const fmtUsd = v => v == null || !Number.isFinite(v) ? '—' : '$' + (v >= 1e9 ? grp(v / 1e9, 2) + 'B' : v >= 1e6 ? grp(v / 1e6, 2) + 'M' : v >= 1e4 ? grp(v / 1e3, 1) + 'K' : grp(v, 2));
export const fmtPct = (v, sign = true) => v == null || !Number.isFinite(v) ? '—' : (sign && v > 0 ? '+' : '') + grp(v, 2) + '%';
export const STALE_MS = 45_000;
export const isStale = (at, now) => !(at > 0) || now - at > STALE_MS;

export function liveBars(candles, barMs, trades) {
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  if (!Array.isArray(candles) || !candles.length || !fin(barMs) || !(barMs > 0) || !Array.isArray(trades) || !trades.length) return candles;
  const lastBar = candles[candles.length - 1]; if (!Array.isArray(lastBar) || lastBar.length < 6 || !lastBar.slice(0, 6).every(fin)) return candles;
  const out = candles.slice(), lastStart = lastBar[0];
  const fresh = trades.filter(t => Array.isArray(t) && fin(t[0]) && fin(t[1]) && fin(t[2]) && fin(t[3]) && t[1] >= lastStart && t[2] > 0 && t[3] >= 0).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (!fresh.length) return candles;
  let cur = out[out.length - 1].slice(), seenId = new Set();
  let vSeen = 0;
  for (const t of fresh) {
    if (seenId.has(t[0])) continue; seenId.add(t[0]);
    const start = Math.floor(t[1] / barMs) * barMs;
    if (start > cur[0]) { cur[5] = Math.max(cur[5], vSeen); out[out.length - 1] = cur; const o = cur[4]; cur = [start, o, Math.max(o, t[2]), Math.min(o, t[2]), t[2], 0]; out.push(cur); vSeen = 0; }
    cur[2] = Math.max(cur[2], t[2]); cur[3] = Math.min(cur[3], t[2]); cur[4] = t[2]; vSeen += t[3];
  }
  cur[5] = Math.max(cur[5], vSeen); out[out.length - 1] = cur;
  return out;
}
