const KEY = 'p1w_recent_sends_v1', WINDOW = 10 * 60_000, MAX_ROWS = 20;
const asked = new Set();
let store = null; export function setStoreForTests(s) { store = s; asked.clear(); }
const ls = () => store || globalThis.sessionStorage;
try { globalThis.localStorage?.removeItem(KEY); } catch {}
export function recent(now = Date.now()) {
  let list = []; try { list = JSON.parse(ls().getItem(KEY) || '[]'); } catch { list = []; }
  const keep = (Array.isArray(list) ? list : []).filter(r => r && typeof r.to === 'string' && /^\d{1,20}$/.test(String(r.micro)) && Number.isFinite(r.at) && r.at <= now + 60_000 && now - r.at < WINDOW).slice(-MAX_ROWS);
  try { if (keep.length !== list.length) keep.length ? ls().setItem(KEY, JSON.stringify(keep)) : ls().removeItem(KEY); } catch {}
  return keep;
}
export function record(to, micro, now = Date.now()) { const list = recent(now); list.push({ to, micro: String(micro), at: now }); try { ls().setItem(KEY, JSON.stringify(list.slice(-MAX_ROWS))); } catch {} }
export function shouldAsk(to, micro, { max = false, now = Date.now() } = {}) {
  if (max) return false; const k = to + '|' + String(micro); if (asked.has(k)) return false;
  const hit = recent(now).some(r => r.to === to && r.micro === String(micro)); if (hit) asked.add(k); return hit;
}
export const WINDOW_MS = WINDOW;
try { if (globalThis.setInterval) { const t = setInterval(() => { try { recent(); } catch {} }, 60_000); t?.unref?.(); } } catch {}
