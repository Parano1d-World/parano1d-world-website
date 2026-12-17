import { Sponge, permute, tagIv } from '../engine/noid-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const HEADER_BYTES = 212, TX_LEAVES = 256, CONFIRM_HEADERS = 6;
const le = (b, o, n) => { let v = 0n; for (let i = n - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[o + i]); return v; };
const putLe = (v, b, o) => { for (let i = 0; i < 16; i++) { b[o + i] = Number(v & 0xffn); v >>= 8n; } };
export const hexToBytes = h => { if (typeof h !== 'string' || !/^([0-9a-f]{2})*$/i.test(h)) throw new Error('Not hex'); return Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16)); };
export const bytesToHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

export function decodeHeader(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== HEADER_BYTES) throw new Error('A block header must be 212 bytes.');
  const d = o => bytes.slice(o, o + 32);
  return { prev: d(0), stateRoot: d(32), txRoot: d(64), timestamp: le(bytes, 96, 8), height: le(bytes, 104, 8), miner: d(112), nonce: le(bytes, 144, 16),
    target: d(160), logSlots: le(bytes, 192, 4), activeSlots: le(bytes, 196, 8), alloc: le(bytes, 204, 8) };
}
function fields(h) {
  const out = [], dg = x => { out.push(le(x, 0, 16), le(x, 16, 16)); };
  dg(h.prev); dg(h.stateRoot); dg(h.txRoot); out.push(h.timestamp, h.height); dg(h.miner); out.push(h.nonce); dg(h.target); out.push(h.logSlots, h.activeSlots, h.alloc);
  return out;
}
function absorbAll(s, f) { const b = new Uint8Array(16); for (const v of f) { putLe(v, b, 0); s.update(b); } b.fill(0); }
export function headerId(h) { const s = new Sponge(tagIv('BLOCKHDR')); absorbAll(s, fields(h)); return s.finalize(); }
export function powDigest(h) { const s = new Sponge(tagIv('POWHDR__')); absorbAll(s, fields(h)); return s.finalizeNoPad(); }
export const lessLe = (a, b) => { for (let i = 31; i >= 0; i--) { if (a[i] !== b[i]) return a[i] < b[i]; } return false; };
export const powOk = h => lessLe(powDigest(h), h.target);

function compressTag(tag, a, b) {
  let s = [le(a, 0, 16), le(a, 16, 16), ...tagIv(tag)]; s = permute(s); s[0] ^= le(b, 0, 16); s[1] ^= le(b, 16, 16); s = permute(s);
  const o = new Uint8Array(32); putLe(s[0], o, 0); putLe(s[1], o, 16); return o;
}
export function txRoot(leaves) {
  if (!leaves.length) return new Uint8Array(32);
  if (leaves.length > TX_LEAVES) throw new Error('Too many transactions for one block.');
  let layer = Array.from({ length: TX_LEAVES }, (_, i) => leaves[i] || new Uint8Array(32));
  while (layer.length > 1) { const next = []; for (let i = 0; i < layer.length; i += 2) next.push(compressTag('COMPRESS', layer[i], layer[i + 1])); layer = next; }
  const count = new Uint8Array(32); putLe(BigInt(leaves.length), count, 0);
  return compressTag('TXROOT__', layer[0], count);
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export async function checkPayment(txid, { read, txidsOf }) {
  if (!/^[0-9a-f]{64}$/.test(txid || '')) return { ok: false, reason: 'Not a transaction id.' };
  const tx = await read('ours', 'getTx', [txid]).catch(() => null), H = Number(tx?.height);
  if (!Number.isSafeInteger(H) || H <= 0) return { ok: false, reason: 'Not in a block yet.' };
  const info = await read('ours', 'getChainInfo', []).catch(() => null), tip = Number(info?.height ?? info?.blocks ?? info?.tip_height);
  const last = Number.isSafeInteger(tip) && tip >= H ? Math.min(tip, H + CONFIRM_HEADERS) : H;
  const hs = [];
  for (let h = H; h <= last; h++) {
    const [a, b] = await Promise.all([read('ours', 'getHeaderByHeight', [h]), read('public', 'getHeaderByHeight', [h])].map(p => p.catch(() => null)));
    if (typeof a !== 'string' || typeof b !== 'string') return { ok: false, reason: `Header ${h.toLocaleString('en-US')} could not be read from both sources.` };
    if (a.toLowerCase() !== b.toLowerCase()) return { ok: false, reason: `Our node and the public node disagree about block ${h.toLocaleString('en-US')}.` };
    const hd = decodeHeader(hexToBytes(a)); if (Number(hd.height) !== h) return { ok: false, reason: 'A header claims the wrong height.' };
    if (!powOk(hd)) return { ok: false, reason: `Block ${h.toLocaleString('en-US')} doesn't carry valid proof of work.` };
    if (hs.length && !same(hd.prev, headerId(hs.at(-1)))) return { ok: false, reason: `Block ${h.toLocaleString('en-US')} doesn't link to the block before it.` };
    hs.push(hd);
  }
  const ids = await txidsOf(H).catch(() => null);
  if (!Array.isArray(ids) || !ids.length || !ids.every(x => /^[0-9a-f]{64}$/.test(x))) return { ok: false, reason: 'The block’s transaction list could not be read.' };
  if (!ids.includes(txid)) return { ok: false, reason: 'The payment is not in that block’s transaction list.' };
  if (!same(txRoot(ids.map(hexToBytes)), hs[0].txRoot)) return { ok: false, reason: 'The block’s transaction list doesn’t match its header.' };
  return { ok: true, height: H, confirmations: hs.length - 1, headerId: bytesToHex(headerId(hs[0])),
    checks: ['same headers from our node and the public node', 'proof of work on every header', 'headers linked', 'payment in the block’s transaction root'] };
}
