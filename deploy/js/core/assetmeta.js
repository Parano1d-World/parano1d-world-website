import { apiGet } from './api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const meta = new Map();
export async function assetMeta(hash) {
  if (!/^[a-f0-9]{64}$/.test(hash || '')) return null;
  if (!meta.has(hash)) meta.set(hash, apiGet('/api/nft/meta?h=' + hash, { timeoutMs: 8000 }).catch(() => null));
  return meta.get(hash);
}
export async function fillAssetMedia(root, alive = () => true) {
  const hashes = [...new Set([...root.querySelectorAll('[data-meta],[data-name]')].map(n => n.dataset.meta || n.dataset.name))].filter(h => /^[a-f0-9]{64}$/.test(h)).slice(0, 150);
  await Promise.all(hashes.map(async h => {
    const m = await assetMeta(h); if (!m || !alive()) return;
    if (m.name) root.querySelectorAll(`[data-name="${h}"]`).forEach(n => { const suffix = n.dataset.suffix || ''; n.textContent = m.name + suffix; });
    if (m.image?.hash) root.querySelectorAll(`[data-meta="${h}"]`).forEach(n => { if (n.querySelector('img')) return; const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.src = `/api/nft/image?h=${m.image.hash}&w=${m.image.width}&ht=${m.image.height}&b=${m.image.bytes}`; img.onerror = () => img.remove(); n.append(img); n.classList.add('has-art'); });
  }));
}
