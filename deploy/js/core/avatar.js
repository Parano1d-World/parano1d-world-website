import { characterSVG, decode, encode, ordered, normalize, OPTIONS, LEGACY, SKIN, HAIR, tintHex } from './avatar-art.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { svgIcon } from './icons.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { state as vaultState } from './vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const PREFIX = 'Parano1d avatar v1: ';
export const COLORS = ['Green', 'Cyan', 'Purple', 'Orange', 'Pink'];
export const SYMBOLS = ['person.fill', 'cat.fill', 'bolt.fill', 'leaf.fill', 'moon.stars.fill', 'sparkles', 'shield.fill'];
export const SYMBOL_NAMES = { 'person.fill': 'Person', 'cat.fill': 'Cat', 'bolt.fill': 'Bolt', 'leaf.fill': 'Leaf', 'moon.stars.fill': 'Moon and stars', sparkles: 'Sparkles', 'shield.fill': 'Shield' };
const HEX64 = /^[0-9a-f]{64}$/;
const utf8 = s => new TextEncoder().encode(s).length;
const escA = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const hex6 = n => '#' + n.toString(16).padStart(6, '0');

const SYMBOL_PATHS = {
  'person.fill': '<circle cx="12" cy="7.6" r="4.1"/><path d="M3.6 20.4c.4-4.6 3.9-7.4 8.4-7.4s8 2.8 8.4 7.4c0 .6-.4 1-1 1H4.6c-.6 0-1-.4-1-1Z"/>',
  'cat.fill': '<path d="M4.2 3.4 8.6 7c1.1-.4 2.2-.6 3.4-.6s2.3.2 3.4.6l4.4-3.6c.4-.3.9 0 .9.5V11c.6 1.1.9 2.3.9 3.5 0 4.2-4.3 6.9-9.6 6.9S2.4 18.7 2.4 14.5c0-1.2.3-2.4.9-3.5V3.9c0-.5.5-.8.9-.5Z"/>',
  'bolt.fill': '<path d="M13.6 2.2 4.8 13.1c-.4.5 0 1.2.6 1.2h5.4l-1.5 7.2c-.1.7.8 1.1 1.2.5l8.8-10.9c.4-.5 0-1.2-.6-1.2h-5.4l1.5-7.2c.1-.7-.8-1.1-1.2-.5Z"/>',
  'leaf.fill': '<path d="M20.4 3.2C10.6 3 4.3 7.6 4.3 14.2c0 1.5.4 2.9 1.1 4L3.3 20.3c-.4.4-.4 1 0 1.4s1 .4 1.4 0l2.1-2.1c1.2.8 2.7 1.3 4.3 1.3 6.6 0 10.3-6.8 10.3-16.7 0-.6-.4-1-1-1Z"/>',
  'moon.stars.fill': '<path d="M10.2 3.3c-.4-.1-.8.3-.7.7.3.9.4 1.9.4 2.9 0 4.9-3.9 8.9-8.9 8.9-.3 0-.5 0-.8 0-.5 0-.8.5-.6.9 1.6 3.3 5 5.6 8.9 5.6 5.5 0 9.9-4.4 9.9-9.9 0-4.6-3.1-8.4-7.3-9.4Z" transform="translate(2.2 -.2)"/><path d="m18.4 2.2.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5Z"/><path d="m21 7.4.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4Z"/>',
  sparkles: '<path d="m10 3.2 1.6 4.6 4.6 1.6-4.6 1.6L10 15.6 8.4 11 3.8 9.4l4.6-1.6Z"/><path d="m17.6 12.6.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z"/><path d="m17.2 2.6.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6Z"/>',
  'shield.fill': '<path d="M12 2.2 4.6 5c-.4.2-.7.6-.7 1v5.3c0 5 3.4 9.1 7.8 10.5 .2.1.4.1.6 0 4.4-1.4 7.8-5.5 7.8-10.5V6c0-.4-.3-.8-.7-1L12.4 2.2c-.1-.1-.3-.1-.4 0Z"/>',
};
export const symbolSVG = (name, color, size) => `<svg class="av-sym" viewBox="0 0 24 24" width="${Math.round(size * 0.43)}" height="${Math.round(size * 0.43)}" fill="${hex6(tintHex(color))}" aria-hidden="true">${SYMBOL_PATHS[name] || SYMBOL_PATHS['person.fill']}</svg>`;

export function initials(name) {
  const parts = String(name || '').split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  const first = [...parts[0]][0], last = parts.length > 1 ? [...parts[parts.length - 1]][0] : '';
  return (first + last).toUpperCase();
}

const KEY = root => 'p1w_avatar_v1_' + root;
const DEFAULTS = { mode: 'initials', monogram: '', character: '', symbol: 'person.fill', color: 'Green' };
export function loadMine(root) {
  let v = null; try { v = JSON.parse(localStorage.getItem(KEY(root)) || 'null'); } catch {}
  const s = { ...DEFAULTS, picked: false };
  if (v && typeof v === 'object') {
    if (['initials', 'symbol', 'character', 'monogram'].includes(v.mode)) { s.mode = v.mode; s.picked = true; }
    if (typeof v.monogram === 'string') s.monogram = cleanMonogram(v.monogram);
    if (typeof v.character === 'string' && v.character.length < 4096) s.character = v.character;
    if (SYMBOLS.includes(v.symbol)) s.symbol = v.symbol;
    if (COLORS.includes(v.color)) s.color = v.color;
  }
  return s;
}
export function saveMine(root, patch) {
  if (!root) return false;
  const cur = loadMine(root), next = { mode: cur.mode, monogram: cur.monogram, character: cur.character, symbol: cur.symbol, color: cur.color, ...patch };
  try { localStorage.setItem(KEY(root), JSON.stringify(next)); } catch { return false; }
  try { dispatchEvent(new CustomEvent('p1w-avatar-changed', { detail: { root } })); } catch {}
  return true;
}
export const cleanMonogram = v => [...String(v || '')].filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('').toUpperCase().slice(0, 3);

const walletFallback = size => `<span class="av av-wallet" data-size="${size}" aria-hidden="true">${svgIcon('Wallet')}</span>`;
const personFallback = (size, label) => `<span class="av av-person" data-size="${size}" role="img" aria-label="${escA(label)}">${svgIcon('Contacts')}</span>`;
const sizeClass = size => size >= 150 ? 'av-xxl' : size >= 100 ? 'av-xl' : size >= 60 ? 'av-l' : size >= 40 ? 'av-m' : 'av-s';

export function myAvatarHTML(root, size = 44, displayName = '') {
  const s = root ? loadMine(root) : { ...DEFAULTS, picked: false };
  const cls = `av-wrap ${sizeClass(size)}`;
  const label = s.mode === 'monogram' ? 'Your monogram avatar' : s.mode === 'character' ? 'Your customized character avatar' : 'Your avatar';
  if (s.mode === 'character' && s.picked) return `<span class="${cls}">${characterSVG(decode(s.character), size, label)}</span>`;
  if (s.mode === 'symbol') return `<span class="${cls} av-tint av-c-${s.color.toLowerCase()}" role="img" aria-label="${label}">${symbolSVG(s.symbol, s.color, size)}</span>`;
  if (s.mode === 'monogram') {
    const letters = s.monogram || initials(displayName);
    if (!letters) return `<span class="${cls}">${walletFallback(size)}</span>`;
    return `<span class="${cls} av-tint av-mono av-c-${s.color.toLowerCase()}" role="img" aria-label="${label}">${escA(letters)}</span>`;
  }
  const ini = initials(displayName);
  if (!s.picked || !ini) return `<span class="${cls}">${walletFallback(size)}</span>`;
  return `<span class="${cls} av-tint av-mono av-c-green" role="img" aria-label="${label}">${escA(ini)}</span>`;
}

export function valid(a) {
  if (!a || typeof a !== 'object' || a.version !== 1 || !['initials', 'monogram', 'symbol', 'character', 'nft'].includes(a.kind)) return false;
  if (!COLORS.includes(a.color) || !SYMBOLS.includes(a.symbol) || typeof a.letters !== 'string' || [...a.letters].length > 3 || ![...a.letters].every(ch => /[\p{L}\p{N}]/u.test(ch))) return false;
  if (a.kind === 'nft') return false;
  if (a.metadataHash || a.collection || a.serial) return false;
  if (a.kind === 'character') {
    const c = a.character; if (!c || typeof c !== 'object') return false;
    const s = v => typeof v === 'string';
    return s(c.style) && (OPTIONS.styles.includes(c.style) || LEGACY.styles.has(c.style))
      && (c.rendering == null || ['Vector', 'Pixel'].includes(c.rendering))
      && (c.pixelTheme == null || OPTIONS.pixelThemes.includes(c.pixelTheme))
      && s(c.presentation) && (OPTIONS.presentations.includes(c.presentation) || LEGACY.presentations.has(c.presentation))
      && s(c.face) && (OPTIONS.faces.includes(c.face) || LEGACY.faces.has(c.face))
      && SKIN[c.skin] != null && HAIR[c.hairColor] != null
      && OPTIONS.hairstyles.includes(c.hair) && OPTIONS.facialHair.includes(c.facialHair) && OPTIONS.expressions.includes(c.eyes)
      && OPTIONS.accessories.includes(c.accessory)
      && (c.jewelry == null || (c.jewelry !== 'None' && OPTIONS.jewelry.includes(c.jewelry)))
      && OPTIONS.clothing.includes(c.clothing) && OPTIONS.accents.includes(c.accent) && OPTIONS.backgrounds.includes(c.background)
      && typeof c.branding === 'boolean';
  }
  return a.character == null;
}
const CHAR_REQUIRED = ['style', 'presentation', 'face', 'skin', 'hair', 'hairColor', 'facialHair', 'eyes', 'accessory', 'clothing', 'accent', 'background'];
function fromJSON(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (!Number.isInteger(o.version)) return null;
  for (const k of ['kind', 'letters', 'symbol', 'color', 'metadataHash', 'collection', 'serial']) if (typeof o[k] !== 'string') return null;
  const a = { version: o.version, kind: o.kind, letters: o.letters, symbol: o.symbol, color: o.color, metadataHash: o.metadataHash, collection: o.collection, serial: o.serial };
  if (o.character != null) {
    const c = o.character; if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
    if (CHAR_REQUIRED.some(k => typeof c[k] !== 'string') || typeof c.branding !== 'boolean') return null;
    for (const k of ['rendering', 'pixelTheme', 'jewelry']) if (c[k] != null && typeof c[k] !== 'string') return null;
    a.character = { ...c };
  }
  return a;
}
export function parse(text) {
  if (typeof text !== 'string' || utf8(text) > 4096 || !text.startsWith(PREFIX)) return null;
  let o; try { o = JSON.parse(text.slice(PREFIX.length)); } catch { return null; }
  const a = fromJSON(o); return a && valid(a) ? a : null;
}
export function message(a) {
  if (!valid(a)) throw new Error('Select a valid avatar before sharing.');
  const o = { version: 1, kind: a.kind, letters: a.letters, symbol: a.symbol, color: a.color };
  if (a.character) o.character = ordered(a.character);
  Object.assign(o, { metadataHash: a.metadataHash, collection: a.collection, serial: a.serial });
  const text = PREFIX + JSON.stringify(o);
  if (utf8(text) > 4096) throw new Error('Avatar exceeds the message limit.');
  return text;
}
export function displayText(text) {
  const a = parse(text); if (!a) return text;
  return a.kind === 'nft' ? `Shared an NFT avatar · #${a.serial}. This image is not proof of current ownership.` : 'Shared a selected avatar.';
}
export function selected(root) {
  if (!root) throw new Error('Set up your chat identity first.');
  const s = loadMine(root);
  const a = { version: 1, kind: s.mode, letters: '', symbol: 'person.fill', color: s.color, metadataHash: '', collection: '', serial: '' };
  if (s.mode === 'monogram') { a.letters = s.monogram; if (!a.letters) a.kind = 'initials'; }
  else if (s.mode === 'symbol') a.symbol = s.symbol;
  else if (s.mode === 'character') a.character = ordered(normalize(decode(s.character)));
  if (!valid(a)) throw new Error('Your avatar selection is unavailable or invalid. Open avatar settings to choose again.');
  return a;
}

let knownRootValue = '';
export const rememberRoot = r => { if (typeof r === 'string') knownRootValue = r; };
export const knownRoot = () => knownRootValue;

const PEER_KEY = scope => 'p1w_peer_avatars_v1_' + scope;
let publicFilter = () => false;
export const setPublicFilter = fn => { publicFilter = typeof fn === 'function' ? fn : () => false; };
function readPeers(scope) {
  let rows = {}; try { rows = JSON.parse(localStorage.getItem(PEER_KEY(scope)) || '{}') || {}; } catch { rows = {}; }
  const out = {};
  for (const [id, r] of Object.entries(rows)) if (HEX64.test(id) && r && valid(r.avatar) && HEX64.test(r.messageID || '') && Number.isSafeInteger(r.createdMS)) out[id] = r;
  return out;
}
export function accept(avatar, identity, createdMS, messageID, scope, now = Date.now()) {
  if (!valid(avatar) || !HEX64.test(identity || '') || !HEX64.test(messageID || '') || !scope || !(createdMS > 0) || createdMS > now + 300000) return false;
  const rows = readPeers(scope), prior = rows[identity];
  if (prior && !(createdMS > prior.createdMS || (createdMS === prior.createdMS && messageID > prior.messageID))) return false;
  rows[identity] = { avatar, createdMS, messageID };
  const ids = Object.keys(rows);
  if (ids.length > 256) { const oldest = ids.reduce((a, b) => (rows[a].createdMS <= rows[b].createdMS ? a : b)); delete rows[oldest]; }
  const json = JSON.stringify(rows); if (json.length > 524288) return false;
  try { localStorage.setItem(PEER_KEY(scope), json); } catch { return false; }
  try { dispatchEvent(new CustomEvent('p1w-avatar-changed', { detail: { identity } })); } catch {}
  return true;
}
export function peerAvatar(identity, root, publicOnly = false) {
  if (!HEX64.test(identity || '')) return null;
  if (!publicOnly && root) { const r = readPeers('private:' + root)[identity]; if (r) return r.avatar; }
  const r = readPeers('public')[identity];
  if (!r || publicFilter(r.messageID, identity)) return null;
  return r.avatar;
}
export function peerAvatarHTML(identity, name, size = 44, { root = knownRootValue, publicOnly = false } = {}) {
  let unlocked = false; try { unlocked = vaultState().unlocked === true; } catch {}
  const a = unlocked ? peerAvatar(identity, root, publicOnly) : null, cls = `av-wrap ${sizeClass(size)}`, label = 'Avatar for ' + (name || 'this person');
  if (a?.kind === 'character') return `<span class="${cls}">${characterSVG(normalize(a.character), size, label)}</span>`;
  if (a?.kind === 'monogram' && a.letters) return `<span class="${cls} av-tint av-mono av-c-${a.color.toLowerCase()}" role="img" aria-label="${escA(label)}">${escA(a.letters)}</span>`;
  if (a?.kind === 'symbol') return `<span class="${cls} av-tint av-c-${a.color.toLowerCase()}" role="img" aria-label="${escA(label)}">${symbolSVG(a.symbol, a.color, size)}</span>`;
  const ini = initials(name);
  if (ini) return `<span class="${cls} av-tint av-mono av-c-green av-ini" role="img" aria-label="${escA(label)}">${escA(ini)}</span>`;
  return `<span class="${cls}">${personFallback(size, label)}</span>`;
}
export { encode as encodeCharacter, decode as decodeCharacter };
