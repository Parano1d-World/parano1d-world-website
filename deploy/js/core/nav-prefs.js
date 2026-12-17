import { NAV, NAV_LABEL } from './router.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const KEY = 'p1w_nav_v1';
export const LOCKED = Object.freeze(['Settings', 'Security']);
export const navId = e => e.route || e.group;
export const navLabel = e => e.group ? e.group : (NAV_LABEL[e.route] && ['Swap', 'NFTs', 'Collections', 'Market'].includes(e.route) ? NAV_LABEL[e.route] : e.route);

function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.order) && Array.isArray(v.hidden)) return v; } catch {}
  return { order: [], hidden: [] };
}
export function navPrefs() {
  const { order, hidden } = read(), ids = NAV.map(navId), known = order.filter(id => ids.includes(id));
  const out = [...known];
  ids.forEach((id, i) => { if (out.includes(id)) return; const prev = ids.slice(0, i).reverse().find(p => out.includes(p)); out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, id); });
  return out.map(id => { const e = NAV.find(n => navId(n) === id); return { ...e, id, shown: LOCKED.includes(id) || !hidden.includes(id) }; });
}
export const navShown = () => navPrefs().filter(e => e.shown);
export function saveNav(list) {
  try { localStorage.setItem(KEY, JSON.stringify({ order: list.map(e => e.id), hidden: list.filter(e => !e.shown && !LOCKED.includes(e.id)).map(e => e.id) })); } catch {}
  window.dispatchEvent(new Event('p1w-nav-changed'));
}
export function resetNav() { try { localStorage.removeItem(KEY); } catch {} window.dispatchEvent(new Event('p1w-nav-changed')); }

const PIN_KEY = 'p1w_nav_pins_v1';
export function pins() { try { const v = JSON.parse(localStorage.getItem(PIN_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 8) : []; } catch { return []; } }
export function togglePin(route) {
  const p = pins(), on = p.includes(route), next = on ? p.filter(x => x !== route) : [...p, route].slice(-8);
  try { localStorage.setItem(PIN_KEY, JSON.stringify(next)); } catch {}
  window.dispatchEvent(new Event('p1w-nav-changed')); return !on;
}
