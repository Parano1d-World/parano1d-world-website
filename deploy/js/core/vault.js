import { deriveAddress, keyId, newMaster, hexToMaster, masterToHex } from '../engine/noid-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { argon2idAsync } from '../vendor/argon2.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const FORMAT = 'parano1d-world/vault-v1';
export const ARGON = Object.freeze({ m: 19456, t: 2, p: 1 });
export const ITERATIONS = 600_000, PIN_ITERATIONS = 210_000, MIN_PASSWORD = 12, MAX_WALLETS = 8, MAX_PIN_TRIES = 5, IDLE_MS = 15 * 60_000;
export const AUTO_LOCK_CHOICES = Object.freeze([1, 5, 15, 30, 60]); const AUTOLOCK_KEY = 'parano1d_world_autolock_min_v1';
export function autoLockMinutes() { try { const n = Number(mem ? mem.getItem(AUTOLOCK_KEY) : localStorage.getItem(AUTOLOCK_KEY)); return AUTO_LOCK_CHOICES.includes(n) ? n : 15; } catch { return 15; } }
export function setAutoLock(minutes) { const n = Number(minutes); if (!AUTO_LOCK_CHOICES.includes(n)) throw new Error('Choose one of the listed times.'); try { mem ? mem.setItem(AUTOLOCK_KEY, String(n)) : localStorage.setItem(AUTOLOCK_KEY, String(n)); } catch {} lastSessionWrite = 0; touch(); return n; }
const idleMs = () => autoLockMinutes() * 60_000;
export const VAULT_DB = 'parano1d-world-vault';
const LS_KEY = 'parano1d_world_vault_v1', IDB = VAULT_DB, te = new TextEncoder(), td = new TextDecoder();
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = (s, n) => { const u = Uint8Array.from(atob(String(s)), c => c.charCodeAt(0)); if (n && u.length !== n) throw new Error('Damaged vault'); return u; };
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');

let session = null;
let resuming = null, lastSessionWrite = 0;
const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(f => { try { f(state()); } catch {} });

let mem = null;
export function setStorageForTests(s) { mem = s; }
async function idb(mode, fn) {
  if (mode === 'readonly') try { if (indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === IDB)) return null; } catch {}
  return new Promise(resolve => {
    try { const r = indexedDB.open(IDB, 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onerror = () => resolve(null);
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); try { const tx = db.transaction('v', mode); const q = fn(tx.objectStore('v')); tx.oncomplete = () => { db.close(); resolve(q?.result ?? null); }; tx.onerror = () => { db.close(); resolve(null); }; } catch { db.close(); resolve(null); } };
    } catch { resolve(null); }
  });
}
function readLocal() { try { return JSON.parse((mem ? mem.getItem(LS_KEY) : localStorage.getItem(LS_KEY)) || 'null'); } catch { return null; } }
async function write(v) {
  const s = JSON.stringify(v);
  try { mem ? mem.setItem(LS_KEY, s) : localStorage.setItem(LS_KEY, s); } catch {}
  if (!mem) await idb('readwrite', st => st.put(s, 'vault'));
  if (!mem) try { await navigator.storage?.persist?.(); } catch {}
}
export async function load() {
  let v = readLocal();
  if (!mem) { const raw = await idb('readonly', st => st.get('vault')); let i = null; try { i = raw ? JSON.parse(raw) : null; } catch {}
    if (!valid(v) && valid(i)) { v = i; try { localStorage.setItem(LS_KEY, raw); } catch {} }
    else if (valid(v) && !valid(i)) await idb('readwrite', st => st.put(JSON.stringify(v), 'vault'));
    else if (valid(v) && valid(i) && (i.updated || 0) > (v.updated || 0)) { v = i; try { localStorage.setItem(LS_KEY, raw); } catch {} } }
  return valid(v) ? v : null;
}
const kdfOk = v => (v.kdf === 'PBKDF2-SHA256' && v.iterations === ITERATIONS && v.bound === undefined) || (v.bound === undefined || v.bound === true) && (v.kdf === 'Argon2id' && Number.isInteger(v.m) && v.m >= 8192 && v.m <= 262144 && Number.isInteger(v.t) && v.t >= 1 && v.t <= 8 && v.p === 1);
export const KP = Object.freeze({ m: 65536, t: 3, p: 1 }), MIN_KEY_PASSPHRASE = 10;
const kpOk = k => k === undefined || Boolean(k && k.v === 1 && Number.isInteger(k.m) && k.m >= 65536 && k.m <= 262144 && Number.isInteger(k.t) && k.t >= 3 && k.t <= 8 && k.p === 1 && typeof k.salt === 'string' && typeof k.every === 'boolean' && k.check && typeof k.check.iv === 'string');
export function valid(v) {
  return Boolean(v && v.format === FORMAT && kdfOk(v) && kpOk(v.kp) && typeof v.salt === 'string' && v.pinBox && Array.isArray(v.wallets) && v.wallets.length <= MAX_WALLETS
    && v.wallets.every(w => /^[a-f0-9]{16}$/.test(w.id) && typeof w.iv === 'string' && typeof w.ciphertext === 'string' && Array.isArray(w.addresses) && ['main', 'game', 'mining', 'other'].includes(w.role)));
}
export const exists = async () => Boolean(await load());
async function saveSession(key) { if (mem) return; lastSessionWrite = Date.now(); await idb('readwrite', st => st.put({ key, expires: Date.now() + idleMs() }, 'session')); }
async function clearSession() { if (mem) return; await idb('readwrite', st => st.delete('session')); }
function resume() { if (!resuming) resuming = doResume(); return resuming; }
async function doResume() {
  if (session || mem) return;
  const rec = await idb('readonly', st => st.get('session'));
  if (!rec || !(rec.key instanceof CryptoKey) || !(rec.expires > Date.now())) { if (rec) await clearSession(); return; }
  const v = await load(); if (!v) return;
  if (v.kp) { await clearSession(); return; }
  const masters = new Map();
  try { await open(rec.key, v.pinBox, FORMAT + '|pin'); for (const w of v.wallets) masters.set(w.id, await open(rec.key, w, FORMAT + '|' + w.id)); }
  catch { for (const m of masters.values()) m.fill(0); await clearSession(); return; }
  session = { key: rec.key, masters, pinTries: 0, timer: null }; touch(); emit();
}

async function pbkdf2Key(password, salt) {
  const pw = te.encode(password);
  try { const m = await crypto.subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  finally { pw.fill(0); }
}
let deviceSecret = null;
export function setDeviceSecretProvider(fn) { deviceSecret = typeof fn === 'function' ? fn : null; }
export const KEYSTORE_ERROR = 'This wallet is tied to this computer, and the computer\u2019s keystore did not give its secret. Restore the wallet from your master key.';
async function boundSecret(create) {
  let k = null; try { k = deviceSecret ? await deviceSecret({ create }) : null; } catch { k = null; }
  if (!(k instanceof Uint8Array) || k.length !== 32) throw new Error(KEYSTORE_ERROR);
  return k;
}
async function argonKey(password, salt, { m, t, p, bound }, create = false) {
  const pw = te.encode(password); let raw = null, secret = null;
  try { if (bound) secret = await boundSecret(create);
    raw = await argon2idAsync(pw, salt, { m, t, p, dkLen: 32, asyncTick: 12, ...(secret ? { key: secret } : {}) });
    return await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  finally { pw.fill(0); raw?.fill(0); secret?.fill(0); }
}
const passwordKeyFor = (v, password, create = false) => v.kdf === 'Argon2id' ? argonKey(password, unb64(v.salt, 16), v, create) : pbkdf2Key(password, unb64(v.salt, 16));
const newProfile = (bound = false) => ({ kdf: 'Argon2id', m: ARGON.m, t: ARGON.t, p: ARGON.p, salt: b64(rnd(16)), ...(bound ? { bound: true } : {}) });
async function seal(key, bytes, aad) { const iv = rnd(12); const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, key, bytes)); return { iv: b64(iv), ciphertext: b64(c) }; }
async function open(key, box, aad) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv, 12), additionalData: te.encode(aad) }, key, unb64(box.ciphertext))); }
async function pinHash(pin, salt) {
  const m = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PIN_ITERATIONS }, m, 256));
}
const sameBytes = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; };

export const KP_NEEDED = 'KP_NEEDED';
const kpNeeded = (msg = 'Enter your key passphrase.') => Object.assign(new Error(msg), { code: KP_NEEDED });
const kpAad = (k, id) => `P1KP|1|${k.m}|${k.t}|${k.salt}|${id}`;
async function kpKeyFor(k, passphrase) {
  const pw = te.encode(String(passphrase).normalize('NFC')); let raw = null;
  try { raw = await argon2idAsync(pw, unb64(k.salt, 32), { m: k.m, t: k.t, p: k.p, dkLen: 32, asyncTick: 12 });
    return await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  finally { pw.fill(0); raw?.fill(0); }
}
const packBox = b => { const iv = unb64(b.iv, 12), c = unb64(b.ciphertext), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; };
const unpackBox = u => ({ iv: b64(u.slice(0, 12)), ciphertext: b64(u.slice(12)) });
async function openMaster(key, v, w, kpKey) {
  const outer = await open(key, w, FORMAT + '|' + w.id); if (!v.kp) return outer;
  if (!kpKey) { outer.fill(0); throw kpNeeded(); }
  try { return await open(kpKey, unpackBox(outer), kpAad(v.kp, w.id)); } finally { outer.fill(0); }
}
async function sealMaster(key, v, id, master, kpKey) {
  if (!v.kp) return seal(key, master, FORMAT + '|' + id);
  const inner = packBox(await seal(kpKey, master, kpAad(v.kp, id))); try { return await seal(key, inner, FORMAT + '|' + id); } finally { inner.fill(0); }
}
async function kpCheck(k, kpKey) { try { const u = await open(kpKey, k.check, kpAad(k, 'check')); return td.decode(u) === 'parano1d-key-passphrase'; } catch { return false; } }
export async function keyPassphrase() { const v = await load(); return { on: Boolean(v?.kp), every: Boolean(v?.kp?.every) }; }
export function keyPassphraseProblem(p) { p = String(p ?? ''); if (p.length < MIN_KEY_PASSPHRASE) return `Use at least ${MIN_KEY_PASSPHRASE} characters for the key passphrase.`; if (p.length > 256) return 'Use at most 256 characters.'; return ''; }

export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (pw.length > 256) return 'Password must be at most 256 characters.';
  if (/^(.)\1+$/.test(pw) || /^(0123456789|123456789012|password|qwertyuiop)/i.test(pw)) return 'Too easy to guess. Use a passphrase of several words.';
  if (/^[0-9a-f]{64}$/i.test(pw.replace(/\s/g, ''))) return 'Never use your master key as the password.';
  return '';
}
export function pinProblem(pin, digits = null) {
  pin = String(pin);
  if (digits && !new RegExp(`^\\d{${digits}}$`).test(pin)) return `The PIN must be exactly ${digits} digits.`;
  if (!/^(\d{4}|\d{6})$/.test(pin)) return 'The PIN must be 4 or 6 digits.';
  if (/^(\d)\1+$/.test(pin) || '01234567890123456789'.includes(pin) || '98765432109876543210'.includes(pin) || ['1212', '121212', '1122', '112233'].includes(pin)) return 'Choose a less predictable PIN: no repeated or sequential digits.';
  return '';
}
export async function pinDigits() { const v = await load(); return v && v.pinDigits === 4 ? 4 : 6; }
const nickOk = n => /^[\p{L}\p{N} ._'-]{1,40}$/u.test(String(n || '').trim());

export function state() { return { unlocked: Boolean(session), pinTriesLeft: session ? MAX_PIN_TRIES - session.pinTries : null }; }
export async function wallets() { await resume(); const v = await load(); return v ? v.wallets.map(({ iv, ciphertext, ...pub }) => pub) : []; }
function touch() { if (!session) return; clearTimeout(session.timer); session.timer = setTimeout(lock, idleMs()); session.timer?.unref?.(); if (Date.now() - lastSessionWrite > 30_000) saveSession(session.key); }
export function keepAlive() { touch(); }
export const QUICK_MS = 12 * 3600_000; const METHOD_KEY = 'parano1d_world_unlock_method_v1';
const PASSKEY_KEY = 'parano1d_world_passkey_v1';
export function unlockMethod() { try { const m = mem ? mem.getItem(METHOD_KEY) : localStorage.getItem(METHOD_KEY); return m === 'pin' ? 'pin' : m === 'passkey' && passkeyId() ? 'passkey' : 'password'; } catch { return 'password'; } }
export async function setUnlockMethod(m) { const v = m === 'pin' ? 'pin' : m === 'passkey' ? 'passkey' : 'password'; if (v === 'passkey' && !passkeyId()) throw new Error('Set up a passkey first.'); try { mem ? mem.setItem(METHOD_KEY, v) : localStorage.setItem(METHOD_KEY, v); } catch {} if (v === 'password') await clearQuick(); emit(); }
function passkeyId() { try { return (mem ? mem.getItem(PASSKEY_KEY) : localStorage.getItem(PASSKEY_KEY)) || ''; } catch { return ''; } }
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export async function passkeySupported() { try { return Boolean(globalThis.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
export const hasPasskey = () => Boolean(passkeyId());
export async function registerPasskey() {
  if (!session) throw new Error('Unlock first.');
  if (!(await passkeySupported())) throw new Error('This browser or device has no built-in passkey (Face ID, Touch ID or Windows Hello).');
  const cred = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Parano1d World', id: location.hostname },
    user: { id: rnd(16), name: 'Parano1d World wallet', displayName: 'Parano1d World wallet' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
  if (!cred) throw new Error('Passkey was not created.');
  try { mem ? mem.setItem(PASSKEY_KEY, b64u(cred.rawId)) : localStorage.setItem(PASSKEY_KEY, b64u(cred.rawId)); } catch {}
  await setUnlockMethod('passkey'); return true;
}
export async function removePasskey() { try { mem ? mem.removeItem(PASSKEY_KEY) : localStorage.removeItem(PASSKEY_KEY); } catch {} if (unlockMethod() === 'password') await clearQuick(); await setUnlockMethod('password'); }
export async function unlockWithPasskey(passphrase = null) {
  const r = await readQuick(); if (!r || unlockMethod() !== 'passkey') { await clearQuick(); throw new Error('Unlock with your password.'); }
  const kv = await load(), kpKey = kv ? await kpKeyChecked(kv, passphrase) : null;
  const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: unb64u(passkeyId()) }], userVerification: 'required', timeout: 60000 } });
  const flags = a ? new Uint8Array(a.response.authenticatorData)[32] : 0;
  if (!a || b64u(a.rawId) !== passkeyId() || !(flags & 0x04)) throw new Error('Passkey not verified. Use your password.');
  return openQuick(r, kpKey);
}
async function openQuick(r, kpKey = null) {
  const v = await load(); if (!v) throw new Error('No wallet on this device yet.');
  const masters = new Map();
  try { for (const w of v.wallets) masters.set(w.id, await openMaster(r.key, v, w, kpKey)); } catch { for (const m of masters.values()) m.fill(0); await clearQuick(); throw new Error('Unlock with your password.'); }
  if (session) lock({ full: true });
  session = { key: r.key, kp: kpKey, masters, pinTries: 0, timer: null }; lastSessionWrite = 0; await clearQuick(); touch(); emit(); return true;
}
async function clearQuick() { if (mem) { quickMem = null; return; } await idb('readwrite', st => st.delete('quick')); }
let quickMem = null;
async function readQuick() { const r = mem ? quickMem : await idb('readonly', st => st.get('quick')); return r && r.key instanceof Object && r.expires > Date.now() && r.tries < MAX_PIN_TRIES ? r : null; }
async function writeQuick(r) { if (mem) quickMem = r; else await idb('readwrite', st => st.put(r, 'quick')); }
export async function hasQuickUnlock() { if (unlockMethod() === 'password') return false; const r = await readQuick(); if (!r) { await clearQuick(); return false; } return true; }
export async function unlockWithPin(pin, passphrase = null) {
  const r = await readQuick(); if (!r || unlockMethod() !== 'pin') { await clearQuick(); throw new Error('Unlock with your password.'); }
  const v = await load(); if (!v) throw new Error('No wallet on this device yet.');
  const kpKey = await kpKeyChecked(v, passphrase);
  const box = JSON.parse(td.decode(await open(r.key, v.pinBox, FORMAT + '|pin')));
  if (!sameBytes(await pinHash(String(pin), unb64(box.salt, 16)), unb64(box.hash, 32))) {
    const tries = (r.tries || 0) + 1, left = MAX_PIN_TRIES - tries;
    if (left <= 0) { await clearQuick(); emit(); throw new Error('Too many wrong PINs. Unlock with your password.'); }
    await writeQuick({ ...r, tries }); throw new Error(`Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left before the password is needed.`);
  }
  const masters = new Map();
  try { for (const w of v.wallets) masters.set(w.id, await openMaster(r.key, v, w, kpKey)); } catch { for (const m of masters.values()) m.fill(0); await clearQuick(); throw new Error('Unlock with your password.'); }
  if (session) lock({ full: true });
  session = { key: r.key, kp: kpKey, masters, pinTries: 0, timer: null }; lastSessionWrite = 0; await clearQuick(); touch(); emit(); return true;
}
export function lock({ full = false } = {}) {
  clearSession(); if (!session) { if (full) clearQuick(); return; }
  if (!full && unlockMethod() !== 'password') writeQuick({ key: session.key, expires: Date.now() + QUICK_MS, tries: 0 }); else clearQuick();
  for (const m of session.masters.values()) m.fill(0); session.kp = null; clearTimeout(session.timer); session = null; emit();
}

async function buildWallet(key, master, { nickname, role }, v = {}, kpKey = null) {
  const id = hex(rnd(8)), addresses = [0, 1, 2].map(i => ({ index: i, address: deriveAddress(master, i) }));
  return { id, nickname: String(nickname).trim(), role, keyId: keyId(master), addresses, created: Date.now(), ...(await sealMaster(key, v, id, master, kpKey)) };
}
export async function setup({ password, pin, nickname = 'Main wallet', role = 'main', importHex = null }) {
  if (!['main', 'game', 'mining'].includes(role)) role = 'main';
  if (await load()) throw new Error('A wallet already exists on this device. Unlock it instead.');
  const p = passwordProblem(password) || pinProblem(pin); if (p) throw new Error(p);
  if (!nickOk(nickname)) throw new Error('Wallet name: 1–40 letters, numbers, spaces, . _ \' -');
  const only = restoreOnly();
  if (only.length && !importHex) throw new Error('Restore this wallet from its master key (the key passphrase was forgotten on this device).');
  const master = importHex ? hexToMaster(importHex) : newMaster();
  if (only.length && !only.includes(keyId(master))) { master.fill(0); throw new Error('This master key is for a different wallet. Restore the wallet that was on this device.'); }
  try {
    const prof = newProfile(), key = await passwordKeyFor(prof, password), pinSalt = rnd(16);
    const pinBox = await seal(key, te.encode(JSON.stringify({ salt: b64(pinSalt), hash: b64(await pinHash(pin, pinSalt)) })), FORMAT + '|pin');
    const w = await buildWallet(key, master, { nickname, role });
    await write({ format: FORMAT, ...prof, pinBox, pinDigits: String(pin).length, wallets: [w], updated: Date.now() });
    session = { key, masters: new Map([[w.id, master.slice()]]), pinTries: 0, timer: null }; lastSessionWrite = 0; touch(); emit();
    try { mem ? mem.removeItem(RESTORE_KEY) : localStorage.removeItem(RESTORE_KEY); } catch {}
    const { iv, ciphertext, ...pub } = w; return { wallet: pub, masterHex: masterToHex(master) };
  } finally { master.fill(0); }
}
async function openAll(key, v, kpKey = null) {
  const masters = new Map();
  try { await open(key, v.pinBox, FORMAT + '|pin'); for (const w of v.wallets) masters.set(w.id, await openMaster(key, v, w, kpKey)); return masters; }
  catch (e) { for (const m of masters.values()) m.fill(0); if (e?.code === KP_NEEDED) throw e; return null; }
}
async function openOuter(key, v) {
  const out = new Map();
  try { await open(key, v.pinBox, FORMAT + '|pin'); for (const w of v.wallets) out.set(w.id, await open(key, w, FORMAT + '|' + w.id)); return out; }
  catch { for (const m of out.values()) m.fill(0); return null; }
}
async function kpKeyChecked(v, passphrase) {
  if (!v.kp) return null; if (passphrase == null || passphrase === '') throw kpNeeded();
  const k = await kpKeyFor(v.kp, passphrase); if (!(await kpCheck(v.kp, k))) throw Object.assign(new Error('Incorrect key passphrase.'), { code: KP_NEEDED, wrong: true }); return k;
}
export async function unlock(password, passphrase = null) {
  let v = await load(); if (!v) throw new Error('No wallet on this device yet.');
  password = String(password);
  const kpKey = await kpKeyChecked(v, passphrase);
  let key = null, masters = null, keystoreDown = false;
  try { key = await passwordKeyFor(v, password); masters = await openAll(key, v, kpKey); } catch (e) { if (e.message !== KEYSTORE_ERROR) throw e; keystoreDown = true; }
  let confirmed = Boolean(masters);
  if (!masters && valid(v.legacy)) { const k = await passwordKeyFor(v.legacy, password), m = await openAll(k, v.legacy, kpKey);
    if (m) { v = { ...v.legacy, updated: Date.now(), noUpgrade: true }; await write(v); key = k; masters = m; confirmed = false; } }
  if (!masters) throw new Error(keystoreDown ? KEYSTORE_ERROR : 'Incorrect password.');
  for (const w of v.wallets) { const m = masters.get(w.id); if (deriveAddress(m, 0) !== w.addresses[0]?.address) { for (const x of masters.values()) x.fill(0); lock({ full: true }); throw new Error('Vault integrity check failed. Restore from your master key.'); } }
  if (confirmed && v.kdf === 'Argon2id' && v.legacy) { try { const { legacy, ...rest } = v; v = { ...rest, updated: Date.now() }; await write(v); } catch {} }
  if (v.kdf !== 'Argon2id' && !v.noUpgrade) { try { const up = await upgrade(v, password, key); if (up) { v = up.v; key = up.key; } } catch {  } }
  if (session) lock({ full: true });
  session = { key, kp: kpKey, masters, pinTries: 0, timer: null }; lastSessionWrite = 0; await clearQuick(); touch(); emit(); return true;
}
async function upgrade(v, password, oldKey, _unused = null, bound = false) {
  const prof = newProfile(bound), key = await passwordKeyFor(prof, password, bound);
  const pinPlain = await open(oldKey, v.pinBox, FORMAT + '|pin');
  const masters = await openOuter(oldKey, v); if (!masters) return null;
  const { legacy: _l, noUpgrade: _n, kdf: _k, iterations: _i, salt: _s, m: _m, t: _t, p: _p, bound: _b, ...rest } = v;
  const next = { ...rest, ...prof, pinBox: await seal(key, pinPlain, FORMAT + '|pin'), wallets: [], updated: Date.now(), legacy: (({ legacy, noUpgrade, ...old }) => old)(v) };
  for (const w of v.wallets) { const { iv, ciphertext, ...pub } = w; next.wallets.push({ ...pub, ...(await seal(key, masters.get(w.id), FORMAT + '|' + w.id)) }); }
  const stored = JSON.parse(JSON.stringify(next)); if (!valid(stored)) return null;
  const check = await openOuter(await passwordKeyFor(stored, password), stored); if (!check) { for (const m of masters.values()) m.fill(0); return null; }
  let same = check.size === masters.size; for (const [id, m] of check) { same = same && sameBytes(m, masters.get(id)); m.fill(0); }
  for (const m of masters.values()) m.fill(0);
  if (!same) return null;
  await write(next); return { v: next, key };
}
export async function deviceBound() { const v = await load(); return Boolean(v && v.bound === true); }
export async function setDeviceBound(on, password) {
  if (!session) throw new Error('Unlock first.');
  const v = await load(); if (!v) throw new Error('No wallet on this device yet.');
  if (Boolean(v.bound) === Boolean(on)) return Boolean(on);
  if (on && !deviceSecret) throw new Error('This device has no keystore the wallet can use.');
  password = String(password);
  let cur; try { cur = await passwordKeyFor(v, password); } catch (e) { throw new Error(e.message === KEYSTORE_ERROR ? KEYSTORE_ERROR : 'Incorrect password.'); }
  const masters = await openOuter(cur, v); if (!masters) throw new Error('Incorrect password.');
  try { const up = await upgrade(v, password, cur, null, Boolean(on)); if (!up) throw new Error('Nothing was changed: the new form did not open when checked.');
    session.key = up.key; lastSessionWrite = 0; await clearQuick(); touch(); emit(); return Boolean(on); }
  finally { for (const m of masters.values()) m.fill(0); }
}
export async function confirmPin(pin, passphrase = null) {
  if (!session) throw new Error('Wallet is locked.');
  const v = await load(); let box;
  if (v?.kp?.every) await kpKeyChecked(v, passphrase);
  try { box = JSON.parse(td.decode(await open(session.key, v.pinBox, FORMAT + '|pin'))); } catch { lock({ full: true }); throw new Error('This wallet was updated in another tab or window. Unlock it again.'); }
  const ok = sameBytes(await pinHash(String(pin), unb64(box.salt, 16)), unb64(box.hash, 32));
  if (ok) { session.pinTries = 0; touch(); emit(); return true; }
  session.pinTries++; const left = MAX_PIN_TRIES - session.pinTries;
  if (left <= 0) { lock({ full: true }); throw new Error('Too many wrong PINs. The wallet is locked; unlock with your password.'); }
  emit(); throw new Error(`Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left before the wallet locks.`);
}
export async function changePin(currentPin, newPin) {
  if (!session) throw new Error('Unlock first.');
  const p = pinProblem(newPin); if (p) throw new Error(p);
  await confirmPin(currentPin);
  const v = await load(), pinSalt = rnd(16);
  v.pinBox = await seal(session.key, te.encode(JSON.stringify({ salt: b64(pinSalt), hash: b64(await pinHash(String(newPin), pinSalt)) })), FORMAT + '|pin');
  v.pinDigits = String(newPin).length; delete v.legacy; v.updated = Date.now(); await write(v); await clearQuick(); touch(); emit(); return true;
}
export async function addWallet({ pin, nickname, role = 'game', importHex = null }) {
  if (!session) throw new Error('Unlock first.'); await confirmPin(pin);
  if (!nickOk(nickname)) throw new Error('Wallet name: 1–40 letters, numbers, spaces, . _ \' -');
  const v = await load(); if (v.wallets.length >= MAX_WALLETS) throw new Error(`Up to ${MAX_WALLETS} wallets.`);
  if (role === 'main' && v.wallets.some(w => w.role === 'main')) role = 'other';
  const master = importHex ? hexToMaster(importHex) : newMaster();
  try {
    const kid = keyId(master); if (v.wallets.some(w => w.keyId === kid)) throw new Error('This key is already in your wallet.');
    if (v.kp && !session.kp) throw kpNeeded('Unlock again with your key passphrase first.');
    const w = await buildWallet(session.key, master, { nickname, role }, v, session.kp);
    v.wallets.push(w); delete v.legacy; v.updated = Date.now(); await write(v); session.masters.set(w.id, master.slice()); emit();
    const { iv, ciphertext, ...pub } = w; return { wallet: pub, masterHex: masterToHex(master) };
  } finally { master.fill(0); }
}
export async function authorizeOperation(id, operation, expectedTxid, expectedLock = null) {
  if (!session) throw new Error('Unlock your wallet first.');
  const m = session.masters.get(id); if (!m) throw new Error('Wallet not found.');
  touch(); const { engine } = await import('../engine/engine.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  const r = await engine({ op: 'authorize', master_hex: Array.from(m, b => b.toString(16).padStart(2, '0')).join(''), operation, expected_txid: expectedTxid, ...(expectedLock ? { expected_lock: expectedLock } : {}) });
  if (!r.ok) throw new Error(r.error || 'Authorization failed. Nothing was sent.');
  return r;
}
export async function chatIdentityOf(id) {
  if (!session) throw new Error('Unlock your wallet to use private chat.');
  const m = session.masters.get(id); if (!m) throw new Error('Wallet not found.');
  touch(); const { chatIdentity } = await import('./chat-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); return chatIdentity(m);
}
export async function giftCardKeyHex(id, n) {
  if (!session) throw new Error('Unlock your wallet first.');
  const m = session.masters.get(id); if (!m) throw new Error('Wallet not found.');
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw new Error('Bad card number.');
  touch(); const label = te.encode('parano1d-gift-card-key-v1'), msg = new Uint8Array(label.length + 4); msg.set(label); new DataView(msg.buffer).setUint32(label.length, n, false);
  const k = await crypto.subtle.importKey('raw', m, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), out = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  try { return masterToHex(out); } finally { out.fill(0); }
}
export async function revealBackup(id, password, passphrase = null) {
  const v = await load(); const w = v?.wallets.find(x => x.id === id); if (!w) throw new Error('Wallet not found.');
  const kpKey = v.kp ? (session?.kp && !passphrase ? session.kp : passphrase ? await kpKeyChecked(v, passphrase) : (() => { throw kpNeeded('Unlock the wallet with your key passphrase first, then try again.'); })()) : null;
  const key = await passwordKeyFor(v, String(password));
  let m; try { m = await openMaster(key, v, w, kpKey); } catch (e) { if (e?.code === KP_NEEDED) throw e; throw new Error('Incorrect password.'); }
  try { return { masterHex: masterToHex(m), keyId: keyId(m) }; } finally { m.fill(0); touch(); }
}
export async function renameWallet(id, nickname) {
  if (!nickOk(nickname)) throw new Error('Wallet name: 1–40 letters, numbers, spaces, . _ \' -');
  const v = await load(); const w = v?.wallets.find(x => x.id === id); if (!w) throw new Error('Wallet not found.');
  w.nickname = String(nickname).trim(); v.updated = Date.now(); await write(v); emit();
}
export async function setWalletCategory(id, category) {
  const c = String(category ?? '').trim();
  if (c && !nickOk(c)) throw new Error('Category: 1–24 letters, numbers, spaces, . _ \' -');
  const v = await load(); const w = v?.wallets.find(x => x.id === id); if (!w) throw new Error('Wallet not found.');
  if (c) w.category = c; else delete w.category; v.updated = Date.now(); await write(v); emit();
}
export async function reorderWallets(ids) {
  const v = await load(); if (!v) return; const byId = new Map(v.wallets.map(w => [w.id, w])), out = [];
  for (const id of Array.isArray(ids) ? ids : []) { const w = byId.get(id); if (w) { out.push(w); byId.delete(id); } }
  const next = [...out, ...byId.values()]; if (next.every((w, i) => w === v.wallets[i])) return;
  v.wallets = next; v.updated = Date.now(); await write(v); emit();
}
export async function moveWallet(id, dir) {
  const v = await load(); const i = v?.wallets.findIndex(x => x.id === id) ?? -1, j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= v.wallets.length) return; [v.wallets[i], v.wallets[j]] = [v.wallets[j], v.wallets[i]]; v.updated = Date.now(); await write(v); emit();
}
export async function removeWallet(id, password, passphrase = null) {
  const v = await load(); if (v.wallets.length <= 1) throw new Error('Your only wallet cannot be removed.');
  await revealBackup(id, password, passphrase); v.wallets = v.wallets.filter(w => w.id !== id); delete v.legacy; v.updated = Date.now(); await write(v);
  session?.masters.get(id)?.fill(0); session?.masters.delete(id); emit();
}
export async function exportFile() { const v = await load(); if (!v) throw new Error('No wallet to back up.'); if (v.bound) throw new Error('This wallet is tied to this computer, so a backup file would not open anywhere else. Your master key is the backup.'); const { legacy: _l, noUpgrade: _n, ...clean } = v; return JSON.stringify({ ...clean, exported: new Date().toISOString(), note: 'Encrypted Parano1d World wallet backup. Needs your device password. Keep your 64-character master keys as well.' }, null, 2); }
export async function importFile(text, password, passphrase = null) {
  let v; try { v = JSON.parse(text); delete v.exported; delete v.note; } catch { throw new Error('Not a Parano1d World backup file.'); }
  if (!valid(v)) throw new Error('Not a Parano1d World backup file.');
  if (await load()) throw new Error('A wallet already exists here. Remove browser data for this site first, or restore from master keys.');
  delete v.legacy; delete v.noUpgrade; if (v.bound) throw new Error('This backup is tied to another computer. Restore from your master key.');
  const key = await passwordKeyFor(v, String(password));
  try { await open(key, v.pinBox, FORMAT + '|pin'); for (const w of v.wallets) (await open(key, w, FORMAT + '|' + w.id)).fill(0); } catch { throw new Error('Incorrect password for this backup.'); }
  if (v.kp) { if (!passphrase) throw kpNeeded('This backup has a key passphrase. Enter it as well.'); const k = await kpKeyChecked(v, passphrase); for (const w of v.wallets) (await openMaster(key, v, w, k)).fill(0); }
  v.updated = Date.now(); await write(v); return unlock(password, passphrase);
}
export async function addressesOf(id) { const w = (await wallets()).find(x => x.id === id); return w ? w.addresses : []; }

async function commitChecked(next, password, passphrase, prev) {
  const stored = JSON.parse(JSON.stringify(next)); if (!valid(stored)) throw new Error('Nothing was changed: the new record was not valid.');
  const proof = async rec => { const k = await passwordKeyFor(rec, password), kp = rec.kp ? await kpKeyFor(rec.kp, passphrase) : null; const m = await openAll(k, rec, kp);
    if (!m) return false; let same = m.size === session.masters.size; for (const [id, x] of m) { same = same && sameBytes(x, session.masters.get(id)); x.fill(0); } return same; };
  if (!(await proof(stored))) throw new Error('Nothing was changed: the new record did not open when checked.');
  await write(stored);
  const back = await load(); let ok = false; try { ok = Boolean(back) && await proof(back); } catch { ok = false; }
  if (!ok) { await write(prev); throw new Error('Nothing was changed: the saved record did not read back, so the previous one was restored.'); }
  return stored;
}
async function freshMasters(v, password, passphrase) {
  const key = await passwordKeyFor(v, String(password)).catch(e => { throw new Error(e.message === KEYSTORE_ERROR ? KEYSTORE_ERROR : 'Incorrect password.'); });
  const kp = v.kp ? await kpKeyChecked(v, passphrase) : null, m = await openAll(key, v, kp); if (!m) throw new Error('Incorrect password.');
  return { key, kp, masters: m };
}
export async function setKeyPassphrase({ password, current = null, passphrase, every = false }) {
  if (!session) throw new Error('Unlock first.');
  const problem = keyPassphraseProblem(passphrase); if (problem) throw new Error(problem);
  const v = await load(); if (!v) throw new Error('No wallet on this device yet.');
  const { key, masters } = await freshMasters(v, password, current);
  try {
    const kp = { v: 1, m: KP.m, t: KP.t, p: KP.p, salt: b64(rnd(32)), every: Boolean(every) }, kpKey = await kpKeyFor(kp, passphrase);
    kp.check = await seal(kpKey, te.encode('parano1d-key-passphrase'), kpAad(kp, 'check'));
    const { legacy: _l, ...rest } = v, next = { ...rest, kp, wallets: [], updated: Date.now() };
    for (const w of v.wallets) { const { iv, ciphertext, ...pub } = w; next.wallets.push({ ...pub, ...(await sealMaster(key, next, w.id, masters.get(w.id), kpKey)) }); }
    await commitChecked(next, password, passphrase, v);
    session.kp = kpKey; session.key = key; await clearQuick(); touch(); emit(); return true;
  } finally { for (const m of masters.values()) m.fill(0); }
}
export async function removeKeyPassphrase({ password, passphrase }) {
  if (!session) throw new Error('Unlock first.');
  const v = await load(); if (!v?.kp) return false;
  const { key, masters } = await freshMasters(v, password, passphrase);
  try {
    const { kp: _k, legacy: _l, ...rest } = v, next = { ...rest, wallets: [], updated: Date.now() };
    for (const w of v.wallets) { const { iv, ciphertext, ...pub } = w; next.wallets.push({ ...pub, ...(await seal(key, masters.get(w.id), FORMAT + '|' + w.id)) }); }
    await commitChecked(next, password, null, v);
    session.kp = null; session.key = key; touch(); emit(); return true;
  } finally { for (const m of masters.values()) m.fill(0); }
}
export async function setKeyPassphraseEvery(on, passphrase) {
  const v = await load(); if (!v?.kp) throw new Error('Turn on the key passphrase first.');
  await kpKeyChecked(v, passphrase); v.kp = { ...v.kp, every: Boolean(on) }; v.updated = Date.now(); await write(v); emit(); return Boolean(on);
}
const RESTORE_KEY = 'parano1d_world_restore_only_v1';
export async function forgetKeyPassphrase(password) {
  const v = await load(); if (!v?.kp) throw new Error('No key passphrase is set.');
  const key = await passwordKeyFor(v, String(password)).catch(() => null);
  try { if (!key) throw 0; await open(key, v.pinBox, FORMAT + '|pin'); } catch { throw new Error('Incorrect password.'); }
  const ids = v.wallets.map(w => w.keyId);
  try { mem ? mem.setItem(RESTORE_KEY, JSON.stringify(ids)) : localStorage.setItem(RESTORE_KEY, JSON.stringify(ids)); } catch {}
  lock({ full: true });
  try { mem ? mem.removeItem(LS_KEY) : localStorage.removeItem(LS_KEY); } catch {}
  if (!mem) await idb('readwrite', st => st.delete('vault'));
  emit(); return ids;
}
export async function eraseStoredVault() {
  lock({ full: true });
  try { mem ? mem.removeItem(LS_KEY) : localStorage.removeItem(LS_KEY); } catch {}
  if (!mem) await idb('readwrite', st => st.delete('vault'));
  emit();
}
export function restoreOnly() { try { const a = JSON.parse((mem ? mem.getItem(RESTORE_KEY) : localStorage.getItem(RESTORE_KEY)) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch { return []; } }
