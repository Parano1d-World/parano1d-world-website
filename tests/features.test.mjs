import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.location = { hostname: 'parano1dworld.com' };
const { toRigConfig, validateMining } = await import('../deploy/js/features/mining.js');
const { composeReply } = await import('../deploy/js/features/chat.js');
const { utf8Bytes, CHAT_MAX_BYTES } = await import('../deploy/js/core/validation.js');
const A = 'o1' + 'b'.repeat(40);
const base = { device: 'gpu', method: 'pool', pool: 'gbpool-ssl', devices: '0,1', threads: '6', profile: 'balanced', worker: 'rig0', payout: A.toUpperCase() };

test('website mining settings export to the companion config schema', () => {
  assert.equal(validateMining(base), '');
  assert.deepEqual(toRigConfig(base), { payoutAddress: A, worker: 'rig0', cpuThreads: 6, gpuDevices: '0,1', gpuMode: 'balanced', pool: 'gbpool-ssl', preferredMode: 'gpu-pool' });
  assert.equal(toRigConfig({ ...base, method: 'solo-pool' }).pool, 'gbpool-solo');
  assert.equal(toRigConfig({ ...base, device: 'cpu' }).preferredMode, 'cpu-solo');
  assert.match(validateMining({ ...base, payout: 'ab'.repeat(32) }), /payout/);
  assert.match(validateMining({ ...base, devices: '0,99' }), /GPU/);
  assert.match(validateMining({ ...base, worker: 'a b' }), /Worker/);
  assert.match(validateMining({ ...base, pool: 'evil' }), /pool/);
});
test('chat reply keeps the full original and enforces the iOS 4096-byte bound in UTF-8', () => {
  const q = 'é'.repeat(1000); const msg = composeReply(q, 'ok');
  assert.ok(msg.includes(q));
  assert.equal(utf8Bytes('é'), 2);
  assert.ok(utf8Bytes(composeReply('é'.repeat(2100), 'x')) > CHAT_MAX_BYTES);
});
