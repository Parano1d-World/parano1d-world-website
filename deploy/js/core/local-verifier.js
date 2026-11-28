import { IS_DESKTOP_APP } from './flags.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const KEY = 'p1w_local_verify_v1';
let statusCache = null;
export async function verifierStatus() {
  if (!IS_DESKTOP_APP) return { available: false };
  try { const r = await fetch('/local/verifier/status', { cache: 'no-store' }); statusCache = r.ok ? await r.json() : { available: false }; }
  catch { statusCache = { available: false }; }
  return statusCache;
}
export const localVerifyOn = () => { try { return IS_DESKTOP_APP && localStorage.getItem(KEY) === 'on'; } catch { return false; } };
export const setLocalVerify = on => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {  } };
async function call(path) {
  const r = await fetch('/local/verifier/' + path, { cache: 'no-store' });
  const j = await r.json().catch(() => ({ ok: false, error: 'Unreadable answer from the on-device verifier' }));
  if (!r.ok || !j.ok) throw new Error(j.error || 'On-device verification failed');
  return j.result;
}
export async function verifyTxLocally(txid) {
  const r = await call('tx?id=' + encodeURIComponent(txid));
  if (!r.verified) return { verified: false, stage: r.stage };
  const c = r.receipt || {};
  return { verified: true, stage: 'included', height: c.height ?? c.claimed_height ?? null, finalized: c.finalized === true, confirmations: c.confirmations ?? null };
}
export async function verifyBalanceLocally(address) {
  const r = await call('balance?address=' + encodeURIComponent(address));
  const b = r?.balance_micronoid; if (typeof b !== 'string' || !/^\d+$/.test(b)) throw new Error('The on-device verifier returned no balance');
  return { micro: b, height: r.height ?? r.verified_height ?? null };
}

export async function localNodeReady() { if (!IS_DESKTOP_APP) return false; const s = await verifierStatus(); return s.available === true; }
export async function paymentContextLocally(owner) {
  const c = await call('context?address=' + encodeURIComponent(owner));
  if (!c || c.owner !== owner || !/^[0-9a-f]{64}$/.test(c.anchor_hex || '') || !Array.isArray(c.slots) || !Array.isArray(c.empty) || !Array.isArray(c.fees)) throw new Error('This computer’s node returned an incomplete payment context.');
  return { ...c, source: 'this-device' };
}
export async function sendLocally(intent_hex, txid) {
  const r = await fetch('/local/verifier/send', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ intent_hex, txid }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'Unreadable answer from this computer’s node' }));
  if (!r.ok || !j.ok) throw new Error(j.error || 'This computer’s node could not send the payment');
  return j.result;
}
