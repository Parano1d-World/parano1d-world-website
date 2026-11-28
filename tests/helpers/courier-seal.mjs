// Test-only: seal public #parano1d packets the way Paramo1d Courier does (for unit tests and the local preview relay).
import { VERSION, LOBBY, MAX_LIFETIME_MS, toHex, b64urlEncode } from '../../deploy/js/core/courier.js';
const enc = new TextEncoder();
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const concat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
const DOMAIN = enc.encode('Paramo1d/Courier/envelope/1\0');
export async function newIdentity() {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  return { privateKey: kp.privateKey, publicKeyHex: toHex(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))), boxKeyHex: toHex(crypto.getRandomValues(new Uint8Array(32))) };
}
export async function sealGroupText({ privateKey, publicKeyHex, boxKeyHex, name, address = '', text, nowMs, message: m, expiresMs }) {
  const data = { version: VERSION, sender: { id: publicKeyHex, box_key: boxKeyHex, name, address }, destination: { type: 'group', room: LOBBY }, created_ms: nowMs, expires_ms: expiresMs ?? nowMs + MAX_LIFETIME_MS, nonce: toHex(crypto.getRandomValues(new Uint8Array(24))), body: '' };
  const context = toHex(await sha256(enc.encode(JSON.stringify([data.version, data.sender, data.destination, data.created_ms, data.expires_ms, data.nonce]))));
  data.body = b64urlEncode(enc.encode(JSON.stringify({ context, message: m ?? { type: 'text', text } })));
  const signed = concat(DOMAIN, enc.encode(JSON.stringify(data)));
  return { id: toHex(await sha256(signed)), data, signature: toHex(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, signed))) };
}
