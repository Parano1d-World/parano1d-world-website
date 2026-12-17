import { KEYS, load, save, loadRaw } from './store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, looksLikeSecret } from './validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const NICK_RE = /^[\p{L}\p{N} ._'-]{1,24}$/u;
export const MAX_ACCOUNTS = 8;
export const ROLES = Object.freeze(['main', 'game', 'mining', 'other']);
export const ICONS = Object.freeze([['initials', 'Name initials'], ['person', 'Person'], ['man', 'Man'], ['woman', 'Woman'], ['gpu', 'GPU / miner'], ['laptop', 'Laptop'], ['desktop', 'Desktop'], ['phone', 'Phone'], ['website', 'Website'], ['controller', 'Controller'], ['business', 'Business'], ['home', 'Home']]);
const ICON_IDS = ICONS.map(x => x[0]);
export const defaultIcon = role => role === 'mining' ? 'gpu' : role === 'game' ? 'controller' : 'initials';
const iconOf = (v, role) => ICON_IDS.includes(v) ? v : defaultIcon(role);
export const cleanNick = v => { const s = String(v ?? '').trim().replace(/\s+/g, ' '); return NICK_RE.test(s) ? s : ''; };
export const shortAddr = a => (a && a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || '');

function extras() {
  const raw = load(KEYS.accounts, []);
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.filter(x => x && typeof x === 'object' && isPublicAddress(x.address) && ROLES.includes(x.role) && x.role !== 'main' && /^[a-z0-9]{6,16}$/.test(x.id || ''))
    .map(x => ({ id: x.id, address: normalizeAddress(x.address), nickname: cleanNick(x.nickname) || (x.role === 'game' ? 'Game wallet' : x.role === 'mining' ? 'Mining wallet' : 'Wallet'), role: x.role, icon: iconOf(x.icon, x.role) }))
    .filter(x => !seen.has(x.address) && seen.add(x.address)).slice(0, MAX_ACCOUNTS - 1);
}
export function listAccounts() {
  const main = loadRaw(KEYS.address);
  const list = [];
  if (main && isPublicAddress(main)) list.push({ id: 'main', address: normalizeAddress(main), nickname: cleanNick(loadRaw(KEYS.mainNick)) || 'Main wallet', role: 'main', icon: iconOf(loadRaw(KEYS.mainIcon), 'main') });
  for (const x of extras()) if (!list.some(y => y.address === x.address)) list.push(x);
  return list;
}
export const gameAccount = () => listAccounts().find(a => a.role === 'game') || null;

export function addAccount({ nickname, address, role = 'other', icon = '' }) {
  const raw = String(address ?? '');
  if (looksLikeSecret(raw) || looksLikeSecret(nickname)) return { ok: false, secret: true, error: 'That looks like a secret key or recovery phrase. It was cleared and not saved. Never enter secrets on this site.' };
  if (!isPublicAddress(raw)) return { ok: false, error: 'Not a valid public address. Enter an o1… address.' };
  const nick = cleanNick(nickname); if (!nick) return { ok: false, error: 'Nickname: 1–24 letters, numbers, spaces, . _ \' -' };
  if (!ROLES.includes(role) || role === 'main') return { ok: false, error: 'Invalid account type.' };
  const a = normalizeAddress(raw), all = listAccounts();
  const dup = all.find(x => x.address === a); if (dup) return { ok: false, error: `Already added as “${dup.nickname}”.` };
  if (all.length >= MAX_ACCOUNTS) return { ok: false, error: `Up to ${MAX_ACCOUNTS} wallets.` };
  if (role === 'game' && all.some(x => x.role === 'game')) return { ok: false, error: 'You already have a Game wallet. Remove it first to replace it.' };
  const acct = { id: Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 10), address: a, nickname: nick, role, icon: iconOf(icon, role) };
  save(KEYS.accounts, [...extras(), acct]);
  return { ok: true, account: acct };
}
export function removeAccount(id) { save(KEYS.accounts, extras().filter(x => x.id !== id)); }
export function setMainNickname(n) { const c = cleanNick(n); if (c) save(KEYS.mainNick, c); return Boolean(c); }

export function renameAccount(address, nickname) {
  const nick = cleanNick(nickname); if (!nick) return false;
  const main = loadRaw(KEYS.address); if (main && normalizeAddress(main) === address) return setMainNickname(nick);
  const list = extras(); const x = list.find(a => a.address === address); if (!x) return false; x.nickname = nick; save(KEYS.accounts, list); return true;
}
export function setAccountIcon(address, icon) {
  if (!ICON_IDS.includes(icon)) return false;
  const main = loadRaw(KEYS.address); if (main && normalizeAddress(main) === address) { save(KEYS.mainIcon, icon); return true; }
  const list = extras(); const x = list.find(a => a.address === address); if (!x) return false; x.icon = icon; save(KEYS.accounts, list); return true;
}
export function moveAccount(id, dir) { const list = extras(), i = list.findIndex(x => x.id === id), j = i + (dir < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; save(KEYS.accounts, list); }
export function reorderAccounts(ids) {
  const list = extras(), byId = new Map(list.map(x => [x.id, x])), out = [];
  for (const id of Array.isArray(ids) ? ids : []) { const x = byId.get(id); if (x) { out.push(x); byId.delete(id); } }
  save(KEYS.accounts, [...out, ...byId.values()]);
}
