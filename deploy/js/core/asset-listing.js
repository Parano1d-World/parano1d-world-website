import { apiGet } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readsAs } from './token-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

let cache = null, at = 0;
export async function listing({ fetcher = apiGet, now = Date.now() } = {}) {
  if (cache !== null && now - at < 30 * 60e3) return cache;
  try {
    const r = await fetcher('/api/ecosystem', { timeoutMs: 8000 }), list = Array.isArray(r?.assets) ? r.assets : [];
    cache = list.length ? { readAt: r.fetchedAt || new Date(now).toISOString(), byId: new Map(list.map(a => [a.id, a])) } : null;
  } catch { cache = cache || null; }
  at = now; return cache;
}
export function resetListingForTests() { cache = null; at = 0; }
export function listingFact(L, id, issuer) {
  const a = L?.byId.get(id); if (!a) return '';
  const day = new Date(L.readAt); const when = Number.isNaN(day.getTime()) ? '' : ' · read ' + day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return 'Listed by parano1d.org' + (a.issuer && issuer && a.issuer === issuer ? ' · creator matches' : '') + when;
}
const COIN = new Set(['noid', 'paranoid', 'paranoidworld', 'paranoidworid', 'noidcoin', 'noidcoim', 'paranoidnoid', 'paranoidcoin', 'paranoidcoim']);
const CAPS = { 'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Χ': 'X', 'Υ': 'Y', 'Ζ': 'Z',
  'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I', 'Ј': 'J', 'Ѕ': 'S' };
const reads = name => readsAs([...String(name ?? '')].map(c => CAPS[c] ?? c).join(''));
export function impersonates(name, id, L = null) {
  const r = reads(name); if (!r) return null;
  if (COIN.has(r)) return 'copies the NOID coin';
  if (L) for (const [lid, a] of L.byId) if (lid !== id && a.name && reads(a.name) === r) return 'copies a token listed by parano1d.org';
  return null;
}
