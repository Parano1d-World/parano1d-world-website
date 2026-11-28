import { edVerify } from './ed25519.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
export const VERSION = 1;
export const LOBBY = 'parano1d';
export const MAX_TEXT = 4096;
export const MAX_ENVELOPE = 1024 * 1024;
export const MAX_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
export const CLOCK_SKEW_MS = 5 * 60 * 1000;
const DOMAIN = new TextEncoder().encode('Paramo1d/Courier/envelope/1\0');
const enc = new TextEncoder();

export class CourierError extends Error {}
const fail = msg => { throw new CourierError(msg); };
const ensure = (ok, msg) => { if (!ok) fail(msg); };

const HEX = /^[0-9a-f]*$/;
export function hexBytes(value, n) {
  ensure(typeof value === 'string' && value.length === n * 2 && HEX.test(value), 'Invalid canonical key encoding');
  const out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16); return out;
}
export const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const exactKeys = (o, keys, what) => {
  ensure(o && typeof o === 'object' && !Array.isArray(o), 'Invalid ' + what);
  const k = Object.keys(o); ensure(k.length === keys.length && keys.every(x => Object.prototype.hasOwnProperty.call(o, x)), 'Invalid ' + what);
};
const isU64 = v => Number.isSafeInteger(v) && v >= 0;
const str = v => typeof v === 'string';
const blank = s => s.replace(/[\s\u0085]/gu, '') === '';

export function b64urlDecode(s) {
  ensure(str(s) && /^[A-Za-z0-9_-]*$/.test(s) && s.length % 4 !== 1, 'Invalid packet body');
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  const out = Uint8Array.from(bin, c => c.charCodeAt(0));
  ensure(b64urlEncode(out) === s, 'Invalid packet body');
  return out;
}
export const b64urlEncode = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const SMALL_ORDER = new Set([
  '0100000000000000000000000000000000000000000000000000000000000000',
  'ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  '0000000000000000000000000000000000000000000000000000000000000000',
  '0000000000000000000000000000000000000000000000000000000000000080',
  '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05',
  '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc85',
  'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a',
  'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac03fa',
  '0100000000000000000000000000000000000000000000000000000000000080',
  'ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
  'eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  'eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
  'edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  'edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
]);
export const isWeakPoint = hex => SMALL_ORDER.has(hex);
const L = [0xed, 0xd3, 0xf5, 0x5c, 0x1a, 0x63, 0x12, 0x58, 0xd6, 0x9c, 0xf7, 0xa2, 0xde, 0xf9, 0xde, 0x14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x10];
const sBelowL = s => { for (let i = 31; i >= 0; i--) { if (s[i] < L[i]) return true; if (s[i] > L[i]) return false; } return false; };

export async function ed25519Supported() { return true; }
export async function ed25519Verify(publicKey, message, signature) {
  ensure(publicKey.length === 32 && signature.length === 64, 'Invalid signature');
  ensure(!isWeakPoint(toHex(publicKey)) && !isWeakPoint(toHex(signature.subarray(0, 32))) && sBelowL(signature.subarray(32)), 'Invalid identity or signature');
  try { const key = await crypto.subtle.importKey('raw', publicKey, { name: 'Ed25519' }, false, ['verify']); if (await crypto.subtle.verify({ name: 'Ed25519' }, key, signature, message)) return true; } catch {}
  return edVerify(publicKey, message, signature);
}
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const concat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

function contact(c) {
  exactKeys(c, ['id', 'box_key', 'name', 'address'], 'sender');
  ensure(!isWeakPoint(toHex(hexBytes(c.id, 32))), 'Invalid contact identity');
  ensure(hexBytes(c.box_key, 32).some(b => b !== 0), 'Invalid encryption key');
  ensure(str(c.name) && !blank(c.name) && enc.encode(c.name).length <= 64, 'Name must be 1 to 64 bytes');
  ensure(str(c.address) && enc.encode(c.address).length <= 128, 'Address is too long');
  return { id: c.id, box_key: c.box_key, name: c.name, address: c.address };
}
function message(m) {
  ensure(m && typeof m === 'object' && str(m.type), 'Not a community packet');
  if (m.type === 'text') {
    exactKeys(m, ['type', 'text'], 'message');
    ensure(str(m.text) && !blank(m.text) && enc.encode(m.text).length <= MAX_TEXT, 'Message must be 1 to 4096 bytes');
    return { type: 'text', text: m.text };
  }
  if (m.type === 'transaction') {
    exactKeys(m, ['type', 'intent_hex'], 'message');
    ensure(str(m.intent_hex) && m.intent_hex.length > 0 && m.intent_hex.length <= 606990 && m.intent_hex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(m.intent_hex), 'Invalid authorized payment encoding');
    return { type: 'transaction' };
  }
  if (m.type === 'relay_update') {
    exactKeys(m, ['type', 'txid', 'stage', 'receipt_hex'], 'message');
    hexBytes(m.txid, 32);
    ensure(['submitted', 'in_mempool', 'included', 'rejected'].includes(m.stage), 'Unknown network observation');
    ensure(m.receipt_hex === null || (str(m.receipt_hex) && m.receipt_hex.length <= 262144 && m.receipt_hex.length % 2 === 0 && /^[0-9a-fA-F]*$/.test(m.receipt_hex)), 'Invalid receipt evidence');
    ensure(m.stage !== 'included' || m.receipt_hex !== null, 'Block inclusion requires receipt evidence');
    return { type: 'relay_update', txid: m.txid, stage: m.stage, receipt: m.receipt_hex };
  }
  return fail(['invoice', 'receipt'].includes(m.type) ? 'Invoices and receipts belong in direct chats' : 'Not a community packet');
}

export async function openGroupEnvelope(envelope, nowMs = Date.now()) {
  exactKeys(envelope, ['id', 'data', 'signature'], 'packet');
  const d = envelope.data;
  exactKeys(d, ['version', 'sender', 'destination', 'created_ms', 'expires_ms', 'nonce', 'body'], 'packet');
  ensure(d.version === VERSION, 'Unsupported envelope version');
  const sender = contact(d.sender);
  exactKeys(d.destination, ['type', 'room'], 'destination');
  ensure(d.destination.type === 'group', 'Not a community message');
  ensure(d.destination.room === LOBBY, 'Unknown community channel');
  hexBytes(d.nonce, 24);
  ensure(str(d.body) && d.body.length <= MAX_ENVELOPE, 'Message exceeds delivery limit');
  ensure(isU64(d.created_ms) && isU64(d.expires_ms), 'Invalid packet times');
  ensure(d.created_ms <= nowMs + CLOCK_SKEW_MS && d.expires_ms > nowMs && d.expires_ms > d.created_ms && d.expires_ms - d.created_ms <= MAX_LIFETIME_MS, 'Message expired or clock differs');
  const data = { version: d.version, sender, destination: { type: 'group', room: LOBBY }, created_ms: d.created_ms, expires_ms: d.expires_ms, nonce: d.nonce, body: d.body };

  let bound;
  try { bound = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b64urlDecode(d.body))); } catch (e) { fail(e instanceof CourierError ? e.message : 'Invalid packet body'); }
  exactKeys(bound, ['context', 'message'], 'packet body');
  const msg = message(bound.message);
  const context = toHex(await sha256(enc.encode(JSON.stringify([data.version, data.sender, data.destination, data.created_ms, data.expires_ms, data.nonce]))));
  ensure(bound.context === context, 'Public message context mismatch');

  const signed = concat(DOMAIN, enc.encode(JSON.stringify(data)));
  ensure(envelope.id === toHex(await sha256(signed)), 'Message ID mismatch');
  ensure(await ed25519Verify(hexBytes(sender.id, 32), signed, hexBytes(envelope.signature, 64)), 'Signature does not match the sender');
  return {
    id: envelope.id, sender: { id: sender.id, name: sender.name, address: sender.address }, createdMs: d.created_ms,
    text: msg.type === 'text' ? msg.text : null,
    update: msg.type === 'relay_update' ? { txid: msg.txid, claimedStage: msg.stage, receipt: msg.receipt } : null,
  };
}

const CONTACT_DOMAIN = 'Paramo1d/Courier/contact/1\0';
export const INVITATION_INVALID = 'The signed contact invitation is invalid. Ask the sender to share the exact link or QR again.';
export function invitationCodes(text) {
  const t = String(text ?? '').replace(/\r\n/g, '\n'); if (enc.encode(t).length > 8192) return [];
  const out = [], lines = t.split('\n');
  for (let i = 0; i < lines.length && out.length < 8; i++) {
    const m = /paramo1d:\/\/contact\/([A-Za-z0-9_-]+)$/i.exec(lines[i].trim()) || /paramo1d:\/\/contact\/([A-Za-z0-9_-]+)/i.exec(lines[i]);
    if (!m) continue;
    let code = m[1]; out.push(code);
    for (let j = i + 1; j < lines.length && j <= i + 6 && /^[A-Za-z0-9_-]+$/.test(lines[j].trim()); j++) { code = code.replace(/-$/, '') + lines[j].trim(); out.push(code); if (code.length > 4096) break; }
  }
  if (out.length) return out;
  const trimmed = t.trim();
  if (/^eyJ[A-Za-z0-9_-]+$/.test(trimmed)) return [trimmed];
  try { const j = JSON.parse(trimmed); if (j && j.contact && j.signature) return [b64urlEncode(enc.encode(trimmed))]; } catch {}
  return [];
}
export async function readInvitation(text) {
  for (const c of invitationCodes(text)) { try { return await verifyInvitation(c); } catch {} }
  throw new CourierError(INVITATION_INVALID);
}
export async function verifyInvitation(code) {
  try {
    ensure(('paramo1d://contact/' + code).length <= 4096, 'too long');
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(b64urlDecode(code));
    const obj = JSON.parse(raw); exactKeys(obj, ['contact', 'signature'], 'invitation');
    const c = contact(obj.contact); const sig = hexBytes(obj.signature, 64);
    const msg = concat(enc.encode(CONTACT_DOMAIN), enc.encode(JSON.stringify(c)));
    ensure(await ed25519Verify(hexBytes(c.id, 32), msg, sig), 'bad signature');
    return { ...c, link: 'paramo1d://contact/' + code };
  } catch { throw new CourierError(INVITATION_INVALID); }
}
