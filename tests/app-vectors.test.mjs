// Exact formats from the iOS app (build 183): contact invitation signature and BLAKE3 artwork hashes.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readInvitation } from '../deploy/js/core/courier.js';
import { canonicalMetadata, metadataHash, imageHash } from '../deploy/_worker.js';
const CODE = 'eyJjb250YWN0Ijp7ImlkIjoiZWE0YTZjNjNlMjljNTIwYWJlZjU1MDdiMTMyZWM1Zjk5NTQ3NzZhZWJlYmU3YjkyNDIxZWVhNjkxNDQ2ZDIyYyIsImJveF9rZXkiOiJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiYmJiIiwibmFtZSI6IlRlc3QiLCJhZGRyZXNzIjoiUExBQ0VIT0xERVIifSwic2lnbmF0dXJlIjoiOGVlNDI1MDM5YWMwODUzMDljNTEyYjJlMWI1NjEwOWU0NzEwNWZhN2M3NGZlYTEyZWM4MDRmZDUwYzliZWU2OGQ4ZGQwMTI1Y2UwNGQ2NDJmMTM3NDdmZDdlZTA3MDY1MWQ0MzdlOTJhMTU3NWM3NDIzMTE2MDMzOTUyNWZkMGEifQ';
test('contact invitation: app vector verifies; any change is refused', async () => {
  const c = await readInvitation('hello\nparamo1d://contact/' + CODE + '\nthanks');
  assert.equal(c.id, 'ea4a6c63e29c520abef5507b132ec5f9954776aebebe7b92421eea691446d22c'); assert.equal(c.name, 'Test');
  assert.equal((await readInvitation('paramo1d://contact/' + CODE.slice(0, 90) + '\n' + CODE.slice(90))).name, 'Test', 'wrapped lines tolerated');
  for (const i of [5, 60, 200, 300, 400]) await assert.rejects(readInvitation(CODE.slice(0, i) + (CODE[i] === 'A' ? 'B' : 'A') + CODE.slice(i + 1)));
});
test('artwork: BLAKE3 metadata and image hashes match the app vectors', () => {
  assert.equal(imageHash(Uint8Array.from(Buffer.from('89504e470d0a1a0a6578616d706c65', 'hex'))), '31144524e8ffa001aea6a5ea3dfc51912a7e390d9efb29dab9e73e1ff881ce19');
  const c = canonicalMetadata({ image: { bytes: 1024, height: 512, width: 512, media_type: 'image/png', hash: 'a'.repeat(64) }, description: 'Test NFT', name: 'Example', kind: 'nft', schema: 1 });
  assert.equal(metadataHash(c), '6358687b49d756b79a950b26edd5937081ec13ed665568ac05c4171c68399b36', 'key order is canonical, not as downloaded');
  assert.equal(canonicalMetadata({ schema: 1, kind: 'nft', name: 'x', extra: 1 }), null, 'unknown keys rejected');
  assert.equal(canonicalMetadata({ schema: 1, kind: 'nft', name: ' x' }), null, 'leading space rejected');
});
