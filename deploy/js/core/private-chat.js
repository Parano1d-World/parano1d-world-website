import { chatIdentity, signBytes, boxSeal, boxOpen, toHex, fromHex } from './chat-keys.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ed25519Verify, b64urlEncode, b64urlDecode, MAX_TEXT, MAX_ENVELOPE, MAX_LIFETIME_MS, CLOCK_SKEW_MS, isWeakPoint } from './courier.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const DOMAIN = 'Paramo1d/Courier/envelope/1\0', CONTACT_DOMAIN = 'Paramo1d/Courier/contact/1\0';
const sha256 = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const cat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
const HEX = (s, n) => typeof s === 'string' && s.length === 2 * n && /^[0-9a-f]+$/.test(s);
const keys = (o, k) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === k.length && k.every(x => x in o);
const ensure = (ok, m) => { if (!ok) throw new Error(m); };
const contactOf = c => { ensure(keys(c, ['id', 'box_key', 'name', 'address']) && HEX(c.id, 32) && HEX(c.box_key, 32) && !isWeakPoint(c.id) && typeof c.name === 'string' && c.name.trim() && enc.encode(c.name).length <= 64 && typeof c.address === 'string' && enc.encode(c.address).length <= 128, 'Invalid contact'); return { id: c.id, box_key: c.box_key, name: c.name, address: c.address }; };

export { chatIdentity };
export const myContact = (idn, name, address) => contactOf({ id: idn.id, box_key: idn.boxKey, name: String(name).trim().slice(0, 64) || 'Parano1d World', address });
export async function makeInvitation(idn, contact) {
  const c = contactOf(contact); ensure(c.id === idn.id && c.box_key === idn.boxKey, 'Identity mismatch');
  const signature = await signBytes(idn, enc.encode(CONTACT_DOMAIN + JSON.stringify(c)));
  return 'paramo1d://contact/' + b64urlEncode(enc.encode(JSON.stringify({ contact: c, signature })));
}
const contextOf = async d => toHex(await sha256(enc.encode(JSON.stringify([d.version, d.sender, d.destination, d.created_ms, d.expires_ms, d.nonce]))));

export async function sealText(idn, sender, recipient, text, nowMs = Date.now()) {
  const s = contactOf(sender), r = contactOf(recipient);
  ensure(s.id === idn.id && s.box_key === idn.boxKey, 'Identity mismatch');
  ensure(typeof text === 'string' && text.trim() && enc.encode(text).length <= MAX_TEXT, 'Message must be 1 to 4096 bytes');
  let nonce; do { nonce = crypto.getRandomValues(new Uint8Array(24)); } while (nonce.every(b => b === 0));
  const data = { version: 1, sender: s, destination: { type: 'direct', contact: r }, created_ms: nowMs, expires_ms: nowMs + MAX_LIFETIME_MS, nonce: toHex(nonce), body: '' };
  const inner = enc.encode(JSON.stringify({ context: await contextOf(data), message: { type: 'text', text } }));
  data.body = b64urlEncode(await boxSeal(idn, r.box_key, nonce, inner));
  const signed = enc.encode(DOMAIN + JSON.stringify(data));
  const env = { id: toHex(await sha256(signed)), data, signature: await signBytes(idn, signed) };
  ensure(JSON.stringify(env).length <= MAX_ENVELOPE, 'Message exceeds delivery limit');
  return env;
}
export async function sealGroupText(idn, sender, text, nowMs = Date.now()) {
  const s = contactOf(sender); ensure(s.id === idn.id && s.box_key === idn.boxKey, 'Identity mismatch');
  ensure(typeof text === 'string' && text.trim() && enc.encode(text).length <= MAX_TEXT, 'Message must be 1 to 4096 bytes');
  let nonce; do { nonce = crypto.getRandomValues(new Uint8Array(24)); } while (nonce.every(b => b === 0));
  const data = { version: 1, sender: s, destination: { type: 'group', room: 'parano1d' }, created_ms: nowMs, expires_ms: nowMs + MAX_LIFETIME_MS, nonce: toHex(nonce), body: '' };
  data.body = b64urlEncode(enc.encode(JSON.stringify({ context: await contextOf(data), message: { type: 'text', text } })));
  const signed = enc.encode(DOMAIN + JSON.stringify(data));
  return { id: toHex(await sha256(signed)), data, signature: await signBytes(idn, signed) };
}
export function paymentOf(m) {
  const A = /^o1[a-z0-9]{20,126}$/, AMT = /^\d{1,14}(\.\d{1,6})?$/;
  if (m.type === 'invoice' && keys(m, ['type', 'invoice_id', 'address', 'amount', 'memo']) && HEX(m.invoice_id, 16) && A.test(m.address) && AMT.test(m.amount) && Number(m.amount) > 0 && typeof m.memo === 'string' && m.memo.length <= 256)
    return { kind: 'invoice', invoiceId: m.invoice_id, address: m.address, amount: m.amount, memo: m.memo };
  if (m.type === 'receipt' && keys(m, ['type', 'invoice_id', 'receipt_hex']) && HEX(m.invoice_id, 16) && typeof m.receipt_hex === 'string' && /^[0-9a-f]{2,524288}$/.test(m.receipt_hex))
    return { kind: 'receipt', invoiceId: m.invoice_id, receiptHex: m.receipt_hex };
  if (m.type === 'relay_update' && keys(m, ['type', 'txid', 'stage', 'receipt_hex']) && HEX(m.txid, 32) && typeof m.stage === 'string' && m.stage.length <= 40)
    return { kind: 'update', txid: m.txid, stage: m.stage };
  if (m.type === 'transaction') return { kind: 'transaction' };
  return null;
}
export async function openDirect(idn, env, nowMs = Date.now()) {
  ensure(keys(env, ['id', 'data', 'signature']), 'Invalid packet');
  const d = env.data; ensure(keys(d, ['version', 'sender', 'destination', 'created_ms', 'expires_ms', 'nonce', 'body']) && d.version === 1, 'Unsupported packet');
  const sender = contactOf(d.sender); ensure(keys(d.destination, ['type', 'contact']) && d.destination.type === 'direct', 'Not a direct message');
  const to = contactOf(d.destination.contact); ensure(HEX(d.nonce, 24) && typeof d.body === 'string' && d.body.length <= MAX_ENVELOPE, 'Invalid packet');
  ensure(Number.isSafeInteger(d.created_ms) && Number.isSafeInteger(d.expires_ms) && d.created_ms <= nowMs + CLOCK_SKEW_MS && d.expires_ms > nowMs && d.expires_ms > d.created_ms && d.expires_ms - d.created_ms <= MAX_LIFETIME_MS, 'Message expired or clock differs');
  const data = { version: 1, sender, destination: { type: 'direct', contact: to }, created_ms: d.created_ms, expires_ms: d.expires_ms, nonce: d.nonce, body: d.body };
  const signed = enc.encode(DOMAIN + JSON.stringify(data));
  ensure(env.id === toHex(await sha256(signed)), 'Message ID mismatch');
  ensure(HEX(env.signature, 64) && await ed25519Verify(fromHex(sender.id), signed, fromHex(env.signature)), 'Signature does not match the sender');
  const outgoing = sender.id === idn.id; ensure(outgoing || to.id === idn.id, 'Message belongs to another contact');
  const readable = /^0+$/.test(d.nonce), body = b64urlDecode(d.body);
  const plain = readable ? body : await boxOpen(idn, outgoing ? to.box_key : sender.box_key, fromHex(d.nonce), body);
  let bound; try { bound = JSON.parse(dec.decode(plain)); } catch { throw new Error('Invalid message body'); }
  ensure(keys(bound, ['context', 'message']) && bound.context === await contextOf(data), 'Message context mismatch');
  const m = bound.message; ensure(m && typeof m.type === 'string', 'Invalid message');
  const text = m.type === 'text' && keys(m, ['type', 'text']) && typeof m.text === 'string' ? m.text : null;
  ensure(!readable || text !== null, 'Only direct text may be unencrypted');
  return { id: env.id, from: sender, to, outgoing, text, kind: m.type, pay: paymentOf(m), readable, createdMs: d.created_ms };
}
export async function inboxAuth(idn, after, limit = 30, nowMs = Date.now()) {
  const path = `/v1/inbox/${idn.id}?after=${after}&limit=${limit}`;
  return { path, time: String(nowMs), signature: await signBytes(idn, enc.encode(`Paramo1d/Courier/inbox/1\0${path}\0${nowMs}`)) };
}
