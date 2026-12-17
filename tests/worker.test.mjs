import fs from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
const src = await readFile(new URL('../deploy/_worker.js', import.meta.url), 'utf8');
const mod = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const { CAPABILITIES } = await import('../deploy/js/core/capabilities.js');
const req = (path, method = 'GET', headers = {}) => new Request('https://parano1dworld.com' + path, { method, headers });
const parse = async r => ({ status: r.status, cache: r.headers.get('cache-control'), ...await r.json() });
const ok = body => async url => { ok.seen = url; return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }); };
const A = 'o1' + 'a'.repeat(40);
// The apps' identity file is deployed with the site but kept out of the published source: use it when present,
// otherwise a sample with the same shape.
const IDS = (() => { try { return JSON.parse(fs.readFileSync(new URL('../deploy/app-links/ids.json', import.meta.url), 'utf8')); } catch { return { apple: ['TEAMID1234.com.example.wallet'], android: { internal: 'com.example.internal', store: 'com.example.wallet' } }; } })();
const NOFP = { ...IDS, android: { internal: IDS.android.internal, store: IDS.android.store } }; // env-only fingerprint tests
const ASSETS_WITH_IDS = { fetch: async r => new URL(r.url).pathname === '/app-links/ids.json' ? new Response(JSON.stringify(NOFP), { headers: { 'content-type': 'application/json' } }) : new Response('asset') };
class MemCache { constructor() { this.m = new Map(); } async match(r) { return this.m.get(r.url)?.clone(); } async put(r, res) { this.m.set(r.url, res); } }

test('health is truthful', async () => { const p = await parse(await mod.handleApi(req('/api/health'))); assert.equal(p.ok, true); assert.equal(p.signingEnabled, false); assert.equal(p.schema, 'parano1d-world.read.v1'); });
test('capabilities endpoint matches the frontend gate table exactly', async () => {
  const p = await parse(await mod.handleApi(req('/api/capabilities')));
  assert.deepEqual(p.capabilities, Object.fromEntries(Object.entries(CAPABILITIES).map(([k, c]) => [k, c.enabled])));
});
test('rejects invalid input, unknown endpoints, POST and cross-site browsers', async () => {
  for (const path of ['/api/address?address=http%3A%2F%2Flocalhost', '/api/activity?address=o1', '/api/transaction?id=abc', '/api/walletSend', '/api/address?address=%2F%2Ffoo', '/api/address?address=' + A.toUpperCase()]) assert.equal((await parse(await mod.handleApi(req(path)))).ok, false, path);
  assert.equal((await parse(await mod.handleApi(req('/api/network', 'POST')))).status, 405);
  assert.equal((await parse(await mod.handleApi(req('/api/network', 'GET', { 'sec-fetch-site': 'cross-site' })))).status, 403);
});
test('only the fixed upstream is fetched; query strings cannot redirect it', async () => {
  const f = ok({ height: 1 }); await mod.handleApi(req('/api/network?url=http://127.0.0.1:5601'), {}, f); assert.equal(ok.seen, 'https://parano1d-scan.com/api/stats');
  await mod.handleApi(req('/api/upstream-health'), {}, ok({})); assert.equal(ok.seen, 'https://parano1d-scan.com/api/health');
});
test('address lookup labelled indexed, never cached; activity flagged incomplete', async () => {
  const cache = new MemCache();
  const p = await parse(await mod.handleApi(req('/api/address?address=' + A), {}, ok({ balance_micronoid: '1' }), cache));
  assert.equal(p.provenance, 'explorer-indexed'); assert.equal(p.verifiedByLocalNode, false); assert.equal(p.cache, 'no-store'); assert.equal(cache.m.size, 0);
  const a = await parse(await mod.handleApi(req('/api/activity?address=' + A), {}, ok({ transactions: [] }), cache));
  assert.equal(a.historyComplete, false); assert.equal(a.historySource, 'address-summary');
});
test('public network stats are edge-cached briefly', async () => {
  const cache = new MemCache(); let calls = 0; const f = async () => { calls++; return new Response('{"height":7}', { headers: { 'content-type': 'application/json' } }); };
  const first = await parse(await mod.handleApi(req('/api/network'), {}, f, cache));
  await mod.handleApi(req('/api/network'), {}, f, cache);
  assert.equal(calls, 1); assert.match(first.cache, /max-age=15/);
});
test('fails closed on HTML, oversize, invalid JSON, upstream error, outage, 429', async () => {
  const H = (b, t = 'application/json', s = 200) => async () => new Response(b, { status: s, headers: { 'content-type': t } });
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, H('<html>', 'text/html')))).ok, false);
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, H('{"a":"' + 'x'.repeat(200001) + '"}')))).ok, false);
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, H('{bad')))).ok, false);
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, H('{"error":"x"}')))).ok, false);
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, async () => { throw Error('down'); }))).status, 503);
  assert.equal((await parse(await mod.handleApi(req('/api/network'), {}, H('{}', 'application/json', 429)))).status, 429);
});

test('every page and asset response carries the full security header set', async () => {
  const assets = { fetch: async () => new Response('<html>', { headers: { 'content-type': 'text/html', server: 'x' } }) };
  const r = await mod.default.fetch(req('/'), { ASSETS: assets });
  for (const [k, v] of Object.entries(mod.SECURITY_HEADERS)) assert.equal(r.headers.get(k), v, k);
  assert.match(r.headers.get('content-security-policy'), /require-trusted-types-for 'script'/);
  assert.doesNotMatch(r.headers.get('content-security-policy'), /unsafe-inline|'unsafe-eval'|\*/);
  assert.equal(r.headers.get('server'), null); assert.equal(r.headers.get('cache-control'), 'no-cache');
  assert.equal((await mod.default.fetch(req('/', 'POST'), { ASSETS: assets })).status, 405);
  const api = await mod.handleApi(req('/api/health'));
  assert.equal(api.headers.get('content-security-policy'), "default-src 'none'; frame-ancestors 'none'");
  assert.equal(api.headers.get('x-frame-options'), 'DENY');
  if (mod.CHANNEL === 'testing') assert.match(r.headers.get('x-robots-tag'), /noindex/);
});
test('_headers fallback is identical to the worker header set', async () => {
  const { renderHeaders } = await import('../tools/gen-headers.mjs');
  assert.equal(await readFile(new URL('../deploy/_headers', import.meta.url), 'utf8'), await renderHeaders());
});
test('upstream payload is projected to allowlisted fields only', async () => {
  const X = '<img src=x onerror=alert(1)>';
  const raw = { balance_micronoid: X, confirmed_balance_micronoid: '42', secret: X, transactions: [{ txid: X, height: X, memo: X }, { txid: 'f'.repeat(64), height: 9 }] };
  const p = await parse(await mod.handleApi(req('/api/address?address=' + A), {}, ok(raw)));
  assert.deepEqual(p.data, { balance_micronoid: '42', balanceField: 'confirmed_balance_micronoid', transactions: [{ txid: null, height: null }, { txid: 'f'.repeat(64), height: 9 }] });
  assert.ok(!JSON.stringify(p).includes('<img'));
  assert.deepEqual((await parse(await mod.handleApi(req('/api/network'), {}, ok({ height: X, stats: { block_height: 7 } })))).data, { height: 7 });
  assert.deepEqual((await parse(await mod.handleApi(req('/api/upstream-health'), {}, ok({ status: X })))).data, { reachable: true });
});
test('projection is lossless for the browser: chain-reader gives identical results', async () => {
  const cr = await import('../deploy/js/data/chain-reader.js');
  const samples = [{ data: { balance: { confirmed_balance_micronoid: '125010000' }, txs: [{ hash: 'a'.repeat(64), block_height: 3 }, { txid: 'b'.repeat(64) }] } }, { foo: 1 }, { balance_micronoid: 0, transactions: [] }];
  for (const s of samples) {
    const p = mod.project('address', s);
    assert.deepEqual(cr.normalizeBalance(p)?.micro ?? null, cr.normalizeBalance(s)?.micro ?? null);
    assert.deepEqual(cr.normalizeActivity(p).items, cr.normalizeActivity(s).items);
  }
});

test('explorer proxy: not configured, bad params, unknown routes', async () => {
  assert.equal((await mod.handleApi(req('/api/explorer/status'))).status, 503);
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64) };
  for (const p of ['/api/explorer/block?id=<x>', '/api/explorer/tx?id=123', '/api/explorer/address?id=bad', '/api/explorer/block', '/api/explorer/search?q=' + 'a'.repeat(200)]) assert.equal((await mod.handleApi(req(p), env, async () => { throw Error('must not call'); })).status, 400, p);
  assert.equal((await mod.handleApi(req('/api/explorer/walletSend'), env)).status, 404);
  assert.equal((await mod.handleApi(req('/api/explorer/status'), { GATEWAY_URL: 'http://evil.example.com', GATEWAY_KEY: 'k'.repeat(64) })).status, 503, 'non-https gateway refused');
  assert.equal((await mod.handleApi(req('/api/explorer/status'), { GATEWAY_URL_DEV: 'http://10.0.0.1:8080', GATEWAY_KEY: 'k'.repeat(64) })).status, 503, 'dev URL must be loopback');
});
test('explorer proxy: forwards only allowlisted params with the key, cleans output, never leaks the key', async () => {
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 's'.repeat(64) };
  let seen;
  const gw = async (url, init) => { seen = { url, auth: init.headers.authorization }; return new Response(JSON.stringify({ ok: true, block: { height: 5, finality: 'final', 'bad key!': 1, nested: { deep: { deeper: { deepest: { x: { y: { z: 1 } } } } } } }, junk: 'x'.repeat(500) }), { headers: { 'content-type': 'application/json' } }); };
  const r = await mod.handleApi(req('/api/explorer/block?id=5&evil=1&url=http://x'), env, gw);
  const p = await r.json();
  assert.equal(seen.url, 'https://node.example.com/v1/block?id=5'); assert.equal(seen.auth, 'Bearer ' + 's'.repeat(64));
  assert.equal(p.ok, true); assert.equal(p.block.height, 5); assert.equal('bad key!' in p.block, false); assert.equal(p.junk.length, 200);
  assert.match(r.headers.get('cache-control'), /max-age=300/, 'final blocks cacheable');
  assert.ok(!JSON.stringify(p).includes('s'.repeat(64)), 'key never returned');
  const down = await mod.handleApi(req('/api/explorer/status'), env, async () => { throw Error('tunnel down'); });
  assert.equal(down.status, 503); assert.equal((await down.json()).gateway, 'offline'); mod.resetGatewayBreaker();
  const unauth = await mod.handleApi(req('/api/explorer/status'), env, async () => new Response('{"ok":false,"error":"Unauthorized"}', { status: 401 }));
  assert.equal((await unauth.json()).gateway, 'misconfigured');
});

test('rig relay: same-origin JSON POST only, bounded, forwards to gateway with key', async () => {
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'g'.repeat(64) };
  const R = (path, init) => new Request('https://parano1dworld.com' + path, init);
  const ok = { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: '{"cmd":"status"}' };
  assert.equal((await mod.handleApi(R('/api/rig/cmd', ok))).status, 503, 'not configured');
  assert.equal((await mod.handleApi(R('/api/rig/cmd', { ...ok, headers: { ...ok.headers, 'sec-fetch-site': 'cross-site' } }), env)).status, 403);
  assert.equal((await mod.handleApi(R('/api/rig/cmd', { ...ok, headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'text/plain' } }), env)).status, 415);
  assert.equal((await mod.handleApi(R('/api/rig/cmd', { ...ok, body: JSON.stringify({ x: 'y'.repeat(5000) }) }), env)).status, 413);
  assert.equal((await mod.handleApi(R('/api/rig/cmd', { method: 'GET' }), env)).status, 405);
  assert.equal((await mod.handleApi(R('/api/rig/shell', ok), env)).status, 404);
  let seen; const gw = async (url, init) => { seen = { url, auth: init.headers.authorization, body: init.body }; return new Response('{"ok":true,"running":true,"logs":[{"line":"x"}]}', { status: 200 }); };
  const r = await mod.handleApi(R('/api/rig/cmd', ok), env, gw); const j = await r.json();
  assert.equal(seen.url, 'https://node.example.com/v1/rig/cmd'); assert.equal(seen.auth, 'Bearer ' + 'g'.repeat(64)); assert.equal(seen.body, '{"cmd":"status"}');
  assert.equal(j.running, true); assert.ok(!JSON.stringify(j).includes('g'.repeat(64)));
  const down = await mod.handleApi(R('/api/rig/cmd', ok), env, async () => { throw Error('x'); }); assert.equal(down.status, 503);
});

test('rig relay: wallet apps (no Sec-Fetch-Site + X-P1W-Client) allowed; browsers cross/same-site still refused', async () => {
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'g'.repeat(64) };
  const R = h => new Request('https://parano1dworld.com/api/rig/pair', { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: '{"code":"ABCD-EFGH-JKLM"}' });
  const gw = async () => new Response('{"ok":true,"deviceId":"d"}', { status: 200 });
  for (const c of ['parano1d-wallet-ios', 'parano1d-wallet-android', 'parano1d-world-desktop']) assert.equal((await mod.handleApi(R({ 'x-p1w-client': c }), env, gw)).status, 200, c);
  assert.equal((await mod.handleApi(R({}), env, gw)).status, 403, 'no header at all');
  assert.equal((await mod.handleApi(R({ 'x-p1w-client': 'evil' }), env, gw)).status, 403);
  // 'none' is what the desktop app's main-process fetch sends; a web page can never send it with a custom header.
  assert.equal((await mod.handleApi(R({ 'x-p1w-client': 'parano1d-world-desktop', 'sec-fetch-site': 'none' }), env, gw)).status, 200, 'desktop none');
  for (const sfs of ['cross-site', 'same-site']) assert.equal((await mod.handleApi(R({ 'x-p1w-client': 'parano1d-wallet-ios', 'sec-fetch-site': sfs }), env, gw)).status, 403, sfs);
});
test('apple-app-site-association served as JSON (no redirect); /mining/pair/CODE hands off to the Mining page', async () => {
  const env = { ASSETS: ASSETS_WITH_IDS };
  const a = await mod.default.fetch(new Request('https://parano1dworld.com/.well-known/apple-app-site-association'), env);
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'application/json');
  const j = await a.json(); assert.deepEqual(j.applinks.details.flatMap(d => d.appIDs).sort(), [...IDS.apple].sort());
  // one-tap connect (8 Dec): /walletlink only for the apps in appleWalletLink (the internal iPhone app), every other path for all
  const withLink = j.applinks.details.filter(d => d.components.some(c => c['/'] === '/walletlink')).flatMap(d => d.appIDs);
  assert.deepEqual(withLink, IDS.appleWalletLink || []);
  for (const d of j.applinks.details) assert.ok(d.components.some(c => c['/'] === '/gift/*'), 'gift links for every app');
  assert.equal((await mod.default.fetch(new Request('https://parano1dworld.com/.well-known/apple-app-site-association'), { ASSETS: { fetch: async () => new Response('', { status: 404 }) } })).status, 404, 'no identity file: 404, never a guess');
  assert.ok(j.applinks.details[0].components.some(c => c['/'] === '/mining/pair/*'));
  const p = await mod.default.fetch(new Request('https://parano1dworld.com/mining/pair/abcd-efgh-jklm'), env);
  assert.equal(p.status, 302); assert.equal(p.headers.get('location'), '/#Mining/pair/ABCD-EFGH-JKLM'); assert.equal(p.headers.get('referrer-policy'), 'no-referrer');
  assert.equal((await mod.default.fetch(new Request('https://parano1dworld.com/mining/pair/<x>'), env)).status !== 302, true);
});
test('gift card links: /gift/<design> previews the design only, hands the fragment to Claim; apps open /gift/* and old #Claim links', async () => {
  const env = { ASSETS: ASSETS_WITH_IDS };
  const r = await mod.default.fetch(new Request('https://parano1dworld.com/gift/christmas'), env);
  assert.equal(r.status, 200); const h = await r.text();
  assert.match(h, /og:image" content="https:\/\/parano1dworld\.com\/img\/gift-og\/christmas\.jpg"/); assert.match(h, /A Parano1d gift card for you/); assert.match(h, /twitter:card" content="summary_large_image"/);
  assert.match(h, /<script src="\/gift-open\.js"><\/script>/); assert.ok(!/<script>/.test(h), 'no inline script');
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(await (await mod.default.fetch(new Request('https://parano1dworld.com/gift/<bad>'), env)).text(), /gift-og\/shield\.jpg/, 'unknown design: the default picture');
  const j = await (await mod.default.fetch(new Request('https://parano1dworld.com/.well-known/apple-app-site-association'), env)).json();
  const comps = j.applinks.details[0].components;
  assert.ok(comps.some(c => c['/'] === '/gift/*') && comps.some(c => c['/'] === '/' && c['#'] === 'Claim*') && comps.some(c => c['/'] === '/mining/pair/*'));
});
test('rig routing: registered rigs get their own tunnel; register needs the admin key; pairing is rate limited', async () => {
  const kv = new Map(), RIGS = { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } };
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'g'.repeat(64), RIGS };
  const reg = (auth, body) => mod.handleApi(new Request('https://parano1dworld.com/api/rig/register', { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify(body) }), env);
  assert.equal((await reg('Bearer nope', { rigId: 'rig2abcdef', url: 'https://rig2.example.net' })).status, 401);
  assert.equal((await reg('Bearer ' + 'g'.repeat(64), { rigId: 'rig2abcdef', url: 'http://rig2.example.net' })).status, 400);
  assert.equal((await reg('Bearer ' + 'g'.repeat(64), { rigId: 'rig2abcdef', url: 'https://1.2.3.4' })).status, 400);
  assert.equal((await reg('Bearer ' + 'g'.repeat(64), { rigId: 'rig2abcdef', url: 'https://rig2.example.net/' })).status, 200);
  const seen = []; const gw = async url => { seen.push(url); return new Response('{"ok":true}'); };
  const cmd = body => mod.handleApi(new Request('https://parano1dworld.com/api/rig/cmd', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(body) }), env, gw);
  await cmd({ cmd: 'status', rig: 'rig2abcdef' }); await cmd({ cmd: 'status' }); await cmd({ cmd: 'status', rig: 'unknownrig' });
  assert.deepEqual(seen, ['https://rig2.example.net/v1/rig/cmd', 'https://node.example.com/v1/rig/cmd', 'https://node.example.com/v1/rig/cmd']);
  class C { constructor() { this.m = new Map(); } async match(r) { return this.m.get(r.url)?.clone(); } async put(r, res) { this.m.set(r.url, res); } }
  const c = new C(), r = new Request('https://parano1dworld.com/api/rig/pair', { headers: { 'cf-connecting-ip': '9.9.9.9' } });
  for (let i = 0; i < 10; i++) assert.equal(await mod.rateLimited(r, 'pair', 10, c), false);
  assert.equal(await mod.rateLimited(r, 'pair', 10, c), true);
});
test('assetlinks.json: only real fingerprints are published; none set means 404', async () => {
  const A = Array(32).fill('AB').join(':'), B = Array(32).fill('CD').join(':'), get = env => mod.default.fetch(new Request('https://parano1dworld.com/.well-known/assetlinks.json'), { ASSETS: ASSETS_WITH_IDS, ...env });
  assert.equal((await get({})).status, 404);
  assert.equal((await get({ ANDROID_SHA256_INTERNAL: 'PLAY_APP_SIGNING_SHA256_INTERNAL', ANDROID_UPLOAD_SHA256: 'UPLOAD_KEY_SHA256' })).status, 404, 'placeholders never published');
  const r = await get({ ANDROID_SHA256_STORE: A, ANDROID_UPLOAD_SHA256: B.toLowerCase() }); const j = await r.json();
  assert.equal(r.headers.get('content-type'), 'application/json');
  assert.deepEqual(j.map(x => x.target.package_name), [IDS.android.internal, IDS.android.store]);
  assert.deepEqual(j[1].target.sha256_cert_fingerprints, [A, B]); assert.deepEqual(j[0].target.sha256_cert_fingerprints, [B]);
  // Fingerprints filed in the deployed ids.json are published too (Play app signing + upload key), merged and de-duplicated.
  const P = Array(32).fill('D8').join(':'), U = Array(32).fill('73').join(':');
  const withFp = { fetch: async () => new Response(JSON.stringify({ ...NOFP, android: { ...NOFP.android, fingerprints: { internal: [P], upload: [U], store: [] } } })) };
  const r2 = await mod.default.fetch(new Request('https://parano1dworld.com/.well-known/assetlinks.json'), { ASSETS: withFp }); const j2 = await r2.json();
  assert.equal(r2.status, 200); assert.deepEqual(j2[0].target.sha256_cert_fingerprints, [P, U]); assert.deepEqual(j2[1].target.sha256_cert_fingerprints, [U]);
});

test('W2: per-IP limits for pairing, rig commands and chat, with a block period', async () => {
  const cache = new MemCache(), R = ip => new Request('https://parano1dworld.com/api/rig/pair', { method: 'POST', headers: { 'cf-connecting-ip': ip } });
  const lim = p => mod.API_LIMITS.find(l => l.re.test(p));
  assert.deepEqual([lim('/api/rig/pair'), lim('/api/rig/cmd'), lim('/api/chat/send'), lim('/api/explorer/status')].map(l => [l.bucket, l.n, l.block]), [['pair', 10, 600], ['cmd', 60, 600], ['chat', 120, 300], ['api', 300, 0]]);
  assert.deepEqual([lim('/api/nft/meta'), lim('/api/nft/image'), lim('/api/explorer/holdings')].map(l => l.bucket), ['media', 'media', 'api'], 'artwork has its own bucket');
  for (let i = 0; i < 10; i++) assert.equal(await mod.rateLimited(R('1.2.3.4'), 'pair', 10, cache, 600), false, 'allowed ' + i);
  assert.equal(await mod.rateLimited(R('1.2.3.4'), 'pair', 10, cache, 600), true, '11th blocked');
  assert.equal(await mod.rateLimited(R('1.2.3.4'), 'pair', 10, cache, 600), true, 'still blocked (block period)');
  assert.equal(await mod.rateLimited(R('5.6.7.8'), 'pair', 10, cache, 600), false, 'other IPs unaffected');
});

test('backup: while our node gateway is offline, reads come from labelled backups, payments wait, never in Paranoid mode', async () => {
  mod.resetGatewayBreaker();
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64) };
  const calls = []; let gwUp = false;
  const net = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith('https://node.example.com')) { if (!gwUp) throw new TypeError('fetch failed'); // rig off
      return new Response(JSON.stringify({ ok: true, entities: [{ id: 'x', entity: 'X', kind: 'pool' }] })); }
    if (u.startsWith('https://parano1d-scan.com/')) { calls.push(u); const path = new URL(u).pathname;
      const R = { '/api/stats': { chain: { height: 345116, best_hash: 'ab'.repeat(32), circulating_supply_micronoid: '12660409610000', active_slot_count: 1, log_slots: 24 }, node: { synced: true, sync_stage: 'tip' }, peers: 30, economics: { fee_floor: 5000 }, mining: { difficulty_bits: 43, block_reward_micronoid: 16000000 }, network: { hashrate: 3.8e11, avg_block_time: 29.8, blocks_24h: 2881 }, txs_24h: { n: 4425 } },
        '/api/blocks': { tip: 345117, blocks: [{ height: 345117, hash: 'cd'.repeat(32), prev_hash: 'ab'.repeat(32), timestamp: 1795739554, miner: A, txs: 1, reward_micronoid: '14400000', total_fees_micronoid: '0' }] },
        '/api/miners': { miners: [{ miner: A, blocks: 2197, share: 0.76, last: 345117 }] } };
      return R[path] ? new Response(JSON.stringify(R[path])) : new Response('{"error":"unknown endpoint"}', { status: 404 }); }
    assert.equal(u, 'https://chat.parano1d.org/chain'); assert.equal(init.method, 'POST'); assert.equal(init.headers.authorization, undefined, 'our gateway key never goes to the public node');
    const { method } = JSON.parse(init.body); calls.push(method);
    // The real public wallet interface: four methods only, errors as HTTP 400 {error}.
    const R = { paranoid_getSlotsByOwner: [{ owner: A, value: 1500000 }, { owner: A, value: 250000 }], paranoid_submitTxIntent: 'ef'.repeat(32), paranoid_getMempoolEntry: null };
    if (!(method in R)) return new Response('{"error":"Method is unavailable on the public wallet interface"}', { status: 400 });
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: R[method] }));
  };
  const st = await parse(await mod.handleApi(req('/api/explorer/status'), env, net));
  assert.equal(st.status, 200); assert.equal(st.provenance, 'explorer-indexed'); assert.equal(st.backup, 'noid-scan'); assert.equal(st.chain.height, 345116); assert.equal(st.gateway, 'offline'); assert.equal(st.nodeOnline, false);
  const bl = await parse(await mod.handleApi(req('/api/explorer/blocks?limit=5'), env, net));
  assert.equal(bl.blocks[0].height, 345117); assert.equal(bl.blocks[0].headerProvenance, 'explorer-indexed'); assert.equal(bl.blocks[0].confirmations, 1);
  const nw = await parse(await mod.handleApi(req('/api/explorer/network'), env, net));
  assert.equal(nw.miners.miners[0].blocks, 2197); assert.equal(nw.last24h.feesMicro, null, 'unknown stays unknown, never 0');
  const ad = await parse(await mod.handleApi(req('/api/explorer/address?id=' + A), env, net));
  assert.equal(ad.balanceMicro, '1750000'); assert.equal(ad.balanceProvenance, 'public-endpoint'); assert.equal(ad.backup, 'public-node');
  // Pages only our node can answer stay offline when nothing was saved.
  assert.equal((await mod.handleApi(req('/api/explorer/entities'), env, net)).status, 503);
  // Paranoid mode: our node only, no backup is asked.
  mod.resetGatewayBreaker(); const before = calls.length;
  assert.equal((await mod.handleApi(req('/api/explorer/status', 'GET', { 'x-p1w-paranoid': 'on' }), env, net)).status, 503);
  assert.equal(calls.length, before);
  // Wallet: payments can't be prepared through the public interface; a signed one can still be sent.
  const post = (kind, body, h = {}) => new Request('https://parano1dworld.com/api/wallet/' + kind, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...h }, body: JSON.stringify(body) });
  const c = await parse(await mod.handleApi(post('context', { owner: A }), env, net));
  assert.equal(c.status, 503); assert.match(c.error, /unreachable.*Nothing was sent/);
  const s = await parse(await mod.handleApi(post('submit', { intent_hex: 'aa', txid: 'ef'.repeat(32) }), env, net));
  assert.equal(s.submitted, true); assert.equal(s.backup, 'public-node');
  const wrong = await parse(await mod.handleApi(post('submit', { intent_hex: 'aa', txid: '01'.repeat(32) }), env, net));
  assert.equal(wrong.ok, false, 'a different txid from the public node is refused');
  const n0 = calls.length;
  assert.equal((await mod.handleApi(post('submit', { intent_hex: 'aa', txid: 'ef'.repeat(32) }, { 'x-p1w-paranoid': 'on' }), env, net)).status, 503);
  assert.equal(calls.length, n0, 'Paranoid payments never use the public node');
  const dead = async () => { throw new TypeError('fetch failed'); };
  const d = await parse(await mod.handleApi(post('submit', { intent_hex: 'aa', txid: 'ef'.repeat(32) }), env, dead));
  assert.equal(d.status, 503); assert.match(d.error, /both unreachable/);
  mod.resetGatewayBreaker();
});

test('second node: when the rig gateway is down, reads and payments go to the Mac mini gateway with its own key', async () => {
  mod.resetGatewayBreaker();
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64), GATEWAY_URL_2: 'https://node2.example.com', GATEWAY_KEY_2: 'm'.repeat(64) };
  const seen = [];
  const net = async (url, init = {}) => { const u = String(url); seen.push([u, init.headers?.authorization]);
    if (u.startsWith('https://node.example.com')) throw new TypeError('fetch failed'); // rig off
    if (u.startsWith('https://node2.example.com/v1/status')) return new Response(JSON.stringify({ ok: true, nodeOnline: true, chain: { height: 9 } }));
    if (u.startsWith('https://node2.example.com/v1/wallet/context')) return new Response(JSON.stringify({ ok: true, owner: A, slots: [], empty: [1, 2], anchor_hex: 'ab'.repeat(32), fees: [5800], height: 9 }));
    throw new Error('unexpected ' + u); };
  const st = await parse(await mod.handleApi(req('/api/explorer/status'), env, net));
  assert.equal(st.status, 200); assert.equal(st.chain.height, 9);
  assert.ok(seen.some(([u, a]) => u.startsWith('https://node2.example.com/v1/status') && a === 'Bearer ' + 'm'.repeat(64)), 'the second node gets its own key');
  assert.ok(!seen.some(([u, a]) => u.startsWith('https://node2') && a === 'Bearer ' + 'k'.repeat(64)), 'the rig key never goes to the second node');
  const post = new Request('https://parano1dworld.com/api/wallet/context', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify({ owner: A }) });
  const c = await parse(await mod.handleApi(post, env, net));
  assert.equal(c.ok, true); assert.equal(c.anchor_hex, 'ab'.repeat(32));
  mod.resetGatewayBreaker();
});
test('race: a stalled rig costs 3 s at most for status reads; the Mac mini answers; writes are never sent to both', async () => {
  mod.resetGatewayBreaker();
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64), GATEWAY_URL_2: 'https://node2.example.com', GATEWAY_KEY_2: 'm'.repeat(64) };
  const stall = signal => new Promise((_, rej) => signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
  let rigAborted = false, posts = [];
  const net = async (url, init = {}) => { const u = String(url);
    if (init.method === 'POST') { posts.push(u); if (u.startsWith('https://node.example.com')) return new Response(JSON.stringify({ ok: true, owner: A, slots: [], empty: [1], anchor_hex: 'cd'.repeat(32), fees: [5800], height: 9 })); throw new Error('second node must not get the write'); }
    if (u.startsWith('https://node.example.com')) { await stall(init.signal).catch(e => { rigAborted = true; throw e; }); }
    if (u.startsWith('https://node2.example.com/v1/status')) { await new Promise(r => setTimeout(r, 50)); return new Response(JSON.stringify({ ok: true, nodeOnline: true, chain: { height: 12 } })); }
    throw new Error('unexpected ' + u); };
  const t0 = Date.now(); const st = await parse(await mod.handleApi(req('/api/explorer/status'), env, net));
  assert.equal(st.status, 200); assert.equal(st.chain.height, 12); assert.ok(Date.now() - t0 < 1500, 'the faster node answers without waiting for the stalled one');
  await new Promise(r => setTimeout(r, 20)); assert.ok(rigAborted, 'the losing request is cancelled');
  const post = new Request('https://parano1dworld.com/api/wallet/context', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify({ owner: A }) });
  const c = await parse(await mod.handleApi(post, env, net));
  assert.equal(c.anchor_hex, 'cd'.repeat(32)); assert.deepEqual(posts.map(u => u.split('/')[2]), ['node.example.com'], 'a write goes to one node only');
  mod.resetGatewayBreaker();
});
test('no downtime: rig, then Mac mini, then the public backup (never in Paranoid mode); back to the rig as soon as it answers', async () => {
  mod.resetGatewayBreaker();
  const env = { GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64), GATEWAY_URL_2: 'https://node2.example.com', GATEWAY_KEY_2: 'm'.repeat(64) };
  let rigUp = false; const seen = [];
  const net = async (url, init = {}) => { const u = String(url); seen.push(u);
    if (u.startsWith('https://node.example.com')) { if (!rigUp) throw new TypeError('fetch failed'); return new Response(JSON.stringify({ ok: true, nodeOnline: true, chain: { height: 11 } })); }
    if (u.startsWith('https://node2.example.com')) throw new TypeError('fetch failed'); // Mac mini off too
    if (u.includes('/api/stats')) return new Response(JSON.stringify({ chain: { height: 10, best_hash: 'ab'.repeat(32) }, peers: 3 }));
    throw new TypeError('fetch failed'); };
  const pub = await parse(await mod.handleApi(req('/api/explorer/status'), env, net));
  assert.equal(pub.status, 200); assert.equal(pub.chain.height, 10); assert.equal(pub.gateway, 'offline'); assert.match(pub.source, /backup/);
  assert.ok(seen.some(u => u.startsWith('https://node2.example.com')), 'the Mac mini is tried before any public source');
  const para = new Request('https://parano1dworld.com/api/explorer/status', { headers: { 'sec-fetch-site': 'same-origin', 'x-p1w-paranoid': 'on' } });
  const p = await mod.handleApi(para, env, net); const pb = await p.json().catch(() => ({}));
  assert.ok(p.status >= 500 || pb.ok === false, 'Paranoid mode never uses a public source');
  mod.resetGatewayBreaker(); rigUp = true;
  const back = await parse(await mod.handleApi(req('/api/explorer/status'), env, net));
  assert.equal(back.status, 200); assert.equal(back.chain.height, 11, 'our own node is used again as soon as it answers');
  mod.resetGatewayBreaker();
});
test('shop: closed until the store service is set up; same-origin only; the store key goes only to the store', async () => {
  const closed = await parse(await mod.handleApi(req('/api/store/catalog'), { P1W_SANDBOX: '1' }, async () => { throw new Error('no call'); }));
  assert.equal(closed.status, 200); assert.equal(closed.ok, false); assert.equal(closed.closed, true);
  const env = { P1W_SANDBOX: '1', STORE_URL: 'https://store.example.com', STORE_KEY: 's'.repeat(64), GATEWAY_URL: 'https://node.example.com', GATEWAY_KEY: 'k'.repeat(64) }; const seen = [];
  const net = async (url, init = {}) => { seen.push([String(url), init.headers?.authorization, init.method, init.body]); return new Response(JSON.stringify({ ok: true, products: [], order: { id: 'P1W-1' } })); };
  assert.equal((await parse(await mod.handleApi(req('/api/store/catalog'), env, net))).status, 200);
  assert.deepEqual(seen[0].slice(0, 3), ['https://store.example.com/v1/catalog', 'Bearer ' + 's'.repeat(64), 'GET']);
  const cross = new Request('https://parano1dworld.com/api/store/new-order', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }, body: '{}' });
  assert.equal((await mod.handleApi(cross, env, net)).status, 403);
  const post = new Request('https://parano1dworld.com/api/store/new-order', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify({ items: [] }) });
  assert.equal((await mod.handleApi(post, env, net)).status, 200); assert.equal(seen.at(-1)[0], 'https://store.example.com/v1/order'); assert.equal(seen.at(-1)[2], 'POST');
  const st = b => new Request('https://parano1dworld.com/api/store/order-status', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(b) });
  assert.equal((await mod.handleApi(st({ id: 'P1W-1', token: '../../x' }), env, net)).status, 404);
  assert.equal((await mod.handleApi(st({ id: 'P1W-0123456789', token: 'a'.repeat(48) }), env, net)).status, 200); assert.equal(seen.at(-1)[0], 'https://store.example.com/v1/order-status'); assert.ok(!seen.at(-1)[0].includes('aaaa'), 'the token is never in a URL');
  assert.equal((await mod.handleApi(req('/api/store/quote'), env, net)).status, 404, 'quote is POST only');
  assert.ok(!seen.some(([u, a]) => u.includes('node.example.com') || a === 'Bearer ' + 'k'.repeat(64)), 'the gateway key never goes to the store');
});
test('no outside translator (owner, 30 Nov): the old translation relay is gone', async () => {
  let called = false;
  const r = await mod.handleApi(new Request('https://parano1dworld.com/api/chat/translate?to=en&q=hola'), {}, async () => { called = true; return new Response('{}'); });
  assert.equal(r.status, 410); assert.equal(called, false, 'nothing is sent anywhere');
  assert.equal(typeof mod.translateApi, 'undefined');
});
test('go.parano1dworld.com: AASA for the official app only, /walletlink only, no redirect; the get-the-app page; everything else goes home', async () => {
  const pages = { '/go-walletlink': '<!doctype html><title>Open the app</title>', '/style.css': 'body{}' };
  const ASSETS = { fetch: async req => { const p = new URL(req.url).pathname; if (p === '/app-links/ids.json') return new Response(JSON.stringify({ ...IDS, apple: [...IDS.apple, 'TEAMID1234.com.example.wallet.internal'], appleWalletLink: [...(IDS.appleWalletLink || []), 'TEAMID1234.com.example.wallet.internal'] }));
    return pages[p] ? new Response(pages[p], { status: 200, headers: { 'content-type': p.endsWith('.css') ? 'text/css' : 'text/html' } }) : new Response('nope', { status: 404 }); } };
  const a = await mod.default.fetch(new Request('https://go.parano1dworld.com/.well-known/apple-app-site-association'), { ASSETS });
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'application/json'); assert.equal(a.headers.get('location'), null);
  const j = await a.json(), ids = j.applinks.details.flatMap(d => d.appIDs), comps = j.applinks.details.flatMap(d => d.components.map(c => c['/']));
  assert.deepEqual(ids, (IDS.appleWalletLink || []).filter(x => !x.endsWith('.internal')), 'official app only, never the internal ID');
  assert.deepEqual(comps, ['/walletlink', '/walletlink/*'], 'nothing but Wallet Link on this host');
  const al = await mod.default.fetch(new Request('https://go.parano1dworld.com/.well-known/assetlinks.json'), { ASSETS });
  assert.ok(al.status === 200 || al.status === 404);
  const page = await mod.default.fetch(new Request('https://go.parano1dworld.com/walletlink'), { ASSETS });
  assert.equal(page.status, 200); assert.match(await page.text(), /Open the app/); assert.equal(page.headers.get('cache-control'), 'no-store'); assert.equal(page.headers.get('x-frame-options'), 'DENY');
  const css = await mod.default.fetch(new Request('https://go.parano1dworld.com/style.css?v=1'), { ASSETS }); assert.equal(css.status, 200);
  for (const p of ['/', '/index.html', '/api/explorer/price', '/connect.html', '/.well-known/security.txt']) {
    const r = await mod.default.fetch(new Request('https://go.parano1dworld.com' + p), { ASSETS });
    assert.equal(r.status, 302, p); assert.equal(r.headers.get('location'), 'https://parano1dworld.com/');
  }
});
test('only the wallet page may be framed (one-tap on phones); every other page and the API stay unframeable; the SDK is rechecked every 5 minutes', async () => {
  const ASSETS = { fetch: async () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }) };
  for (const p of ['/connect.html', '/connect']) { const r = await mod.default.fetch(new Request('https://parano1dworld.com' + p), { ASSETS });
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors \*/); assert.equal(r.headers.get('x-frame-options'), null); assert.equal(r.headers.get('cross-origin-opener-policy'), 'unsafe-none'); }
  for (const p of ['/', '/index.html', '/walletlink.html', '/developers.html']) { const r = await mod.default.fetch(new Request('https://parano1dworld.com' + p), { ASSETS });
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/, p); assert.equal(r.headers.get('x-frame-options'), 'DENY', p); }
  const sdk = await mod.default.fetch(new Request('https://parano1dworld.com/sdk/parano1d-connect.js'), { ASSETS });
  assert.equal(sdk.headers.get('cache-control'), 'public, max-age=300, must-revalidate'); assert.equal(sdk.headers.get('cross-origin-resource-policy'), 'cross-origin');
});
