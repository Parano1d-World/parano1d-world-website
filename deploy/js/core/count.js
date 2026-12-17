import { IS_DESKTOP_APP } from './flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const KEY = 'p1w_counted_v1';
export const DOWNLOAD_NAME = Object.freeze({ 'Parano1d-World-Wallet-Windows.zip': 'dl-win', 'Parano1d-World-Wallet-Mac-AppleSilicon.dmg': 'dl-mac-arm',
  'Parano1d-World-Wallet-Mac-Intel.dmg': 'dl-mac-intel', 'parano1d-world-extension.zip': 'dl-ext', 'Parano1d-World-Wallet-Linux.deb': 'dl-linux', 'parano1d-world-rig-kit.zip': 'dl-rigkit' });
export function countOnce(name, { today = new Date().toISOString().slice(0, 10), send = n => fetch('/api/count', { method: 'POST', keepalive: true, credentials: 'omit', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n }) }).catch(() => {}) } = {}) {
  if (!/^[a-z0-9-]{3,40}$/.test(name)) return false;
  try { if (localStorage.getItem('parano1d_world_paranoid_v1') === 'on') return false; } catch { return false; }
  let st; try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { st = null; }
  if (!st || st.day !== today || !Array.isArray(st.names)) st = { day: today, names: [] };
  if (st.names.includes(name)) return false;
  st.names.push(name); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { return false; }
  send(name); return true;
}
export function watchDownloads(root = document) {
  if (IS_DESKTOP_APP) return;
  root.addEventListener('click', e => { const a = e.target.closest?.('a[href^="/downloads/"]'); if (!a) return; const f = a.getAttribute('href').split('/').pop().split('?')[0]; if (DOWNLOAD_NAME[f]) countOnce(DOWNLOAD_NAME[f]); }, true);
}
