const DB = 'parano1d-world-device', STORE = 'keys', ID = 'rig';

function idb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error || new Error('Storage unavailable'));
  });
}
async function tx(mode, fn) { const db = await idb(); return new Promise((resolve, reject) => { const t = db.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => resolve(out?.result); t.onerror = () => reject(t.error); }); }
const ACTIVE = 'p1w_active_rig_v1', keyOf = rigId => rigId ? 'rig:' + rigId : ID;
export const activeRig = () => { try { return localStorage.getItem(ACTIVE) || ''; } catch { return ''; } };
export const setActiveRig = k => { try { k ? localStorage.setItem(ACTIVE, k) : localStorage.removeItem(ACTIVE); } catch {} };
export async function listDevices() {
  const db = await idb().catch(() => null); if (!db) return [];
  return new Promise(resolve => { const out = []; const t = db.transaction(STORE, 'readonly'), c = t.objectStore(STORE).openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) return; if (String(cur.key).startsWith('rig') && cur.value?.keyPair) out.push({ ...cur.value, storeKey: String(cur.key) }); cur.continue(); };
    t.oncomplete = () => resolve(out.sort((a, b) => (a.pairedAt || 0) - (b.pairedAt || 0))); t.onerror = () => resolve(out); });
}
export async function loadDevice() { const all = await listDevices().catch(() => []); return all.find(d => d.storeKey === activeRig()) || all[0] || null; }
export const saveDevice = rec => { const k = keyOf(rec.rigId); setActiveRig(k); return tx('readwrite', s => s.put(rec, k)); };
export async function forgetDevice(storeKey) { const k = storeKey || (await loadDevice())?.storeKey; if (!k) return; await tx('readwrite', s => s.delete(k)); if (activeRig() === k) setActiveRig(''); }

export async function newKeyPair() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  return { keyPair: kp, jwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
}
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const stable = a => '{' + Object.keys(a ?? {}).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(String(a[k]))).join(',') + '}';
export function canonical({ deviceId, ts, nonce, cmd, args }) { return ['p1w-rig-v1', deviceId, String(ts), nonce, cmd, stable(args)].join('\n'); }
export async function signCommand(device, cmd, args = {}) {
  args = Object.fromEntries(Object.entries(args || {}).map(([k, v]) => [k, String(v)]));
  const msg = { deviceId: device.deviceId, ts: Date.now(), nonce: b64url(crypto.getRandomValues(new Uint8Array(18))), cmd, args };
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, device.keyPair.privateKey, new TextEncoder().encode(canonical(msg)));
  return { ...msg, sig: b64url(sig), ...(device.rigId ? { rig: device.rigId } : {}) };
}
