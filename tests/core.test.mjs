import './helpers/sandbox-env.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
const v = await import('../deploy/js/core/validation.js');
const { CAPABILITIES, FUNDED_OR_REMOTE, cap } = await import('../deploy/js/core/capabilities.js');
const { resolveRoute, parseRoute, ROUTES } = await import('../deploy/js/core/router.js');
const cr = await import('../deploy/js/data/chain-reader.js');
const { walletEngine, verifyVectors } = await import('../deploy/js/engine/wallet-engine.js');
const { provenanceBadge, show } = await import('../deploy/js/core/provenance.js');
const A = 'o1' + 'a'.repeat(40);

test('addresses: case normalized to match worker; secrets detected', () => {
  assert.equal(v.isPublicAddress(A.toUpperCase()), true);
  assert.equal(v.normalizeAddress('  ' + A.toUpperCase() + ' '), A);
  assert.equal(v.isPublicAddress('o1short'), false);
  assert.equal(v.isPublicAddress('http://evil/' + A), false);
  assert.equal(v.looksLikeSecret('ab'.repeat(32)), true);
  assert.equal(v.looksLikeSecret('abandon '.repeat(12).trim()), true);
  assert.equal(v.looksLikeSecret(A), false);
});
test('amounts are exact micro-units', () => {
  assert.equal(v.parseNoidAmount('1.000001'), 1000001n);
  assert.equal(v.formatMicro(1234567890123n), '1,234,567.890123');
  for (const bad of ['0', '-1', '1.0000001', 'NaN', '1e5', '', '00.1']) assert.throws(() => v.parseNoidAmount(bad), bad);
});
test('every funded capability is disabled with a reason and blockers; remote control needs pairing', async () => {
  const { PAIRED_CONTROL } = await import('../deploy/js/core/capabilities.js');
  for (const k of PAIRED_CONTROL) assert.match(cap(k).reason, /pair/i, k + ' must state the pairing requirement');
  for (const k of FUNDED_OR_REMOTE) { const c = cap(k); assert.equal(c.enabled, false, k); assert.ok(c.reason.length > 20); assert.ok(c.blockers.length > 0, k); }
  assert.ok(Object.isFrozen(CAPABILITIES) && Object.isFrozen(CAPABILITIES.signAndSend));
  assert.throws(() => cap('nope'));
});
test('router: plan names, legacy hashes, garbage falls back to Home', () => {
  assert.deepEqual(ROUTES, ['Home', 'Wallet', 'Send', 'Receive', 'Charge', 'Gift', 'Assets', 'Activity', 'Receipts', 'Explorer', 'Contacts', 'Swap', 'NFTs', 'Collections', 'Market', 'Stores', 'Chat', 'Mining', 'Shop', 'Ecosystem', 'Social', 'Staking', 'Settings', 'Security']);
  assert.deepEqual(parseRoute('#Explorer/block/123'), { name: 'Explorer', params: ['block', '123'] });
  assert.deepEqual(parseRoute('#Stores/o/SABCDEFGHJKL/receipt'), { name: 'Stores', params: ['o', 'SABCDEFGHJKL', 'receipt'] });
  assert.deepEqual(parseRoute('#Stores/o/SABCDEFGHJKL/<x>'), { name: 'Stores', params: ['o', 'SABCDEFGHJKL'] });
  assert.deepEqual(parseRoute('#Explorer/tx/<img>'), { name: 'Explorer', params: ['tx'] }, 'hostile sub-path dropped');
  assert.deepEqual(parseRoute('#Assets/extra'), { name: 'Assets', params: [] }, 'only Explorer takes sub-paths');
  assert.equal(resolveRoute('#Trade'), 'Swap'); assert.equal(resolveRoute('#Collect'), 'NFTs'); assert.equal(resolveRoute('#Privacy'), 'Security'); assert.equal(resolveRoute('#Wallet%20Setup'), 'Wallet');
  assert.equal(resolveRoute('#%E0%A4%A'), 'Home'); assert.equal(resolveRoute('#<script>'), 'Home');
});
test('chain reader: never converts missing data to zero', () => {
  assert.equal(cr.normalizeBalance({ foo: 1 }), null);
  assert.equal(cr.normalizeBalance({ balance_micronoid: 'abc' }), null);
  assert.equal(cr.normalizeBalance({ balance_micronoid: -5 }), null);
  const b = cr.normalizeBalance({ data: { balance: { confirmed_balance_micronoid: '125010000' } } });
  assert.equal(b.display, '125.010000'); assert.equal(b.provenance, 'explorer-indexed'); assert.equal(b.spendability, 'unknown');
  assert.equal(cr.normalizeNetwork({}).tipHeight, null);
  assert.equal(cr.normalizeNetwork({ stats: { block_height: 317000 } }).tipHeight, 317000);
});
test('chain reader: activity newest first, invalid ids dropped, unrecognized schema flagged', () => {
  const a = cr.normalizeActivity({ transactions: [{ txid: 'a'.repeat(64), height: 5 }, { txid: 'bad', height: 9 }, { hash: 'b'.repeat(64) }] });
  assert.deepEqual(a.items.map(i => i.height), [9, 5, null]);
  assert.equal(a.items[0].id, null); assert.equal(a.items[2].status, 'unknown'); assert.equal(a.complete, false);
  assert.equal(cr.normalizeActivity({ nope: [] }).schema, 'unrecognized');
});
test('wallet engine refuses all secret operations; vector harness reports failures', async () => {
  assert.equal(walletEngine.status().available, false);
  for (const m of ['createWallet', 'restoreWallet', 'deriveAddress', 'authorize']) await assert.rejects(walletEngine[m](), /unavailable/);
  const r = await verifyVectors(walletEngine, [{ id: 'x', masterSecretHex: '00'.repeat(32), expectedAddress: A }, { id: 'bad', masterSecretHex: 'zz' }]);
  assert.equal(r.passed, 0); assert.equal(r.results[1].error, 'bad vector');
  // A conforming engine passes: proves the harness logic without inventing crypto.
  const fake = { deriveAddress: async b => 'o1' + Array.from(b, x => x.toString(16).padStart(2, '0')).join('').slice(0, 40) };
  const ok = await verifyVectors(fake, [{ id: 'y', masterSecretHex: '11'.repeat(32), expectedAddress: 'o1' + '1'.repeat(40) }]);
  assert.equal(ok.passed, 1);
});
test('provenance badges escape-safe and unknown is a dash, not zero', () => {
  assert.match(provenanceBadge('pool-reported'), /data-provenance="pool-reported"/);
  assert.match(provenanceBadge('<x>'), /data-provenance="unknown"/);
  assert.equal(show(null), '—'); assert.equal(show(0), '0');
});
test('every capability has a human label', async () => {
  const { LABELS } = await import('../deploy/js/core/capabilities.js');
  for (const k of Object.keys(CAPABILITIES)) assert.ok(LABELS[k], k);
});

test('sidebar groups: every page appears exactly once, Send above Receive', async () => {
  const { NAV, ROUTES, BOTTOM, groupOf } = await import('../deploy/js/core/router.js');
  const listed = NAV.flatMap(n => n.route ? [n.route] : n.items);
  // The Learn group (11 Dec) lists three pages that are not main routes: How it works, the film and the Roadmap.
  assert.deepEqual([...listed].sort(), [...ROUTES, 'About', 'Film', 'Roadmap'].sort()); assert.deepEqual(NAV.find(n => n.group === 'Learn').items, ['About', 'Film', 'Roadmap']); assert.equal(groupOf('Film'), 'Learn');
  assert.ok(NAV.findIndex(n => n.group === 'Learn') > NAV.findIndex(n => n.route === 'Ecosystem') && NAV.findIndex(n => n.group === 'Learn') < NAV.findIndex(n => n.route === 'Security'), 'Learn sits near the bottom, above Security and Settings');
  assert.equal(new Set(listed).size, listed.length);
  const w = NAV.find(n => n.group === 'Wallet').items; assert.ok(w.indexOf('Send') < w.indexOf('Receive'));
  assert.ok(BOTTOM.indexOf('Send') < BOTTOM.indexOf('Receive'));
  assert.equal(groupOf('Settings'), null); assert.equal(groupOf('Send'), 'Wallet'); assert.equal(groupOf('Home'), null);
});

test('router: NFT gallery item and collection routes, public collections are separate', async () => {
  const { parseRoute } = await import('../deploy/js/core/router.js');
  const c = 'a'.repeat(64);
  assert.deepEqual(parseRoute('#NFTs/' + c + '/42').params, [c, '42']);
  assert.deepEqual(parseRoute('#NFTs/' + c).params, [c]);
  assert.deepEqual(parseRoute('#NFTs/' + c + '/x').params, [c]);
  assert.deepEqual(parseRoute('#Collections/' + c), { name: 'Collections', params: [c] });
  assert.deepEqual(parseRoute('#Collections/' + c + '/1').params, [c]);
});

test('receipts: transaction ID read from an ID, an explorer link or a receipt link; junk refused', async () => {
  const { txidFrom } = await import('../deploy/js/features/receipts.js');
  const id = 'ab'.repeat(32);
  assert.equal(txidFrom(id), id); assert.equal(txidFrom(' ' + id.toUpperCase() + ' '), id);
  assert.equal(txidFrom('https://parano1dworld.com/#Explorer/tx/' + id), id);
  assert.equal(txidFrom('noid:receipt?txid=' + id), id);
  assert.equal(txidFrom('hello'), null); assert.equal(txidFrom('ab'.repeat(31)), null);
});

test('menu: the default order ends with Ecosystem, Learn, Security, Settings (owner, 13 Dec)', async () => {
  const { NAV } = await import('../deploy/js/core/router.js');
  const names = NAV.map(n => n.route || n.group);
  assert.deepEqual(names.slice(-4), ['Ecosystem', 'Learn', 'Security', 'Settings']);
  assert.ok(names.indexOf('Social') < names.indexOf('Ecosystem'));
});
