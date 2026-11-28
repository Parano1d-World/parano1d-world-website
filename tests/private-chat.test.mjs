import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import * as P from '../deploy/js/core/private-chat.js';
import { signBytes } from '../deploy/js/core/chat-keys.js';
const V = JSON.parse(await readFile(new URL('./vectors/courier-direct.json', import.meta.url), 'utf8'));
const seed = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const A = await P.chatIdentity(seed(V.seedA)), B = await P.chatIdentity(seed(V.seedB));

test('chat identity from the wallet master matches the app (HKDF → Ed25519 id, X25519 box key)', () => {
  assert.equal(A.id, V.a.id); assert.equal(A.boxKey, V.a.box_key); assert.equal(B.id, V.b.id); assert.equal(B.boxKey, V.b.box_key);
});
test('invitation is byte-identical to the app\'s', async () => { assert.equal(await P.makeInvitation(A, P.myContact(A, 'Alice', 'o1alice')), V.inviteA); });
test('inbox read signature matches the app', async () => { assert.equal(await signBytes(A, new TextEncoder().encode(`Paramo1d/Courier/inbox/1\0${V.authPath}\0${V.now_ms}`)), V.authA); });
test('opens an app-sealed message (recipient and sender copy); rejects tampering, wrong key, expiry', async () => {
  const r = await P.openDirect(B, V.rustSealedAtoB, V.now_ms); assert.equal(r.text, 'hello from rust'); assert.equal(r.outgoing, false); assert.equal(r.readable, false);
  assert.equal((await P.openDirect(A, V.rustSealedAtoB, V.now_ms)).outgoing, true);
  const C = await P.chatIdentity(new Uint8Array(32).fill(3));
  await assert.rejects(P.openDirect(C, V.rustSealedAtoB, V.now_ms), /another contact/);
  const e = structuredClone(V.rustSealedAtoB); e.data.body = e.data.body.replace(/^./, c => c === 'A' ? 'B' : 'A');
  await assert.rejects(P.openDirect(B, e, V.now_ms), /ID mismatch/);
  await assert.rejects(P.openDirect(B, V.rustSealedAtoB, V.now_ms + 8 * 86400000), /expired/);
});
test('website-sealed message (verified opened by the app\'s Rust courier) round-trips here', async () => {
  assert.equal((await P.openDirect(B, V.websiteSealedAtoB_openedByRust, V.now_ms)).text, 'héllo from the website ✓');
  const env = await P.sealText(A, P.myContact(A, 'Alice', 'o1alice'), V.b, 'fresh', V.now_ms);
  assert.equal((await P.openDirect(B, env, V.now_ms)).text, 'fresh');
  await assert.rejects(P.sealText(A, V.b, V.a, 'x', V.now_ms), /Identity mismatch/);
});

test('payment messages from the apps are read field by field, never guessed', async () => {
  const { paymentOf } = await import('../deploy/js/core/private-chat.js');
  const inv = { type: 'invoice', invoice_id: 'ab'.repeat(16), address: 'o1' + 'q'.repeat(40), amount: '1.5', memo: 'lunch' };
  assert.deepEqual(paymentOf(inv), { kind: 'invoice', invoiceId: 'ab'.repeat(16), address: inv.address, amount: '1.5', memo: 'lunch' });
  assert.equal(paymentOf({ ...inv, amount: '-1' }), null); assert.equal(paymentOf({ ...inv, extra: 1 }), null); assert.equal(paymentOf({ ...inv, address: '0x12' }), null);
  assert.equal(paymentOf({ type: 'relay_update', txid: 'cd'.repeat(32), stage: 'included', receipt_hex: null }).txid, 'cd'.repeat(32));
  assert.equal(paymentOf({ type: 'receipt', invoice_id: 'ab'.repeat(16), receipt_hex: 'zz' }), null);
  assert.equal(paymentOf({ type: 'text', text: 'hi' }), null);
});
