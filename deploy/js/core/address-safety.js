import { esc } from './dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { load, KEYS } from './store.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { listAccounts } from './accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from './vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const HEAD = 7, TAIL = 5;
export function lookalike(recipient, known) {
  const r = String(recipient || '').toLowerCase(); if (r.length <= 16) return null;
  return known.map(k => String(k || '').toLowerCase()).find(k => k !== r && k.length === r.length && k.slice(0, HEAD) === r.slice(0, HEAD) && k.slice(-TAIL) === r.slice(-TAIL)) || null;
}
export async function knownAddresses() {
  const out = new Set();
  try { (await V.wallets()).forEach(w => (w.addresses || []).forEach(a => a?.address && out.add(a.address))); } catch {}
  try { listAccounts().forEach(a => a.address && out.add(a.address)); } catch {}
  try { (load(KEYS.contacts, []) || []).forEach(c => { if (typeof c?.address === 'string') out.add(c.address); (Array.isArray(c?.extra) ? c.extra : []).forEach(x => typeof x?.address === 'string' && out.add(x.address)); }); } catch {}
  return [...out];
}
const confirmed = new Set();
export const confirmLookalike = addr => confirmed.add(String(addr).toLowerCase());
export const isConfirmed = addr => confirmed.has(String(addr).toLowerCase());
export async function check(recipient) { return isConfirmed(recipient) ? null : lookalike(recipient, await knownAddresses()); }

export function highlight(address) {
  const a = String(address || ''); if (a.length <= HEAD + TAIL) return `<span class="addr-hl mono"><b>${esc(a)}</b></span>`;
  return `<span class="addr-hl mono" aria-label="Address starting ${esc(a.slice(0, HEAD))}, ending ${esc(a.slice(-TAIL))}"><b>${esc(a.slice(0, HEAD))}</b><span>${esc(a.slice(HEAD, -TAIL))}</span><b>${esc(a.slice(-TAIL))}</b></span>`;
}
