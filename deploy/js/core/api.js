export const THIRD_PARTY = /^\/api\/(address|activity|transaction|network|ecosystem|price\/backup|chat\/[a-z]+|nft\/(?:meta|image)|count)(\?|$)/;
export const PARANOID_BLOCKED = 'Paranoid mode is on: this lookup would go to another site, so it was not sent. Turn Paranoid mode off with the switch in the top bar to allow it.';
export const paranoid = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
const LIVE = new Map(), SETS = [['fast', 15_000, 20_000], ['slow', 60_000, 75_000]];
let liveOn = false, lastInput = Date.now();
async function liveRound(set, maxAge) {
  try { const r = await fetch('/api/explorer/bundle?set=' + set, { redirect: 'error', method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
    const b = await r.json(); if (!r.ok || !b?.ok || !b.items || typeof b.items !== 'object') return; const at = Date.now();
    for (const [path, data] of Object.entries(b.items)) if (data?.ok === true) LIVE.set(path, { at, maxAge, data }); } catch {}
}
export function keepLive() {
  if (liveOn || typeof document === 'undefined') return; liveOn = true;
  const last = new Map(), due = force => { if (document.hidden || Date.now() - lastInput > 120_000) return;
    for (const [set, every, maxAge] of SETS) if (force || Date.now() - (last.get(set) || 0) >= every - 500) { last.set(set, Date.now()); liveRound(set, maxAge); } };
  due(true); setInterval(due, 5000);
  const touch = () => { const idle = Date.now() - lastInput > 120_000; lastInput = Date.now(); if (idle) due(); };
  for (const ev of ['pointerdown', 'keydown', 'scroll', 'pointermove']) window.addEventListener(ev, touch, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastInput = Date.now(); due(); } });
}
export async function apiGet(path, { timeoutMs = 12000, fresh = false } = {}) {
  if (paranoid() && THIRD_PARTY.test(path)) throw new Error(PARANOID_BLOCKED);
  if (liveOn && !fresh) { const e = LIVE.get(path); if (e) { if (Date.now() - e.at < e.maxAge) { try { if (window.__p1wWarm) delete window.__p1wWarm[path]; } catch {} return e.data; } LIVE.delete(path); } }
  const w = typeof window !== 'undefined' && window.__p1wWarm && Object.prototype.hasOwnProperty.call(window.__p1wWarm, path) ? window.__p1wWarm[path] : null;
  if (w) { delete window.__p1wWarm[path];
    if (Date.now() - w.at < 8000) { try { const r = await Promise.race([w.p, new Promise(ok => setTimeout(() => ok(null), Math.max(0, 8000 - (Date.now() - w.at))))]);
      if (r && r.ok && r.data?.ok && Date.now() - w.at < 12000) return r.data; } catch {} } }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { redirect: 'error', method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { accept: 'application/json', ...(paranoid() ? { 'x-p1w-paranoid': 'on' } : {}) }, signal: ctl.signal });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data?.ok) throw new Error(String(data?.error || `HTTP ${r.status}`).slice(0, 360));
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Request timed out; nothing was verified');
    throw e;
  } finally { clearTimeout(t); }
}
