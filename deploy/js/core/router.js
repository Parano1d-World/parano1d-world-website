export const ROUTES = ['Home', 'Wallet', 'Send', 'Receive', 'Charge', 'Gift', 'Assets', 'Activity', 'Receipts', 'Explorer', 'Contacts', 'Swap', 'NFTs', 'Collections', 'Market', 'Stores', 'Chat', 'Mining', 'Shop', 'Ecosystem', 'Settings', 'Security'];
export const LEGACY = Object.freeze({ 'Wallet Setup': 'Wallet', Trade: 'Swap', Collect: 'NFTs', Privacy: 'Security' });
export const ICONS = Object.freeze({ Home: '⌂', Wallet: '◉', Receive: '↙', Charge: '⌗', Gift: '⎔', Send: '↗', Assets: '◇', Activity: '◷', Explorer: '⬡', Contacts: '♧', Swap: '⇄', NFTs: '✧', Collections: '▦', Market: '⬚', Stores: '⌂', Receipts: '✓', Chat: '▤', Mining: '⛏', Shop: '◫', Ecosystem: '✺', Settings: '⚙', Security: '◈' });
export const WORLD_ICON = Object.freeze({ Home: 'home', Wallet: 'dome', Send: 'send', Receive: 'receive', Charge: 'receive', Gift: 'receive', Assets: 'nfts', Activity: 'receipts', Explorer: 'node', Contacts: 'squad', Swap: 'alliance', NFTs: 'nfts', Collections: 'nfts', Market: 'nfts', Stores: 'nfts', Receipts: 'receipts', Chat: 'comms', Mining: 'mining', Shop: 'nfts', Ecosystem: 'ecosystem', Settings: 'more', Security: 'privacy', Trade: 'alliance', Network: 'network', Markets: 'alliance', More: 'support', Play: 'games' });
export const BOTTOM = ['Home', 'Send', 'Receive', 'Assets'];
export const NAV = Object.freeze([
  { route: 'Home' },
  { group: 'Wallet', icon: '◉', items: ['Wallet', 'Send', 'Receive', 'Charge', 'Gift', 'Assets', 'NFTs', 'Activity', 'Receipts', 'Contacts'] },
  { route: 'Swap' },
  { route: 'Collections' },
  { route: 'Market' },
  { route: 'Stores' },
  { route: 'Explorer' },
  { route: 'Mining' },
  { route: 'Shop' },
  { route: 'Chat' },
  { route: 'Ecosystem' },
  { route: 'Settings' },
  { route: 'Security' },
]);
export const NAV_LABEL = Object.freeze({ Charge: 'Get paid', Gift: 'Gift cards', Wallet: 'Overview', Swap: 'Markets', NFTs: 'NFT gallery', Collections: 'NFT collections', Market: 'NFT marketplace', Stores: 'Stores', Receipts: 'Verify receipt' });
export const groupOf = route => NAV.find(n => n.items?.includes(route))?.group ?? null;
export const HIDDEN = ['GameConnect', 'GamePay', 'ExtensionLink', 'Checkout', 'Claim', 'Order', 'Paper'];

export function parseRoute(hash) {
  let raw;
  try { raw = decodeURIComponent(String(hash ?? '').replace(/^#/, '')); } catch { raw = ''; }
  const q = raw.indexOf('?'), query = q >= 0 ? raw.slice(q + 1) : '', path = q >= 0 ? raw.slice(0, q) : raw;
  const [head, ...rest] = path.split('/');
  let name = LEGACY[head] || head;
  if (HIDDEN.includes(name)) return { name, params: [], query: query.slice(0, name === 'Claim' ? 1200 : 600) };
  if (!ROUTES.includes(name)) return { name: 'Home', params: [] };
  if (name === 'Send' && query) return { name, params: [], query: query.slice(0, 300) };
  if (name === 'Stores') {
    const [a, b, c] = rest;
    const params = a === 's' && /^[A-Za-z0-9-]{3,32}$/.test(b || '') ? ['s', b] : a === 'l' && /^[A-Za-z0-9]{12}$/.test(b || '') ? ['l', b] : a === 'o' && /^S[A-Z0-9]{11}$/.test(b || '') ? ['o', b, ...(c === 'receipt' ? ['receipt'] : [])]
      : a === 'sell' ? ['sell', ...(['overview', 'listings', 'store', 'orders', 'promote', 'settings'].includes(b) ? [b] : [])] : ['account', 'orders', 'terms'].includes(a) ? [a] : [];
    return params.length ? { name, params } : { name, params: [], query: query.slice(0, 200) };
  }
  const params = name === 'Explorer' ? rest.filter(p => /^[A-Za-z0-9-]{1,148}$/.test(p)).slice(0, 2)
    : name === 'Receipts' && /^[a-f0-9]{64}$/.test(rest[0] || '') ? [rest[0]]
    : name === 'NFTs' && /^[a-f0-9]{64}$/.test(rest[0] || '') ? (/^\d{1,20}$/.test(rest[1] || '') ? [rest[0], rest[1]] : [rest[0]])
    : (name === 'Swap' || name === 'Collections') && /^[a-f0-9]{64}$/.test(rest[0] || '') ? [rest[0]]
    : name === 'Settings' && ['Wallet', 'Chat', 'NFTs', 'Network', 'Appearance', 'About', 'Avatar', 'AvatarEdit'].includes(rest[0]) ? [rest[0]]
    : name === 'Shop' && ['gift', 'orders', 'cart'].includes(rest[0]) ? [rest[0]]
    : name === 'Market' && rest[0] === 'mine' ? ['mine'] : name === 'Market' && rest[0] === 'c' && /^[a-f0-9]{64}$/.test(rest[1] || '') ? ['c', rest[1]]
    : name === 'Mining' && rest[0] === 'pair' && /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(rest[1] || '') ? ['pair', rest[1]] : [];
  return { name, params };
}
export function resolveRoute(hash) { return parseRoute(hash).name; }
export function hrefFor(name) { return '#' + encodeURIComponent(name); }
