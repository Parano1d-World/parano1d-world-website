export const VERSION = 'p1wc1';
export const LINK_BASE = 'https://parano1dworld.com/walletlink#';
export const DESKTOP_BASE = 'parano1d-wallet://link#';
export const GO_BASE = 'https://go.parano1dworld.com/walletlink#';
export const MAX_BOX = 48 * 1024;
export const MAX_PLAIN = 32 * 1024;
export const UNPAIRED_MS = 10 * 60e3;
export const IDLE_MS = 24 * 60 * 60e3;

const subtle = globalThis.crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
export const b64u = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const unb64u = str => { if (typeof str !== 'string' || !/^[A-Za-z0-9_-]*$/.test(str)) throw new Error('bad base64url');
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
const SID = /^[A-Za-z0-9_-]{22}$/, PUB = /^[A-Za-z0-9_-]{87}$/;
export const ORIGIN = /^(?:https:\/\/[a-z0-9.-]{1,200}(?::\d{1,5})?|http:\/\/(?:127\.0\.0\.1|localhost):\d{2,5})$/;
export const validSid = s => SID.test(s);

export function parseLink(text) {
  const t = String(text || '').trim(); if (t.length > 300) return null;
  const payload = t.startsWith(LINK_BASE) ? t.slice(LINK_BASE.length) : t.startsWith(GO_BASE) ? t.slice(GO_BASE.length) : t.startsWith(DESKTOP_BASE) ? t.slice(DESKTOP_BASE.length) : t;
  const m = payload.match(/^p1wc1\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{87})$/); if (!m) return null;
  const pub = unb64u(m[2]); if (pub.length !== 65 || pub[0] !== 4) return null;
  return { sid: m[1], sitePub: m[2] };
}
export const linkText = (sid, sitePub, base = LINK_BASE) => base + `${VERSION}.${sid}.${sitePub}`;

export async function newKeyPair() {
  const kp = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  return { privateKey: kp.privateKey, pub: b64u(new Uint8Array(await subtle.exportKey('raw', kp.publicKey))) };
}
export async function keyPairFromJwk(jwk) {
  const privateKey = await subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const pubJwk = { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y };
  const pk = await subtle.importKey('jwk', pubJwk, { name: 'ECDH', namedCurve: 'P-256' }, true, []);
  return { privateKey, pub: b64u(new Uint8Array(await subtle.exportKey('raw', pk))) };
}
export const newSid = () => b64u(globalThis.crypto.getRandomValues(new Uint8Array(16)));

export async function deriveKeys(myPrivate, theirPub, sid, origin) {
  if (!ORIGIN.test(origin) || !SID.test(sid) || !PUB.test(theirPub)) throw new Error('bad link');
  const peer = await subtle.importKey('raw', unb64u(theirPub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await subtle.deriveBits({ name: 'ECDH', public: peer }, myPrivate, 256);
  const ikm = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const key = dir => subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: unb64u(sid), info: te.encode(`${VERSION}|${dir}|${origin}`) }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const codeBits = new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: unb64u(sid), info: te.encode(`${VERSION}|code|${origin}`) }, ikm, 32));
  const n = ((codeBits[0] << 24) | (codeBits[1] << 16) | (codeBits[2] << 8) | codeBits[3]) >>> 0;
  return { s2w: await key('s2w'), w2s: await key('w2s'), code: String(n % 1e6).padStart(6, '0').replace(/^(\d{3})/, '$1 ') };
}
const nonceFor = n => { const b = new Uint8Array(12); new DataView(b.buffer).setBigUint64(4, BigInt(n)); return b; };
const aadFor = (sid, dir, n) => te.encode(`${VERSION}|${sid}|${dir}|${n}`);

export function channel(keys, sid, sending, start = {}) {
  const out = sending, inn = sending === 's2w' ? 'w2s' : 's2w';
  let sent = Number(start.sent) || 0, seen = Number(start.seen) || 0;
  return {
    code: keys.code,
    async seal(obj) {
      const plain = te.encode(JSON.stringify(obj)); if (plain.length > MAX_PLAIN) throw new Error('Too large');
      const n = ++sent, ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonceFor(n), additionalData: aadFor(sid, out, n) }, keys[out], plain));
      return `${n}.${b64u(ct)}`;
    },
    async open(box) {
      const m = typeof box === 'string' && box.length <= MAX_BOX && box.match(/^([1-9]\d{0,15})\.([A-Za-z0-9_-]+)$/); if (!m) throw new Error('bad message');
      const n = Number(m[1]); if (!Number.isSafeInteger(n) || n <= seen) throw new Error('replayed message');
      const plain = await subtle.decrypt({ name: 'AES-GCM', iv: nonceFor(n), additionalData: aadFor(sid, inn, n) }, keys[inn], unb64u(m[2]));
      const obj = JSON.parse(td.decode(plain)); seen = n; return obj;
    },
    get counters() { return { sent, seen }; },
  };
}

export const WALLET_APPS = Object.freeze({ ios: 'iPhone app', android: 'Android app', desktop: 'Desktop Wallet', web: 'Web wallet' });
export function cleanHello(h) {
  if (!h || typeof h !== 'object' || h.type !== 'hello' || !Object.hasOwn(WALLET_APPS, h.app)) return null;
  const name = typeof h.name === 'string' ? h.name.replace(/[^\p{L}\p{N} '._-]/gu, '').slice(0, 40) : '';
  return { app: h.app, name };
}

const DB = 'p1w-wallet-link', STORE = 'links';
function db() { return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function tx(mode, fn) { const d = await db(); try { return await new Promise((res, rej) => { const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); } finally { d.close(); } }
export const saveLink = (name, rec) => tx('readwrite', s => s.put(rec, name)).catch(() => {});
export const loadLink = name => tx('readonly', s => s.get(name)).catch(() => null);
export const forgetLink = name => tx('readwrite', s => s.delete(name)).catch(() => {});
export async function listLinks() {
  let d; try { d = await db(); } catch { return []; }
  try { return await new Promise(res => { const out = [], t = d.transaction(STORE, 'readonly'), c = t.objectStore(STORE).openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) return; const v = cur.value, name = String(cur.key);
      if (v && typeof v.origin === 'string' && ORIGIN.test(v.origin) && /^[sw]:/.test(name)) out.push({ name, side: name[0] === 's' ? 'site' : 'wallet', origin: v.origin, app: name[0] === 's' ? name.split(':').pop() : 'web', at: Number(v.at) || 0 });
      cur.continue(); };
    t.oncomplete = () => res(out); t.onerror = () => res(out); }); } finally { d.close(); }
}
export async function endLink(name, relaySend) {
  const rec = await loadLink(name);
  if (rec?.keys && rec.sid) { const site = name.startsWith('s:');
    try { const ch = channel(rec.keys, rec.sid, site ? 's2w' : 'w2s', rec); await relaySend({ sid: rec.sid, to: site ? 'wallet' : 'site', box: await ch.seal({ type: 'bye' }) }); } catch {} }
  await forgetLink(name);
}
