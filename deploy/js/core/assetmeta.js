import { apiGet, paranoid } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { safeLabel } from './token-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const marked = m => m && typeof m === 'object' ? { ...m, ...(typeof m.name === 'string' && m.name ? { name: safeLabel(m.name) } : {}), ...(typeof m.symbol === 'string' && m.symbol ? { symbol: safeLabel(m.symbol, { max: 16 }) } : {}) } : m;

const SAVED = 'p1w_assetmeta_v1', SAVED_MAX = 400;
const readSaved = () => { try { const j = JSON.parse(localStorage.getItem(SAVED) || '{}'); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } };
function remember(hash, m) {
  const img = m?.image, ok = n => Number.isSafeInteger(n) && n > 0;
  const keep = { name: typeof m?.name === 'string' ? m.name.slice(0, 120) : '', image: img && /^[a-f0-9]{64}$/.test(img.hash || '') && ok(img.width) && ok(img.height) && ok(img.bytes) ? { hash: img.hash, width: img.width, height: img.height, bytes: img.bytes } : null };
  if (!keep.name && !keep.image) return;
  try { const all = readSaved(); delete all[hash]; all[hash] = keep; const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - SAVED_MAX))) delete all[k]; localStorage.setItem(SAVED, JSON.stringify(all)); } catch {  }
}
export const imageUrl = (i, thumb = 0) => `/api/nft/image?h=${i.hash}&w=${i.width}&ht=${i.height}&b=${i.bytes}${thumb && i.bytes > 64 * 1024 && Math.max(i.width, i.height) > thumb ? '&t=' + thumb : ''}`;
async function haveImage(url) { try { const r = await fetch(url, { cache: 'only-if-cached', mode: 'same-origin', credentials: 'omit' }); const at = Date.parse(r.headers.get('date') || ''); return r.ok && Number.isFinite(at) && Date.now() - at < 6 * 86400_000; } catch { return false; } }

const meta = new Map();
export async function assetMeta(hash) {
  if (!/^[a-f0-9]{64}$/.test(hash || '') || /^0+$/.test(hash)) return null;
  if (paranoid()) { const s = readSaved()[hash]; return s ? marked({ name: s.name || undefined, image: s.image || undefined, saved: true }) : null; }
  if (!meta.has(hash)) { const s = readSaved()[hash]; if (s && (s.name || s.image)) meta.set(hash, Promise.resolve(marked({ name: s.name || undefined, image: s.image || undefined }))); }
  if (!meta.has(hash)) meta.set(hash, apiGet('/api/nft/meta?h=' + hash, { timeoutMs: 8000 }).then(m => { if (m) remember(hash, m); return marked(m); }).catch(() => null));
  return meta.get(hash);
}
export async function fillAssetMedia(root, alive = () => true) {
  const order = new Map([...root.querySelectorAll('[data-meta]')].map((n, i) => [n, i]));
  const hashes = [...new Set([...root.querySelectorAll('[data-meta],[data-name]')].map(n => n.dataset.meta || n.dataset.name))].filter(h => /^[a-f0-9]{64}$/.test(h)).slice(0, 150);
  await Promise.all(hashes.map(async h => {
    const m = await assetMeta(h); if (!m || !alive()) return;
    if (m.name) root.querySelectorAll(`[data-name="${h}"]`).forEach(n => { const suffix = n.dataset.suffix || ''; n.textContent = m.name + suffix; });
    if (!m.image?.hash) return;
    for (const n of root.querySelectorAll(`[data-meta="${h}"]`)) {
      if (n.querySelector('img')) continue;
      const need = n.getBoundingClientRect().width * (window.devicePixelRatio || 1), src = imageUrl(m.image, need > 0 && need <= 256 && !n.classList.contains('big') ? 256 : 0);
      if (m.saved && !(await haveImage(src) && alive() && paranoid())) continue;
      const img = document.createElement('img'); img.alt = ''; img.decoding = 'async';
      const first = order.get(n) < 12; img.loading = m.saved || first ? 'eager' : 'lazy'; if (first) img.fetchPriority = 'high';
      img.src = src; img.onerror = () => img.remove(); n.append(img); n.classList.add('has-art'); }
  }));
}
