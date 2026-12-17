import { apiGet } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { serverLookupsOn } from './privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const PERIODS = Object.freeze(['1H', '24H', '7D', '30D', '1Y', 'All']);
const H = 3600, D = 86400;
export const SPAN = Object.freeze({ '1H': H, '24H': D, '7D': 7 * D, '30D': 30 * D, '1Y': 365 * D, All: Infinity });
const CANDLE = { '1H': ['1d', 15], '24H': ['1d', 15], '7D': ['1m', 60], '30D': ['1m', 240], '1Y': ['all', 1440], All: ['all', 1440] };
const TOKEN_IV = { '1H': '5m', '24H': '15m', '7D': '1h', '30D': '4h', '1Y': '1d', All: '1d' };
const now = () => Math.floor(Date.now() / 1000);
const cache = new Map();
async function cached(key, ms, fn) { const c = cache.get(key); if (c && Date.now() - c.at < ms) return c.p; const p = fn(); cache.set(key, { at: Date.now(), p }); p.catch(() => cache.delete(key)); return p; }

export function noidUsd(period) {
  const [range, per] = CANDLE[period] || CANDLE['24H'];
  return cached(`px:${range}:${per}`, 60e3, async () => {
    const r = await apiGet(`/api/explorer/noidusdt?v=candles&range=${range}&period=${per}`, { timeoutMs: 9000 }), d = r.data || r;
    return (Array.isArray(d.candles) ? d.candles : []).filter(x => Array.isArray(x) && Number.isFinite(+x[0]) && +x[4] > 0).map(x => [Math.floor(+x[0] / 1000), +x[4]]);
  });
}

export function verifiedBalance(address) {
  return cached('vb:' + address, 30e3, async () => {
    try { const r = await apiGet('/api/explorer/address?id=' + encodeURIComponent(address)), b = r.data || r;
      if (typeof b.balanceMicro === 'string' && /^\d{1,30}$/.test(b.balanceMicro) && b.balanceProvenance === 'node-verified') { recordSnapshot(address, b.balanceMicro); return BigInt(b.balanceMicro); } } catch {}
    return null;
  });
}

const SNAP = 'p1w_bal_snap_v1', SNAP_MAX = 400;
function readSnaps() { try { const v = JSON.parse(localStorage.getItem(SNAP) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } }
export function recordSnapshot(address, micro) {
  if (!/^o1[a-z0-9]{20,140}$/.test(address || '') || !/^\d{1,30}$/.test(String(micro))) return;
  const all = readSnaps(), list = Array.isArray(all[address]) ? all[address] : [], last = list.at(-1), t = now();
  if (last && last[1] === String(micro) && t - last[0] < 600) return;
  list.push([t, String(micro)]); all[address] = list.slice(-SNAP_MAX);
  try { localStorage.setItem(SNAP, JSON.stringify(all)); } catch {}
}
const snapsOf = a => (readSnaps()[a] || []).filter(x => Array.isArray(x) && Number.isSafeInteger(x[0]) && /^\d{1,30}$/.test(String(x[1]))).map(([t, m]) => [t, BigInt(m)]);

export function balanceHistory(address) {
  return cached('bh:' + address, 60e3, async () => {
    let pts = [], events = [], complete = false, local = !serverLookupsOn();
    if (!local) try { const r = await apiGet('/api/explorer/balancehistory?id=' + encodeURIComponent(address), { timeoutMs: 12000 }), d = r.data || r;
      if (Array.isArray(d.points)) pts = d.points.filter(x => Array.isArray(x) && Number.isSafeInteger(x[0]) && /^\d{1,30}$/.test(String(x[1]))).map(([t, m]) => [t, BigInt(m)]);
      if (Array.isArray(d.events)) events = d.events.filter(x => Array.isArray(x) && Number.isSafeInteger(x[0]) && /^-?\d{1,30}$/.test(String(x[1]))).map(([t, m]) => [t, BigInt(m)]);
      complete = d.complete === true;
      if (pts.length) recordSnapshot(address, pts.at(-1)[1]);
    } catch {}
    const last = pts.length ? pts.at(-1)[0] : -1;
    for (const s of snapsOf(address)) if (s[0] > last) pts.push(s);
    pts.sort((a, b) => a[0] - b[0]);
    return { points: pts, events, complete, local };
  });
}
function at(h, t) {
  const p = h.points; if (!p.length) return null; let lo = 0, hi = p.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (p[m][0] <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  return k >= 0 ? p[k][1] : h.complete ? 0n : p[0][1];
}

export async function portfolioSeries(addresses, period = '24H') {
  const addrs = [...new Set(addresses)].filter(Boolean);
  const [px, hs] = await Promise.all([noidUsd(period).catch(() => []), Promise.all(addrs.map(a => balanceHistory(a)))]);
  const t1 = now(), from = period === 'All' ? Math.min(...hs.flatMap(h => h.points.slice(0, 1).map(p => p[0])), px[0]?.[0] ?? t1) : t1 - SPAN[period];
  const inWin = px.filter(([t]) => t >= from);
  const base = inWin.length ? inWin : px.slice(-1); if (!base.length) return null;
  const evs = hs.flatMap(h => h.events.filter(([t]) => t >= from && t <= t1));
  const priceAt = t => { let v = base[0][1]; for (const [s, c] of px) { if (s > t) break; v = c; } return v; };
  const ts = [...new Set([...base.map(x => x[0]), ...evs.map(e => e[0]), t1])].filter(t => t >= Math.min(from, base[0][0])).sort((a, b) => a - b);
  const live = px.at(-1)?.[1] ?? base.at(-1)[1];
  let partial = false;
  const noid = ts.map(t => { let s = 0n; for (const h of hs) { if (!h.complete && h.points.length && t < h.points[0][0]) partial = true; const v = at(h, t); if (v !== null) s += v; } return Number(s) / 1e6; });
  const usd = ts.map((t, i) => noid[i] * (i === ts.length - 1 ? live : priceAt(t)));
  const first = usd[0], last = usd.at(-1);
  let received = 0n, sent = 0n; for (const [, d] of evs) d > 0n ? received += d : sent -= d;
  return { period, times: ts, noid, usd, events: evs.map(([t, d]) => ({ t, delta: Number(d) / 1e6, i: ts.indexOf(t) })), partial: partial || hs.some(h => !h.points.length), local: hs.some(h => h.local),
    change: last - first, changePct: first > 0 ? (last - first) / first * 100 : null, high: Math.max(...usd), low: Math.min(...usd), received: Number(received) / 1e6, sent: Number(sent) / 1e6, price: live };
}

const ratioOver = (series, span) => {
  if (!series.length) return null; const t1 = series.at(-1)[0], t0 = t1 - span; if (series[0][0] > t0 + span * 0.1) return null;
  let then = series[0][1]; for (const [t, p] of series) { if (t > t0) break; then = p; } return then > 0 ? series.at(-1)[1] / then : null;
};
export async function noidChanges(periods = PERIODS.slice(0, 5)) {
  const out = {}; await Promise.all(periods.map(async p => { try { const r = ratioOver(await noidUsd(p), SPAN[p]); out[p] = r === null ? null : (r - 1) * 100; } catch { out[p] = null; } })); return out;
}
export async function tokenChanges(assetId, periods = PERIODS.slice(0, 5)) {
  const out = {}; await Promise.all(periods.map(async p => {
    try {
      const r = await cached(`mk:${assetId}:${TOKEN_IV[p]}`, 60e3, () => apiGet(`/api/explorer/market?id=${assetId}&interval=${TOKEN_IV[p]}`, { timeoutMs: 9000 }).then(x => x.data || x));
      const tok = (r.candles || []).filter(c => Number.isFinite(+c.time) && +c.close > 0).map(c => [+c.time, +c.close]);
      const tr = ratioOver(tok, SPAN[p]), nr = ratioOver(await noidUsd(p), SPAN[p]);
      out[p] = tr === null || nr === null ? null : (tr * nr - 1) * 100;
    } catch { out[p] = null; }
  })); return out;
}
export async function tokenSpark(assetId) {
  try { const r = await cached(`mk:${assetId}:15m`, 60e3, () => apiGet(`/api/explorer/market?id=${assetId}&interval=15m`, { timeoutMs: 9000 }).then(x => x.data || x));
    return (r.candles || []).filter(c => +c.close > 0 && +c.time >= now() - D).map(c => +c.close); } catch { return []; }
}
export async function noidSpark() { try { return (await noidUsd('24H')).filter(([t]) => t >= now() - D).map(x => x[1]); } catch { return []; } }
