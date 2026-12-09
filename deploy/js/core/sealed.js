export const SEALED_DB = 'p1w-sealed-v1';
export const SEALED = Object.freeze(['parano1d_world_gift_cards_v1', 'p1w_dm_name_v1', 'p1w_receipts_v1', 'p1w_paid_v1', 'p1w_dex_mine_v1']);
const MARK = 'p1wsealed1.';
const cache = new Map();
let key = null, started = null, store = null, keyProvider = null;
const ls = () => store || globalThis.localStorage;

const b64 = u8 => btoa(String.fromCharCode(...u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function seal(name, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(name) }, key, new TextEncoder().encode(text)));
  return MARK + b64(iv) + '.' + b64(ct);
}
async function open(name, raw) {
  const [iv, ct] = raw.slice(MARK.length).split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: new TextEncoder().encode(name) }, key, unb64(ct)));
}
function idbKey() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SEALED_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('k');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result, done = v => { try { db.close(); } catch {} resolve(v); }, fail = e => { try { db.close(); } catch {} reject(e); };
      const get = db.transaction('k', 'readonly').objectStore('k').get('k1');
      get.onerror = () => fail(get.error);
      get.onsuccess = async () => {
        if (get.result) return done(get.result);
        try {
          const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
          const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').add(k, 'k1');
          tx.oncomplete = () => done(k);
          tx.onerror = () => {
            try { const g = db.transaction('k', 'readonly').objectStore('k').get('k1'); g.onsuccess = () => g.result ? done(g.result) : fail(tx.error); g.onerror = () => fail(tx.error); } catch (e) { fail(e); }
          };
        } catch (e) { fail(e); }
      };
    };
  });
}

export function init() {
  if (started) return started;
  started = (async () => {
    try { key = keyProvider ? await keyProvider() : await idbKey(); } catch { key = null; }
    for (const name of SEALED) {
      let raw = null; try { raw = ls().getItem(name); } catch {}
      if (raw == null) continue;
      if (!key) { cache.set(name, raw.startsWith(MARK) ? null : raw); continue; }
      if (raw.startsWith(MARK)) { try { cache.set(name, await open(name, raw)); } catch { cache.set(name, null); } continue; }
      cache.set(name, raw);
      try { ls().setItem(name, await seal(name, raw)); } catch {}
    }
  })();
  return started;
}
export const ready = () => started || init();

export function get(name) {
  if (cache.has(name)) return cache.get(name);
  if (!started || !key) { try { const raw = ls().getItem(name); return raw && raw.startsWith(MARK) ? null : raw; } catch { return null; } }
  return null;
}
const writes = new Map();
export function set(name, text) {
  text = String(text); cache.set(name, text);
  if (!key) { try { ls().setItem(name, text); } catch {} return Promise.resolve(); }
  const n = (writes.get(name) || 0) + 1; writes.set(name, n);
  return seal(name, text).then(s => { if (writes.get(name) === n) { try { ls().setItem(name, s); } catch {} } }).catch(() => {});
}
export function remove(name) { cache.delete(name); writes.set(name, (writes.get(name) || 0) + 1); try { ls().removeItem(name); } catch {} }
export const isSealedText = raw => typeof raw === 'string' && raw.startsWith(MARK);

export function setForTests({ storage = null, keySource = null } = {}) { store = storage; keyProvider = keySource; key = null; started = null; cache.clear(); writes.clear(); }
