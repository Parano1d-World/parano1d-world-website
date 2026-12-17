import { esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { artworkOn, setArtwork, bySerial } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const fmtUnits = m => { if (m == null || !/^\d{1,30}$/.test(String(m))) return '—'; const v = BigInt(m), w = (v / 1000000n).toLocaleString('en-US'), f = (v % 1000000n).toString().padStart(6, '0').replace(/0+$/, ''); return f ? `${w}.${f}` : w; };
export const fmtFloor = m => (m == null || !/^\d{1,30}$/.test(String(m)) ? null : fmtUnits(m) + ' NOID');
export const sig = v => Number(v).toLocaleString(undefined, { maximumSignificantDigits: 6 });
export const shortId = h => (h ? `${h.slice(0, 8)}…${h.slice(-4)}` : '—');
const hue = h => (/^[0-9a-f]{6}/.test(h || '') ? parseInt(h.slice(0, 6), 16) % 360 : 140);
const isHash = h => /^[a-f0-9]{64}$/.test(h || '');

export function art(hash, label, { big = false, catalogue = false } = {}) {
  const on = catalogue || artworkOn(), has = isHash(hash), note = !on ? 'Artwork off' : !has ? 'No artwork published' : '';
  return `<div class="nft-art${big ? ' big' : ''}"${on && has ? ` data-meta="${esc(hash)}"` : ''} style-hue="${hue(hash || '')}"><span class="nft-glyph" aria-hidden="true">${esc(label)}</span>${note ? `<span class="nft-artoff">${note}</span>` : ''}</div>`;
}
export const nameSpan = (hash, fallback, cls = '') => `<span class="${cls}"${isHash(hash) ? ` data-name="${esc(hash)}"` : ''}>${esc(fallback)}</span>`;

export function gridChoice(p, idp = 'nft') {
  return `<div class="ga-gridchoice" role="group" aria-label="NFT layout"><button class="ga-icon${p.grid ? '' : ' on'}" id="${idp}-list" aria-pressed="${!p.grid}" title="List">▤</button><button class="ga-icon${p.grid ? ' on' : ''}" id="${idp}-grid" aria-pressed="${p.grid}" title="Grid">▦</button>
   <select id="${idp}-cols" aria-label="Columns" ${p.grid ? '' : 'disabled'}>${[2, 3, 4, 5, 6].map(n => `<option value="${n}" ${p.columns === n ? 'selected' : ''}>${n} across</option>`).join('')}</select></div>`;
}
export function nftCard(x, { grid, href, title = true }) {
  const locked = x.reserved ? '<span class="ga-lock">🔒 Locked · pending transfer</span>' : x.listed ? `<span class="ga-sale">Listed for sale · ${esc(fmtUnits(x.askMicro))} NOID</span>` : '';
  const inner = grid
    ? `${art(x.metadataHash, '#' + String(x.serial).slice(-3))}<div class="nft-meta"><b>NFT #${esc(x.serial)}</b>${locked}</div>`
    : `<div class="ga-thumb">${art(x.metadataHash, '#')}</div><div class="nft-meta"><b>NFT #${esc(x.serial)}</b>${title ? nameSpan(x.metadataHash, 'Collection ' + shortId(x.collectionId), 'muted') : ''}${locked}</div><span class="ga-chev" aria-hidden="true">›</span>`;
  return `<li><a class="nft-card ${grid ? 'g' : 'l'}${x.reserved ? ' locked' : ''}" href="${esc(href)}" aria-label="NFT #${esc(x.serial)}${x.reserved ? ', locked: pending transfer' : ''}">${inner}</a></li>`;
}
export function nftList(items, p, hrefOf) {
  return `<ul class="ga-nfts ${p.grid ? `grid cols-${p.columns}` : 'list'}">${items.map(x => nftCard(x, { grid: p.grid, href: hrefOf(x), title: false })).join('')}</ul>`;
}
export function collectionRow(c, { open, galleryHref }) {
  const fl = fmtFloor(c.floorMicro);
  return `<div class="ga-coll"><button class="ga-collbtn" data-coll="${esc(c.id)}" aria-expanded="${open}"><div class="ga-thumb">${art(c.items[0]?.metadataHash || c.metadataHash, '✦')}</div>
   <div class="ga-colltext">${nameSpan(c.metadataHash, 'Collection ' + shortId(c.id), 'ga-name')}<small>${c.items.length} NFT${c.items.length === 1 ? '' : 's'}</small></div>
   ${fl ? `<div class="ga-floor"><span>FLOOR</span><b>${esc(fl)}</b></div>` : '<div class="ga-floor"><span>FLOOR</span><b class="muted">—</b></div>'}<span class="ga-chev" aria-hidden="true">${open ? '▾' : '▸'}</span></button>
   <a class="ga-open" href="${esc(galleryHref)}" title="Open in NFT gallery" aria-label="Open this collection in the NFT gallery">↗</a></div>`;
}
export function paint(root, alive = () => true) {
  if (!root) return;
  root.querySelectorAll('[style-hue]').forEach(n => n.style.setProperty('--h', n.getAttribute('style-hue')));
  fillAssetMedia(root, alive);
}

export const ARTWORK_NOTE = 'Each image is checked against its on-chain metadata hash. On by default; turn it off here.';

export function forSaleSection(list, hrefOf) {
  if (!list.length) return '';
  list = [...list].sort(bySerial);
  return `<div class="ga-sec ga-forsale"><div class="ga-sechead-row"><h2>For sale</h2><span class="ga-count">${list.length}</span></div><ul class="ga-salelist">${list.map(x => `<li><a class="ga-salerow" href="${esc(hrefOf(x))}">
    <div class="ga-thumb">${art(x.metadataHash, '#')}</div><div class="ga-colltext"><b>NFT #${esc(x.serial)}</b>${nameSpan(x.collectionMetadataHash || x.metadataHash, 'Collection ' + shortId(x.collectionId), 'muted small')}</div>
    <div class="ga-floor"><span>LISTED AT</span><b>${esc(fmtUnits(x.askMicro))} NOID</b>${x.floorMicro ? `<small class="muted">Floor ${esc(fmtUnits(x.floorMicro))}</small>` : ''}</div></a></li>`).join('')}</ul>
    <p class="fine-label">Listed on Noidium. Change or cancel a listing there.</p></div>`;
}
