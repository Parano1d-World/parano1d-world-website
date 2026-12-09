export const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', ROUNDS = 600_000, AD = 'parano1d-gift-card-v2';
const SITE = 'https://parano1dworld.com';
const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const hexBytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const bytesHex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');

export function newCode() {
  let out = '';
  while (out.length < 12) for (const v of crypto.getRandomValues(new Uint8Array(24))) { if (v < 248 && out.length < 12) out += ALPHABET[v % 31]; }
  return out.replace(/(.{4})(?=.)/g, '$1-');
}
export function normalizeCode(text) {
  const t = String(text ?? '').toUpperCase().replace(/[\s-]/g, '');
  return t.length === 12 && [...t].every(ch => ALPHABET.includes(ch)) ? t : null;
}
export function extractCode(text) {
  const t = String(text ?? '').toUpperCase(), fmt = c => c.replace(/(.{4})(?=.)/g, '$1-');
  const whole = normalizeCode(t); if (whole) return fmt(whole);
  const pick = re => { let found = null; for (const m of t.matchAll(re)) { const c = normalizeCode(m.slice(1).join('')); if (c) found = c; } return found; };
  const grouped = pick(/(?<![A-Z0-9])([A-Z0-9]{4})[\s-]+([A-Z0-9]{4})[\s-]+([A-Z0-9]{4})(?![A-Z0-9])/g);
  if (grouped) return fmt(grouped);
  const bare = pick(/(?<![A-Z0-9])([A-Z0-9]{12})(?![A-Z0-9])/g);
  return bare ? fmt(bare) : null;
}
export function typingCode(text) {
  const t = [...String(text ?? '').toUpperCase()].filter(ch => ALPHABET.includes(ch)).join('').slice(0, 12);
  return t.replace(/(.{4})(?=.)/g, '$1-');
}
async function aes(code, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(keyHex, code, { salt = crypto.getRandomValues(new Uint8Array(16)), nonce = crypto.getRandomValues(new Uint8Array(12)) } = {}) {
  const c = normalizeCode(code); if (!c) throw new Error('Bad claim code');
  if (!/^[0-9a-f]{64}$/.test(keyHex)) throw new Error('Bad key');
  const raw = hexBytes(keyHex);
  try {
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: new TextEncoder().encode(AD), tagLength: 128 }, await aes(c, salt), raw));
    const blob = new Uint8Array(76); blob.set(salt, 0); blob.set(nonce, 16); blob.set(ct, 28);
    return `${SITE}/#Claim?v=2&c=${b64u(blob)}`;
  } finally { raw.fill(0); }
}
export function parseLink(text) {
  const t = String(text ?? '').trim();
  let q = null;
  if (t.startsWith('#Claim?') || t.startsWith('Claim?')) q = t.slice(t.indexOf('?') + 1);
  else { const m = /^https:\/\/(?:www\.)?parano1dworld\.com\/?#Claim\?(.*)$/.exec(t) || /^https:\/\/(?:www\.)?parano1dworld\.com\/gift\/[a-z]{3,16}\/?#(.*)$/.exec(t) || /^paramo1d:\/\/claim\?(.*)$/.exec(t); if (!m) return null; q = m[1]; }
  const p = new URLSearchParams(q);
  if (p.has('v')) {
    if (p.get('v') !== '2') return null;
    const c = p.get('c') || ''; if (!/^[A-Za-z0-9_-]{102}$/.test(c)) return null;
    const blob = unb64u(c); return blob.length === 76 ? { version: 2, blob } : null;
  }
  const k = (p.get('k') || '').replace(/[\s-]/g, '').toLowerCase();
  return /^[0-9a-f]{64}$/.test(k) ? { version: 1, key: k } : null;
}
export async function open(blob, code) {
  const c = normalizeCode(code); if (!c || !(blob instanceof Uint8Array) || blob.length !== 76) throw new Error('That code doesn’t match this card.');
  let raw;
  try { raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(16, 28), additionalData: new TextEncoder().encode(AD), tagLength: 128 }, await aes(c, blob.slice(0, 16)), blob.slice(28))); }
  catch { throw new Error('That code doesn’t match this card.'); }
  try { if (raw.length !== 32) throw new Error('That code doesn’t match this card.'); return bytesHex(raw); } finally { raw.fill(0); }
}

const GIFT_LABEL = new TextEncoder().encode('parano1d-gift-card-key-v1');
export const GIFT_GAP = 20, GIFT_SCAN_STOP = 25, GIFT_MAX = 2000;
export async function giftKeyHex(master, n) {
  if (!(master instanceof Uint8Array) || master.length !== 32) throw new Error('Wallet key unavailable.');
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw new Error('Bad card number.');
  const msg = new Uint8Array(GIFT_LABEL.length + 4); msg.set(GIFT_LABEL); new DataView(msg.buffer).setUint32(GIFT_LABEL.length, n, false);
  const k = await crypto.subtle.importKey('raw', master, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const out = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  try { return Array.from(out, b => b.toString(16).padStart(2, '0')).join(''); } finally { out.fill(0); }
}
export function addressUse(h) {
  const d = h && (h.data || h);
  if (!d || d.ok === false || d.gateway === 'offline' || d.backup || d.stale || d.balanceMicro == null || !/^\d+$/.test(String(d.balanceMicro))) return 'unknown';
  return BigInt(d.balanceMicro) > 0n || (Array.isArray(d.history) && d.history.length) ? 'used' : 'unused';
}
export async function scanCards(useOf, { onEach = () => {} } = {}) {
  let last = -1, miss = 0; const used = [];
  for (let n = 0; miss < GIFT_SCAN_STOP && n < GIFT_MAX; n++) {
    const u = await useOf(n); onEach(n, u);
    if (u === 'unknown') throw new Error('Our node isn’t answering, so your earlier cards can’t be checked. Try again in a minute.');
    if (u === 'used') { last = n; miss = 0; used.push(n); } else miss++;
  }
  return { last, used, start: last < 0 ? 0 : last + GIFT_GAP };
}
