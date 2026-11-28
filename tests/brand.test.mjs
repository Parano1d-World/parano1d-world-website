import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile, readdir } from 'node:fs/promises'; import { createHash } from 'node:crypto';
const base = new URL('../deploy/', import.meta.url);
const APPROVED = '9a745b54ec776aca042c99a69eac7206c722868c4bf4f09187a44042158c3cc8';
const { ASSET_V } = await import('../deploy/js/core/version.js');
async function allText(dir = base) { const out = []; for (const e of await readdir(dir, { withFileTypes: true })) { const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir); if (e.isDirectory()) out.push(...await allText(u)); else if (/\.(js|html|css)$/.test(e.name)) out.push([u.pathname, await readFile(u, 'utf8')]); } return out; }

test('approved logo is byte-identical', async () => { assert.equal(createHash('sha256').update(await readFile(new URL('parano1d-world-logo.png', base))).digest('hex'), APPROVED); });
test('logo: large centered on Home, small top-left on interior pages', async () => {
  const html = await readFile(new URL('index.html', base), 'utf8'), home = await readFile(new URL('js/features/home.js', base), 'utf8');
  assert.match(html, /class="inner-top-logo"[^>]*><img src="\/parano1d-world-logo\.png/); assert.match(html, /class="brand-image"/); assert.match(home, /class="world-hero-logo"/);
});
test('every logo reference uses the single current cache key (no stale logo)', async () => {
  for (const [file, text] of await allText()) for (const m of text.matchAll(/parano1d-world-logo\.png(\?v=[^"')\s]*)?/g)) assert.ok(m[1] === '?v=' + ASSET_V || m[1] === '?v=${ASSET_V}', `${file}: ${m[0]}`);
});
test('logo is never used as a token/NOID icon or decorative background', async () => {
  for (const [file, text] of await allText()) {
    assert.doesNotMatch(text, /url\(['"]?\/(?:brand|parano1d-world-logo)\.png/, file);
    assert.doesNotMatch(text, /noid[^\n]{0,80}parano1d-world-logo/i, file);
  }
  assert.match(await readFile(new URL('js/features/assets.js', base), 'utf8'), /native-noid-ticker[^>]*>(<img class="noid-ico" src="\/brand\/noid-coin-128.png"[^>]*>)?NOID</);
});
