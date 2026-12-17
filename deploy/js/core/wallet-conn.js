const KEY = 'p1w_conn_v1', MAX_MS = 7 * 86_400_000, ADDR = /^o1[a-z0-9]{20,140}$/;
const VIAS = ['site', 'link'];
export function remembered() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && ADDR.test(v.addr || '') && VIAS.includes(v.via) && Date.now() - v.at >= 0 && Date.now() - v.at < MAX_MS) return { addr: v.addr, via: v.via }; } catch {}
  return null;
}
const tell = () => { try { window.dispatchEvent(new CustomEvent('p1w-conn', { detail: remembered() })); } catch {} };
export function remember(addr, via) {
  if (!ADDR.test(addr || '') || !VIAS.includes(via)) return;
  try { const v = remembered(); if (v && v.addr === addr && v.via === via) { localStorage.setItem(KEY, JSON.stringify({ addr, via, at: Date.now() })); return; }
    localStorage.setItem(KEY, JSON.stringify({ addr, via, at: Date.now() })); } catch {}
  tell();
}
const PKEY = 'p1w_conn_paused';
export function paused() {
  try { const v = JSON.parse(sessionStorage.getItem(PKEY) || 'null'); if (!v || remembered()?.via !== 'link') return null;
    const until = v.until === null ? Infinity : v.until; if (Date.now() < until) return { until }; sessionStorage.removeItem(PKEY); } catch {}
  return null;
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !window.__p1wConnWatch) {
  window.__p1wConnWatch = true;
  window.addEventListener('parano1d:paused', e => { const s = e.detail?.endsAfter; try { sessionStorage.setItem(PKEY, JSON.stringify({ until: typeof s === 'number' ? Date.now() + s * 1000 : null })); } catch {} tell(); });
  window.addEventListener('parano1d:resumed', () => { try { sessionStorage.removeItem(PKEY); } catch {} tell(); });
  window.addEventListener('parano1d:disconnect', () => { try { sessionStorage.removeItem(PKEY); } catch {} if (remembered()?.via === 'link') forget(); else tell(); });
}
export function forget() { try { localStorage.removeItem(KEY); } catch {} tell(); }
const linkPicked = () => { try { const v = window.Parano1dConnect?.wallet?.(); return v && v !== 'web' ? v : null; } catch { return null; } };
export async function restore(ctx) {
  const r = remembered();
  try { if (window.parano1d?.isParano1dWorld) { const a = await window.parano1d.request({ method: 'p1w_accounts' }); if (Array.isArray(a) && ADDR.test(a[0] || '')) { remember(a[0], 'link'); return { addr: a[0], via: 'link' }; } } } catch {}
  try { if (linkPicked() && window.Parano1dConnect?.reconnect) { const a = await window.Parano1dConnect.reconnect(); if (Array.isArray(a) && ADDR.test(a[0] || '')) { remember(a[0], 'link'); return { addr: a[0], via: 'link' }; } } } catch {}
  if (r?.via === 'site') { try { const V = await import('./vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); if (await V.exists() && (await V.wallets()).some(w => w.addresses?.[0]?.address === r.addr)) return r; } catch {} }
  if (r) forget();
  void ctx; return null;
}
export function watchReturn(ctx, apply, isConnected, onChange) {
  const changed = e => { if (e?.type === 'p1w-conn' && onChange && onChange(remembered(), paused()) === false) off(); };
  const check = async e => { changed(e); if (document.visibilityState !== 'visible') return; if (isConnected()) return;
    const w = await restore(ctx).catch(() => null); if (w && apply(w) === false) off(); };
  const off = () => { document.removeEventListener('visibilitychange', check); window.removeEventListener('pageshow', check); window.removeEventListener('focus', check); window.removeEventListener('p1w-conn', check); };
  document.addEventListener('visibilitychange', check); window.addEventListener('pageshow', check); window.addEventListener('focus', check); window.addEventListener('p1w-conn', check);
  return off;
}
