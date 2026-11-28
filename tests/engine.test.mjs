import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
const eng = await import('../deploy/js/engine/p1w-engine.js');
eng.initSync({ module: await readFile(new URL('../deploy/js/engine/p1w-engine.wasm', import.meta.url)) });
const call = o => JSON.parse(eng.engine_call(JSON.stringify(o)));
const V = JSON.parse(await readFile(new URL('./vectors/engine-payment.json', import.meta.url), 'utf8'));
const { deriveAddress, hexToMaster } = await import('../deploy/js/engine/noid-keys.js');

test('engine derives the same address as the site and the app (spend key from the wallet master)', () => {
  assert.equal(call({ op: 'address', master_hex: V.master }).address, V.owner);
  assert.equal(deriveAddress(hexToMaster(V.master), 0), V.owner);
});
test('payment plan: ordinary NOID coins only, largest first, change back to the owner, exact fee from the table', () => {
  const to = call({ op: 'address', master_hex: '09'.repeat(32) }).address;
  const slots = [{ slot_index: 3, value: 900000, creation_id: 9, owner: V.owner, empty: false }, { slot_index: 5, value: 2000000, creation_id: 7, owner: V.owner, empty: false },
    { slot_index: 6, value: 9000000, creation_id: 0x4000000000000001, owner: V.owner, empty: false }, { slot_index: 8, value: 1, creation_id: 3, owner: 'o1other', empty: false }];
  const p = call({ op: 'plan_payment', owner: V.owner, to, amount_micronoid: '2500000', anchor_hex: 'cd'.repeat(32), slots, empty: [5, 40, 41], fees: [9000, 10000, 11000], reserved: [] });
  assert.equal(p.ok, true, p.error); assert.equal(p.inputs, 2); assert.equal(p.fee_micronoid, '10000'); assert.equal(p.change_micronoid, '390000');
  assert.deepEqual(p.review.outputs.map(o => [o.address, o.amount_micronoid, o.slot_index]), [[to, '2500000', 40], [V.owner, '390000', 41]]);
  assert.equal(call({ op: 'plan_payment', owner: V.owner, to, amount_micronoid: '2500000', anchor_hex: 'cd'.repeat(32), slots, empty: [40, 41], fees: [9000, 10000], reserved: [5] }).ok, false, 'reserved coins are not spent');
  assert.match(call({ op: 'plan_payment', owner: V.owner, to: 'o1' + 'q'.repeat(58), amount_micronoid: '1', anchor_hex: 'cd'.repeat(32), slots, empty: [40, 41], fees: [9000] }).error, /checksum|recipient/i);
});
test('authorization: only the owner key can sign; the app-built vector verifies; tampering is refused', () => {
  assert.equal(call({ op: 'authorize', master_hex: '09'.repeat(32), operation: V.plan.operation }).ok, false);
  assert.equal(call({ op: 'authorize', master_hex: V.master, operation: V.plan.operation, expected_txid: 'ff'.repeat(32) }).ok, false, 'differs from the approved review');
  assert.equal(call({ op: 'verify_intent', intent_hex: V.intent.intent_hex, height: '400000' }).txid, V.intent.txid);
  const bad = V.intent.intent_hex.slice(0, -8) + '00000000'; assert.equal(call({ op: 'verify_intent', intent_hex: bad, height: '400000' }).ok, false);
});
