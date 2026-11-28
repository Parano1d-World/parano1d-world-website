// Public #parano1d room: packet checks (signature, ID, context, fields, times, small-order keys), the owner's signed
// moderation list (signature, rules, never backwards), screening, paging and the worker route.
import test from 'node:test'; import assert from 'node:assert/strict';
import { openGroupEnvelope, isWeakPoint, b64urlEncode, ed25519Supported, MAX_LIFETIME_MS } from '../deploy/js/core/courier.js';
import { verifyList, accept, validate, createModeration } from '../deploy/js/core/moderation.js';
import { loadRoom, contentReason, createScreening, displayText, reportMail } from '../deploy/js/core/public-room.js';
import { handleApi } from '../deploy/_worker.js';
import { newIdentity, sealGroupText } from './helpers/courier-seal.mjs';
import { createFakeRelay } from './helpers/fake-relay.mjs';

const NOW = Date.now();
const me = await newIdentity();
const seal = (o = {}) => sealGroupText({ ...me, name: 'Ana', text: 'hello room', nowMs: NOW - 1000, ...o });

test('WebCrypto Ed25519 is available (Node and current browsers)', async () => assert.equal(await ed25519Supported(), true));

test('a genuine packet opens; sender, text and time come back', async () => {
  const p = await openGroupEnvelope(await seal(), NOW);
  assert.equal(p.text, 'hello room'); assert.equal(p.sender.name, 'Ana'); assert.equal(p.sender.id, me.publicKeyHex); assert.match(p.id, /^[0-9a-f]{64}$/);
  const u = await openGroupEnvelope(await seal({ message: { type: 'relay_update', txid: 'cd'.repeat(32), stage: 'in_mempool', receipt_hex: null } }), NOW);
  assert.equal(u.text, null); assert.deepEqual(u.update, { txid: 'cd'.repeat(32), claimedStage: 'in_mempool', receipt: null });
  const t = await openGroupEnvelope(await seal({ message: { type: 'transaction', intent_hex: 'ab' } }), NOW);
  assert.equal(t.text, null); assert.equal(t.update, null);
  const uni = await openGroupEnvelope(await seal({ name: 'Zoë 🌙 "q"\\', text: 'line1\nline2\t\u0001 é   </script>' }), NOW);
  assert.equal(uni.text, 'line1\nline2\t\u0001 é   </script>', 'escaping matches serde_json byte for byte');
});

test('every kind of tampering is refused', async () => {
  const reject = async (mut, msg) => { const e = structuredClone(await seal()); mut(e); await assert.rejects(openGroupEnvelope(e, NOW), msg); };
  await reject(e => { e.data.sender.name = 'Ana (admin)'; }, /ID mismatch|context mismatch/);
  await reject(e => { e.data.created_ms += 1; }, /context mismatch|ID mismatch/);
  await reject(e => { e.signature = e.signature.slice(0, -2) + (e.signature.endsWith('00') ? '01' : '00'); }, /Signature|Invalid/);
  await reject(e => { e.data.extra = 1; }, /Invalid packet/);
  await reject(e => { e.data.sender.id = '01' + '00'.repeat(31); }, /identity/);
  await reject(e => { e.data.destination.room = 'other'; }, /Unknown community channel/);
  await reject(e => { e.data.destination = { type: 'direct', room: 'parano1d' }; }, /Not a community message/);
  await reject(e => { e.data.version = 2; }, /version/);
  await reject(e => { e.data.body += '='; }, /body/);
  await reject(e => { e.id = 'A'.repeat(64); }, /ID mismatch/);
  // A valid signature from a different identity is still refused.
  const other = await newIdentity(); const o = await sealGroupText({ ...other, name: 'Ana', text: 'x', nowMs: NOW }); o.data.sender.id = me.publicKeyHex;
  await assert.rejects(openGroupEnvelope(o, NOW));
  // Invoices/receipts never belong in the public room; empty text is not a message.
  await assert.rejects(openGroupEnvelope(await seal({ message: { type: 'invoice', invoice_id: '00'.repeat(16), address: 'o1x', amount: '1', memo: '' } }), NOW), /direct chats/);
  await assert.rejects(openGroupEnvelope(await seal({ text: '   ' }), NOW), /1 to 4096/);
  await assert.rejects(openGroupEnvelope(await seal({ message: { type: 'relay_update', txid: 'cd'.repeat(32), stage: 'included', receipt_hex: null } }), NOW), /receipt evidence/);
});

test('time window: expired, from the future, or too long-lived', async () => {
  await assert.rejects(openGroupEnvelope(await seal({ nowMs: NOW - MAX_LIFETIME_MS - 1000 }), NOW), /expired/);
  await assert.rejects(openGroupEnvelope(await seal({ nowMs: NOW + 6 * 60_000 }), NOW), /expired or clock/);
  await assert.rejects(openGroupEnvelope(await seal({ expiresMs: NOW + MAX_LIFETIME_MS + 5000 }), NOW), /expired or clock/);
  assert.ok(await openGroupEnvelope(await seal({ nowMs: NOW + 4 * 60_000 }), NOW), 'within the 5-minute clock skew');
});

test('small-order Ed25519 points are recognised (identity, order 2/4/8, non-canonical)', () => {
  assert.ok(isWeakPoint('01' + '00'.repeat(31)) && isWeakPoint('c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a'));
  assert.ok(!isWeakPoint(me.publicKeyHex));
  assert.equal(b64urlEncode(new Uint8Array([251, 255])), '-_8');
});

async function signedList(payload, kp) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return JSON.stringify({ payload: Buffer.from(bytes).toString('base64'), signature: Buffer.from(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, kp.privateKey, bytes))).toString('base64') });
}
test('moderation list: signature, rules, expiry and never going backwards (phone ModerationProtocol)', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const key = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)); const now = Math.floor(NOW / 1000);
  const base = { version: 1, scope: 'com.koajent.parano1d.mainnet.public-room.v1', sequence: 5, issuedAt: now - 10, validUntil: now + 86400, decisions: [{ id: '8c3f1e9a-2b7d-4c51-9e0a-6f2d4b8a1c3e', kind: 'message', target: 'a'.repeat(64), reason: 'spam', expiresAt: now + 3600 }] };
  const v = await verifyList(await signedList(base, kp), key, now); assert.equal(v.payload.decisions.length, 1);
  const other = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  await assert.rejects(verifyList(await signedList(base, other), key, now), /signature rejected/);
  await assert.rejects(verifyList(await signedList({ ...base, validUntil: now - 1, issuedAt: now - 100 }, kp), key, now), /expired/);
  await assert.rejects(verifyList(await signedList({ ...base, issuedAt: now + 1000, validUntil: now + 2000 }, kp), key, now), /future/);
  await assert.rejects(verifyList(await signedList({ ...base, scope: 'x' }, kp), key, now), /Invalid moderation snapshot/);
  assert.throws(() => validate({ ...base, decisions: [base.decisions[0], { ...base.decisions[0], id: '9c3f1e9a-2b7d-4c51-9e0a-6f2d4b8a1c3e' }] }), /duplicate/);
  assert.throws(() => validate({ ...base, decisions: [{ ...base.decisions[0], reason: 'mean' }] }), /Invalid/);
  assert.throws(() => validate({ ...base, decisions: [{ ...base.decisions[0], expiresAt: now + 31 * 86400 }] }), /Invalid/);
  assert.throws(() => accept(v, { sequence: 6, digest: 'x' }), /Older/);
  assert.throws(() => accept(v, { sequence: 5, digest: 'different' }), /Conflicting/);
  accept(v, { sequence: 5, digest: v.digest }); accept(v, { sequence: 4, digest: 'x' });
});

test('screening matches the phone: abusive phrases, repeats and floods; avatars and reports', () => {
  assert.ok(contentReason('I will KILL you!!'));
  assert.equal(contentReason('skill yourself up'), null, 'whole phrases only');
  const s = createScreening();
  assert.equal(s('a', 'A', 'hi', 0), null); assert.equal(s('a', 'A', 'hi', 1000), 'Repeated public message');
  for (let i = 0; i < 4; i++) s('b', 'B', 'msg ' + i, i);
  assert.equal(s('b', 'B', 'msg 9', 10), null); assert.equal(s('b', 'B', 'msg 10', 11), 'High-frequency public posting');
  assert.equal(s('c', 'C', 'hi', 0), null, 'one sender never hides another');
  assert.match(displayText('Parano1d avatar v1: {"kind":"nft","serial":7}'), /NFT avatar · #7/);
  const r = reportMail({ id: 'a'.repeat(64), sender: { id: 'b'.repeat(64), name: 'X' }, createdMs: 0, text: 'bad' }, 'message', 'Spam');
  assert.match(r.body, /^Message ID: a{64}$/m); assert.match(r.body, /^Sender identity: b{64}$/m); assert.ok(r.href.startsWith('mailto:support@koajent.com?subject='));
});

test('worker passes the relay feed through; room loads, verifies, screens and moderates', async () => {
  const relay = await createFakeRelay({ now: NOW });
  const req = p => new Request('https://parano1dworld.com' + p);
  const get = async p => { const r = await handleApi(req(p), {}, u => relay.fetch(u)); const j = await r.json(); if (!j.ok) throw new Error(j.error); return j; };
  assert.equal((await get('/api/chat/tip')).cursor, relay.tip);
  assert.equal((await handleApi(req('/api/chat/room?after=-1'), {}, u => relay.fetch(u))).status, 400);
  const { posts, rejected } = await loadRoom({ get, now: () => NOW });
  assert.equal(rejected, 2, 'tampered and forged packets dropped');
  assert.equal(posts[0].text, 'Welcome to everyone joining from Parano1d World <b>web</b>', 'newest first');
  assert.ok(posts.find(p => p.text === 'i will kill you').safetyReason);
  assert.ok(posts.filter(p => p.sender.id === relay.ids.spam && p.safetyReason).length >= 4);
  assert.ok(posts.find(p => p.update?.claimedStage === 'included'));
  // Moderation from the signed list (the fake site serves it).
  const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const fetchFn = async u => u === '/moderation-config.json' ? new Response(JSON.stringify(relay.config)) : new Response(relay.listText);
  const m = createModeration({ fetchFn }); await m.refresh({ force: true });
  assert.match(m.state.status, /verified/);
  const scam = posts.find(p => p.sender.id === relay.ids.banned);
  assert.equal(m.restriction(scam.id, scam.sender.id).reason, 'scam');
  assert.equal(m.restriction(posts[0].id, posts[0].sender.id), null);
  const off = createModeration({ fetchFn: async () => new Response('{"enabled":false}') }); await off.refresh();
  assert.match(off.state.status, /not configured/);
});

test('live config: the website trusts the same moderation key as both apps, and refuses a list signed by any other key', async () => {
  const fs = await import('node:fs');
  const cfg = JSON.parse(fs.readFileSync(new URL('../deploy/moderation-config.json', import.meta.url), 'utf8'));
  assert.deepEqual(cfg, { enabled: true, feedURL: '/moderation/public-chat.json', publicKeyBase64: 'LhrterBCQDWNuZ0LgQ2kqXYSRZ8plw+2+2+hx9jCW0U=' });
  // 165/moderation-upload/public-chat.json (2026-11-21) was signed by the Mac Keychain moderator key, not the
  // Cloudflare Worker key the apps trust. Every app and this site must refuse it.
  const text = fs.readFileSync(new URL('./fixtures/moderation/public-chat-seq1.json', import.meta.url), 'utf8');
  const key = Uint8Array.from(Buffer.from(cfg.publicKeyBase64, 'base64'));
  await assert.rejects(verifyList(text, key, 1795237375), /signature rejected/);
});

test('room: a blocked author is dropped before screening and never kept (audit 177)', async () => {
  const relay = await createFakeRelay({ now: NOW });
  const get = async p => { const r = await handleApi(new Request('https://parano1dworld.com' + p), {}, u => relay.fetch(u)); const j = await r.json(); if (!j.ok) throw new Error(j.error); return j; };
  const all = await loadRoom({ get, now: () => NOW, isBlocked: () => false });
  const r = await loadRoom({ get, now: () => NOW, isBlocked: id => id === relay.ids.spam });
  assert.ok(all.posts.some(p => p.sender.id === relay.ids.spam));
  assert.equal(r.posts.filter(p => p.sender.id === relay.ids.spam).length, 0);
  assert.ok(r.hiddenBlocked > 0);
});
