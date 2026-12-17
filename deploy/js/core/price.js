
export const FRESH_MS = 30 * 60_000, SKIP_MS = 5 * 60_000;
const KEY = 'p1w_price_v1', skip = new Map(), listeners = new Set();
let current = null, timer = null, inflight = null;
let paranoid = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
let BASE = '';
export function configurePrice({ base = '', isParanoid } = {}) { BASE = base; if (isParanoid) paranoid = isParanoid; }
const fresh = p => p && Number(p.usd) > 0 && Date.now() - Date.parse(p.updated) <= FRESH_MS && Date.parse(p.updated) <= Date.now() + 60_000;

async function one(path, origin) {
  if (skip.get(path) > Date.now()) return null;
  if (paranoid() && origin === 'backup') return null;
  try {
    const r = await fetch(path, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) });
    const p = r.ok ? await r.json() : null;
    if (fresh(p)) return { usd: String(p.usd), updated: p.updated, source: p.source, sources: Array.isArray(p.sources) ? p.sources : [], via: origin,
      volume24h: /^\d{1,15}(\.\d+)?$/.test(p.volume_24h_usd || '') ? Number(p.volume_24h_usd) : null,
      change24h: /^-?\d{1,4}(\.\d{1,2})?$/.test(p.change_24h_pct || '') ? Number(p.change_24h_pct) : null };
  } catch {}
  skip.set(path, Date.now() + SKIP_MS); return null;
}

export async function getPrice({ base = BASE } = {}) {
  if (inflight) return inflight;
  inflight = (async () => {
    let p = await one(base + '/api/explorer/price', 'node') || await one(base + '/api/price/backup', 'backup');
    if (p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
    else { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (fresh(s)) p = { ...s, via: 'saved' }; } catch {} }
    current = p; inflight = null; for (const f of listeners) try { f(p); } catch {}
    return p;
  })();
  return inflight;
}
export const lastPrice = () => (fresh(current) ? current : null);
export function sourceLine(p) {
  if (!p) return 'Price unavailable';
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(p.updated)) / 60000));
  if (p.via === 'saved') return `Saved price · ${mins} min old`;
  return p.via === 'node' ? 'Parano1d World price' : 'Backup price';
}
export const usd = (noid, p = lastPrice()) => { if (!p || !Number.isFinite(+noid)) return '—'; const v = +noid * +p.usd; return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 }); };
let gate = () => true; export const setPriceGate = f => { gate = typeof f === 'function' ? f : () => true; };
export function watchPrice(fn, opts) { if (!gate()) { try { fn(null); } catch {} return () => {}; } listeners.add(fn); if (current) fn(current); if (!timer) { getPrice(opts); timer = setInterval(() => { if (typeof document === 'undefined' || !document.hidden) getPrice(opts); }, 20_000); } return () => { listeners.delete(fn); if (!listeners.size) { clearInterval(timer); timer = null; } }; }
