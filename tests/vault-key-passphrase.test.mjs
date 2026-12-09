// Key passphrase (second seal, iOS 68 parity): on, wrong/missing, every-approval, change, off, forgotten, backup file.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as V from '../deploy/js/core/vault.js';
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
const PW = 'correct horse battery 9!', PIN = '482915', M = 'ab'.repeat(32), KP1 = 'my key passphrase one', KP2 = 'another passphrase two';
const fresh = async () => { V.lock({ full: true }); const s = mem(); V.setStorageForTests(s); V.setDeviceSecretProvider(null); await V.setup({ password: PW, pin: PIN, importHex: M }); return s; };
const rec = s => JSON.parse(s.getItem('parano1d_world_vault_v1'));
test('turning it on seals every wallet a second time; unlock then needs both', async () => {
  const s = await fresh(); const before = rec(s).wallets[0].ciphertext;
  await assert.rejects(V.setKeyPassphrase({ password: PW, passphrase: 'short' }), /at least 10/);
  await assert.rejects(V.setKeyPassphrase({ password: 'wrong password 123', passphrase: KP1 }), /Incorrect password/);
  assert.equal(await V.setKeyPassphrase({ password: PW, passphrase: KP1 }), true);
  const r = rec(s); assert.equal(r.kp.m, 65536); assert.equal(r.kp.t, 3); assert.notEqual(r.wallets[0].ciphertext, before);
  assert.ok(!JSON.stringify(r).includes(KP1), 'the passphrase is never stored');
  assert.deepEqual(await V.keyPassphrase(), { on: true, every: false });
  V.lock({ full: true });
  await assert.rejects(V.unlock(PW), e => e.code === V.KP_NEEDED);
  await assert.rejects(V.unlock(PW, 'not the passphrase'), e => e.code === V.KP_NEEDED && e.wrong === true);
  assert.equal(await V.unlock(PW, KP1), true);
  assert.equal((await V.revealBackup((await V.wallets())[0].id, PW)).masterHex, M);
});
test('"Ask before every approval": the PIN alone no longer approves', async () => {
  await fresh(); await V.setKeyPassphrase({ password: PW, passphrase: KP1, every: true });
  await assert.rejects(V.confirmPin(PIN), e => e.code === V.KP_NEEDED);
  await assert.rejects(V.confirmPin(PIN, 'wrong passphrase'), e => e.wrong === true);
  assert.equal(await V.confirmPin(PIN, KP1), true);
  await V.setKeyPassphraseEvery(false, KP1); assert.equal(await V.confirmPin(PIN), true);
});
test('a second wallet added later is sealed the same way; change and turn off keep the same keys', async () => {
  const s = await fresh(); await V.setKeyPassphrase({ password: PW, passphrase: KP1 });
  const a = await V.addWallet({ pin: PIN, nickname: 'Second', role: 'game' });
  await V.setKeyPassphrase({ password: PW, current: KP1, passphrase: KP2 });
  V.lock({ full: true }); await assert.rejects(V.unlock(PW, KP1), e => e.wrong === true); await V.unlock(PW, KP2);
  assert.equal((await V.revealBackup(a.wallet.id, PW)).masterHex, a.masterHex);
  await assert.rejects(V.removeKeyPassphrase({ password: PW, passphrase: KP1 }), e => e.wrong === true);
  await V.removeKeyPassphrase({ password: PW, passphrase: KP2 }); assert.equal(rec(s).kp, undefined);
  V.lock({ full: true }); assert.equal(await V.unlock(PW), true); assert.equal((await V.revealBackup((await V.wallets())[0].id, PW)).masterHex, M);
});
test('forgotten: the sealed copy is removed and only the same wallet can be restored', async () => {
  const s = await fresh(); await V.setKeyPassphrase({ password: PW, passphrase: KP1 }); const kid = (await V.wallets())[0].keyId;
  await assert.rejects(V.forgetKeyPassphrase('wrong password 123'), /Incorrect password/);
  assert.deepEqual(await V.forgetKeyPassphrase(PW), [kid]); assert.equal(await V.exists(), false);
  await assert.rejects(V.setup({ password: PW, pin: PIN }), /Restore this wallet/);
  await assert.rejects(V.setup({ password: PW, pin: PIN, importHex: 'cd'.repeat(32) }), /different wallet/);
  await V.setup({ password: PW, pin: PIN, importHex: M }); assert.deepEqual(V.restoreOnly(), []); assert.equal(rec(s).kp, undefined);
});
test('a backup file made with a key passphrase restores only with it', async () => {
  await fresh(); await V.setKeyPassphrase({ password: PW, passphrase: KP1 }); const file = await V.exportFile();
  V.lock({ full: true }); V.setStorageForTests(mem());
  await assert.rejects(V.importFile(file, PW), e => e.code === V.KP_NEEDED);
  assert.equal(await V.importFile(file, PW, KP1), true);
});
