// Browser proof check: header id, proof of work and transaction root match the official Rust code (vectors made with
// noid_chain: tests/vectors/chain-headers.json), and checkPayment refuses every inconsistency.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as C from '../deploy/js/core/chain-proof.js';
const V = JSON.parse(fs.readFileSync(new URL('./vectors/chain-headers.json', import.meta.url), 'utf8'));
test('header id and proof-of-work digest equal the Rust values', () => {
  for (const h of V.headers) { const d = C.decodeHeader(C.hexToBytes(h.wire)); assert.equal(C.bytesToHex(C.headerId(d)), h.id); assert.equal(C.bytesToHex(C.powDigest(d)), h.pow); }
  const g = C.decodeHeader(C.hexToBytes(V.headers[0].wire)), b1 = C.decodeHeader(C.hexToBytes(V.headers[1].wire));
  assert.equal(C.bytesToHex(b1.prev), C.bytesToHex(C.headerId(g)), 'block 1 links to genesis');
});
test('transaction root equals the Rust value (5 leaves and 1 leaf)', () => {
  assert.equal(C.bytesToHex(C.txRoot(V.leaves.map(C.hexToBytes))), V.root);
  assert.equal(C.bytesToHex(C.txRoot([C.hexToBytes(V.leaves[0])])), V.root1);
});
// A tiny fake chain: headers with an easy target (all 0xff), linked, tx root over our leaves.
function chain(n, leaves) {
  const enc = h => { const b = new Uint8Array(212); b.set(h.prev, 0); b.set(new Uint8Array(32).fill(2), 32); b.set(h.txRoot, 64); const put = (v, o, k) => { for (let i = 0; i < k; i++) { b[o + i] = Number(v & 0xffn); v >>= 8n; } };
    put(1800000000n + BigInt(h.height), 96, 8); put(BigInt(h.height), 104, 8); b.set(new Uint8Array(32).fill(4), 112); put(7n, 144, 16); b.set(new Uint8Array(32).fill(0xff), 160); put(24n, 192, 4); put(5n, 196, 8); put(6n, 204, 8); return b; };
  const out = []; let prev = new Uint8Array(32).fill(9);
  for (let i = 0; i < n; i++) { const height = 100 + i, w = enc({ prev, txRoot: i === 0 ? C.txRoot(leaves.map(C.hexToBytes)) : new Uint8Array(32).fill(3), height }); out.push(C.bytesToHex(w)); prev = C.headerId(C.decodeHeader(w)); }
  return out;
}
const reader = (hdrs, { pub = hdrs, txHeight = 100, tip = 106 } = {}) => async (src, m, p) => m === 'getTx' ? { height: txHeight } : m === 'getChainInfo' ? { height: tip } : (src === 'ours' ? hdrs : pub)[p[0] - 100] ?? null;
test('a consistent payment passes: same headers from both, work, links, root', async () => {
  const hdrs = chain(7, V.leaves), r = await C.checkPayment(V.leaves[2], { read: reader(hdrs), txidsOf: async () => V.leaves });
  assert.equal(r.ok, true, r.reason); assert.equal(r.confirmations, 6);
});
test('every inconsistency is refused', async () => {
  const hdrs = chain(7, V.leaves), t = V.leaves[2];
  const bad = hdrs.slice(); bad[3] = bad[3].slice(0, 10) + (bad[3][10] === '0' ? '1' : '0') + bad[3].slice(11);
  assert.match((await C.checkPayment(t, { read: reader(hdrs, { pub: bad }), txidsOf: async () => V.leaves })).reason, /disagree/);
  assert.match((await C.checkPayment(t, { read: reader(bad), txidsOf: async () => V.leaves })).reason, /link/);
  assert.match((await C.checkPayment(t, { read: reader(hdrs), txidsOf: async () => V.leaves.slice(0, 4) })).reason, /doesn.t match its header/);
  assert.match((await C.checkPayment('ff'.repeat(32), { read: reader(hdrs), txidsOf: async () => V.leaves })).reason, /not in that block/);
  const hard = hdrs.map(h => h.slice(0, 320) + '00'.repeat(32) + h.slice(384));
  assert.match((await C.checkPayment(t, { read: reader(hard), txidsOf: async () => V.leaves })).reason, /proof of work/);
});
