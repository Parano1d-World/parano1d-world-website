export const PROTOCOL_VERSION = '1';
export const STATE_RE = /^[A-Za-z0-9_-]{22,64}$/;
export const ORDER_RE = /^[A-Za-z0-9_-]{16,64}$/;
export const PLAYER_RE = /^[\p{L}\p{N} ._'-]{1,24}$/u;

export function gameOriginFor(loc) {
  const host = String(loc?.hostname || '').toLowerCase();
  if (loc?.protocol === 'https:' && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) && !/\.(pages|workers)\.dev$/.test(host) && !host.startsWith('play.'))
    return 'https://play.' + host.replace(/^www\./, '');
  if (loc?.protocol === 'http:' && host === '127.0.0.1' && /^\d{2,5}$/.test(String(loc.port))) return `http://127.0.0.1:${Number(loc.port) + 1}`;
  return null;
}
export const GAME_HOME = 'https://play.parano1dworld.com';
export const playUrl = (loc = location) => { const o = gameOriginFor(loc); return o && o.startsWith('https://') ? o : GAME_HOME; };
export function parseRequest(query) {
  let p; try { p = new URLSearchParams(String(query || '')); } catch { return { error: 'Invalid request' }; }
  if (p.get('v') !== PROTOCOL_VERSION) return { error: 'This game link uses a protocol version this wallet does not support. Update the game or reload the wallet.' };
  const state = p.get('state') || '';
  if (!STATE_RE.test(state)) return { error: 'The game request is missing its security code. Start again from the game.' };
  const player = (p.get('player') || '').trim(); const order = p.get('order') || '';
  return { state, player: PLAYER_RE.test(player) ? player : '', order: ORDER_RE.test(order) ? order : '' };
}
export function returnUrl(gameOrigin, fields) {
  const q = new URLSearchParams({ v: PROTOCOL_VERSION });
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  return `${gameOrigin}/#p1w-link?${q}`;
}
