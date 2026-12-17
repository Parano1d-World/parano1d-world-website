// Release blockers that can be checked statically.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile, readdir } from 'node:fs/promises';
const base = new URL('../deploy/', import.meta.url);
async function files(dir = base) { const out = []; for (const e of await readdir(dir, { withFileTypes: true })) { const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir); if (e.isDirectory()) out.push(...await files(u)); else out.push(u); } return out; }
const textFiles = async () => (await Promise.all((await files()).filter(u => /\.(js|html|css|txt|xml|json|_headers)$|_headers$/.test(u.pathname)).map(async u => [u.pathname.split('/deploy/')[1], await readFile(u, 'utf8')])));

test('no secrets, private endpoints or RPC credentials in the public bundle', async () => {
  for (const [f, t] of await textFiles()) {
    assert.doesNotMatch(t, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, f);
    assert.doesNotMatch(t, /rpc(?:user|password|auth)\s*[=:]/i, f);
    assert.doesNotMatch(t, /\b(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/, f);
    assert.doesNotMatch(t, /\b(?:sk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/, f);
    assert.doesNotMatch(t, /CF_API_TOKEN|CLOUDFLARE_API_TOKEN|Authorization:\s*Bearer\s+[A-Za-z0-9]/, f);
  }
});
test('no test fixtures or dev tooling ship in deploy/', async () => {
  for (const u of await files()) { if (/\/deploy\/downloads\/(parano1d-world-rig-kit\.zip|parano1d-world-extension\.zip|manifest\.json)$/.test(u.pathname)) continue; assert.doesNotMatch(u.pathname, /fixture|\.test\.|\.py$|\.map$|\.zip$/, u.pathname); }
});
test('no misleading live claims or clickable-looking dead controls', async () => {
  const all = (await textFiles()).map(([, t]) => t).join('\n');
  assert.doesNotMatch(all, /PROTOCOL LIVE/);
  assert.doesNotMatch(all, /id="mine-start"|id="mine-stop"/);
  assert.doesNotMatch(all, /localStorage\.setItem\([^)]*(seed|mnemonic|master|private)/i);
  // Every gated button must render disabled with an explanation (see ui.js gatedButton).
  const ui = await readFile(new URL('js/core/ui.js', base), 'utf8');
  assert.match(ui, /disabled aria-describedby/);
});
test('CSP forbids inline/remote scripts and framing; worker is GET-only read proxy', async () => {
  const h = await readFile(new URL('_headers', base), 'utf8');
  assert.match(h, /script-src 'self' 'wasm-unsafe-eval';/); assert.doesNotMatch(h, /'unsafe-eval'|'unsafe-inline'/); assert.match(h, /frame-ancestors 'none'/); assert.match(h, /connect-src 'self'/);
  const html = await readFile(new URL('index.html', base), 'utf8');
  assert.doesNotMatch(html, /<script>(?!<\/script>)/); assert.doesNotMatch(html, /on(click|load)=/);
});
test('no inline styles or <style> blocks (CSP has no unsafe-inline); only setHTML writes HTML', async () => {
  for (const [f, t] of await textFiles()) {
    if (!/\.(html|js)$/.test(f) || f === 'qr-vendor.js') continue;
    assert.doesNotMatch(t, /<style[\s>]|\sstyle="/, f);
    if (f !== 'js/core/html.js') assert.doesNotMatch(t, /\.innerHTML\s*=|insertAdjacentHTML|outerHTML\s*=|document\.write/, f);
  }
  assert.doesNotMatch(await readFile(new URL('_headers', base), 'utf8'), /unsafe-inline|'unsafe-eval'/);
});
test('security.txt (RFC 9116) is served, with a contact, a policy and an expiry in the future', async () => {
  const { SECURITY_TXT } = await import('../deploy/_worker.js');
  assert.match(SECURITY_TXT, /^Contact: mailto:/m); assert.match(SECURITY_TXT, /^Policy: https:\/\//m);
  const exp = Date.parse(SECURITY_TXT.match(/^Expires: (.+)$/m)[1]); assert.ok(exp > Date.now() + 30 * 86400000, 'Expires is at least a month away; renew it');
});
// Owner rule (repeated 9 Dec 2026): the owner's personal name never appears in anything public, including inside an
// app ID. The name is assembled here so this test file itself doesn't carry it.
test('the owner\'s personal name is nowhere in the public bundle, app IDs included', async () => {
  const name = new RegExp(['gra', 'nt'].join('') + '[\\s._-]?' + ['jo', 'nes'].join(''), 'i');
  for (const [f, t] of await textFiles()) assert.doesNotMatch(t, name, f);
});
// 24 Nov rule, restated 9 Dec for the NOID/USDT page: the public pages never name the exchange the market data comes
// from, in text, tooltips, alt text or page source. The name is assembled so this file doesn't carry it either.
test('the public bundle never names the market-data source', async () => {
  const src = new RegExp(['safe', 'trade'].join('[\\s._-]?'), 'i');
  for (const [f, t] of await textFiles()) { if (f.startsWith('downloads/') || f === '_worker.js') continue; assert.doesNotMatch(t, src, f); } // _worker.js runs on the server and is never sent to a browser
});
