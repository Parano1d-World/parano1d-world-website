import { apiGet } from './api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { serverLookupsOn } from './privacy-level.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { IS_DESKTOP_APP } from './flags.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { verifyHoldingsLocally, localVerifyOn } from './local-verifier.js?v=20261122b-v252-cacc9602f-0338806c3f';

const KEY = 'parano1d_holdings_v2';
const mem = new Map(); const inflight = new Map(); const subs = new Set();
const KEY3 = 'parano1d_holdings_v3';
const all = () => { try { const v = JSON.parse(localStorage.getItem(KEY3) || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch {} return {}; };
const read = address => { const v = all()[address] || (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.address === address ? o : null; } catch { return null; } })();
  return v && typeof v.address === 'string' && Array.isArray(v.assets) ? v : null; };
const write = v => { try {
  const m = all(), old = m[v.address];
  if (old && Number.isFinite(old.height) && Number.isFinite(v.height) && old.height > v.height) return;
  m[v.address] = v; const keep = Object.values(m).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 5);
  localStorage.setItem(KEY3, JSON.stringify(Object.fromEntries(keep.map(x => [x.address, x]))));
} catch {  } };

export function cachedHoldings(address) {
  if (!address) return null;
  if (mem.has(address)) return mem.get(address);
  const s = read(address); return s ? { ...s, saved: true } : null;
}
export function onHoldings(fn) { subs.add(fn); return () => subs.delete(fn); }

export function refreshHoldings(address) {
  if (inflight.has(address)) return inflight.get(address);
  const p = (async () => {
    if (!serverLookupsOn()) {
      if (!IS_DESKTOP_APP) throw new Error('Private level: token and NFT lookups are off in this browser. Turn on "Address and asset lookups" in Settings → Privacy, or switch to Fast.');
      if (!localVerifyOn()) throw new Error('Private level: token and NFT lookups on our servers are off, and this computer\'s verifier isn\'t ready yet.');
      const l = await verifyHoldingsLocally(address);
      const assets = l.items.map(i => i.type === 'token' ? { type: 'token', assetId: i.asset_id, units: String(i.units), metadataHash: i.metadata_hash || null }
        : { type: 'nft', collectionId: i.collection_id, serial: String(i.serial), metadataHash: i.metadata_hash || null, collectionMetadataHash: (l.collections.find(c => c.collection_id === i.collection_id) || {}).metadata_hash || null });
      const v = { address, height: l.height, at: Date.now(), assets, listed: [], unreadable: 0, more: false, local: true };
      mem.set(address, v); write(v); subs.forEach(f => { try { f(address, v); } catch {} }); return v;
    }
    const r = await apiGet('/api/explorer/holdings?id=' + encodeURIComponent(address), { timeoutMs: 20000 });
    const d = r.data || r;
    if (!Array.isArray(d.assets)) throw new Error('Token and NFT data is not available from the node right now.');
    const v = { address, height: Number.isFinite(Number(d.height)) ? Number(d.height) : null, at: Date.now(), assets: d.assets, listed: Array.isArray(d.listed) ? d.listed : [], unreadable: d.unreadable || 0, more: Boolean(d.more), verified: d.provenance === 'node-verified' };
    mem.set(address, v); write(v); subs.forEach(f => { try { f(address, v); } catch {  } });
    return v;
  })().finally(() => inflight.delete(address));
  inflight.set(address, p); return p;
}
export const tokensOf = v => (v?.assets || []).filter(a => a.type === 'token');
export const nftsOf = v => (v?.assets || []).filter(a => a.type === 'nft' && a.collectionId);
export const listedOf = v => (v?.listed || []).filter(x => x && x.collectionId && /^\d{1,30}$/.test(String(x.askMicro ?? '')));
export const bySerial = (a, b) => { try { const d = BigInt(a.serial) - BigInt(b.serial); return d < 0n ? -1 : d > 0n ? 1 : 0; } catch { return String(a.serial).localeCompare(String(b.serial)); } };
export function collectionsOf(v) {
  const m = new Map();
  for (const x of [...nftsOf(v), ...listedOf(v).map(l => ({ ...l, type: 'nft', listed: true }))]) { if (!m.has(x.collectionId)) m.set(x.collectionId, { id: x.collectionId, metadataHash: x.collectionMetadataHash || x.metadataHash || null, cover: x.metadataHash || null, floorMicro: x.floorMicro ?? null, items: [] }); m.get(x.collectionId).items.push(x); }
  for (const c of m.values()) c.items.sort((a, b) => (a.listed === true) - (b.listed === true) || bySerial(a, b));
  return [...m.values()];
}
export function inventoryLine(v) {
  if (!v) return 'Inventory not loaded yet';
  const h = v.height === null ? '—' : v.height.toLocaleString('en-US');
  return v.saved ? `Last saved inventory · block ${h} · ${new Date(v.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : v.local ? `Tokens and NFTs verified on this computer · block ${h}` : `Verified inventory · block ${h}`;
}
const ART = 'parano1d_asset_artwork_v1';
export const artworkOn = () => { try { return localStorage.getItem(ART) !== 'off'; } catch { return true; } };
export const setArtwork = on => { try { localStorage.setItem(ART, on ? 'on' : 'off'); } catch {  } };
