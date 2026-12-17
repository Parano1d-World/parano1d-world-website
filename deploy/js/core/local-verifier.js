import { IS_DESKTOP_APP } from './flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const KEY = 'p1w_local_verify_v1';
let statusCache = null;
export async function verifierStatus() {
  if (!IS_DESKTOP_APP) return { available: false };
  const before = statusCache?.available === true;
  try { const r = await fetch('/local/verifier/status', { cache: 'no-store' }); statusCache = r.ok ? await r.json() : { available: false }; }
  catch { statusCache = { available: false }; }
  if (statusCache.selfTest === 'pending' && recheck < RECHECK.length) setTimeout(() => { verifierStatus().catch(() => {}); }, RECHECK[recheck++]);
  if ((statusCache.available === true) !== before) { try { document.dispatchEvent(new CustomEvent('p1w-verifier-status', { detail: { available: statusCache.available === true } })); } catch {} }
  return statusCache;
}
const RECHECK = [700, 2000, 6000, 20000]; let recheck = 0;
export const NOT_VERIFIED_HERE = 'Not verified on this device · checked by the Parano1d World node';
export const verifierTrouble = () => IS_DESKTOP_APP && statusCache?.offered === true && ['failed', 'missing'].includes(statusCache?.selfTest);
export const localVerifyOn = () => { try { return IS_DESKTOP_APP && statusCache?.available === true && localStorage.getItem(KEY) !== 'off'; } catch { return false; } };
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
  let height = r.height ?? r.verified_height ?? null;
  if (!Number.isSafeInteger(height)) { const st = await verifierStatus().catch(() => null); height = st?.accepted?.height ?? null; }
  return { micro: b, height };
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

export async function verifyHoldingsLocally(address) {
  const r = await call('holdings?address=' + encodeURIComponent(address));
  if (!r || r.complete !== true || !Array.isArray(r.items) || !Number.isSafeInteger(r.height)) throw new Error('The on-device verifier returned incomplete holdings');
  return r;
}
export function holdingsAgree(nodeView, local) {
  const sumTok = rows => { const m = new Map(); for (const t of rows) { const k = t.id, u = BigInt(t.units); m.set(k, (m.get(k) || 0n) + u); } return m; };
  const nodeTok = sumTok((nodeView?.assets || []).filter(a => a.type === 'token').map(a => ({ id: a.assetId, units: String(a.units ?? '0') })));
  const locTok = sumTok(local.items.filter(i => i.type === 'token').map(i => ({ id: i.asset_id, units: String(i.units) })));
  const nftKey = (c, s) => `${c}:${String(s)}`;
  const nodeNft = new Set((nodeView?.assets || []).filter(a => a.type === 'nft' && a.collectionId && !a.listed).map(a => nftKey(a.collectionId, a.serial)));
  const locNft = new Set(local.items.filter(i => i.type === 'nft').map(i => nftKey(i.collection_id, i.serial)));
  if (nodeTok.size !== locTok.size || nodeNft.size !== locNft.size) return false;
  for (const [k, v] of nodeTok) if (locTok.get(k) !== v) return false;
  for (const k of nodeNft) if (!locNft.has(k)) return false;
  return true;
}
