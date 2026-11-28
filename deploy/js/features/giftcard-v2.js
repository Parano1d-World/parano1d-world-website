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
  else { const m = /^https:\/\/(?:www\.)?parano1dworld\.com\/?#Claim\?(.*)$/.exec(t); if (!m) return null; q = m[1]; }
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
