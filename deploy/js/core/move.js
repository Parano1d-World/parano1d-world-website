import { argon2idAsync } from '../vendor/argon2.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const subtle = () => globalThis.crypto.subtle;
export const MAGIC = 'P1WMV1', MAX_RECORD = 65536, MAX_STREAM = 256 * 1024 * 1024, MAX_BUNDLE = 128 * 1024 * 1024;
export const QR_TAG = 'P1M1', QR_CHUNK = 420, QR_MAX_FRAMES = 900, OFFER_TTL_MS = 10 * 60_000;
export const PLATFORMS = Object.freeze(['ios', 'android', 'desktop', 'web']);

export const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
export const unhex = s => { if (!/^([0-9a-f]{2})*$/i.test(s)) throw new Error('hex'); return Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16)); };
export const b64u = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export function unb64u(s) {
  if (!s || !/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1) throw new Error('b64');
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(t, c => c.charCodeAt(0));
}
const b64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => { if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) throw new Error('b64'); const t = atob(s); return Uint8Array.from(t, c => c.charCodeAt(0)); };
export const concat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const u32 = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const u64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n)); return b; };
export const sha256 = async b => new Uint8Array(await subtle().digest('SHA-256', b));
export function sameCode(a, b) { a = String(a ?? '').replace(/\D/g, ''); b = String(b ?? ''); let d = a.length ^ b.length; for (let i = 0; i < 6; i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0); return d === 0; }
export const showCode = c => `${c.slice(0, 3)} ${c.slice(3)}`;

const PRIVATE_V4 = [[[10, 0, 0, 0], 8], [[172, 16, 0, 0], 12], [[192, 168, 0, 0], 16], [[169, 254, 0, 0], 16], [[100, 64, 0, 0], 10]];
export function privateV4(ip) {
  const p = String(ip).split('.'); if (p.length !== 4 || p.some(x => !/^\d{1,3}$/.test(x) || (x.length > 1 && x[0] === '0') || +x > 255)) return false;
  const v = p.reduce((a, x) => a * 256 + +x, 0) >>> 0;
  return PRIVATE_V4.some(([n, bits]) => { const nv = n.reduce((a, x) => a * 256 + x, 0) >>> 0, mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0; return ((v & mask) >>> 0) === nv; });
}
const portOk = p => /^\d{1,5}$/.test(p) && !(p.length > 1 && p[0] === '0') && +p >= 1024 && +p <= 65535;
async function pointOk(pub) { if (pub.length !== 65 || pub[0] !== 4) return false; try { await subtle().importKey('raw', pub, { name: 'ECDH', namedCurve: 'P-256' }, true, []); return true; } catch { return false; } }
export function offerText(sid, pubR, caps, platform, endpoints = []) {
  if (sid.length !== 16 || pubR.length !== 65 || pubR[0] !== 4 || !['q', 't', 'qt'].includes(caps) || caps.includes('t') !== endpoints.length > 0 || endpoints.length > 4 || !PLATFORMS.includes(platform)) throw new Error('Invalid offer');
  for (const e of endpoints) { const i = e.lastIndexOf(':'); if (i < 0 || !privateV4(e.slice(0, i)) || !portOk(e.slice(i + 1))) throw new Error('Invalid endpoint'); }
  const t = `${MAGIC}:O:${b64u(sid)}:${b64u(pubR)}:${caps}:${platform}:${endpoints.join(',')}`; if (t.length > 300) throw new Error('Offer too long'); return t;
}
export async function parseOffer(text) {
  if (typeof text !== 'string' || text.length > 300) return null; const f = text.split(':');
  if (f.length < 7 || f[0] !== MAGIC || f[1] !== 'O' || !PLATFORMS.includes(f[5])) return null;
  let sid, pub; try { sid = unb64u(f[2]); pub = unb64u(f[3]); } catch { return null; }
  const caps = f[4], rest = f.slice(6).join(':');
  if (sid.length !== 16 || !['q', 't', 'qt'].includes(caps)) return null;
  const eps = rest ? rest.split(',') : [];
  if (caps.includes('t') !== eps.length > 0 || eps.length > 4) return null;
  for (const e of eps) { const p = e.split(':'); if (p.length !== 2 || !portOk(p[1]) || !privateV4(p[0])) return null; }
  if (!(await pointOk(pub))) return null;
  return { sid, pub, caps, platform: f[5], endpoints: eps };
}
export function senderOfferText(sid, pubS, endpoints) {
  if (!endpoints.length || endpoints.length > 4) throw new Error('A sender offer needs 1–4 local network addresses.');
  for (const e of endpoints) { const p = e.split(':'); if (p.length !== 2 || !portOk(p[1]) || !privateV4(p[0])) throw new Error('Only local network addresses.'); }
  const t = `${MAGIC}:S:${b64u(sid)}:${b64u(pubS)}:t:desktop:${endpoints.join(',')}`; if (t.length > 300) throw new Error('Offer too long.'); return t;
}
export async function parseSenderOffer(text) {
  if (typeof text !== 'string' || text.length > 300) return null; const f = text.split(':');
  if (f.length < 8 || f[0] !== MAGIC || f[1] !== 'S' || f[4] !== 't' || f[5] !== 'desktop') return null;
  let sid, pub; try { sid = unb64u(f[2]); pub = unb64u(f[3]); } catch { return null; }
  const eps = f.slice(6).join(':').split(',');
  if (sid.length !== 16 || !eps.length || eps.length > 4) return null;
  for (const e of eps) { const p = e.split(':'); if (p.length !== 2 || !portOk(p[1]) || !privateV4(p[0])) return null; }
  if (!(await pointOk(pub))) return null;
  return { sid, pub, endpoints: eps };
}
export const helloText = (sid, pubS) => `${MAGIC}:H:${b64u(sid)}:${b64u(pubS)}`;
export async function parseHello(text, sid) {
  if (typeof text !== 'string' || text.length > 200) return null; const f = text.split(':');
  if (f.length !== 4 || f[0] !== MAGIC || f[1] !== 'H') return null;
  let s, pub; try { s = unb64u(f[2]); pub = unb64u(f[3]); } catch { return null; }
  if (s.length !== 16 || hex(s) !== hex(sid)) return null; return (await pointOk(pub)) ? pub : null;
}

export async function newKeys() { const kp = await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']); return { priv: kp.privateKey, pub: new Uint8Array(await subtle().exportKey('raw', kp.publicKey)) }; }
export async function keysFromHex(privHex, pubHex) {
  const pub = unhex(pubHex), j = { kty: 'EC', crv: 'P-256', d: b64u(unhex(privHex)), x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)), ext: true };
  return { priv: await subtle().importKey('jwk', j, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), pub };
}
export async function ecdh(priv, pub) { const k = await subtle().importKey('raw', pub, { name: 'ECDH', namedCurve: 'P-256' }, false, []); return new Uint8Array(await subtle().deriveBits({ name: 'ECDH', public: k }, priv, 256)); }
export async function hkdf(ikm, salt, info, length) { const k = await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(info) }, k, length * 8)); }
const code6 = b => String(new DataView(b.buffer, b.byteOffset, 8).getBigUint64(0) % 1_000_000n).padStart(6, '0');
export async function session(shared, sid, pubR, pubS) {
  const th = await sha256(concat(enc.encode(MAGIC), sid, pubR, pubS)), okm = await hkdf(shared, th, 'p1w-move-v1', 80);
  return { kSR: okm.slice(0, 32), kRS: okm.slice(32, 64), code: code6(okm.slice(64, 72)), senderCode: code6(okm.slice(72, 80)) };
}

const aesKey = raw => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const nonceOf = c => concat(new Uint8Array(4), u64(c)), aadOf = (flags, c) => concat(enc.encode('P1WMV1R'), Uint8Array.of(flags), u64(c));
export async function record(rawKey, counter, plain, final) {
  if (plain.length > MAX_RECORD) throw new Error('Record too large'); const flags = final ? 1 : 0;
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonceOf(counter), additionalData: aadOf(flags, counter) }, await aesKey(rawKey), plain));
  return concat(u32(ct.length), Uint8Array.of(flags), ct);
}
export async function sealStream(rawKey, payload, start = 0) {
  const parts = []; const n = Math.max(1, Math.ceil(payload.length / MAX_RECORD));
  for (let i = 0; i < n; i++) parts.push(await record(rawKey, start + i, payload.subarray(i * MAX_RECORD, (i + 1) * MAX_RECORD), i === n - 1));
  return concat(...parts);
}
export async function openStream(rawKey, data, start = 0) {
  const key = await aesKey(rawKey), out = []; let pos = 0, counter = start, total = 0;
  for (;;) {
    if (pos + 5 > data.length) throw new Error('The move data is incomplete.');
    const n = new DataView(data.buffer, data.byteOffset + pos, 4).getUint32(0), flags = data[pos + 4];
    if (n < 16 || n > MAX_RECORD + 16 || (flags !== 0 && flags !== 1) || pos + 5 + n > data.length) throw new Error('The move data is damaged.');
    let plain; try { plain = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: nonceOf(counter), additionalData: aadOf(flags, counter) }, key, data.subarray(pos + 5, pos + 5 + n))); }
    catch { throw new Error('The move data did not check out (wrong code, wrong file or changed data).'); }
    total += plain.length; if (total > MAX_STREAM) throw new Error('The move data is too large.');
    out.push(plain); pos += 5 + n; counter++;
    if (flags === 1) { if (pos !== data.length) throw new Error('Extra data after the end.'); return concat(...out); }
  }
}

export const READY = 'ready', DONE = 'done';
export const control = (kRS, word, counter) => record(kRS, counter, enc.encode(word), true);
export async function isControl(kRS, data, word, counter) { try { return dec.decode(await openStream(kRS, data, counter)) === word; } catch { return false; } }

async function pipe(bytes, stream, limit) {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), out = []; let n = 0;
  for (;;) { const { value, done } = await r.read(); if (done) break; n += value.length; if (n > limit) { try { await r.cancel(); } catch {} throw new Error('The move data is too large.'); } out.push(value); }
  return concat(...out);
}
export const compress = b => pipe(b, new CompressionStream('deflate-raw'), Infinity);
export async function decompress(b, limit = MAX_BUNDLE) { try { return await pipe(b, new DecompressionStream('deflate-raw'), limit); } catch (e) { throw e.message?.includes('too large') ? e : new Error('The move data could not be unpacked.'); } }

export async function qrFrames(stream, sid) {
  const payload = concat(await sha256(stream), stream), count = Math.max(1, Math.ceil(payload.length / QR_CHUNK));
  if (count > QR_MAX_FRAMES) throw new Error('Too much to move by QR codes. Use the encrypted file instead (or leave out chat history).');
  const s = hex(sid.slice(0, 4)); return Array.from({ length: count }, (_, i) => `${QR_TAG}/${s}/${i + 1}/${count}/${b64(payload.subarray(i * QR_CHUNK, (i + 1) * QR_CHUNK))}`);
}
export function qrCollector(sid) {
  const tag = hex(sid.slice(0, 4)), parts = new Map(); let count = 0;
  return {
    add(text) {
      const m = /^P1M1\/([0-9a-f]{8})\/(\d{1,3})\/(\d{1,3})\/([A-Za-z0-9+/]+={0,2})$/.exec(String(text || '')); if (!m) throw new Error('Not a move frame');
      if (m[1] !== tag) throw new Error('That code is from another move.');
      const i = +m[2], c = +m[3]; if (c < 1 || c > QR_MAX_FRAMES || i < 1 || i > c || (count && c !== count)) throw new Error('Bad frame');
      const data = unb64(m[4]); if (data.length > QR_CHUNK || (i < c && data.length !== QR_CHUNK)) throw new Error('Bad frame');
      count = c; parts.set(i, data); return { got: parts.size, count };
    },
    async done() {
      if (!count || parts.size !== count) return null;
      const all = concat(...Array.from({ length: count }, (_, k) => parts.get(k + 1))); if (all.length < 33) throw new Error('Bad frames');
      const body = all.subarray(32); if (hex(await sha256(body)) !== hex(all.subarray(0, 32))) throw new Error('The codes did not add up. Start the move again.');
      return body;
    },
  };
}

export const FILE_DEFAULTS = Object.freeze({ memKiB: 65536, passes: 3 }), MIN_FILE_PASSPHRASE = 12;
export function fileHeader(memKiB, passes, salt, sid) {
  if (!(memKiB >= 8192 && memKiB <= 262144) || !(passes >= 1 && passes <= 10) || salt.length !== 32 || sid.length !== 16) throw new Error('Bad file settings');
  return concat(enc.encode('P1WB'), Uint8Array.of(1), u32(memKiB), Uint8Array.of(passes), salt, sid);
}
export async function fileKey(passphrase, header) {
  const dv = new DataView(header.buffer, header.byteOffset, header.length), mem = dv.getUint32(5), passes = header[9], salt = header.subarray(10, 42);
  const a = await argon2idAsync(enc.encode(passphrase), salt, { m: mem, t: passes, p: 1, dkLen: 32, asyncTick: 12 });
  return hkdf(a, await sha256(header), 'p1w-backup-v1', 32);
}
export async function sealFile(passphrase, bundleBytes, { memKiB = FILE_DEFAULTS.memKiB, passes = FILE_DEFAULTS.passes, salt = null, sid = null } = {}) {
  if (String(passphrase).length < MIN_FILE_PASSPHRASE) throw new Error(`Use a passphrase of at least ${MIN_FILE_PASSPHRASE} characters.`);
  const header = fileHeader(memKiB, passes, salt || crypto.getRandomValues(new Uint8Array(32)), sid || crypto.getRandomValues(new Uint8Array(16)));
  return concat(header, await sealStream(await fileKey(passphrase, header), await compress(bundleBytes)));
}
export async function openFile(passphrase, data) {
  if (data.length < 58 + 21 || dec.decode(data.subarray(0, 4)) !== 'P1WB' || data[4] !== 1) throw new Error('This is not a Parano1d move or backup file.');
  const header = data.subarray(0, 58), mem = new DataView(header.buffer, header.byteOffset, 58).getUint32(5);
  if (!(mem >= 8192 && mem <= 262144) || !(header[9] >= 1 && header[9] <= 10)) throw new Error('This file has settings this wallet does not accept.');
  let plain; try { plain = await openStream(await fileKey(passphrase, header), data.subarray(58)); } catch { throw new Error('Wrong passphrase, or the file was changed.'); }
  return decompress(plain);
}
export const bundleBytes = obj => enc.encode(canonical(obj));
export function parseBundle(bytes) { let b; try { b = JSON.parse(dec.decode(bytes)); } catch { throw new Error('The moved data is not readable.'); } if (!b || b.v !== 1 || b.kind !== 'p1w-bundle') throw new Error('The moved data is not a Parano1d bundle.'); return b; }
export function canonical(v) { if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']'; if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}'; return JSON.stringify(v); }
