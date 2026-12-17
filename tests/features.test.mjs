// Remote trading switch: the signed p1w-features.json.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { canonicalJson, parseFeatures, verifyFeatures, signedFeatures, tradeOff, resetFeaturesCache, FEATURES_KEYS, TRADE_OFF_MSG, handleApi } from '../deploy/_worker.js';
import worker from '../deploy/_worker.js';
import { canonicalJson as toolCanon, signRules, verifyFile, sealKey, openKey, checkRules } from '../tools/features/features-sign.mjs';
import { generateKeyPairSync } from 'node:crypto';

const V = JSON.parse(fs.readFileSync(new URL('./vectors/features.json', import.meta.url), 'utf8'));
const KEYS = [V.test_public_key], byName = Object.fromEntries(V.cases.map(c => [c.name.split(' ')[0], c]));
const textOf = c => c.text ?? JSON.stringify(c.file);
const kv = text => ({ FEATURES_KV: { get: async k => (k === 'p1w-features.json' ? text : null) } });
const req = (country, regionCode) => Object.assign(new Request('https://parano1dworld.com/api/region'), { cf: { country, ...(regionCode ? { regionCode } : {}) } });

test('the site and the Mac tool agree on the signed text, and every shared vector checks out', async () => {
  const good = byName.good.file, { sig, ...rest } = good;
  assert.equal(canonicalJson(rest), V.canonical_of_good); assert.equal(toolCanon(rest), V.canonical_of_good);
  for (const c of V.cases) { const f = parseFeatures(textOf(c)); const ok = !!f && await verifyFeatures(f, KEYS); assert.equal(ok, c.valid, c.name);
    if (c.file) assert.equal(verifyFile(c.file, V.test_public_key), c.valid || !!c.rollback_after || !!c.expired, c.name); }
  assert.equal(await verifyFeatures(parseFeatures(textOf(byName.good)), [V.wrong_public_key]), false, 'another key never verifies');
  assert.equal(FEATURES_KEYS.includes(V.test_public_key), false, 'the test key is never pinned in a release');
  assert.equal(FEATURES_KEYS.length, 1, 'exactly the owner key'); assert.match(FEATURES_KEYS[0], /^[0-9a-f]{64}$/);
  await crypto.subtle.importKey('raw', Buffer.from(FEATURES_KEYS[0], 'hex'), { name: 'Ed25519' }, false, ['verify']); // a real Ed25519 public key
});

test('decisions: by country and US state, global off, and list A always off', async () => {
  for (const name of ['good', 'newer', 'global']) { resetFeaturesCache(); const env = kv(textOf(byName[name]));
    for (const [c, st, allowed] of byName[name].decide) assert.equal(await tradeOff(req(c, st), env, KEYS), allowed ? null : TRADE_OFF_MSG, `${name}: ${c} ${st}`); }
  resetFeaturesCache(); const open = signRules({ global: 'on', off_countries: [], off_us_states: [] }, generateKeyPairSync('ed25519').privateKey);
  // A file signed by a key that isn't pinned is ignored; with the test key pinned, an empty list still leaves list A off.
  const pk = generateKeyPairSync('ed25519'), f2 = signRules({ global: 'on', off_countries: [], off_us_states: [] }, pk.privateKey);
  const pub = pk.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
  resetFeaturesCache(); assert.equal(await tradeOff(req('IR'), kv(JSON.stringify(f2)), [pub]), TRADE_OFF_MSG, 'sanctioned stays off whatever the file says');
  resetFeaturesCache(); assert.equal(await tradeOff(req('UA', '43'), kv(JSON.stringify(f2)), [pub]), TRADE_OFF_MSG);
  resetFeaturesCache(); assert.equal(await tradeOff(req('CN'), kv(JSON.stringify(f2)), [pub]), null, 'the file can turn list B back on');
  resetFeaturesCache(); assert.equal(await tradeOff(req('CN'), kv(JSON.stringify(open)), [pub]), TRADE_OFF_MSG, 'unpinned signer: built-in list B');
});

test('no file, a forged file or a malformed one: the built-in lists apply', async () => {
  for (const text of [null, textOf(byName.signed), textOf(byName.list), '{"v":1,', 'x'.repeat(9000)]) {
    resetFeaturesCache(); const env = kv(text);
    assert.equal(await tradeOff(req('CN'), env, KEYS), TRADE_OFF_MSG); assert.equal(await tradeOff(req('US', 'NY'), env, KEYS), TRADE_OFF_MSG);
    assert.equal(await tradeOff(req('US', 'TX'), env, KEYS), null); assert.equal(await tradeOff(req('DE'), env, KEYS), null); }
  resetFeaturesCache(); assert.equal(await tradeOff(req('CN'), {}, KEYS), TRADE_OFF_MSG, 'no store at all');
});

test('rollback: an older file than one already accepted is ignored; a broken file keeps the last good one', async () => {
  resetFeaturesCache(); let text = textOf(byName.newer); const env = { FEATURES_KV: { get: async () => text } };
  const t0 = Date.now(); assert.ok(await signedFeatures(env, KEYS, t0));
  assert.equal(await tradeOff(req('DZ'), env, KEYS), null, 'newer file: DZ on');
  text = textOf(byName.good); assert.equal((await signedFeatures(env, KEYS, t0 + 61e3)).rules.off_countries.join(), 'CN', 'older file ignored');
  text = 'garbage'; assert.equal((await signedFeatures(env, KEYS, t0 + 122e3)).rules.off_countries.join(), 'CN', 'broken file: last good kept');
  text = textOf(byName.global); assert.equal((await signedFeatures(env, KEYS, t0 + 183e3)).rules.global, 'off', 'a newer file is taken');
  // A file dated more than a day ahead is refused (clock trick).
  resetFeaturesCache(); const pk = generateKeyPairSync('ed25519'), pub = pk.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
  const future = signRules({ global: 'off', off_countries: [], off_us_states: [] }, pk.privateKey, Date.now() + 3 * 864e5);
  assert.equal(await signedFeatures(kv(JSON.stringify(future)), [pub]), null);
});

test('expired file: its lists still apply (trading never switches back on everywhere by itself)', async () => {
  resetFeaturesCache(); const env = kv(textOf(byName.expired));
  assert.equal(await tradeOff(req('CN'), env, KEYS), TRADE_OFF_MSG); assert.equal(await tradeOff(req('DE'), env, KEYS), null);
});

test('site: /api/region only yes/no; /.well-known/p1w-features.json 404 until a pinned key signs one', async () => {
  resetFeaturesCache();
  const r = await handleApi(Object.assign(new Request('https://parano1dworld.com/api/region', { headers: { 'sec-fetch-site': 'same-origin' } }), { cf: { country: 'DE' } }), kv(textOf(byName.global)));
  assert.deepEqual(await r.json(), { ok: true, trade: true, message: '' }, 'no pinned key in this build: the file is not trusted');
  const w = await worker.fetch(new Request('https://parano1dworld.com/.well-known/p1w-features.json'), { ...kv(textOf(byName.good)), ASSETS: { fetch: async () => new Response('x') } }, { waitUntil() {} });
  assert.equal(w.status, 404); assert.equal(w.headers.get('set-cookie'), null);
});

test('Mac tool: rules are checked, the key file needs its passphrase, and a signed file verifies', () => {
  assert.throws(() => checkRules({ global: 'maybe', off_countries: [], off_us_states: [] }));
  assert.throws(() => checkRules({ global: 'on', off_countries: ['cn'], off_us_states: [] }));
  assert.throws(() => checkRules({ global: 'on', off_countries: ['CN', 'CN'], off_us_states: [] }));
  const { privateKey } = generateKeyPairSync('ed25519'), sealed = sealKey(privateKey, 'correct horse battery');
  assert.throws(() => openKey(sealed, 'wrong passphrase!!'), /Wrong passphrase/);
  const key = openKey(sealed, 'correct horse battery'), f = signRules({ global: 'off', off_countries: ['CN'], off_us_states: ['NY'] }, key, Date.parse('2026-12-11T10:20:30.456Z'), 30);
  assert.equal(f.issued, '2026-12-11T10:20:30Z'); assert.equal(f.expires, '2027-01-10T10:20:30Z');
  assert.ok(verifyFile(f, sealed.pub)); assert.ok(parseFeatures(JSON.stringify(f)));
  assert.doesNotMatch(JSON.stringify(sealed), /BEGIN|PRIVATE/); assert.equal(sealed.pub.length, 64);
});
