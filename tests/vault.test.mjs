// Wallet engine + vault: official known-answer vectors, encryption, password/PIN rules, lockout, backup reveal, file backup.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as K from '../deploy/js/engine/noid-keys.js';
import * as V from '../deploy/js/core/vault.js';

const VEC = JSON.parse(fs.readFileSync(new URL('./vectors/noid-addresses.json', import.meta.url), 'utf8'));
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const PW = 'correct horse battery staple', PIN = '480263';

test('address derivation matches the official web wallet for 16 vectors; Key ID matches BLAKE3 reference', () => {
  for (const v of VEC.vectors) {
    const m = K.hexToMaster(v.master);
    v.addresses.forEach((a, i) => assert.equal(K.deriveAddress(m, i), a, `${v.master.slice(0, 8)} #${i}`));
    assert.equal(K.keyId(m), v.keyId);
    assert.deepEqual(K.decodeAddress(v.addresses[0])?.length, 32);
  }
  assert.equal(K.decodeAddress(VEC.vectors[0].addresses[0].slice(0, -1) + 'q'), null, 'checksum enforced');
  assert.throws(() => K.hexToMaster('abc'));
  const a = K.newMaster(), b = K.newMaster(); assert.notDeepEqual(a, b); assert.equal(a.length, 32);
});

test('vault: setup stores no plaintext, unlock/lock, wrong password refused', async () => {
  const s = mem(); V.setStorageForTests(s); V.lock();
  await assert.rejects(V.setup({ password: 'short', pin: PIN }), /12 characters/);
  await assert.rejects(V.setup({ password: PW, pin: '123456' }), /less predictable/);
  const { wallet, masterHex } = await V.setup({ password: PW, pin: PIN, nickname: 'Main wallet' });
  assert.match(masterHex, /^[0-9a-f]{64}$/); assert.equal(wallet.addresses[0].address, K.deriveAddress(K.hexToMaster(masterHex), 0));
  const raw = [...s.m.values()].join('');
  assert.ok(!raw.includes(masterHex) && !raw.includes(PIN) && !raw.includes(PW), 'nothing secret in storage');
  assert.equal(V.state().unlocked, true); V.lock(); assert.equal(V.state().unlocked, false);
  await assert.rejects(V.unlock('wrong password here'), /Incorrect password/);
  assert.equal(await V.unlock(PW), true);
  await assert.rejects(V.setup({ password: PW, pin: PIN }), /already exists/);
});

test('vault: PIN confirms actions; 5 wrong PINs lock the wallet', async () => {
  V.setStorageForTests(mem()); V.lock();
  await V.setup({ password: PW, pin: PIN });
  assert.equal(await V.confirmPin(PIN), true);
  for (let i = 1; i <= 4; i++) await assert.rejects(V.confirmPin('000001'), new RegExp(`${5 - i} tr`));
  await assert.rejects(V.confirmPin('000001'), /locked/); assert.equal(V.state().unlocked, false);
  await assert.rejects(V.confirmPin(PIN), /locked/);
  await V.unlock(PW); assert.equal(await V.confirmPin(PIN), true);
});

test('vault: import official vector, separate Game wallet, reveal needs password, file backup restores', async () => {
  const s = mem(); V.setStorageForTests(s); V.lock();
  const v0 = VEC.vectors[1];
  const { wallet } = await V.setup({ password: PW, pin: PIN, importHex: v0.master });
  assert.equal(wallet.addresses[0].address, v0.addresses[0]); assert.equal(wallet.keyId, v0.keyId);
  await assert.rejects(V.addWallet({ pin: '999999', nickname: 'Game wallet' }), /Wrong PIN/);
  const g = await V.addWallet({ pin: PIN, nickname: 'Game wallet', role: 'game' });
  assert.equal(g.wallet.role, 'game'); assert.notEqual(g.wallet.addresses[0].address, wallet.addresses[0].address);
  await assert.rejects(V.addWallet({ pin: PIN, nickname: 'dup', importHex: v0.master }), /already/);
  await assert.rejects(V.revealBackup(wallet.id, 'not the password!'), /Incorrect/);
  assert.deepEqual(await V.revealBackup(wallet.id, PW), { masterHex: v0.master, keyId: v0.keyId });
  await assert.rejects(V.removeWallet(wallet.id, 'nope nope nope'), /Incorrect/);
  const file = await V.exportFile(); assert.ok(!file.includes(v0.master));
  V.setStorageForTests(mem()); V.lock();
  await assert.rejects(V.importFile(file, 'wrong wrong wrong'), /Incorrect/);
  await V.importFile(file, PW); const ws = await V.wallets();
  assert.deepEqual(ws.map(w => w.role), ['main', 'game']); assert.equal(V.state().unlocked, true);
  await V.removeWallet(g.wallet.id, PW); assert.equal((await V.wallets()).length, 1);
  await assert.rejects(V.removeWallet(wallet.id, PW), /only wallet/);
});

test('vault: tampered ciphertext is detected', async () => {
  const s = mem(); V.setStorageForTests(s); V.lock();
  await V.setup({ password: PW, pin: PIN }); V.lock();
  const k = [...s.m.keys()][0], v = JSON.parse(s.m.get(k)); const c = atob(v.wallets[0].ciphertext);
  v.wallets[0].ciphertext = btoa(String.fromCharCode(c.charCodeAt(0) ^ 1) + c.slice(1)); s.m.set(k, JSON.stringify(v));
  await assert.rejects(V.unlock(PW), /Incorrect password|integrity/);
});

test('vault: 4- or 6-digit PIN like the iPhone app, clear password wording, change PIN', async () => {
  assert.equal(V.passwordProblem('short'), 'Password must be at least 12 characters.');
  assert.equal(V.pinProblem('1357'), ''); assert.equal(V.pinProblem('480263'), '');
  for (const bad of ['12345', '1234567', 'abcd', '']) assert.match(V.pinProblem(bad), /4 or 6 digits/);
  for (const weak of ['1234', '0000', '4321', '123456', '111111', '121212']) assert.match(V.pinProblem(weak), /less predictable/);
  assert.match(V.pinProblem('1357', 6), /exactly 6 digits/);
  V.setStorageForTests(mem()); V.lock({ full: true });
  await V.setup({ password: PW, pin: '1357', nickname: 'Main wallet' });
  assert.equal(await V.pinDigits(), 4);
  await assert.rejects(V.changePin('0000', '480263'), /Wrong PIN/);
  await V.changePin('1357', '480263'); assert.equal(await V.pinDigits(), 6);
  assert.equal(await V.confirmPin('480263'), true);
  await assert.rejects(V.confirmPin('1357'), /Wrong PIN/);
  V.lock({ full: true });
});
