export const OFFICIAL_CREATORS = Object.freeze({
  '0b80116c43b028917f80c1d708e5745ad89bdcff0b09de8a0eae9fbe01254f75': 'No One',
});
export const OFFICIAL_ASSETS = Object.freeze({
  'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8': 'No One',
});
const hex = v => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
export function isOfficial(x) {
  if (!x || typeof x !== 'object') return false;
  if (hex(x.assetId) && OFFICIAL_ASSETS[x.assetId]) return true;
  return [x.issuer, x.creator].some(k => hex(k) && Object.hasOwn(OFFICIAL_CREATORS, k));
}
export const officialBadge = (title = 'Official') => `<span class="ofc" title="${title}" role="img" aria-label="${title}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .8l1.9 1.4 2.3-.1.7 2.2 1.9 1.4-.7 2.2.7 2.2-1.9 1.4-.7 2.2-2.3-.1L8 15.2l-1.9-1.4-2.3.1-.7-2.2L1.2 10.3l.7-2.2-.7-2.2 1.9-1.4.7-2.2 2.3.1z"/><path class="ofc-k" d="M5.2 8.3l1.9 1.9 3.8-4"/></svg></span>`;
