const ORIGIN = 'https://parano1d-scan.com';
const PREFIX = '/api';
const SCHEMA = 'parano1d-world.read.v1';
const PUBLIC_CACHE_SECONDS = 15;
const ADDRESS_RE = /^o1[a-z0-9]{20,140}$/;
const TXID_RE = /^[a-f0-9]{64}$/;

export const CAPABILITY_SUMMARY = Object.freeze({
  watchAddress: true, receiveQr: true, explorerRead: true, nodeExplorer: true,
  walletCreate: true, walletRestore: true, signAndSend: true, swapExecute: false, crossChainSwap: false,
  chatSend: true, nftOwnership: true, nftTrade: false, miningRemote: true, miningTelemetry: true, gameLink: true,
});

export const CHANNEL = 'production';

export const PAGE_CSP = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'", "img-src 'self'", "font-src 'self'",
  "connect-src 'self' https://raw.githubusercontent.com", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  "frame-src 'self'", "worker-src 'self'", "manifest-src 'self'", "media-src 'none'",
  "require-trusted-types-for 'script'", "trusted-types parano1d-html parano1d-engine", 'upgrade-insecure-requests',
].join('; ');
export const SECURITY_TXT = ['Contact: mailto:support@koajent.com', 'Expires: 2027-12-07T00:00:00.000Z', 'Preferred-Languages: en', 'Canonical: https://parano1dworld.com/.well-known/security.txt',
  'Policy: https://github.com/Parano1d-World/parano1d-world-website/blob/main/SECURITY.md', 'Acknowledgments: https://github.com/Parano1d-World/parano1d-world-website/blob/main/SECURITY.md#thank-you', ''].join('\n');
export const SECURITY_HEADERS = Object.freeze({
  'content-security-policy': PAGE_CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'cross-origin-embedder-policy': 'require-corp',
  'permissions-policy': 'accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), hid=(), magnetometer=(), microphone=(), midi=(), payment=(), publickey-credentials-get=(self), publickey-credentials-create=(self), serial=(), usb=()',
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  ...(CHANNEL === 'testing' ? { 'x-robots-tag': 'noindex, nofollow, noarchive' } : {}),
});
const API_CSP = "default-src 'none'; frame-ancestors 'none'";
export function withSecurityHeaders(response, pathname = '/') {
  const r = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) r.headers.set(k, v);
  if (pathname === '/' || pathname.endsWith('.html') || pathname.startsWith('/js/') || pathname.endsWith('.css')) r.headers.set('cache-control', 'no-cache');
  if (pathname === '/connect.html' || pathname === '/connect') {
    r.headers.set('cross-origin-opener-policy', 'unsafe-none');
    r.headers.set('content-security-policy', PAGE_CSP.replace("frame-ancestors 'none'", 'frame-ancestors *'));
    r.headers.delete('x-frame-options'); r.headers.set('cross-origin-resource-policy', 'cross-origin');
  }
  if (pathname.startsWith('/film/')) {
    r.headers.set('content-security-policy', PAGE_CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'").replace("media-src 'none'", "media-src 'self'"));
    r.headers.set('x-frame-options', 'SAMEORIGIN');
  }
  if (pathname.startsWith('/sdk/')) { r.headers.set('cross-origin-resource-policy', 'cross-origin'); r.headers.set('cache-control', 'public, max-age=300, must-revalidate'); }
  r.headers.delete('server'); r.headers.delete('x-powered-by');
  return r;
}
function json(payload, status = 200, cacheSeconds = 0) {
  const headers = { ...SECURITY_HEADERS, 'content-security-policy': API_CSP, 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheSeconds ? `public, max-age=${cacheSeconds}` : 'no-store' };
  return new Response(JSON.stringify({ schema: SCHEMA, ...payload }), { status, headers });
}

const isUint = v => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) || (typeof v === 'string' && /^(0|[1-9]\d{0,24})$/.test(v));
const unwrap = d => (d && typeof d === 'object' && d.data && typeof d.data === 'object') ? d.data : d;
const HEIGHT_KEYS = ['height', 'block_height', 'blockHeight', 'tip_height'];
const BAL_KEYS = ['balance_micronoid', 'confirmed_balance_micronoid', 'balance_micro', 'balance_micro_noid', 'balance_microNoid', 'total_micronoid', 'confirmed_micronoid'];
const LIST_KEYS = ['transactions', 'recent_transactions', 'activity', 'txs', 'history'];
function pickHeight(o) { for (const x of [o, o?.stats, o?.transaction, o?.block]) { if (!x || typeof x !== 'object') continue; for (const k of HEIGHT_KEYS) if (isUint(x[k])) return Number(x[k]); } return null; }
export function project(kind, raw) {
  const d = unwrap(raw);
  if (kind === 'network' || kind === 'transaction') return { height: pickHeight(d) };
  if (kind === 'upstream-health') return { reachable: true };
  if (kind === 'address') {
    let balance = null, field = null, txs = null;
    outer: for (const o of [d, d?.balance, d?.address, d?.summary, d?.wallet]) { if (!o || typeof o !== 'object') continue; for (const k of BAL_KEYS) if (isUint(o[k])) { balance = String(o[k]); field = k; break outer; } }
    outerList: for (const o of [d, d?.data]) { if (!o || typeof o !== 'object') continue; for (const k of LIST_KEYS) if (Array.isArray(o[k])) { txs = o[k].slice(0, 100).map(t => { const id = String(t?.txid ?? t?.tx_hash ?? t?.hash ?? ''); const h = t?.height ?? t?.block_height; return { txid: /^[a-f0-9]{64}$/.test(id) ? id : null, height: isUint(h) ? Number(h) : null }; }); break outerList; } }
    const out = { balance_micronoid: balance, balanceField: field };
    if (txs) out.transactions = txs;
    return out;
  }
  return {};
}

export function resolveApiPath(pathname, searchParams) {
  if (pathname === '/api/health') return { local: 'health' };
  if (pathname === '/api/capabilities') return { local: 'capabilities' };
  if (pathname === '/api/network') return { path: '/api/stats', personal: false, kind: 'network' };
  if (pathname === '/api/upstream-health') return { path: '/api/health', personal: false, kind: 'upstream-health' };
  if (pathname === '/api/address' || pathname === '/api/activity') {
    const address = searchParams.get('address') || '';
    if (!ADDRESS_RE.test(address) || address.length > 148) return { error: 'Invalid public address (expected lower-case o1…)' };
    return { path: '/api/address/' + encodeURIComponent(address), personal: true, kind: 'address', activity: pathname === '/api/activity' };
  }
  if (pathname === '/api/transaction') {
    const txid = searchParams.get('id') || '';
    if (!TXID_RE.test(txid)) return { error: 'Invalid transaction identifier' };
    return { path: '/api/tx/' + txid, personal: false, kind: 'transaction' };
  }
  return null;
}

export const ECOSYSTEM_URL = 'https://parano1d.org/ecosystem.json';
export function siteOrigin(text) {
  if (typeof text !== 'string' || text.length > 2048) return null;
  let u; try { u = new URL(text); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname || u.username || u.password || (u.port && u.port !== '443')) return null;
  return 'https://' + u.hostname.toLowerCase();
}
export function parseEcosystem(doc) {
  if (!doc || typeof doc !== 'object' || doc.version !== 1 || !Array.isArray(doc.categories) || !Array.isArray(doc.projects) || doc.categories.length > 30 || doc.projects.length > 300) throw new Error('The ecosystem directory format is unavailable.');
  const str = (v, max, min = 1) => typeof v === 'string' && v.length >= min && v.length <= max;
  const categories = doc.categories.filter(c => c && str(c.id, 40) && str(c.label, 100)).map(c => ({ id: c.id, label: c.label }));
  const known = new Set(categories.map(c => c.id)), ids = new Set(), urls = new Set();
  const sites = [];
  for (const p of doc.projects) {
    if (!p || !str(p.id, 100) || !str(p.name, 120) || !known.has(p.category) || !siteOrigin(p.url)) continue;
    const url = new URL(p.url).href; if (ids.has(p.id) || urls.has(url)) continue; ids.add(p.id); urls.add(url);
    sites.push({ id: p.id, name: p.name, url, host: new URL(url).hostname, category: p.category, summary: typeof p.description === 'string' ? p.description.slice(0, 300) : '' });
  }
  if (!categories.length || !sites.length) throw new Error('The ecosystem directory is empty.');
  const assets = [], seen = new Set();
  for (const a of Array.isArray(doc.assets) ? doc.assets.slice(0, 500) : []) {
    if (!a || !/^[0-9a-f]{64}$/.test(a.id || '') || !['token', 'nft'].includes(a.kind) || seen.has(a.id)) continue; seen.add(a.id);
    assets.push({ id: a.id, kind: a.kind, name: str(a.name, 80) ? a.name : '', issuer: typeof a.issuer === 'string' && /^[0-9a-f]{40,132}$/.test(a.issuer) ? a.issuer : null });
  }
  return { categories: categories.filter(c => sites.some(x => x.category === c.id)), sites, assets };
}
async function ecosystemApi(remoteFetch, cache) {
  const key = cache ? new Request(ECOSYSTEM_URL, { method: 'GET' }) : null;
  if (key) { const hit = await cache.match(key); if (hit) return hit; }
  try {
    const r = await remoteFetch(ECOSYSTEM_URL, { method: 'GET', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000), redirect: 'manual' });
    if (!r.ok) return json({ ok: false, error: 'Official directory could not be reached.' }, 502);
    const text = await r.text(); if (text.length > 512_000) return json({ ok: false, error: 'Ecosystem directory exceeds size limit.' }, 502);
    const parsed = parseEcosystem(JSON.parse(text));
    const res = json({ ok: true, source: 'parano1d.org/ecosystem.json', fetchedAt: new Date().toISOString(), ...parsed }, 200, 3600);
    if (key) await cache.put(key, res.clone());
    return res;
  } catch (e) { return json({ ok: false, error: /directory/.test(e?.message || '') ? e.message : 'Official directory could not be reached.' }, 502); }
}

export const CHAT_RELAY = 'https://chat.parano1d.org';
async function chatApi(u, remoteFetch) {
  const after = u.searchParams.get('after');
  const isTip = u.pathname === '/api/chat/tip';
  if (!isTip && !/^\d{1,15}$/.test(after || '')) return json({ ok: false, error: 'Invalid room cursor' }, 400);
  const path = isTip ? '/v1/groups' : `/v1/groups/parano1d/messages?after=${Number(after)}&limit=30`;
  try {
    const r = await remoteFetch(CHAT_RELAY + path, { method: 'GET', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000), redirect: 'manual' });
    if (!r.ok) return json({ ok: false, error: r.status === 429 ? 'The chat relay is rate-limiting requests. Wait before retrying.' : `Chat relay returned HTTP ${r.status}. Try again.` }, r.status === 429 ? 429 : 502);
    const text = await r.text(); if (text.length > 4 * 1024 * 1024) return json({ ok: false, error: 'The relay response is too large.' }, 502);
    const body = JSON.parse(text);
    if (isTip) {
      const lobby = Array.isArray(body?.groups) && body.groups.length <= 100 ? body.groups.find(g => g?.id === 'parano1d') : null;
      if (!lobby || !Number.isSafeInteger(lobby.cursor) || lobby.cursor < 0) return json({ ok: false, error: 'Community room is unavailable.' }, 502);
      return json({ ok: true, source: 'chat.parano1d.org', cursor: lobby.cursor }, 200, 5);
    }
    const msgs = body?.messages;
    if (!Array.isArray(msgs) || msgs.length > 30 || !Number.isSafeInteger(body.cursor)) return json({ ok: false, error: 'Invalid community page.' }, 502);
    const messages = msgs.map(m => ({ cursor: m?.cursor, envelope: m?.envelope && typeof m.envelope === 'object' ? m.envelope : null }));
    return json({ ok: true, source: 'chat.parano1d.org', verifiedHere: false, cursor: body.cursor, messages }, 200, 5);
  } catch { return json({ ok: false, error: 'Chat relay unavailable or timed out.' }, 503); }
}

export async function privateChatApi(request, u, remoteFetch) {
  if (request.headers.get('sec-fetch-site') && !sameSiteOrApp(request)) return json({ ok: false, error: 'Same-origin requests only' }, 403);
  const relayErr = s => json({ ok: false, error: s === 429 ? 'The chat relay is rate-limiting requests. Wait before retrying.' : s === 401 || s === 403 ? 'Relay authorization was rejected. Check this device clock.' : `Chat relay returned HTTP ${s}. Delivery is not confirmed.` }, s === 429 ? 429 : s === 401 || s === 403 ? 401 : 502);
  try {
    if (u.pathname === '/api/chat/send') {
      if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ ok: false, error: 'JSON required' }, 415);
      const text = await request.text(); if (text.length > 1024 * 1024) return json({ ok: false, error: 'Message exceeds delivery limit' }, 413);
      let env; try { env = JSON.parse(text); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
      const dst = env?.data?.destination;
      if (!(dst?.type === 'direct' || (dst?.type === 'group' && dst.room === 'parano1d')) || !/^[0-9a-f]{64}$/.test(env?.id || '') || !/^[0-9a-f]{128}$/.test(env?.signature || '')) return json({ ok: false, error: 'Only signed messages for a contact or #parano1d are carried here' }, 400);
      const r = await remoteFetch(CHAT_RELAY + '/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: text, signal: AbortSignal.timeout(15000), redirect: 'manual' });
      if (!r.ok) return relayErr(r.status);
      const b = await r.json().catch(() => null); return json({ ok: b?.accepted === true, accepted: b?.accepted === true }, b?.accepted === true ? 200 : 502);
    }
    if (u.pathname === '/api/chat/inbox') {
      if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405);
      const id = u.searchParams.get('id') || '', after = u.searchParams.get('after') || '', limit = u.searchParams.get('limit') || '30';
      const time = request.headers.get('x-paramo1d-time') || '', sig = request.headers.get('x-paramo1d-signature') || '';
      if (!/^[0-9a-f]{64}$/.test(id) || !/^\d{1,15}$/.test(after) || !/^([1-9]|[12]\d|30)$/.test(limit) || !/^\d{13}$/.test(time) || !/^[0-9a-f]{128}$/.test(sig)) return json({ ok: false, error: 'Invalid inbox request' }, 400);
      const r = await remoteFetch(`${CHAT_RELAY}/v1/inbox/${id}?after=${Number(after)}&limit=${Number(limit)}`, { method: 'GET', headers: { accept: 'application/json', 'x-paramo1d-time': time, 'x-paramo1d-signature': sig }, signal: AbortSignal.timeout(15000), redirect: 'manual' });
      if (!r.ok) return relayErr(r.status);
      const t = await r.text(); if (t.length > 4 * 1024 * 1024) return json({ ok: false, error: 'The relay response is too large. No inbox messages were skipped.' }, 502);
      const b = JSON.parse(t); if (!Array.isArray(b?.messages) || b.messages.length > Number(limit) || !Number.isSafeInteger(b.cursor)) return json({ ok: false, error: 'Invalid inbox page.' }, 502);
      return json({ ok: true, cursor: b.cursor, messages: b.messages.map(m => ({ cursor: m?.cursor, envelope: m?.envelope && typeof m.envelope === 'object' ? m.envelope : null })) }, 200);
    }
  } catch { return json({ ok: false, error: 'Chat relay unavailable or timed out. Delivery is not confirmed.' }, 503); }
  return json({ ok: false, error: 'Unknown chat endpoint' }, 404);
}

export const sameSiteOrApp = request => { const sfs = request.headers.get('sec-fetch-site'), client = request.headers.get('x-p1w-client') || '';
  if (sfs === 'same-origin') return true;
  if (client === 'parano1d-world-extension') return (sfs === null || sfs === 'none' || sfs === 'cross-site') && /^chrome-extension:\/\/[a-p]{32}$/.test(request.headers.get('origin') || '');
  return (sfs === null || sfs === 'none') && /^parano1d-(wallet-(ios|android)|world-desktop)$/.test(client); };
export const WALLET_NATIVE_ACTIONS = ['transfer_token', 'transfer_nft', 'burn_token', 'burn_nft', 'lock_token', 'trade', 'buy_nft', 'list_nft', 'cancel_listing'];
export const TRADE_ACTIONS = ['trade', 'buy_nft', 'list_nft', 'cancel_listing'];
export const COMMERCE_LIVE = false;
export const MARKET_ACTIONS = ['buy_nft', 'list_nft', 'cancel_listing'];
export const STORE_PATHS = { catalog: 'GET', mockup: 'GET', 'order-status': 'POST', quote: 'POST', 'new-order': 'POST', 'credit-balance': 'POST' };
export async function storeApi(request, u, env, remoteFetch) {
  const kind = u.pathname.slice('/api/store/'.length);
  if (!Object.hasOwn(STORE_PATHS, kind) || STORE_PATHS[kind] !== request.method) return json({ ok: false, error: 'Not found' }, 404);
  if (request.method === 'POST' ? !sameSiteOrApp(request) : request.headers.get('sec-fetch-site') === 'cross-site') return json({ ok: false, error: 'Same-origin requests only' }, 403);
  const base = typeof env.STORE_URL === 'string' && /^https:\/\/[a-z0-9.-]+$/i.test(env.STORE_URL) ? env.STORE_URL : null;
  if (!base || !env.STORE_KEY) return json({ ok: false, error: 'The shop opens soon.', closed: true }, 200);
  let body;
  if (request.method === 'POST') {
    if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ ok: false, error: 'JSON required' }, 415);
    const t = await request.text(); if (t.length > 12000) return json({ ok: false, error: 'Too large' }, 413);
    try { body = JSON.parse(t); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'Invalid request' }, 400);
  }
  const target = new URL(`/v1/${kind === 'new-order' ? 'order' : kind}`, base);
  if (kind === 'mockup') {
    const id = u.searchParams.get('id') || ''; if (!/^[a-z0-9-]{3,40}--[a-z0-9-]{2,24}$/.test(id)) return new Response('Not found', { status: 404 }); target.searchParams.set('id', id);
    try { const r = await remoteFetch(target.toString(), { headers: { authorization: 'Bearer ' + env.STORE_KEY, 'user-agent': 'Parano1dWorld/1.0' }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
      const type = r.headers.get('content-type') || '', b = new Uint8Array(await r.arrayBuffer());
      const ok = r.ok && b.length < 4_000_000 && ((type === 'image/jpeg' && b[0] === 0xff && b[1] === 0xd8) || (type === 'image/png' && b[0] === 0x89 && b[1] === 0x50));
      return ok ? new Response(b, { status: 200, headers: { 'content-type': type, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } }) : new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=300' } });
    } catch { return new Response('Not found', { status: 404 }); } }
  if (kind === 'order-status' && !(/^P1W-[0-9A-F]{10}$/.test(String(body.id || '')) && /^[a-f0-9]{48}$/.test(String(body.token || '')))) return json({ ok: false, error: 'Order not found. Check the order link.' }, 404);
  try {
    const r = await remoteFetch(target.toString(), { method: request.method, headers: { authorization: 'Bearer ' + env.STORE_KEY, 'content-type': 'application/json', 'user-agent': 'Parano1dWorld/1.0' }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual', signal: AbortSignal.timeout(30000) });
    const t = await r.text(); if (t.length > 300_000) return json({ ok: false, error: 'Shop response too large' }, 502);
    let out; try { out = JSON.parse(t); } catch { return json({ ok: false, error: 'The shop is restarting. Try again in a minute.' }, 503); }
    return json(out, r.status >= 500 ? 503 : r.status);
  } catch { return json({ ok: false, error: 'The shop is restarting. Try again in a minute. Nothing was charged.' }, 503); }
}
export const COUNT_NAMES = /^(dl-(win|mac|mac-arm|mac-intel|linux|ext|rigkit)|wallet-user|miner-(win|mac|linux)-(cpu|gpu))$/;
export async function countApi(request, env, remoteFetch) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  const t = await request.text(); if (t.length > 200) return json({ ok: false, error: 'Too large' }, 413);
  let name = ''; try { name = String(JSON.parse(t).name || ''); } catch {}
  if (!COUNT_NAMES.test(name)) return json({ ok: false, error: 'Unknown count' }, 400);
  const gw = typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
  if (!gw || !env.GATEWAY_KEY) return json({ ok: true, counted: false });
  try { await remoteFetch(`${gw}/v1/count`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ name }), redirect: 'manual', signal: AbortSignal.timeout(5000) }); } catch {}
  return json({ ok: true });
}
export async function walletApi(request, u, env, remoteFetch) {
  const kind = u.pathname.split('/').pop();
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  if (!sameSiteOrApp(request)) return json({ ok: false, error: 'Same-origin requests only' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ ok: false, error: 'JSON required' }, 415);
  const text = await request.text(); if (text.length > (kind === 'submit' ? 4_200_000 : 8192)) return json({ ok: false, error: 'Too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || 'master_hex' in body || 'seed_hex' in body) return json({ ok: false, error: 'Invalid request' }, 400);
  delete body.via;
  if (kind === 'native' && TRADE_ACTIONS.includes(body.request?.action)) { const off = await tradeOff(request, env); if (off) return json({ ok: false, tradeOff: true, error: off }, 451); }
  if (kind === 'native' && TRADE_ACTIONS.includes(body.request?.action)) {
    const client = request.headers.get('x-p1w-client');
    if (!['parano1d-world-extension', 'parano1d-world-desktop'].includes(client) && !(client === 'parano1d-world-web-market' && MARKET_ACTIONS.includes(body.request?.action))) return json({ ok: false, error: 'Trading is not offered on this website' }, 400);
    body.via = 'extension';
  }
  const gw = typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
  const viaPublic = async () => { if (request.headers.get('x-p1w-paranoid') === 'on') return null; try { const r = await publicWallet(kind, body, remoteFetch); return json(r.body, r.status); } catch (e) { return json({ ok: false, error: 'Our node and the public backup node are both unreachable right now. Nothing was sent.' }, 503); } };
  if (!gw || !env.GATEWAY_KEY) return (await viaPublic()) || json({ ok: false, error: 'Our node is not connected right now, so payments cannot be prepared.' }, 503);
  const both = kind === 'submit' && request.headers.get('x-p1w-paranoid') !== 'on';
  const pub = both ? publicWallet('submit', body, remoteFetch).then(r => r.status === 200 && r.body?.ok ? r.body : null, () => null) : null;
  const pubWithin = ms => pub ? Promise.race([pub, new Promise(res => setTimeout(() => res(undefined), ms))]) : Promise.resolve(null);
  const orPublic = async fallback => { if (pub) { const p = await pub; if (p) return json({ ...p, backup: 'public-node' }, 200); } return fallback(); };
  try {
    const r = await remoteFetch(`${gw}/v1/wallet/${kind}`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'content-type': 'application/json', 'user-agent': 'Parano1dWorld-Site/2.5.3' }, body: JSON.stringify(body), signal: AbortSignal.timeout(kind === 'submit' ? 30000 : 25000), redirect: 'manual' });
    const t = await r.text(); if (t.length > 6_000_000) return json({ ok: false, error: 'Node response too large' }, 502);
    let out; try { out = JSON.parse(t); } catch { return json({ ok: false, error: 'Invalid node response' }, 502); }
    if (!both && r.status >= 502 && (kind !== 'submit' || /fetch failed|ECONNREFUSED|ECONNRESET|timed? ?out|aborted|unreachable/i.test(String(out?.error || '')))) { const fb = await viaPublic(); if (fb) return fb; }
    if (both) {
      if (out?.ok) { const p = await pubWithin(3000); return json({ ...out, ok: true, alsoPublic: p === undefined ? 'pending' : Boolean(p) }, 200); }
      return orPublic(() => json({ ...(out && typeof out === 'object' && !Array.isArray(out) ? out : {}), ok: false }, r.status >= 400 && r.status < 600 ? r.status : 502));
    }
    return json({ ...(out && typeof out === 'object' && !Array.isArray(out) ? out : {}), ok: Boolean(out?.ok) }, r.status >= 400 && r.status < 600 ? r.status : 200);
  } catch { if (both) return orPublic(() => json({ ok: false, error: 'Our node and the public node are both unreachable right now. Nothing was sent.' }, 503)); return (await viaPublic()) || json({ ok: false, error: 'Our node is unreachable right now. Nothing was sent.' }, 503); }
}

const EXPLORER_ROUTES = Object.freeze({
  status: {}, mempool: {}, statemap: {}, network: {},
  output: { id: /^[0-9a-f]{64}$/ },
  blocks: { before: /^\d{1,12}$/, limit: /^\d{1,2}$/ },
  txs: { before: /^\d{1,12}$/, limit: /^\d{1,2}$/ },
  block: { id: /^(\d{1,12}|[a-f0-9]{64})$/ },
  tx: { id: /^[a-f0-9]{64}$/ },
  address: { id: /^o1[a-z0-9]{20,140}$/, page: /^\d{1,5}$/ },
  holdings: { id: /^o1[a-z0-9]{20,140}$/ },
  balancehistory: { id: /^o1[a-z0-9]{20,140}$/ },
  social: { window: /^(1d|5d|7d|14d|30d|6w|all)$/, sort: /^(posts|likes|reposts|replies|influence)$/ },
  search: { q: /^[a-z0-9]{1,148}$/ },
  charts: { blocks: /^\d{1,4}$/ },
  richlist: { limit: /^\d{1,3}$/, offset: /^\d{1,6}$/ },
  holders: {},
  staking: { id: /^o1[a-z0-9]{20,140}$/ },
  entities: {}, labels: {}, exchanges: { range: /^(24h|7d|30d|90d|all)$/ },
  entity: { id: /^[a-z0-9-]{1,48}$/ },
  markets: { q: /^[a-z0-9 ._-]{1,64}$/, stage: /^(all|curve|pool)$/, sort: /^(liquidity|change|cap|new)$/, limit: /^\d{1,3}$/ },
  market: { id: /^[a-f0-9]{64}$/, interval: /^(1m|5m|15m|1h|4h|1d|1w)$/ },
  nfts: { sort: /^(floor|listed|items|new)$/, q: /^[a-z0-9]{1,64}$/ },
  collection: { id: /^[a-f0-9]{64}$/ },
  fee: {},
  usd: { range: /^(1d|1w|1m|3m)$/ },
  noidusdt: { v: /^(summary|book|trades|candles)$/, range: /^(1d|5d|1m|3m|all)$/, period: /^(15|60|240|1440)$/ },
  quote: { id: /^[a-f0-9]{64}$/, side: /^(buy|sell)$/, amount: /^\d{1,12}(\.\d{1,6})?$/, mode: /^(in|out)$/, slippageBps: /^\d{1,4}$/ },
});
export const LONG_TEXT_MAX = 4000;
export function cleanGateway(v, depth = 0, long = null, max = 200) {
  if (depth > 6) return null;
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return v.length <= max ? v : v.slice(0, max);
  if (Array.isArray(v)) return v.slice(0, 4096).map(x => cleanGateway(x, depth + 1, long));
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v).slice(0, 60)) if (/^[A-Za-z][A-Za-z0-9]{0,39}$/.test(k)) o[k] = cleanGateway(x, depth + 1, long, long?.has(k) && typeof x === 'string' ? LONG_TEXT_MAX : 200); return o; }
  return null;
}
export const PRICE_FRESH_MS = 30 * 60_000;
const DEC = /^\d{1,12}(\.\d{1,8})?$/, ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/, PNAME = /^[A-Za-z][A-Za-z0-9 +.-]{0,39}$/;
export function cleanPrice(p, now = Date.now()) {
  if (!p || typeof p !== 'object' || !DEC.test(p.usd) || Number(p.usd) <= 0 || !ISO.test(p.updated) || !PNAME.test(p.source || '')) return null;
  const t = Date.parse(p.updated); if (!(t <= now + 60_000 && now - t <= PRICE_FRESH_MS)) return null;
  const sources = (Array.isArray(p.sources) ? p.sources : []).slice(0, 6).filter(x => x && PNAME.test(x.name || '') && /^[A-Z0-9]{2,10}\/[A-Z0-9]{2,10}$/.test(x.pair || '') && DEC.test(x.price || '') && (x.volume_24h_usd === null || DEC.test(x.volume_24h_usd || '')) && ISO.test(x.updated || ''))
    .map(x => ({ name: x.name, pair: x.pair, price: x.price, volume_24h_usd: x.volume_24h_usd, updated: x.updated }));
  void sources; const out = { usd: p.usd, updated: p.updated, source: 'Parano1d World', sources: [] };
  if (DEC.test(p.volume_24h_usd || '')) out.volume_24h_usd = p.volume_24h_usd;
  if (/^-?\d{1,4}(\.\d{1,2})?$/.test(p.change_24h_pct || '')) out.change_24h_pct = p.change_24h_pct;
  return out;
}
const PRICE_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'cross-origin-resource-policy': 'cross-origin', 'x-content-type-options': 'nosniff', 'content-security-policy': API_CSP, 'referrer-policy': 'no-referrer' };
const priceResponse = (body, status) => new Response(JSON.stringify(body), { status, headers: { ...PRICE_HEADERS, 'cache-control': status === 200 ? 'public, max-age=20' : 'no-store' } });
export async function priceApi(request, env, remoteFetch, now = Date.now()) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...PRICE_HEADERS, 'access-control-max-age': '86400' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405, headers: { ...PRICE_HEADERS, allow: 'GET', 'cache-control': 'no-store' } });
  const gw = gatewayUrl(env);
  if (!gw || !env.GATEWAY_KEY) return priceResponse({ error: 'stale' }, 503);
  try {
    const r = await remoteFetch(`${gw}/v1/price`, { method: 'GET', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'user-agent': 'Parano1dWorld-Site/2.5.2', accept: 'application/json' }, signal: AbortSignal.timeout(4000), redirect: 'manual' });
    const text = await r.text(); if (!r.ok || text.length > 8192) return priceResponse({ error: 'stale' }, 503);
    const p = cleanPrice(JSON.parse(text)?.price, now);
    if (!p) return priceResponse({ error: 'stale' }, 503);
    const out = JSON.stringify(p); return out.length < 4096 ? priceResponse(p, 200) : priceResponse({ error: 'stale' }, 503);
  } catch { return priceResponse({ error: 'stale' }, 503); }
}
const BACKUP_PRICE = [
  { name: 'CoinPaprika', url: 'https://api.coinpaprika.com/v1/tickers/noid-parano1d', read: j => ({ usd: j?.quotes?.USD?.price, at: Date.parse(j?.last_updated), vol: j?.quotes?.USD?.volume_24h, chg: j?.quotes?.USD?.percent_change_24h }) },
  { name: 'NOID Scan', url: 'https://parano1d-scan.com/api/stats', read: j => ({ usd: j?.price?.usd, at: Date.parse(j?.price?.updated), needsTime: true }) },
];
export async function backupPriceApi(request, remoteFetch, now = Date.now()) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return priceResponse({ error: 'method not allowed' }, 405);
  for (const s of BACKUP_PRICE) {
    try {
      const r = await remoteFetch(s.url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000), redirect: 'manual' });
      if (!r.ok) continue; const text = await r.text(); if (text.length > 256_000) continue;
      const { usd, at, needsTime, vol, chg } = s.read(JSON.parse(text)), x = Number(usd); if (!(x > 0) || !Number.isFinite(x) || (needsTime && !Number.isFinite(at))) continue;
      const t = Number.isFinite(at) ? at : now; if (t > now + 60_000 || now - t > PRICE_FRESH_MS) continue;
      const v = x.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
      const out = { usd: v, updated: new Date(Math.floor(t / 1000) * 1000).toISOString().replace('.000Z', 'Z'), source: 'Parano1d World backup', sources: [] };
      if (Number.isFinite(vol) && vol >= 0 && vol < 1e12) out.volume_24h_usd = String(Math.round(vol));
      if (Number.isFinite(chg) && Math.abs(chg) < 10000) out.change_24h_pct = (Math.round(chg * 100) / 100).toFixed(2);
      return priceResponse(out, 200);
    } catch {}
  }
  return priceResponse({ error: 'stale' }, 503);
}
const gatewayUrl = env => typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
const EDGE_TTL = Object.freeze({ social: 60, market: 2, noidusdt: 3, usd: 15, charts: 30, richlist: 30, holders: 30, staking: 15, entities: 20, exchanges: 30, labels: 60, markets: 15, fee: 30, nfts: 30, collection: 30, network: 20 });
let gatewayDownUntil = 0; const downByName = new Map(), CORE_READS = new Set(['status', 'network', 'blocks']);
export const resetGatewayBreaker = () => { gatewayDownUntil = 0; downByName.clear(); nodeCheck = { at: 0, rig: null, second: null }; };
const SAVED_NAMES = new Set(['status', 'network', 'blocks', 'txs', 'address', 'tx', 'holdings', 'charts', 'richlist', 'holders', 'entities', 'labels', 'exchanges', 'entity', 'mempool', 'statemap', 'markets', 'nfts', 'collection', 'block']);
export const BUNDLES = Object.freeze({
  fast: { ttl: 8, paths: ['usd?range=1d', 'markets?limit=500&sort=liquidity', 'network', 'status', 'blocks?limit=24', 'mempool', 'txs?limit=10', 'markets?limit=8&sort=liquidity', 'blocks?limit=30', 'txs?limit=25'] },
  slow: { ttl: 40, paths: ['charts?blocks=240', 'statemap', 'richlist?limit=15', 'richlist?limit=100&offset=0', 'entities', 'labels', 'holders', 'staking', 'exchanges?range=7d', 'exchanges?range=30d', 'markets?limit=500&sort=liquidity&stage=all', 'nfts?sort=floor'] },
});
async function explorerBundle(u, env, remoteFetch) {
  const set = u.searchParams.get('set') || '', spec = Object.hasOwn(BUNDLES, set) ? BUNDLES[set] : null;
  if (!spec) return json({ ok: false, error: 'Unknown bundle' }, 400);
  const store = typeof caches !== 'undefined' ? caches.default : null, key = store ? new Request('https://edge.cache/api/explorer/bundle?set=' + set) : null;
  if (store) { try { const hit = await store.match(key); if (hit) return hit; } catch {} }
  const items = {};
  await Promise.all(spec.paths.map(async path => { try { const r = await explorerApiLive(new URL('https://x/api/explorer/' + path), env, remoteFetch); if (r.status !== 200) return; const b = await r.json(); if (b?.ok === true && b.gateway === 'online') items['/api/explorer/' + path] = b; } catch {} }));
  const n = Object.keys(items).length, res = json({ ok: n > 0, set, servedAt: new Date().toISOString(), items, ...(n ? {} : { error: 'Node gateway offline' }) }, n ? 200 : 503);
  if (n && store) { try { const c = new Response(res.clone().body, res); c.headers.set('cache-control', `public, max-age=${n === spec.paths.length ? spec.ttl : Math.ceil(spec.ttl / 4)}`); await store.put(key, c); } catch {} }
  return res;
}
async function explorerApi(u, env, remoteFetch, request = null) {
  const name0 = u.pathname.slice('/api/explorer/'.length), ttl = EDGE_TTL[name0];
  if (name0 === 'bundle') return explorerBundle(u, env, remoteFetch);
  const store = typeof caches !== 'undefined' ? caches.default : null;
  const edge = ttl && store ? store : null, key = edge ? new Request('https://edge.cache' + u.pathname + u.search) : null;
  const savedKey = store && SAVED_NAMES.has(name0) ? new Request('https://edge.saved' + u.pathname + u.search) : null;
  if (edge) { try { const hit = await edge.match(key); if (hit) return hit; } catch {} }
  const paranoidOn = request && request.headers.get('x-p1w-paranoid') === 'on';
  const core = CORE_READS.has(name0), lookup = u.searchParams.has('id'), downNow = Date.now() < gatewayDownUntil || (!lookup && Date.now() < (downByName.get(name0) || 0));
  let res = downNow && !paranoidOn ? json({ ok: false, error: 'Node gateway offline; showing explorer data where available', gateway: 'offline' }, 503) : await explorerApiLive(u, env, remoteFetch);
  if (res.headers.get('x-p1w-gw') === 'offline') { if (core) gatewayDownUntil = Date.now() + 20_000; else if (!lookup) downByName.set(name0, Date.now() + 20_000); }
  else if (res.status === 200) { if (core) gatewayDownUntil = 0; downByName.delete(name0); }
  if (res.status >= 500 && !paranoidOn) {
    const fb = await publicExplorer(u, remoteFetch).catch(() => null); if (fb) return fb;
    if (savedKey) { try { const old = await store.match(savedKey); if (old) { const body = await old.json(); const at = Date.parse(body.servedAt || old.headers.get('date') || ''); return json({ ...body, ok: true, gateway: 'offline', backup: 'saved-copy', stale: true, ageSec: Number.isFinite(at) ? Math.max(0, Math.round((Date.now() - at) / 1000)) : null, savedAt: body.servedAt || null, note: 'Our node is restarting: this is the last answer it gave.' }, 200); } } catch {} }
  }
  if (res.status === 200) {
    if (edge) { try { const c = new Response(res.clone().body, res); c.headers.set('cache-control', `public, max-age=${ttl}`); await edge.put(key, c); } catch {} }
    if (savedKey) { try { const c = new Response(res.clone().body, res); c.headers.set('cache-control', 'public, max-age=86400'); await store.put(savedKey, c); } catch {} }
  }
  return res;
}
export const PUBLIC_NODE = 'https://chat.parano1d.org/chain';
const PUBLIC_METHODS = new Set(['getSlotsByOwner', 'getTx', 'getMempoolEntry', 'submitTxIntent']);
export async function publicRpc(remoteFetch, method, params = [], { timeoutMs = 8000, maxBytes = 2_000_000 } = {}) {
  if (!PUBLIC_METHODS.has(method)) throw new Error('not sent to the public node: ' + method);
  const r = await remoteFetch(PUBLIC_NODE, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'Parano1dWorld-Site/2.5.3' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'paranoid_' + method, params }), signal: AbortSignal.timeout(timeoutMs), redirect: 'manual' });
  if (!r.ok) throw new Error('public node HTTP ' + r.status);
  const t = await r.text(); if (t.length > maxBytes) throw new Error('public node answer too large');
  const j = JSON.parse(t); if (j.error) throw new Error(String(j.error.message || 'public node error').slice(0, 160));
  return j.result;
}
const pn = v => (Number.isSafeInteger(v) ? v : (typeof v === 'string' && /^\d{1,15}$/.test(v) ? Number(v) : null));
const PUBLIC_NOTE = 'Our node is offline right now, so this comes from the official public Parano1d node (backup).';
const scanGet = async (remoteFetch, path) => { const r = await remoteFetch(ORIGIN + path, { method: 'GET', headers: { accept: 'application/json', 'user-agent': 'Parano1dWorldReadOnly/1.8' }, signal: AbortSignal.timeout(6000), redirect: 'manual' });
  if (!r.ok) throw new Error('NOID Scan HTTP ' + r.status); const t = await r.text(); if (t.length > 2_000_000) throw new Error('too large'); return JSON.parse(t); };
const str = v => (typeof v === 'string' && /^\d{1,30}$/.test(v)) ? v : Number.isSafeInteger(v) && v >= 0 ? String(v) : null;
export async function publicExplorer(u, remoteFetch) {
  const name = u.pathname.slice('/api/explorer/'.length), q = (k) => (u.searchParams.get(k) || '').toLowerCase();
  const safe = async (m, p = []) => { try { return await publicRpc(remoteFetch, m, p); } catch { return null; } };
  const scan = async path => { try { return await scanGet(remoteFetch, path); } catch { return null; } };
  const at = new Date().toISOString();
  const base = { ok: true, gateway: 'offline', note: PUBLIC_NOTE, servedAt: at };
  const SCAN = { ...base, source: 'NOID Scan (backup)', backup: 'noid-scan', provenance: 'explorer-indexed' };
  const PUB = { ...base, source: 'Parano1d public node (backup)', backup: 'public-node' };
  if (name === 'status') {
    const st = await scan('/api/stats'); const c = st?.chain; if (!c || !pn(c.height)) return null;
    return json(cleanGateway({ ...SCAN, nodeOnline: false, route: 'parano1d-scan.com',
      chain: { height: pn(c.height), bestHash: c.best_hash, target: c.difficulty_target, activeSlots: pn(c.active_slot_count), logSlots: pn(c.log_slots), circulatingMicro: str(c.circulating_supply_micronoid) },
      node: st.node && { synced: !!st.node.synced, stage: st.node.sync_stage, backend: st.node.backend }, peers: pn(st.peers),
      mempool: { size: null, capacity: null, feeFloorMicro: pn(st.economics?.fee_floor) },
      mining: st.mining && { difficultyBits: pn(st.mining.difficulty_bits), rewardMicro: pn(st.mining.block_reward_micronoid) },
      state: st.state && { capacity: pn(st.state.capacity), active: pn(st.state.active_slots), fillPct: Number(st.state.fill_pct), bytes: pn(st.state.state_bytes) } }), 200);
  }
  if (name === 'network') {
    const [st, mi] = await Promise.all([scan('/api/stats'), scan('/api/miners')]); const n = st?.network; if (!n) return null;
    return json(cleanGateway({ ...SCAN, tip: pn(st.chain?.height), hashrate: { estimateHs: Number(n.hashrate) || null, method: 'NOID Scan estimate', provenance: 'explorer-indexed' },
      avgBlockSeconds: Number(n.avg_block_time) || null, circulatingMicro: str(st.chain?.circulating_supply_micronoid), rewardMicro: pn(st.mining?.block_reward_micronoid), difficultyBits: pn(st.mining?.difficulty_bits),
      feeFloorMicro: pn(st.economics?.fee_floor), last24h: { blocks: pn(n.blocks_24h), transactions: pn(st.txs_24h?.n), feesMicro: null, complete: false },
      miners: Array.isArray(mi?.miners) ? { window: '24h', miners: mi.miners.slice(0, 20).map(m => ({ address: m.miner, blocks: pn(m.blocks), share: Number(m.share), lastHeight: pn(m.last) })) } : null,
      consensus: null, reorgs: null }), 200);
  }
  if (name === 'blocks') {
    const lim = Math.min(30, Math.max(1, +q('limit') || 20)), before = q('before');
    const r = await scan(`/api/blocks?limit=${lim}${/^\d+$/.test(before) ? '&before=' + before : ''}`); if (!Array.isArray(r?.blocks)) return null; const tip = pn(r.tip);
    return json(cleanGateway({ ...SCAN, tip, blocks: r.blocks.slice(0, lim).map(b => { const h = pn(b.height), conf = tip !== null && h !== null ? tip - h + 1 : null;
      return { height: h, hash: b.hash, prevHash: b.prev_hash, timestamp: pn(b.timestamp), miner: b.miner, target: b.difficulty_target, stateRoot: b.state_root, txRoot: b.tx_root, activeSlots: pn(b.active_slot_count), logSlots: pn(b.log_slots),
        txCount: pn(b.txs), rewardMicro: pn(Number(b.reward_micronoid)), feesMicro: str(b.total_fees_micronoid), confirmations: conf, finality: conf === null ? 'unknown' : conf >= 18 ? 'final' : 'confirming',
        headerProvenance: 'explorer-indexed', bodyProvenance: 'explorer-indexed', bodySource: 'NOID Scan' }; }) }), 200);
  }
  if (name === 'txs') {
    const r = await scan('/api/txs'); if (!Array.isArray(r?.transactions)) return null; const tip = pn(r.tip_height);
    return json(cleanGateway({ ...SCAN, tip, txs: r.transactions.slice(0, Math.min(30, +q('limit') || 25)).map(t => { const h = pn(t.height), conf = tip !== null && h !== null ? tip - h + 1 : null;
      return { txid: t.txid, height: h, position: pn(t.position), pages: pn(t.page_count), liveInputs: pn(t.live_inputs), liveOutputs: pn(t.live_outputs), feeMicro: pn(t.fee_micronoid), coinbase: !!t.coinbase, devPayout: !!t.development_payout,
        contract: null, inputOwner: t.input_owner || null, inputSumMicro: str(t.input_sum_micronoid), outputSumMicro: str(t.output_sum_micronoid), confirmations: conf, finality: conf === null ? 'unknown' : conf >= 18 ? 'final' : 'confirming', provenance: 'explorer-indexed' }; }) }), 200);
  }
  if (name === 'richlist') {
    const r = await scan('/api/richlist'); if (!Array.isArray(r?.rows)) return null;
    const lim = Math.min(200, Math.max(1, +q('limit') || 100)), off = Math.max(0, +q('offset') || 0), supply = BigInt(str(r.supply) || '0'); let cum = 0;
    const rows = r.rows.map(x => { const sh = Number(x.share) * 100; cum += sh; return { rank: pn(x.rank), address: x.address, balanceMicro: str(x.balance), outputs: pn(x.slots), sharePct: sh, cumulativePct: cum, change24hMicro: null, label: null, newInTop100Since: null }; });
    return json(cleanGateway({ ...SCAN, method: 'NOID Scan’s approximate rich list (our node is restarting)', holders: pn(r.holders), knownMicro: supply ? String(supply) : null, coveragePct: null, approximate: true, rows: rows.slice(off, off + lim) }), 200);
  }
  if (name === 'mempool') {
    const m = await scan('/api/mempool'); if (!m) return null;
    return json(cleanGateway({ ...SCAN, size: pn(m.size), feeFloorMicro: pn(m.fee_floor), top: [] }), 200);
  }
  if (name === 'address') {
    const a = q('id'); if (!/^o1[a-z0-9]{20,140}$/.test(a)) return null;
    const slots = await publicRpc(remoteFetch, 'getSlotsByOwner', [a], { timeoutMs: 20000, maxBytes: 8_000_000 }).catch(() => null);
    if (!Array.isArray(slots)) return null;
    const bal = slots.reduce((s, x) => s + BigInt(Number.isSafeInteger(x?.value) ? x.value : 0), 0n).toString();
    return json(cleanGateway({ ...PUB, address: a, label: null, balanceHistory: [], balanceMicro: bal, liveOutputs: slots.length, balanceProvenance: 'public-endpoint', page: 1, pages: 1, total: 0, txs: [],
      coverageNote: 'Transaction history is shown again once our node is back online.' }), 200);
  }
  if (name === 'tx') {
    const id = q('id'); if (!/^[a-f0-9]{64}$/.test(id)) return null;
    const m = await safe('getMempoolEntry', [id]); if (m) return json({ ...PUB, pending: true, txid: id }, 200);
    const t = await safe('getTx', [id]); if (t) return json(cleanGateway({ ...PUB, found: true, txid: id, height: pn(t.height ?? t.block_height), provenance: 'public-endpoint' }), 200);
    return null;
  }
  return null;
}
export async function publicWallet(kind, b, remoteFetch) {
  const HEX = /^(?:[0-9a-f]{2})+$/;
  const call = (m, p, o) => publicRpc(remoteFetch, m, p, o);
  if (kind === 'context' || kind === 'native') return { status: 503, body: { ok: false, error: 'Our nodes are unreachable right now, so payments can\u2019t be prepared here. Nothing was sent; try again shortly.' } };
  if (kind === 'submit') {
    const h = String(b?.intent_hex || '').toLowerCase(), txid = String(b?.txid || '');
    if (!HEX.test(h) || h.length > 8 * 1024 * 1024 || !/^[0-9a-f]{64}$/.test(txid)) return { status: 400, body: { ok: false, error: 'Invalid intent' } };
    let got;
    try { got = await call('submitTxIntent', [h], { timeoutMs: 30000 }); }
    catch (e) { if (/BadEpochAnchor/.test(e.message)) { const known = await call('getTx', [txid]).catch(() => null); if (known) return { status: 200, body: { ok: true, submitted: true, txid, already_known: true, backup: 'public-node' } }; } throw e; }
    if (String(got) !== txid) return { status: 502, body: { ok: false, error: 'The public node returned a different transaction ID' } };
    return { status: 200, body: { ok: true, submitted: true, txid, backup: 'public-node' } };
  }
  return { status: 404, body: { ok: false, error: 'Unknown wallet endpoint' } };
}
async function explorerApiLive(u, env, remoteFetch) {
  { const m = u.pathname.match(/^\/api\/explorer\/output\/([0-9a-f]{64})$/i); if (m) { u = new URL(u); u.pathname = '/api/explorer/output'; u.search = '?id=' + m[1].toLowerCase(); } }
  const name = u.pathname.slice('/api/explorer/'.length);
  const spec = Object.hasOwn(EXPLORER_ROUTES, name) ? EXPLORER_ROUTES[name] : null;
  if (!spec) return json({ ok: false, error: 'Unknown explorer endpoint' }, 404);
  const qs = new URLSearchParams();
  for (const [k, re] of Object.entries(spec)) { const v = (u.searchParams.get(k) || '').toLowerCase(); if (v) { if (!re.test(v)) return json({ ok: false, error: `Invalid ${k}` }, 400); qs.set(k, v); } }
  if (['block', 'tx', 'address', 'holdings', 'market', 'quote', 'collection', 'output'].includes(name) && !qs.get('id')) return json({ ok: false, error: 'Missing id' }, 400);
  const gw = typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
  if (!gw || !env.GATEWAY_KEY) return json({ ok: false, error: 'Node explorer is not connected yet', gateway: 'not-configured' }, 503);
  try {
    const r = await remoteFetch(`${gw}/v1/${name}${qs.toString() ? '?' + qs : ''}`, { method: 'GET', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'user-agent': 'Parano1dWorld-Site/2.5.2', accept: 'application/json' }, signal: AbortSignal.timeout(6000), redirect: 'manual' });
    const text = await r.text();
    if (text.length > 1_500_000) return json({ ok: false, error: 'Gateway response too large' }, 502);
    let body; try { body = JSON.parse(text); } catch { return json({ ok: false, error: 'Gateway returned invalid JSON', gateway: 'error' }, 502); }
    if (!r.ok || body?.ok !== true) return json({ ok: false, error: String(body?.error || `Gateway HTTP ${r.status}`).slice(0, 120), gateway: r.status === 401 ? 'misconfigured' : 'error' }, r.status === 404 || r.status === 400 ? r.status : 502);
    const out = cleanGateway(body, 0, name === 'social' ? new Set(['text']) : null);
    const immutable = name === 'block' && out?.block?.finality === 'final';
    return json({ ...out, ...(name === 'status' ? { nodes: nodeVersions() } : {}), ok: true, source: 'Parano1d World node gateway', gateway: 'online' }, 200, immutable ? 300 : 0);
  } catch {
    const r = json({ ok: false, error: 'Node gateway offline; showing explorer data where available', gateway: 'offline' }, 503); r.headers.set('x-p1w-gw', 'offline'); return r;
  }
}

const GAME_ORDER_STATUS = new Set(['awaiting_payment', 'seen', 'confirming', 'credited', 'expired', 'refund_pending', 'refunded', 'cancelled']);
const ORDER_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
export function gameApiBase(requestUrl, env = {}) {
  if (typeof env.GAME_API_URL === 'string' && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(env.GAME_API_URL)) return env.GAME_API_URL;
  if (typeof env.GAME_API_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GAME_API_URL_DEV)) return env.GAME_API_URL_DEV;
  const u = new URL(requestUrl), host = u.hostname.toLowerCase();
  if (u.protocol === 'https:' && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) && !/\.(pages|workers)\.dev$/.test(host) && !host.startsWith('play.')) return 'https://play.' + host.replace(/^www\./, '');
  return null;
}
export function projectOrder(raw, id) {
  const o = raw && typeof raw === 'object' ? (raw.order && typeof raw.order === 'object' ? raw.order : raw) : null;
  if (!o || o.id !== id) return null;
  const amount = typeof o.amountMicro === 'number' && Number.isSafeInteger(o.amountMicro) ? String(o.amountMicro) : String(o.amountMicro ?? '');
  if (!/^[1-9]\d{0,17}$/.test(amount) || !ADDRESS_RE.test(o.payTo || '') || !GAME_ORDER_STATUS.has(o.status) || !Number.isSafeInteger(o.expiresAt)) return null;
  const item = String(o.item ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60) || 'Game purchase';
  const conf = Number.isSafeInteger(o.confirmations) && o.confirmations >= 0 ? Math.min(o.confirmations, 1000) : 0;
  return { id, item, amountMicro: amount, payTo: o.payTo, expiresAt: o.expiresAt, status: o.status, confirmations: conf };
}
async function gameOrderApi(u, env, remoteFetch) {
  const id = u.searchParams.get('id') || '';
  if (!ORDER_ID_RE.test(id)) return json({ ok: false, error: 'Invalid order id' }, 400);
  const base = gameApiBase(u.href, env);
  if (!base) return json({ ok: false, error: 'This site is not linked to a game server' }, 503);
  try {
    const r = await remoteFetch(`${base}/api/wallet/orders/${id}`, { method: 'GET', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000), redirect: 'manual' });
    if (r.status === 404) return json({ ok: false, error: 'Order not found' }, 404);
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return json({ ok: false, error: 'Game server error' }, 502);
    const t = await r.text(); if (t.length > 20000) return json({ ok: false, error: 'Game server response too large' }, 502);
    let body; try { body = JSON.parse(t); } catch { return json({ ok: false, error: 'Game server returned invalid JSON' }, 502); }
    const order = projectOrder(body, id);
    if (!order) return json({ ok: false, error: 'Game server returned an order this wallet cannot show safely' }, 502);
    return json({ ok: true, source: 'game server', order });
  } catch { return json({ ok: false, error: 'Game server unreachable' }, 503); }
}

export async function rateLimited(request, bucket, n, cache = globalThis.caches?.default, blockSeconds = 0) {
  if (!cache) return false;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown', minute = Math.floor(Date.now() / 60000);
  const key = new Request(`https://ratelimit.parano1dworld.internal/${bucket}/${encodeURIComponent(ip)}/${minute}`);
  const block = new Request(`https://ratelimit.parano1dworld.internal/block/${bucket}/${encodeURIComponent(ip)}`);
  try {
    if (blockSeconds && await cache.match(block)) return true;
    const hit = await cache.match(key); const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= n) { if (blockSeconds) await cache.put(block, new Response('1', { headers: { 'cache-control': `max-age=${blockSeconds}` } })); return true; }
    await cache.put(key, new Response(String(count + 1), { headers: { 'cache-control': 'max-age=70' } }));
  } catch {}
  return false;
}
export const API_LIMITS = [
  { re: /^\/api\/rig\/pair$/, bucket: 'pair', n: 10, block: 600 },
  { re: /^\/api\/wallet-link\/open$/, bucket: 'wlopen', n: 8, block: 600 },
  { re: /^\/api\/wallet-link\/(info|send|recv|close)$/, bucket: 'wlmsg', n: 240, block: 120 },
  { re: /^\/api\/chain-rpc$/, bucket: 'chainrpc', n: 120, block: 0 },
  { re: /^\/api\/explorer\/noidusdt-stream$/, bucket: 'nustream', n: 30, block: 0 },
  { re: /^\/api\/wallet\/crosscheck$/, bucket: 'crosscheck', n: 20, block: 0 },
  { re: /^\/api\/rig\/cmd$/, bucket: 'cmd', n: 60, block: 600 },
  { re: /^\/api\/chat\/(send|inbox)$/, bucket: 'chat', n: 120, block: 300 },
  { re: /^\/api\/store\/(new-order|quote|credit-balance)$/, bucket: 'store', n: 40, block: 300 },
  { re: /^\/api\/stores\/(login|register|recover|recover\/wallet-(?:start|prove|finish)|password|totp-enable|recovery-new|payout)$/, bucket: 'stores-auth', n: 12, block: 600 },
  { re: /^\/api\/stores\/(order\/create|order\/return|order\/return-shipped|order\/problem|order\/message|order\/claim|order\/escrow-done|order\/hold|seller\/escrow-accept|escrow\/offer|seller\/order-update|seller\/return|buyer-wallets|wallets|accept|returns\/policy|report|img\/upload|coupon\/save|listing\/save)$/, bucket: 'stores-write', n: 40, block: 300 },
  { re: /^\/api\/stores\/img$/, bucket: 'media', n: 1200, block: 0 },
  { re: /^\/api\/store\/mockup$/, bucket: 'media', n: 1200, block: 0 },
  { re: /^\/api\/count$/, bucket: 'count', n: 30, block: 600 },
  { re: /^\/api\/store\/order-status$/, bucket: 'store-status', n: 240, block: 120 },
  { re: /^\/api\/nft\/(meta|image)$/, bucket: 'media', n: 1200, block: 0 },
  { re: /^\/api\//, bucket: 'api', n: 300, block: 0 },
];
async function rigRegister(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  const auth = request.headers.get('authorization') || '';
  if (!env.GATEWAY_KEY || auth !== 'Bearer ' + env.GATEWAY_KEY) return json({ ok: false, error: 'Not authorized' }, 401);
  if (!env.RIGS?.put) return json({ ok: false, error: 'Multiple rigs need the RIGS storage binding on the site', rig: 'not-configured' }, 503);
  let b; try { b = JSON.parse((await request.text()).slice(0, 2048)); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
  if (typeof b?.url === 'string') b.url = b.url.trim().replace(/\/+$/, '');
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(b?.rigId || '') || !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(b?.url || '') || /^https:\/\/\d+\.\d+\.\d+\.\d+/.test(b.url)) return json({ ok: false, error: 'Invalid rig id or tunnel address' }, 400);
  await env.RIGS.put('rig:' + b.rigId, b.url.replace(/\/+$/, '')); return json({ ok: true, rigId: b.rigId });
}
async function rigApi(request, u, env, remoteFetch) {
  if (u.pathname === '/api/rig/register') return rigRegister(request, env);
  const name = (u.pathname.match(/^\/api\/rig\/(pair|cmd)$/) || [])[1];
  if (!name) return json({ ok: false, error: 'Unknown rig endpoint' }, 404);
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  if (!sameSiteOrApp(request)) return json({ ok: false, error: 'Same-origin requests only' }, 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ ok: false, error: 'JSON required' }, 415);
  const text = await request.text(); if (text.length > 4096) return json({ ok: false, error: 'Too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'Invalid request' }, 400);
  const gw = typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
  if (!gw || !env.GATEWAY_KEY) return json({ ok: false, error: 'Your node gateway is not connected yet', rig: 'not-configured' }, 503);
  let target = gw;
  if (typeof body.rig === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(body.rig) && env.RIGS?.get) { try { const t = await env.RIGS.get('rig:' + body.rig); if (t && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(t)) target = t; } catch {} }
  try {
    const r = await remoteFetch(`${target}/v1/rig/${name}`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'user-agent': 'Parano1dWorld-Site/2.5.2', 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000), redirect: 'manual' });
    const t = await r.text(); if (t.length > 64000) return json({ ok: false, error: 'Rig response too large' }, 502);
    let out; try { out = JSON.parse(t); } catch { return json({ ok: false, error: 'Invalid rig response' }, 502); }
    return json({ ...cleanGateway(out), ok: Boolean(out?.ok) }, r.status >= 400 && r.status < 600 ? r.status : 200);
  } catch { return json({ ok: false, error: 'Rig unreachable (tunnel or gateway offline)', rig: 'offline' }, 503); }
}

const B3_IV = new Uint32Array([0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19]);
const B3_PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const B3_CHUNK_START = 1, B3_CHUNK_END = 2, B3_PARENT = 4, B3_ROOT = 8;
function b3compress(cv, block, counter, len, flags) {
  const s = new Uint32Array(16); s.set(cv); s.set(B3_IV.subarray(0, 4), 8);
  s[12] = counter >>> 0; s[13] = Math.floor(counter / 0x100000000) >>> 0; s[14] = len; s[15] = flags;
  let m = Uint32Array.from(block);
  const g = (a, b, c, d, x, y) => {
    s[a] = s[a] + s[b] + x; s[d] = ((s[d] ^ s[a]) >>> 16) | ((s[d] ^ s[a]) << 16);
    s[c] = s[c] + s[d]; s[b] = ((s[b] ^ s[c]) >>> 12) | ((s[b] ^ s[c]) << 20);
    s[a] = s[a] + s[b] + y; s[d] = ((s[d] ^ s[a]) >>> 8) | ((s[d] ^ s[a]) << 24);
    s[c] = s[c] + s[d]; s[b] = ((s[b] ^ s[c]) >>> 7) | ((s[b] ^ s[c]) << 25);
  };
  for (let r = 0; r < 7; r++) {
    g(0, 4, 8, 12, m[0], m[1]); g(1, 5, 9, 13, m[2], m[3]); g(2, 6, 10, 14, m[4], m[5]); g(3, 7, 11, 15, m[6], m[7]);
    g(0, 5, 10, 15, m[8], m[9]); g(1, 6, 11, 12, m[10], m[11]); g(2, 7, 8, 13, m[12], m[13]); g(3, 4, 9, 14, m[14], m[15]);
    if (r < 6) m = Uint32Array.from(B3_PERM, i => m[i]);
  }
  for (let i = 0; i < 8; i++) { s[i] ^= s[i + 8]; s[i + 8] ^= cv[i]; }
  return s;
}
const b3words = (bytes, off, n) => { const w = new Uint32Array(16); for (let i = 0; i < n; i++) w[i >> 2] |= bytes[off + i] << ((i & 3) * 8); return w; };
function b3chunk(bytes, off, len, counter) {
  let cv = B3_IV.slice(); const blocks = Math.max(1, Math.ceil(len / 64));
  for (let b = 0; b < blocks; b++) {
    const bl = Math.min(64, len - b * 64), flags = (b === 0 ? B3_CHUNK_START : 0) | (b === blocks - 1 ? B3_CHUNK_END : 0);
    const w = b3words(bytes, off + b * 64, bl);
    if (b === blocks - 1) return { cv, w, counter, len: bl, flags };
    cv = b3compress(cv, w, counter, 64, flags).slice(0, 8);
  }
}
const b3out = n => b3compress(n.cv, n.w, n.counter, n.len, n.flags).slice(0, 8);
const b3parent = (l, r) => { const w = new Uint32Array(16); w.set(l); w.set(r, 8); return { cv: B3_IV.slice(), w, counter: 0, len: 64, flags: B3_PARENT }; };
function blake3hex(bytes) {
  const n = Math.max(1, Math.ceil(bytes.length / 1024));
  const nodes = [];
  for (let i = 0; i < n; i++) nodes.push(b3chunk(bytes, i * 1024, Math.min(1024, bytes.length - i * 1024), i));
  let root = nodes[0];
  if (n > 1) { const st = []; let tot = 0;
    for (const node of nodes) { tot++; let cur = node;
      if (tot === n) { while (st.length) cur = b3parent(b3out(st.pop()), b3out(cur)); root = cur; break; }
      let t = tot; while ((t & 1) === 0) { cur = b3parent(b3out(st.pop()), b3out(cur)); t >>= 1; } st.push(cur); } }
  const o = b3compress(root.cv, root.w, root.counter, root.len, root.flags | B3_ROOT);
  let h = ''; for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) h += ((o[i] >>> (8 * k)) & 255).toString(16).padStart(2, '0');
  return h;
}

const TRADEDATA = 'https://tradedata.parano1d.org/';
const MEDIA_ENC = new TextEncoder();
const catBytes = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
const BAD_TEXT = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
export function canonicalMetadata(m) {
  const okKeys = ['schema', 'kind', 'name', 'symbol', 'description', 'website', 'image'];
  if (!m || typeof m !== 'object' || Array.isArray(m) || Object.keys(m).some(k => !okKeys.includes(k))) return null;
  if (m.schema !== 1 || !['token', 'collection', 'nft'].includes(m.kind)) return null;
  const name = m.name; if (typeof name !== 'string' || [...name].length < 1 || [...name].length > 64 || name !== name.trim() || BAD_TEXT.test(name)) return null;
  if (m.symbol !== undefined && (m.kind !== 'token' || typeof m.symbol !== 'string' || BAD_TEXT.test(m.symbol) || !m.symbol || m.symbol.length > 16)) return null;
  if (m.description !== undefined && (typeof m.description !== 'string' || !m.description || [...m.description].length > 1000)) return null;
  if (m.website !== undefined && (typeof m.website !== 'string' || m.website.length > 200)) return null;
  const im = m.image; let image;
  if (im !== undefined) {
    if (!im || typeof im !== 'object' || Object.keys(im).some(k => !['hash', 'media_type', 'width', 'height', 'bytes'].includes(k)) || Object.keys(im).length !== 5) return null;
    if (!/^[a-f0-9]{64}$/.test(im.hash) || im.media_type !== 'image/png' || ![im.width, im.height, im.bytes].every(v => Number.isSafeInteger(v) && v > 0)) return null;
    image = { hash: im.hash, media_type: im.media_type, width: im.width, height: im.height, bytes: im.bytes };
  }
  const o = { schema: 1, kind: m.kind, name };
  if (m.symbol !== undefined) o.symbol = m.symbol; if (m.description !== undefined) o.description = m.description; if (m.website !== undefined) o.website = m.website; if (image) o.image = image;
  return o;
}
export const metadataHash = canonical => blake3hex(MEDIA_ENC.encode('Parano1d/native-metadata/v1\0' + JSON.stringify(canonical) + '\n'));
export const imageHash = png => blake3hex(catBytes(MEDIA_ENC.encode('Parano1d/native-image/v1\0'), png));
const SELF_CHECK_BYTES = 256 * 1024;
export async function nftMediaApi(u, remoteFetch, env = {}, rawFetch = remoteFetch, cache = null) {
  const h = u.searchParams.get('h') || ''; if (!/^[a-f0-9]{64}$/.test(h)) return json({ ok: false, error: 'Invalid hash' }, 400);
  try {
    if (u.pathname === '/api/nft/meta') {
      const mKey = new Request(`${u.origin}/api/nft/meta?h=${h}`);
      if (cache) { try { const hit = await cache.match(mKey); if (hit) return hit; } catch {} }
      const keepM = async res => { if (cache && (res.status === 200 || res.status === 404)) { try { await cache.put(mKey, res.clone()); } catch {} } return res; };
      const r = await remoteFetch(`${TRADEDATA}metadata/${h}.json`, { headers: { accept: 'application/json', 'user-agent': 'Parano1dWorld-Site/2.5.2' }, signal: AbortSignal.timeout(8000), redirect: 'manual' });
      if (r.status === 404) return keepM(json({ ok: false, error: 'No metadata published' }, 404, 600));
      const buf = await r.arrayBuffer(); if (!r.ok || buf.byteLength > 8192) return json({ ok: false, error: 'Metadata unavailable' }, 502);
      let m; try { m = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf)); } catch { return json({ ok: false, error: 'Invalid metadata' }, 422, 600); }
      const c = canonicalMetadata(m); if (!c || metadataHash(c) !== h) return json({ ok: false, error: 'Metadata did not verify' }, 422, 600);
      const maxPx = c.kind === 'nft' ? 2048 : 512, img = c.image && c.image.width <= maxPx && c.image.height <= maxPx && c.image.bytes <= 4 * 1024 * 1024 ? { hash: c.image.hash, width: c.image.width, height: c.image.height, bytes: c.image.bytes } : null;
      return keepM(json({ ok: true, checked: true, kind: c.kind, name: c.name, symbol: c.symbol ?? null, image: img }, 200, 86400));
    }
    const w = +u.searchParams.get('w'), ht = +u.searchParams.get('ht'), b = +u.searchParams.get('b');
    if (![w, ht, b].every(v => Number.isSafeInteger(v) && v > 0) || w > 2048 || ht > 2048 || b > 4 * 1024 * 1024) return new Response('Bad request', { status: 400 });
    const t = u.searchParams.has('t') ? +u.searchParams.get('t') : 0; if (t && t !== 256) return new Response('Bad request', { status: 400 });
    const q = `h=${h}&w=${w}&ht=${ht}&b=${b}${t ? '&t=' + t : ''}`, cacheKey = new Request(`${u.origin}/api/nft/image?${q}`);
    const NOT_FOUND = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=600' } });
    const serve = buf => new Response(buf, { status: 200, headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
    const shape = p => { if (p.length !== b || p.length < 24 || ![137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => p[i] === x) || String.fromCharCode(...p.subarray(12, 16)) !== 'IHDR') return false; const dv = new DataView(p.buffer, p.byteOffset, p.byteLength); return dv.getUint32(16) === w && dv.getUint32(20) === ht; };
    if (cache) { try { const hit = await cache.match(cacheKey); if (hit) return hit; } catch {} }
    const keep = async res => { if (cache) { try { await cache.put(cacheKey, res.clone()); } catch {} } return res; };
    const gw = gatewayUrl(env);
    if (gw && env.GATEWAY_KEY) {
      try {
        const r = await rawFetch(`${gw}/v1/nftimage?${q}`, { headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, accept: 'image/png' }, signal: AbortSignal.timeout(20000), redirect: 'manual' });
        if (r.status === 404) return NOT_FOUND();
        if (r.ok && (r.headers.get('content-type') || '').startsWith('image/png')) { const buf = await r.arrayBuffer(), pb = new Uint8Array(buf);
          const small = () => { if (!t || r.headers.get('x-p1w-thumb') !== String(t) || pb.length >= b || pb.length < 24 || ![137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => pb[i] === x) || String.fromCharCode(...pb.subarray(12, 16)) !== 'IHDR') return false;
            const dv = new DataView(buf), tw = dv.getUint32(16), th = dv.getUint32(20); return tw >= 1 && th >= 1 && Math.max(tw, th) <= t && Math.abs(tw * ht - th * w) <= Math.max(w, ht); };
          if (!shape(pb) && !small()) return NOT_FOUND(); return keep(serve(buf)); }
      } catch {  }
    }
    if (b > SELF_CHECK_BYTES) return json({ ok: false, error: 'Artwork unavailable right now' }, 503);
    const r = await remoteFetch(`${TRADEDATA}images/${h}.png`, { headers: { accept: 'image/png', 'user-agent': 'Parano1dWorld-Site/2.5.2' }, signal: AbortSignal.timeout(10000), redirect: 'manual' });
    const buf = await r.arrayBuffer(), p = new Uint8Array(buf);
    if (!r.ok || !shape(p) || imageHash(p) !== h) return NOT_FOUND();
    return keep(serve(buf));
  } catch { return json({ ok: false, error: 'Artwork unavailable' }, 503); }
}

async function socialAvatar(u, env, rawFetch, cache) {
  const h = u.searchParams.get('h') || ''; if (!/^[A-Za-z0-9_]{1,15}$/.test(h) || [...u.searchParams.keys()].length !== 1) return new Response('Bad request', { status: 400 });
  const key = new Request(`${u.origin}/api/social/avatar?h=${h.toLowerCase()}`);
  if (cache) { try { const hit = await cache.match(key); if (hit) return hit; } catch {} }
  const gw = gatewayUrl(env); if (!gw || !env.GATEWAY_KEY) return new Response('Not found', { status: 404 });
  try {
    const r = await rawFetch(`${gw}/v1/socialavatar?h=${h}`, { headers: { authorization: 'Bearer ' + env.GATEWAY_KEY }, signal: AbortSignal.timeout(12000), redirect: 'manual' });
    const type = r.headers.get('content-type') || ''; if (!r.ok || !/^image\/(jpeg|png)$/.test(type)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=600' } });
    const buf = new Uint8Array(await r.arrayBuffer()); const ok = buf.length > 64 && buf.length <= 300000 && ((buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47));
    if (!ok) return new Response('Not found', { status: 404 });
    const res = new Response(buf, { status: 200, headers: { 'content-type': type, 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
    if (cache) { try { await cache.put(key, res.clone()); } catch {} } return res;
  } catch { return new Response('Not found', { status: 404 }); }
}

let nodeCheck = { at: 0, rig: null, second: null };
export const nodeVersions = () => ({ rig: nodeCheck.rig, second: nodeCheck.second, agree: !(nodeCheck.rig && nodeCheck.second && nodeCheck.rig !== nodeCheck.second) });
export function withSecondGateway(env, remoteFetch) {
  const ok = u => typeof u === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u);
  if (!ok(env.GATEWAY_URL) || !ok(env.GATEWAY_URL_2) || !env.GATEWAY_KEY_2 || env.GATEWAY_URL_2 === env.GATEWAY_URL) return remoteFetch;
  return async (url, init = {}) => {
    const u = String(url); if (!u.startsWith(env.GATEWAY_URL + '/v1/') || u.startsWith(env.GATEWAY_URL + '/v1/rig/')) return remoteFetch(url, init);
    const headers2 = { ...(init.headers || {}), authorization: 'Bearer ' + env.GATEWAY_KEY_2 }, url2 = env.GATEWAY_URL_2 + u.slice(env.GATEWAY_URL.length);
    const mark = (r, who) => { const out = new Response(r.body, r); out.headers.set('x-p1w-node', who); return out; };
    const good = r => r.status < 500 || r.status === 501;
    if ((init.method || 'GET') !== 'GET') {
      try { const r = await remoteFetch(url, init); if (good(r)) return r; } catch {}
      return mark(await remoteFetch(url2, { ...init, headers: headers2, signal: AbortSignal.timeout(25000) }), 'second');
    }
    const name = (u.slice(env.GATEWAY_URL.length + 4).match(/^[a-z]+/) || [''])[0];
    if (name === 'status' && Date.now() - nodeCheck.at > 300_000) {
      nodeCheck.at = Date.now();
      const ver = (target, opts) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 3000);
        return remoteFetch(target, { ...opts, signal: c.signal }).then(r => r.json()).then(j => (typeof j?.gatewayVersion === 'string' ? j.gatewayVersion.slice(0, 20) : null), () => null).finally(() => clearTimeout(t)); };
      Promise.all([ver(url, init), ver(url2, { ...init, headers: headers2 })]).then(([a, b]) => { nodeCheck = { ...nodeCheck, rig: a, second: b }; }, () => {});
    }
    if (nodeCheck.rig && nodeCheck.second && nodeCheck.rig !== nodeCheck.second) {
      try { const r = await remoteFetch(url, { ...init, signal: AbortSignal.timeout(name === 'status' ? 3000 : 6000) }); if (good(r)) return mark(r, 'rig'); } catch {}
      return mark(await remoteFetch(url2, { ...init, headers: headers2, signal: AbortSignal.timeout(6000) }), 'second');
    }
    const cap = ['status', 'blocks', 'block', 'tx', 'txs', 'address', 'holdings', 'mempool', 'network', 'price', 'health'].includes(name) ? 3000 : 6000;
    const ctl = [new AbortController(), new AbortController()];
    const one = (i, target, opts, who) => { const t = setTimeout(() => ctl[i].abort(), cap);
      return remoteFetch(target, { ...opts, signal: ctl[i].signal }).then(r => { clearTimeout(t); if (!good(r) || r.status === 404) throw Object.assign(new Error('bad'), { r: r.status === 404 ? r : null, r5: r.status >= 500 && (r.headers.get('content-type') || '').includes('json') ? r : null, who }); return { r, who, i }; }, e => { clearTimeout(t); throw e; }); };
    try {
      const w = await Promise.any([one(0, url, init, 'rig'), one(1, url2, { ...init, headers: headers2 }, 'second')]);
      ctl[1 - w.i].abort(); return mark(w.r, w.who);
    } catch (e) { const errs = e?.errors || [], nf = errs.find(x => x?.r) || errs.find(x => x?.r5); if (nf) return mark(nf.r || nf.r5, nf.who); throw new TypeError('Both node gateways are slow or offline'); }
  };
}
export const CHAIN_RPC_METHODS = new Set(['getTx', 'getBlock', 'getChainInfo', 'getMempoolEntry', 'getSlotsByOwner', 'getSlotHints', 'getSlotProof', 'getHeaderByHeight', 'getHistoryStepTerminal', 'submitTxIntent']);
export async function chainRpcApi(request, env, rawFetch) {
  const rpcOut = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  if (request.method !== 'POST') return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Use POST' } }), { status: 405, headers: { allow: 'POST', 'content-type': 'application/json; charset=utf-8' } });
  const len = Number(request.headers.get('content-length') || 0); if (len > 65536) return rpcOut({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413);
  const text = await request.text(); if (text.length > 65536) return rpcOut({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413);
  let q; try { q = JSON.parse(text); } catch { return rpcOut({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  const id = q && (typeof q.id === 'string' || typeof q.id === 'number' || q.id === null) ? q.id : null;
  const name = typeof q?.method === 'string' && q.method.startsWith('paranoid_') ? q.method.slice(9) : '';
  if (!q || typeof q !== 'object' || Array.isArray(q) || q.jsonrpc !== '2.0' || !CHAIN_RPC_METHODS.has(name) || (q.params !== undefined && !Array.isArray(q.params)))
    return rpcOut({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method is not available on this interface' } }, 400);
  const ok = u => typeof u === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u);
  const nodes = [[gatewayUrl(env), env.GATEWAY_KEY], [ok(env.GATEWAY_URL_2) && env.GATEWAY_URL_2 !== env.GATEWAY_URL ? env.GATEWAY_URL_2 : null, env.GATEWAY_KEY_2]].filter(([u, k]) => u && k);
  if (!nodes.length) return rpcOut({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Our nodes are not configured' } }, 503);
  if (name === 'getSlotProof') {
    const ix = Array.isArray(q.params) && q.params.length === 1 && Array.isArray(q.params[0]) ? q.params[0] : null;
    const good = ix && ix.length >= 1 && ix.length <= 128 && ix.every((v, i) => Number.isInteger(v) && v >= 0 && v <= 0xffffffff && (i === 0 || v > ix[i - 1])) && new Set(ix.map(v => Math.floor(v / 65536))).size <= 8;
    if (!good) return rpcOut({ jsonrpc: '2.0', id, error: { code: -32602, message: 'Expected one sorted list of 1 to 128 unique slot numbers in at most 8 State segments' } }, 400);
  }
  const body = JSON.stringify({ jsonrpc: '2.0', id, method: q.method, params: q.params || [] });
  const askPublic = async () => {
    const r = await rawFetch(PUBLIC_NODE, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'Parano1dWorld-Site/2.5.3' }, body, signal: AbortSignal.timeout(15000), redirect: 'manual' });
    if (r.status !== 200) throw new Error('public ' + r.status);
    const t = await r.text(); if (t.length > 4_200_000) throw new Error('too large');
    const j = JSON.parse(t); if (!j || typeof j !== 'object' || !('result' in j || 'error' in j)) throw new Error('bad answer');
    return rpcOut({ ...j, id });
  };
  const ask = async ([u, k]) => {
    const r = await rawFetch(u + '/v1/chain-rpc', { method: 'POST', headers: { authorization: 'Bearer ' + k, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(name === 'getHistoryStepTerminal' ? 30000 : 15000) });
    if (r.status >= 500 || r.status === 401) throw new Error('node ' + r.status);
    const t = await r.text(); if (t.length > 4_200_000) throw new Error('too large');
    return { status: r.status, j: JSON.parse(t) };
  };
  if (request.headers.get('x-p1w-source') === 'public' && name === 'getHeaderByHeight') { try { return await askPublic(); } catch { return rpcOut({ jsonrpc: '2.0', id, error: { code: -32000, message: 'The public node is not answering right now' } }, 503); } }
  let best = null;
  for (const n of nodes) {
    try {
      const got = await ask(n);
      if (got.j && got.j.result === null && (name === 'getTx' || name === 'getBlock')) { best ||= got; continue; }
      if (name === 'getSlotProof' && got.j?.error?.code === -32601) break;
      return rpcOut(got.j, got.status);
    } catch {}
  }
  if (name === 'getSlotProof') { try { return await askPublic(); } catch {} }
  return best ? rpcOut(best.j, best.status) : rpcOut({ jsonrpc: '2.0', id, error: { code: -32000, message: 'Our nodes are not answering right now' } }, 503);
}
export async function crossCheckApi(request, u, env, rawFetch) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return json({ ok: false, error: 'Same-origin requests only' }, 403);
  if (request.headers.get('x-p1w-paranoid') === 'on') return json({ ok: false, skipped: 'paranoid', error: 'Parano1d mode uses our node only, so no cross-check is made.' }, 409);
  const a = String(u.searchParams.get('address') || '').toLowerCase();
  if (!/^o1[a-z0-9]{20,140}$/.test(a)) return json({ ok: false, error: 'Invalid address' }, 400);
  const ok = v => typeof v === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v);
  const nodes = [[gatewayUrl(env), env.GATEWAY_KEY], [ok(env.GATEWAY_URL_2) && env.GATEWAY_URL_2 !== env.GATEWAY_URL ? env.GATEWAY_URL_2 : null, env.GATEWAY_KEY_2]].filter(([x, k]) => x && k);
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'paranoid_getSlotsByOwner', params: [a] });
  const ours = async () => {
    for (const [x, k] of nodes) {
      try {
        const r = await rawFetch(x + '/v1/chain-rpc', { method: 'POST', headers: { authorization: 'Bearer ' + k, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(20000), redirect: 'manual' });
        if (r.status !== 200) continue; const t = await r.text(); if (t.length > 8_000_000) continue;
        const j = JSON.parse(t); if (Array.isArray(j.result)) return j.result;
      } catch {}
    }
    throw new Error('our nodes');
  };
  const pub = () => publicRpc(rawFetch, 'getSlotsByOwner', [a], { timeoutMs: 20000, maxBytes: 8_000_000 });
  const coins = list => { const set = (Array.isArray(list) ? list : []).filter(c => c && !c.empty && (!c.owner || c.owner === a) && Number(c.value) > 0)
      .map(c => `${c.slot_index}:${c.value}:${c.creation_id}`).sort();
    let micro = 0n; for (const c of set) micro += BigInt(c.split(':')[1]);
    return { key: set.join(','), count: set.length, micro: micro.toString() }; };
  const read = async () => { const [o, p] = await Promise.allSettled([ours(), pub()]); return { o: o.status === 'fulfilled' ? coins(o.value) : null, p: p.status === 'fulfilled' ? coins(p.value) : null }; };
  let r = await read();
  if (r.o && r.p && r.o.key !== r.p.key) { await new Promise(res => setTimeout(res, 4000)); r = await read(); }
  if (!r.o || !r.p) return json({ ok: true, match: null, note: !r.o ? 'Our nodes did not answer, so no cross-check was made.' : 'The public node did not answer, so no cross-check was made.' });
  return json({ ok: true, match: r.o.key === r.p.key, ours: { coins: r.o.count, micro: r.o.micro }, public: { coins: r.p.count, micro: r.p.micro }, checkedAt: new Date().toISOString() });
}
export async function walletLinkApi(request, u, env, rawFetch) {
  const op = u.pathname.split('/').pop(), get = op === 'info' || op === 'recv';
  if (request.method !== (get ? 'GET' : 'POST')) return json({ ok: false, error: 'Method not allowed' }, 405);
  const sameOrigin = request.headers.get('sec-fetch-site') === 'same-origin';
  if ((op === 'open' || op === 'close') ? !sameOrigin : !sameSiteOrApp(request)) return json({ ok: false, error: 'Same-origin requests only' }, 403);
  if (op === 'open') {
    const o = request.headers.get('origin') || '', here = new URL(request.url); let page = '';
    const own = here.protocol === 'http:' && here.hostname === 'localhost' && /^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(o) ? o : here.origin;
    try { const r = new URL(request.headers.get('referer') || ''); if (r.origin === own) page = r.pathname; } catch {}
    if (o !== own || !['cors', 'same-origin'].includes(request.headers.get('sec-fetch-mode')) || request.headers.get('sec-fetch-dest') !== 'empty' || !['/connect.html', '/connect'].includes(page))
      return json({ ok: false, error: 'Wallet links open only from the wallet window on this site.' }, 403);
  }
  const gw = typeof env.GATEWAY_URL === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL) ? env.GATEWAY_URL : (typeof env.GATEWAY_URL_DEV === 'string' && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(env.GATEWAY_URL_DEV) ? env.GATEWAY_URL_DEV : null);
  if (!gw || !env.GATEWAY_KEY) return json({ ok: false, error: 'Wallet linking is not available right now.' }, 503);
  let target = `${gw}/v1/wallet-link/${op}`, body;
  if (get) {
    const sid = u.searchParams.get('sid') || '', side = u.searchParams.get('side') || '', after = u.searchParams.get('after') || '0', wait = u.searchParams.get('wait') === '0' ? '0' : '1';
    if (!/^[A-Za-z0-9_-]{22}$/.test(sid) || (op === 'recv' && (!['site', 'wallet'].includes(side) || !/^\d{1,16}$/.test(after)))) return json({ ok: false, error: 'Invalid request' }, 400);
    target += `?sid=${sid}` + (op === 'recv' ? `&side=${side}&after=${after}&wait=${wait}` : '');
  } else {
    if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ ok: false, error: 'JSON required' }, 415);
    const t = await request.text(); if (t.length > 60000) return json({ ok: false, error: 'Too large' }, 413);
    let b; try { b = JSON.parse(t); } catch { return json({ ok: false, error: 'Invalid JSON' }, 400); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ ok: false, error: 'Invalid request' }, 400);
    const pick = { open: ['sid', 'origin', 'return'], close: ['sid'], send: ['sid', 'to', 'box', 'walletPub'] }[op];
    body = JSON.stringify(Object.fromEntries(pick.filter(k => typeof b[k] === 'string').map(k => [k, b[k]])));
  }
  const ok2 = typeof env.GATEWAY_URL_2 === 'string' && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.GATEWAY_URL_2) && env.GATEWAY_KEY_2 && env.GATEWAY_URL_2 !== gw;
  const relays = [[target, env.GATEWAY_KEY], ...(ok2 ? [[env.GATEWAY_URL_2 + target.slice(gw.length), env.GATEWAY_KEY_2]] : [])];
  const ask = async ([url, key]) => {
    const r = await rawFetch(url, { method: get ? 'GET' : 'POST', headers: { authorization: 'Bearer ' + key, ...(get ? {} : { 'content-type': 'application/json' }) }, body, redirect: 'manual', signal: AbortSignal.timeout(op === 'recv' ? 26000 : 8000) });
    if (r.status >= 300 && r.status < 400) return { status: 502, out: { ok: false, error: 'Invalid relay answer' } };
    const t = await r.text(); if (t.length > 900000) return { status: 502, out: { ok: false, error: 'Relay answer too large' } };
    try { return { status: r.status === 401 ? 503 : r.status, out: JSON.parse(t) }; } catch { return { status: 502, out: { ok: false, error: 'Invalid relay answer' } }; }
  };
  const answers = [];
  for (const rl of relays) {
    let a; try { a = await ask(rl); } catch { a = { status: 503, out: { ok: false, error: 'Wallet linking is not answering right now.' } }; }
    answers.push(a);
    if (a.status < 500 && a.status !== 404) break;
    if (op === 'open' && a.status < 500) break;
  }
  const res = answers.find(a => a.status < 500 && a.status !== 404) || answers.find(a => a.status >= 500) || answers[0];
  const out = res.out;
  if (out && typeof out === 'object') { const off = await tradeOff(request, env); if (off) { out.tradeOff = true; out.tradeOffText = off; } }
  return json(out, res.status);
}
export async function liveTradesApi(request, env, remoteFetch) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405);
  const gw = gatewayUrl(env); if (!gw || !env.GATEWAY_KEY) return json({ ok: false, error: 'Live trades are unavailable' }, 503);
  try {
    const r = await remoteFetch(`${gw}/v1/noidusdt/stream`, { method: 'GET', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'user-agent': 'Parano1dWorld-Site/2.5.3', accept: 'text/event-stream' }, redirect: 'manual', signal: request.signal });
    if (r.status !== 200 || !/^text\/event-stream/i.test(r.headers.get('content-type') || '') || !r.body) { await r.body?.cancel(); return json({ ok: false, error: 'Live trades are unavailable' }, 503); }
    return new Response(r.body, { status: 200, headers: { ...SECURITY_HEADERS, 'content-security-policy': API_CSP, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
  } catch { return json({ ok: false, error: 'Live trades are unavailable' }, 503); }
}
export async function handleApi(request, env = {}, remoteFetch = fetch, cache = null) {
  const rawFetch = remoteFetch;
  remoteFetch = withSecondGateway(env, remoteFetch);
  { const p = new URL(request.url).pathname, lim = API_LIMITS.find(l => l.re.test(p));
    if (lim && await rateLimited(request, lim.bucket, lim.n, globalThis.caches?.default, lim.block)) return new Response(JSON.stringify({ ok: false, error: lim.bucket === 'pair' ? 'Too many pairing attempts. Wait 10 minutes and try again.' : 'Too many requests. Wait a few minutes and try again.' }), { status: 429, headers: { ...SECURITY_HEADERS, 'content-security-policy': API_CSP, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'retry-after': String(lim.block || 60) } }); }
  if (new URL(request.url).pathname === '/api/explorer/noidusdt-stream') return liveTradesApi(request, env, rawFetch);
  if (new URL(request.url).pathname === '/api/chain-rpc') return chainRpcApi(request, env, rawFetch);
  if (new URL(request.url).pathname === '/api/wallet/crosscheck') return crossCheckApi(request, new URL(request.url), env, rawFetch);
  if (new URL(request.url).pathname.startsWith('/api/rig/')) return rigApi(request, new URL(request.url), env, remoteFetch);
  if (['/api/chat/send', '/api/chat/inbox'].includes(new URL(request.url).pathname)) return privateChatApi(request, new URL(request.url), remoteFetch);
  if (new URL(request.url).pathname === '/api/count') return countApi(request, env, remoteFetch);
  if (new URL(request.url).pathname === '/api/region') { const off = await tradeOff(request, env);
    return new Response(JSON.stringify({ ok: true, trade: !off, message: off || '' }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store, private', 'x-content-type-options': 'nosniff' } }); }
  if (/^\/api\/wallet-link\/(open|info|send|recv|close)$/.test(new URL(request.url).pathname)) return walletLinkApi(request, new URL(request.url), env, rawFetch);
  { const p = new URL(request.url).pathname; if (!COMMERCE_LIVE && env?.P1W_SANDBOX !== '1' && (p.startsWith('/api/stores/') || (p.startsWith('/api/store/') && !['/api/store/order-status', '/api/store/credit-balance'].includes(p)))) return json({ ok: false, closed: true, error: 'Not open yet.' }, 200); }
  if (new URL(request.url).pathname.startsWith('/api/store/')) return storeApi(request, new URL(request.url), env, remoteFetch);
  if (new URL(request.url).pathname.startsWith('/api/stores/')) return storesApi(request, new URL(request.url), env, remoteFetch);
  if (/^\/api\/wallet\/(context|native|submit)$/.test(new URL(request.url).pathname)) return walletApi(request, new URL(request.url), env, remoteFetch);
  if (new URL(request.url).pathname === '/api/explorer/price') return priceApi(request, env, remoteFetch);
  if (new URL(request.url).pathname === '/api/price/backup') return backupPriceApi(request, remoteFetch);
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405);
  const extRead = /^chrome-extension:\/\/[a-p]{32}$/.test(request.headers.get('origin') || '') && /^\/api\/(explorer\/|price\/backup$)/.test(new URL(request.url).pathname);
  if (request.headers.get('sec-fetch-site') === 'cross-site' && !extRead) return json({ ok: false, error: 'Cross-site requests are not allowed' }, 403);
  const u = new URL(request.url);
  if (u.pathname.startsWith('/api/explorer/')) return explorerApi(u, env, remoteFetch, request);
  if (u.pathname === '/api/nft/meta' || u.pathname === '/api/nft/image') return nftMediaApi(u, remoteFetch, env, rawFetch, cache);
  if (u.pathname === '/api/social/avatar') return socialAvatar(u, env, rawFetch, cache);
  if (u.pathname === '/api/game/order') return gameOrderApi(u, env, remoteFetch);
  if (u.pathname === '/api/ecosystem') return ecosystemApi(remoteFetch, cache);
  if (u.pathname === '/api/chat/translate') return json({ ok: false, error: 'Translation happens on your device only' }, 410);
  if (u.pathname === '/api/chat/tip' || u.pathname === '/api/chat/room') return chatApi(u, remoteFetch);
  const route = resolveApiPath(u.pathname, u.searchParams);
  if (!route) return json({ ok: false, error: 'Unknown endpoint' }, 404);
  if (route.error) return json({ ok: false, error: route.error }, 400);
  if (route.local === 'health') return json({ ok: true, mode: 'explorer-read-only', source: 'NOID Scan public API', verifiedByLocalNode: false, signingEnabled: false, nodeGateway: Boolean(env.GATEWAY_URL && env.GATEWAY_KEY), version: '2.5.3' });
  if (route.local === 'capabilities') return json({ ok: true, capabilities: CAPABILITY_SUMMARY }, 200, 60);

  const cacheKey = !route.personal && cache ? new Request(ORIGIN + route.path, { method: 'GET' }) : null;
  if (cacheKey) { const hit = await cache.match(cacheKey); if (hit) return hit; }

  try {
    const upstream = await remoteFetch(ORIGIN + route.path, { method: 'GET', headers: { accept: 'application/json', 'user-agent': 'Parano1dWorldReadOnly/1.8' }, signal: AbortSignal.timeout(9000), redirect: 'manual' });
    if (!upstream.ok) return json({ ok: false, error: upstream.status === 429 ? 'Explorer is rate limiting requests' : `Explorer returned HTTP ${upstream.status}`, source: 'NOID Scan', upstreamStatus: upstream.status }, upstream.status === 429 ? 429 : 502);
    if (!(upstream.headers.get('content-type') || '').toLowerCase().includes('json')) return json({ ok: false, error: 'Explorer response was not JSON' }, 502);
    const body = await upstream.text();
    if (body.length > 200000) return json({ ok: false, error: 'Explorer response exceeded size limit' }, 502);
    let payload;
    try { payload = JSON.parse(body); } catch { return json({ ok: false, error: 'Explorer returned invalid JSON' }, 502); }
    if (payload === null || typeof payload !== 'object') return json({ ok: false, error: 'Unexpected explorer payload' }, 502);
    if (payload.error) return json({ ok: false, error: 'Explorer could not fulfill the request', details: String(payload.error).slice(0, 140) }, 502);
    const out = {
      ok: true, source: 'NOID Scan (third-party indexed explorer)', provenance: 'explorer-indexed',
      verifiedByLocalNode: false, partialHistory: true, fetchedAt: new Date().toISOString(), data: project(route.kind, payload),
    };
    if (route.activity) { out.historyComplete = false; out.historySource = 'address-summary'; }
    const res = json(out, 200, cacheKey ? PUBLIC_CACHE_SECONDS : 0);
    if (cacheKey) await cache.put(cacheKey, res.clone());
    return res;
  } catch {
    return json({ ok: false, error: 'Explorer unavailable or timed out; no data was verified' }, 503);
  }
}

export async function appIds(env, url) {
  try { const r = await env.ASSETS.fetch(new Request(new URL('/app-links/ids.json', url))); const j = r.ok ? await r.json() : null;
    return j && Array.isArray(j.apple) && j.android ? j : null; } catch { return null; }
}
export const aasa = ids => { const wl = Array.isArray(ids.appleWalletLink) ? ids.appleWalletLink.filter(x => ids.apple.includes(x)) : [];
  const shared = [{ '/': '/mining/pair/*', comment: 'rig pairing QR (path form)' }, { '/': '/', '#': 'Mining/pair/*', comment: 'rig pairing QR (current fragment form)' },
    { '/': '/gift/*', comment: 'gift card link (card in the fragment)' }, { '/': '/', '#': 'Claim*', comment: 'older gift card links' }];
  const link = [{ '/': '/walletlink', comment: 'Wallet Link: a website connecting to this wallet (link in the fragment)' }, { '/': '/walletlink/*', comment: 'Wallet Link (path form)' }];
  const others = ids.apple.filter(x => !wl.includes(x));
  return JSON.stringify({ applinks: { details: [...(wl.length ? [{ appIDs: wl, components: [...link, ...shared] }] : []), ...(others.length ? [{ appIDs: others, components: shared }] : [])] } }); };
export const aasaGo = ids => { const wl = (Array.isArray(ids.appleWalletLink) ? ids.appleWalletLink : []).filter(x => ids.apple.includes(x) && !/\.internal$/.test(x));
  return JSON.stringify({ applinks: { details: wl.length ? [{ appIDs: wl, components: [{ '/': '/walletlink', comment: 'Wallet Link one-tap link (link in the fragment)' }, { '/': '/walletlink/*', comment: 'Wallet Link (path form)' }] }] : [] } }); };
const GO_ASSET = /^\/(style\.css|theme-(?:ios|cyber|world|terminal)\.css|js\/go-walletlink\.js|parano1d-emblem\.png|favicon(?:-16|-32)?\.(?:png|ico)|apple-touch-icon\.png|app-links\/ids\.json)$/;
export async function goHost(request, env, u) {
  const json = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
  if (u.pathname === '/.well-known/apple-app-site-association') { const ids = await appIds(env, request.url); return ids ? json(aasaGo(ids)) : new Response('Not found', { status: 404 }); }
  if (u.pathname === '/.well-known/assetlinks.json') { const l = assetLinks(env, await appIds(env, request.url)); return l.length ? json(JSON.stringify(l)) : new Response('Not found', { status: 404 }); }
  if (request.method !== 'GET' && request.method !== 'HEAD') return withSecurityHeaders(new Response('Method not allowed', { status: 405 }), u.pathname);
  if (u.pathname === '/walletlink' || u.pathname.startsWith('/walletlink/')) {
    let res = await env.ASSETS.fetch(new Request(new URL('/go-walletlink', u.origin), { method: request.method, headers: request.headers }));
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (loc) res = await env.ASSETS.fetch(new Request(new URL(loc, u.origin), { method: request.method, headers: request.headers }));
    const r = withSecurityHeaders(res, '/go-walletlink.html'); r.headers.set('cache-control', 'no-store'); return r;
  }
  if (GO_ASSET.test(u.pathname)) return withSecurityHeaders(await env.ASSETS.fetch(request), u.pathname);
  return new Response(null, { status: 302, headers: { location: 'https://parano1dworld.com/', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}
const FP = /^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/;
export function assetLinks(env, ids) {
  if (!ids) return [];
  const fp = ids.android?.fingerprints || {}, list = v => (Array.isArray(v) ? v : [v]).map(x => String(x || '').trim().toUpperCase());
  const up = [...list(env.ANDROID_UPLOAD_SHA256), ...list(fp.upload)];
  const pkg = (name, signing, extra) => { if (!name) return null; const f = [...list(signing), ...list(extra), ...up].filter(x => FP.test(x)); return f.length ? { relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: name, sha256_cert_fingerprints: [...new Set(f)] } } : null; };
  return [pkg(ids.android?.internal, env.ANDROID_SHA256_INTERNAL, fp.internal), pkg(ids.android?.store, env.ANDROID_SHA256_STORE, fp.store)].filter(Boolean);
}
export const REGION_A = { countries: ['CU', 'IR', 'KP', 'SY'], regions: ['UA-43', 'UA-40', 'UA-14', 'UA-09'] };
export const REGION_B = { countries: ['CN', 'DZ', 'BD', 'EG', 'MA', 'IQ', 'NP', 'QA', 'TN', 'AF'], regions: [] };
export const REGION_C = { countries: [], regions: ['US-NY', 'US-CA', 'US-LA', 'US-IL'] };
export function requestRegion(request) {
  const cf = request?.cf || {}, c = String(cf.country || '').toUpperCase(), r = cf.regionCode ? c + '-' + String(cf.regionCode).toUpperCase().replace(/^[A-Z]{2}-/, '') : '';
  if (REGION_A.countries.includes(c) || (r && REGION_A.regions.includes(r))) return 'A';
  if (REGION_B.countries.includes(c) || (r && REGION_B.regions.includes(r))) return 'B';
  if (r && REGION_C.regions.includes(r)) return 'C';
  return null;
}
export const FEATURES_KEYS = ['08ecdfba93da254899c2e45e5b873b71139fe9a764f12a9bd3320cc5eeb1dec2'];
export const FEATURES_KV_KEY = 'p1w-features.json';
export const TRADE_OFF_MSG = "Trading isn't available in your region right now. Your wallet, sending and receiving still work.";
const FEAT_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
export function canonicalJson(v) {
  if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
const exactKeys = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const codeList = (a, max) => Array.isArray(a) && a.length <= max && a.every(x => typeof x === 'string' && /^[A-Z]{2}$/.test(x)) && new Set(a).size === a.length;
export function parseFeatures(text) {
  if (typeof text !== 'string' || text.length > 8192) return null;
  let f; try { f = JSON.parse(text); } catch { return null; }
  if (!exactKeys(f, ['v', 'issued', 'expires', 'trading', 'sig']) || f.v !== 1 || !FEAT_TIME.test(f.issued) || !FEAT_TIME.test(f.expires)) return null;
  const i = Date.parse(f.issued), e = Date.parse(f.expires); if (!Number.isFinite(i) || !Number.isFinite(e) || e <= i) return null;
  const t = f.trading; if (!exactKeys(t, ['global', 'off_countries', 'off_us_states']) || !['on', 'off'].includes(t.global) || !codeList(t.off_countries, 250) || !codeList(t.off_us_states, 60)) return null;
  if (typeof f.sig !== 'string' || !/^[0-9a-f]{128}$/.test(f.sig)) return null;
  return f;
}
const hexBytes = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
export async function verifyFeatures(f, keys = FEATURES_KEYS) {
  const { sig, ...rest } = f, msg = new TextEncoder().encode(canonicalJson(rest));
  for (const k of keys) { if (!/^[0-9a-f]{64}$/.test(k)) continue;
    try { const key = await crypto.subtle.importKey('raw', hexBytes(k), { name: 'Ed25519' }, false, ['verify']); if (await crypto.subtle.verify({ name: 'Ed25519' }, key, hexBytes(sig), msg)) return true; } catch {} }
  return false;
}
let featCache = { at: -Infinity, text: null, rules: null }, featIssued = '';
export function resetFeaturesCache() { featCache = { at: -Infinity, text: null, rules: null }; featIssued = ''; }
export async function signedFeatures(env, keys = FEATURES_KEYS, now = Date.now()) {
  if (now - featCache.at < 60e3) return featCache.rules ? featCache : null;
  featCache.at = now;
  let text = null; try { text = env?.FEATURES_KV ? await env.FEATURES_KV.get(FEATURES_KV_KEY) : null; } catch {}
  const f = parseFeatures(text);
  if (!f || Date.parse(f.issued) > now + 864e5 || (featIssued && f.issued < featIssued) || !(await verifyFeatures(f, keys))) return featCache.rules ? featCache : null;
  featIssued = f.issued; featCache = { at: now, text, rules: f.trading };
  return featCache;
}
export async function tradeOff(request, env, keys = FEATURES_KEYS) {
  const k = requestRegion(request); if (k === 'A') return TRADE_OFF_MSG;
  const got = await signedFeatures(env, keys);
  if (!got) return k ? TRADE_OFF_MSG : null;
  const t = got.rules, cf = request?.cf || {}, c = String(cf.country || '').toUpperCase(), st = String(cf.regionCode || '').toUpperCase().replace(/^[A-Z]{2}-/, '');
  if (t.global === 'off' || t.off_countries.includes(c) || (c === 'US' && st && t.off_us_states.includes(st))) return TRADE_OFF_MSG;
  return null;
}
const REGION_A_PAGE = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not available</title><h1>Not available in your region</h1><p>Parano1d World can\'t be used from this location.</p></html>';
export function regionRefusal(request) {
  const k = requestRegion(request); if (k !== 'A') return null;
  const api = new URL(request.url).pathname.startsWith('/api/');
  return api ? new Response(JSON.stringify({ ok: false, region: 'A', error: 'Not available in your region.' }), { status: 451, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
    : new Response(REGION_A_PAGE, { status: 451, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'" } });
}
const BIG_DOWNLOAD = /^\/downloads\/desktop\/(Parano1d-World-Wallet-Mac-(?:AppleSilicon|Intel)\.dmg)$/;
export async function bigDownload(request, env, u, name) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  let man = null;
  try { const r = await env.ASSETS.fetch(new Request(new URL('/downloads/desktop/pieces.json', u.origin))); man = r.ok ? (await r.json())?.[name] : null; } catch {}
  if (!man || !Number.isSafeInteger(man.size) || man.size < 1 || !Number.isSafeInteger(man.pieces) || man.pieces < 1 || man.pieces > 64 || man.pieceBytes !== 16777216 || !/^[0-9a-f]{64}$/.test(man.sha256 || ''))
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const size = man.size, P = man.pieceBytes; let start = 0, end = size - 1, status = 200;
  const rg = request.headers.get('range');
  if (rg) { const m = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(rg.trim());
    if (!m || (m[1] === '' && m[2] === '')) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    if (m[1] === '') { start = Math.max(0, size - Number(m[2])); } else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    status = 206; }
  const headers = { 'content-type': 'application/x-apple-diskimage', 'content-length': String(end - start + 1), 'accept-ranges': 'bytes', 'content-disposition': `attachment; filename="${name}"`,
    'cache-control': 'public, max-age=3600', etag: `"${man.sha256}"`, 'x-content-type-options': 'nosniff', ...(status === 206 ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}) };
  if (request.method === 'HEAD') return new Response(null, { status, headers });
  const { readable, writable } = new TransformStream(), first = Math.floor(start / P), last = Math.floor(end / P);
  (async () => { const w = writable.getWriter();
    try { for (let i = first; i <= last; i++) {
        const r = await env.ASSETS.fetch(new Request(new URL(`/downloads/desktop/${name}.part${i + 1}`, u.origin), { headers: { 'accept-encoding': 'identity' } }));
        if (!r.ok) throw new Error('piece missing'); const buf = new Uint8Array(await r.arrayBuffer());
        if (buf.length !== (i === man.pieces - 1 ? size - i * P : P)) throw new Error('piece size');
        await w.write(buf.subarray(i === first ? start - i * P : 0, i === last ? end - i * P + 1 : buf.length)); }
      await w.close(); } catch { try { await w.abort(); } catch {} } })();
  return new Response(readable, { status, headers });
}

export const TRANSLATE_PINS = {"00ab7b969156f6c948be59dad4755e47a24eeb31aa39f02f1de7bce43081cc2a":17141051,"0157ed1162dd5a7a0fc6a3cc86014ec21cb47a8febf77164df24d8921270bb29":17141051,"04fa6044593a404c2aa02b3096f203880852df6f8f41e5eb966ed9f2b4366737":31561787,"0655d05ccaf3cd2a01f910ef542455b7b14e66d96f6c95889079b9ca1ee168cf":3951884,"06dbab3baa3bbceab746bc6a3bba807878f38536382c03acddf59d3edf3b5d94":31561787,"0700d6d70b30490e68ff9deca0b45b80310745b491855bde3a13e1692d0cbce1":4713616,"0780a1659ef460864ba92da6d58ca6f9056fb8ec8be507c189aeb25ce23e429f":4234572,"07892fd2544ee79dcb643615d8f2debb9793fae16842e87c328e27a3dd26a770":31561787,"0a43c3716156061494d995d0c88113e789f8d919e0c88a15bc1ad360e0482a8c":17141051,"0aa4571ede6f68db2f14d2662875b4d2e6323aeccd75e3b4377ab9072a22db70":17141051,"0aee91790894458f5d367551f6edcd4c9cb97852c34f221bcbf9f4701ebcf0cd":43849787,"0c29a5776a42ccb68f7969f41e64c0cd7a16ff00a5bfed0ed2809039febc202e":31561787,"0c42f56edca74b3f732a74c64553c47d0005b50cf095f43024601985fab5d461":31561787,"0f2c8bc7f13ecb9b89459e8fd9af6d8736e0f6b1c8f8a80f747fcdc030d0a588":17141051,"0fe41f8efab57c8f763d82af523f0219f5e4b90d559abccb4bf0c51d6af16660":31561635,"0ffc5569d7f400f03539c5fc3e28ff35f1d0381eba0ec866c44aef0c26f3ce5e":896168,"113b98460468360cca68c042e1cddf49c4e1931cbb975ed04349c9a3bd607010":4945796,"14c1d9e92918e8d04cb0ed351ae386c3b5d5c62a6dc601d9515f4c7e6c2a3a56":17141051,"1520f77c2f1c703b6148e4452b376ac28aec1e63c467eedec8a986864827ce8c":31561787,"15f997bc0d13808b0b0fbd0786e684a3c8a52adcd8071844b76123fdacbf2b90":31561787,"1686f94838ace314719e945606a09a66dafd40847dd3fd352ad3f7a969aac62f":17141051,"17a5ddc86e24f62c04aa15272930275812b5c1674bec50a877528680d5834d2d":17141051,"18116817fcd3d24dcdfd97cb57e9e60472800dae3b8a007f6f36d61d645f699c":4597684,"184cb5cda528eeefc0f75f5d0035d787b71d74af135e3c5608d01ae02ecfb920":31561787,"18577a7ded6b9957c948f2a384683f7ce09def42336c8141eee7ba86b79e2c8e":4913324,"18682fa6aa1c1b2f78a6fcbcb354755094d623e65436ef7821720c5213e11a49":17141051,"19981e67e5359fef1cd6c08a868a42c17b010f1c62bfbf48037d7be55c0e2756":941727,"19e5bfef380a0fd796c335f69776c6d86eba28aed13d5ca8ff5fee2b78e32d2d":3452416,"1b008e03e1de8894a33e534ac6fdf6222ec8fc8c13fb8b5c8485fdcb1a2e77ee":4952652,"1c4640765e806d905cdc4f51158f6f869c78709b9e8a43070877965fa13c160e":4645680,"1c72b740ab793cdc3a8f16913dd6b4e806c77421077dd2d85edeb7be38418598":1410063,"1d41f1f6b67a8c29fa3aabbc7758b766bdd9acdbeec7d1277ab60c8e492c8b7a":1065180,"1d7855f91c3e2b8ef79fbea62707d46ceb8a1ad01834ef6dd500f32a7006cc2c":31561787,"1dbe32811a6f1324bfdd9a0e0fd919730044ee79b59f24b3f36f3e07c69a06ed":1009482,"1ef575be54a310eeace84c52e609f2a8c292f3c4b170376ee6ee3524c0c30316":4371896,"2000f182efa8ce5f69bc3f9e574666b5bc2c0af684eedd32f69d15aa9021ea85":821612,"2190798297bc12505f917189defcf451ab5bd2e815bc05df244dc291dc2ae63b":3428300,"21b70978ce2f3b4da7a06b5de86a09abe3acd30b9eee1b2ebb3582b9bad790bf":31561787,"21d16602a6b21738d2f750e918bc369b01d83e3d11d4ad1f9ce0a9c99599f50c":31561787,"2266df70492162a249ab1c0154f929bd6098b246544c666c1a0d5a24dde7d2ea":803694,"22b91a4436d70b91ab8777c677252ab5fae2bc284d71f977df5206c110e3444c":751671,"23eb1743070efac5a447f4f72aafda69b1985af272cece85a2f0bb08e6fcdeef":802367,"248f47568788ecc351da7e5e07064d4153b4f71e011364ae2c931ffeec4d1cc2":31561787,"24be4dacbcb080e4dba5cd025fbb90113de346dcb49930520f49fed484ac2d1f":842549,"2585ed98d3af0bc949865aedeb390493d591f56870814376e73e4144c41ed059":4372936,"259c60582f49449c226a6e5a369481c68322013f367e459e54c595686c05d4d8":3488368,"2685d8b6530be92a4db4cc61f15a097eb114552be15cb6c1699e9d2d99d24470":4634492,"26e95a87f87e4b0fa9a35524cf9fea691204504453877ba4ac81ccc66af1488c":3490092,"27575113fffad6c45a0bad36bd1823c4f319ed30f65ec134815b67bdae0d9f8d":31561787,"27e8cb59d07bc1043a4b61ad7e15c2ce7b4c6aedc54cfe02514b4ad606f7c649":4534544,"28621d3797a945ca0112c872640686586e77957b5421b0ef95886806b09d8874":3007680,"29ba32235778da3e38cfeb0d7f36eaf8dc37c961ff8651d86f7cae7e29e97d88":17141051,"2a18d88a7365ae7f6cd5786877f483ce17fb89e15c66d2bb0f38e55ff669393c":4484400,"2a690fbcd1b79bc9b99c43d582252720e0900245c82ecc813c8eb05cf063fd0c":800832,"2b7194817c5dd9225ca90c0d908cc92e1d6d1f45625781a5feb037ac568d6a61":3139692,"2c1ace24220c905404bbb1de14bfeda8a391ef8d6c56f3b193a9d3e340d99b12":17141051,"2c969b069b3d230feddd17db2d74eb658a9b33b960d2d40adbca5496c9784e85":4295860,"2e7b8bc9d2569d8b4ae244e964cdc343a0aa3735cc83ecb664be84a37cb45f48":17141051,"2eb77117d9997984fe700c386126865a6ca951fcfb78b3c29b2921a6a770d63a":4940884,"2ece21b28dd7022d36127d17423a74dabf544787dfc1cf614f7b565f93a4a1d3":815353,"320561e2cef014a6d626a64822add3a387c91f609f23ea3b7f421d194075c14c":817335,"32b5e0df493671a223cb5cb32430181cbb7fe6b5562c91dbc3d35410d37e5ff6":3914120,"33b71965ab9c9c533c63444551c9483e811dd540e75e4cfe21d062a83a60b72f":31561787,"36bdc87f8d500861a5d286ebd3ea58df530da87e31b8a233f5e9c46c300c281d":31561787,"3a071ed3d982f6eb6ee116b84067bf70041e4229e43ea65ecb6d7c2796e8851b":3910184,"3a40b2175a114f3ca0ee5501c12e9636ef46f282304b041001f282baf4a5bc6f":2746824,"3a603e20bfe1be86071913f9e23ab5129075bc0a8490151020ac4821e4f17302":43977787,"3a7661a7f5c811c83f05f53008083b042fea0334fc6044ca1fda4982a8d48453":4487056,"3aba0be842bd4c192659c781e6fdce8eb9b2b1fff29a40d22f75da369d59f46f":3261300,"3b1c399511c01c84c36fae5c0524df44096288efdc8236e182b5c97d7ad2244c":31561787,"3b3d9f8f3a034d98d0a476f1794fa79c01e4e98a967ceb6777a66ba2d03ec1e1":827144,"3d6961462ffa711413d513624d7e6399b3560c2b0994daa73b0a45699e657af8":17141051,"3e6f7c2c2425d10824797270b382bee718ff34af2cab9308841c82ca46dc6f20":31561787,"3ef0211d4ae6db21440892f180f2019fe2bfc110a330ffa9d2eca9665e4f2bc5":812724,"41d0828d103a07e0608c604102ba4418fcb06e82b3742c1abc6d3ec343673e93":1056424,"427c88732cb93b28d2a947cace79f62aabceb7d6f4438516e85994b14a73b68e":4636028,"456ad3952bcc59d208c76baba4dcef340ee4239416bd760d6fec27f9a16228f8":17141051,"459626236a49158aa555facd23e5f594e2f8416f4ebad32e0548af94c5b1ae0c":31561787,"45f5d413b9208c5f24340ab0e20a63604a572784d289baa2d788deea946f79a2":845177,"476d9731a1fd44811466abf2292523f11eaad57f0fb7a5cd30391e7720c7071a":4628048,"477d9ff69eaaf692e9c87b5bad681748f56da2f81b0dd393665c90f5d6f7d55e":31561787,"4828cb060bd4375f8aabb85fed39c18aca52b738838394546f2ddbf707a6f28e":3896420,"48304e0f0e30cd69a0d50f0fc61ba6ac2d75f86bab70d7ee59f7af14099e2e28":843115,"4915518d1699fb72c390603605d3ead9fb87a8c2f70092089a27df22a7c540d0":31561787,"4927d2bed702141b4ddd8a5e7034b27fb17312fdb7e3cc5f455ccf2e2f6670e0":3837564,"49e8d3bd794b098047f7b177d9d0e6d3e49ac798c2b75bc132149cb46c5bfbfd":17141051,"4a37286742244a130548b79823c9707bc0e56f373361e2cb56402f82e862c2b0":2532960,"4a5e5827788060f1d718a8132b69440929387514a045796e9b77f935db68c055":6506248,"4aed7734152ae0045d1a69ae49c86cfda18f53c61f90e95e1d1de1c7c7c3b033":31561787,"4b0ce319e7c8f7e1836ce18cb6522c83268e8cff54f2a7f5dcef270250a44475":17141051,"4b45f14dbea40d368093a13563fc1ca48457ee70c1291c82b206f3baff210081":4627200,"4bafad5fcc0e771ed82233d1e99d69dcb96487b430702f7e688615c8a61f3df4":922482,"4be647536631440bdf68c59d3de5720d8e87a482e0493ff41767488b4df1731d":3738856,"4d91839726b960e70b6d05c53d0cffd16262832b1c0e1ea99d66f412dcc6a239":2774540,"4dd6a91feff71e745395dcc0d52f885848ca0d843d5f70628ca51b3be1b70b45":922077,"4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c":43849787,"4e9cc10e8ff4a4ed64fc90b45835385690e55f49b40e8efe471597d2e3a9cd24":796159,"508bce64a8bc906a99043ad2f4855b4662e06f8827c1c6a75ab83181b4f17f81":3739880,"5157bf2e08eeac7b98703bf50a14653eab84607bb707a00db81585f61c814a6c":827023,"51b4ee3f828d10015464523d0b4f5a6c086b0b2a9bde716a581001cf6c260366":860035,"525f412f0d210536c2933c78ae395fa0bf2b5ee6cc5dda61ebc2e79410ebaee4":9348172,"5413fca6c35cd9c50157df1ebd425d6ca02713bfedc1ba7e5fb3050a437b13b6":31561787,"5480719a5a8ac43acdf28db1c89a4d60837a475e1120ea0c4e021c4d5b7e6fd6":17141051,"54ed331d3435e2bdc5b02462180197b77631f466fc0e61897b5469449857dd2b":803078,"559ab90d723a58c1f1e2ab7cc12137bc667af5ba3e325e3eb30b5cdc930db520":43849787,"5699d5f0f6265766c57e8e860596091d16a7ea68e9e181a3310b8b52d79f8b5e":3179500,"56ee63e14e8cb926c394242adc3ed7cc602644c3d33058cff2ce2959d52a6258":904455,"57157545394922bafc52ec143923d56b3fe59cb8101191bb2293e0d701aec731":937488,"5761c39887a0e0cd3dd38d22cadc31cecd2a43b0514c4bba96b426736e7fd72d":3948180,"585a265757c071f5694d1bb7e65b73f38b1d065a62cda61510fa6c54fb87d2c9":815278,"591e3465c6e5e8920e911cae36e1d92c61abe92b2d5ef9bf2f1d8b5825bba20f":3193340,"5972c834218c7beea241dc8fe77c2e577a8d8b4eb3d3dc286d10ad890c64d374":3421640,"59ae659f9bb63e4f81f474fe3c03d3f4499434b5f9e779fab7c12a45f31fd562":43849787,"5ae254fa9b15aa182e70fd2a6186b1333c63a29a48043a9224c6aa4fcac058ad":816054,"5c69f0c81f6198f5615ac5aad9d89eb81a46ae8ea396a9e8e274a76409d35e13":808315,"5cb217758bae05877bb3f0c2f612e4e7c1e4cb03c10db11f4a47098d7ae62919":1443222,"5cc6a76611dbf86219f109141533606b15ecb34eee83673bb86b2c16b14734db":769669,"5cd149601802fc8a18124a1c1306144dbbedc058630c4ddb2d53aa76fa9c7c06":43977787,"5cdbad076c8f5b11e3342f5011e9f56f22558523ca82aec9bab621ddc7614bdc":822509,"5ce5f840335d9cbbbd76ef160ee2566ebe239d820d66a827996f40dd01467a92":1104678,"5d38fe70ff4a50368af756b715b69519c9ee064c27cbceeabc90d4e1a10f25a8":806827,"5deff7093d558768f8c22406449202e27595f023cc383a2b66beed240ed46443":993517,"5df84ca17e4cc76a73ef7d93f94f53a89f37a11a456f2b6373ff19c4ce4ef964":4815756,"5f343589941c5445e9c27ee2d5329b6da65867590a4df79c09532aeef379bca9":2731352,"61b2ea10edbe4cc61e36c833cacc2f55778ed9ca860cd382729060634d4b0adb":809991,"61bc7db24d3b6de638a02a280580a273fe0c942ecbe8a8204b2f81978211db22":773211,"63146b49ce46ba1283b6956e38efdd4899d1a409cad9d2b6a06cbd4e32ca0808":816287,"6322e296d4fecfe395a8d5723da4ec37ecbe6d7613bb1dfcf4b28e2a47498b68":31561787,"6435d3d9d766159fe192ab90892540b438ad7adb7ab4ea4049f68d0b4cdea3bd":843133,"64ebcb5f6cb5a954ced615e48a44a85e77a644e4910544014b299b8ee0fa1b1f":810653,"64fb95c1f2c782cc76227b5d3a09e08cb30fea7b14a27aad69b929ad25f24401":3067772,"65ea0db8e658435846f297384face62dbf1804cfc92de8388b0e368e6ecc25a7":17141051,"672b334afa84011200fdaee02c2fc7810910c35ae9ea7619be073c851703ce9e":845017,"6847523f4d5df9425cda606e73f404c07e19452dac7659bdcc92743c46cba3c0":3214628,"6961ce07f38e6c113a70855706aa7cad4cc828f986d1751c33f14699f885a2e8":3016612,"699b9b59fe3acbcddf831380024b2e139f2cbe225dce96d59ade2b159318f58b":3572436,"69f730becafa48e3bb2c244eab66456877c08959a02f2bd5519b5a3088b62f9c":810073,"6a866911427f2916609ae89c7f2f04a78de3fdd8aa183039ecba986635d4f246":818770,"6ad2aa442cc04398bd06b4f03a1027939bbfbaac5f87b3d21f667406f4f62704":965143,"6b2f36c13a98c677af7a5f4e0087636fe2af44e004dd142add1ac2207cfa8ad1":3166552,"6b7ce057b54ed983eb47087254ea8673e20a857739fc5b57874c80c3301bb91d":820200,"6d22da90905873c2793d0805e34e5c27901b16e7e7a7a427696696f67dfe1f0e":810273,"6db8c20803d5f9c9fff2b6c3950f5bda4a9fa14aaef1d92818f8a3d53fd850f9":802191,"6e129305669e4b79ac6fed8f9f4bea3b7f1372440bc26670d94b40a4f3398164":2782328,"715f9f444dffa0b39e71955c28bffd30afa4cc8300a192ec8fabb766cc5ba11d":31561787,"724b358d399c6b23444de36d76e9e2630c7024c29d9e617323b820a11631535a":17141051,"7291cab3ec483b8cf524da96201fe947dca8c550132be21a06badeb946b5c079":17141051,"730c6534e78e36115aae8df060359b9c85db5c7c6c43279f3eb76c3fbdd7f80c":869060,"735881c99ff303e55eb2e92a3b86762523d5dd1a4797b2574b851062051426ee":31561787,"744c61ec0b987c44717f192fcebda7c2a1ac34f5cbfb56672771d28ff79c82c7":31561787,"74880047539925630601d61aa6c29a0672046236ca6cf33eeaf6f6f6690e914e":4359552,"74ad4234a0a9cf57b21d99b34fefc14f7c731d7e76da7940eb0155c13a234b5e":3207488,"74ce11b041bfc527eedded78594498419c781c81a3fcb3384a3485af70cc2325":965095,"76daa9a49e393e50c865c889290e4dc36e9453e5e1ec9df7b9f3bc39ea782537":785200,"77f61965a24b93eef9805d32049791b05fdc351ec4b3dfb938995f947390149c":832895,"783abf3abe075afdf8d85d233994bef2c3a064e935ab1bed946820aff6ac002a":814404,"78429eb7f544361061c9d9ec2f0872adf30b76e4c9ef3dbaab1210a0f2aa19b5":17141051,"78f7e6e1435cc2d4a29cf597f493187fe29ddb9ce9d3766c287e2e6d37052d01":31561787,"7a543087d4e9c1fe2f6b6f735b5e31aeadab80235e734c0388278722042ee3a2":4050348,"7a96dd363ae9b4485aa254ddbff042223a565a20bfe5ba0ba29b94d8ded0406a":17141051,"7b16e4e64f2776c73d87db01922c091738566b6a6092a42488cbaee1385cb4ab":17141051,"7b75fe5ee12743c787a393489d8810adc3ca6cefe0142e8993227dd125d224b3":796935,"7b7af0282dc5f4d8805b9a298c2fa828967e3f09ca10f1942ebeea0b2cfc12fa":31561787,"7b854f1ec5a485dd33efd7c1bc01dd7d5a57f566957c5e47722af333f0ce9157":31561787,"7bf002db37c10d3b114cc5588d7fdcb16c57d0fd1e2c34354c22cc9f0b6c3c29":812572,"7cb30cbc0a86e242084756445268a2346136771c92b884d9b4ebb077f67d5507":43977787,"7cd295383c46824c05a05db76b543d3595f2516537dd22b77190a45c8919224d":803212,"7d25655bd15f34d77db5d2cb96a51c7943c5528f37f83b677a09bb0ea4e4f59b":808082,"7d51237c0a07027dcd61643cfbbb0f8c48597d19907ef53d2cae9d6bec2cf25c":4198436,"7e4ce4102d159b1d0154193859ee36e26232ad6b1bc656fd9de23ebf530d67b0":31561787,"7e8402da61972dc2fdcf7147c7f1e12f7916a6d9349514ee7a731288357575a9":31561787,"7e8ea0279166c72b0b430327533c643a88f26e80e4a9f9f294244a84213f3e6d":31561787,"7ed39f1cffbd68a27ddf05bbfe068de2060f1d7e69f1a20e27ae923551dd7393":4347672,"7f54ba1554b7b1a89299a0ec5950535432f062b50a5f8c9bcd664a2444fa882a":922599,"8017cbf812bae400794c424699b89de90db06ac7a4ca67a420013a9f68b270c1":925360,"80e326097655fca75f841130da3338a849aa245374e1616448bcf37b9523a05a":31561787,"811ac8f9dcbd12706e2d73a7057a7bbe6b9f0607d15170ffe9439977e8229b41":4862412,"8282614894087e4ffab325cbdb3aeeba35677f770ef8f253c189b392fe1f4d52":1109000,"83266ea604611756d1c3c358d7bed1fdf79a646c1f701b42c1db501c237c0f3b":31561787,"8524dd4c93ffd7f0ae7be32f77a7c14fea7cdbbebe34ea6ad0ec368d5ddd8b13":9219192,"8542e7fb2bfa3a11b89f8392b8adb0dbbf863cd34569488b7c4535a91c3ae6b4":3631332,"8795f4c5e19b4a196c9ed394c275a28a09e5ddbbf47ae16faa4446bf2b8bc7d9":3066048,"87c6752ea908f5f0347c10ac0cf7d80d9c2f4f20c81c90168f3e8230b56d4440":4824120,"87fc7d825b65eaf53d53efbd7f95125b8b4b92768b763a73ecf569ebfb789992":814564,"8895bebb290adc2a5ef46710d81be13d341883a8c6c233e0c060f968df0deef4":981226,"88b0caa4cc6980d632801cb2b1950748f1dc43ad2ac83678917ad86c720b5cdd":31561787,"88fb3a6e2cc4b936313596eef445a548e63e1ca3ef0dfa54b88229c3ce877116":31561787,"89a3deea4ae7d674fb46a4dae39135dd4dfaac9786f2868d0b5bc5c0aca2ef83":817574,"8a6a4de992ccd47bae4227ec6420866374137d6cc88ed6e8b2f16b36322a9d37":981300,"8a90d17ab2798509e639e544caa1d577f7cf87c31b9ab7e53890c8d1d59b6eee":17141051,"8b21914804625b2777dae7fdb636eb78f02a3eb8b7bceaa50f29ac740961da93":4133192,"8b51480dfc4ca2d7a08d2bfdaa9e57353ca97e6cf3d5f9aba4c0179d3665bfc0":886410,"8bad431e07b062ba47f363b76e4656cc743fd608316d8a4830a4315e44ac9abb":5195132,"8c3038afc15c5a3f7bb3c6fc4c4962907632b6f6d0ce7444974504bef19ef57b":832855,"8d19c43df2142696227eb3462c6693bbc8c62cbd47b9a7372f86df2698864438":809195,"8d4e3141868efd410eb86c2b60d41aa6bc6b46e4c4b2c0b85e3792493c69d802":791280,"8d93c54aa5e2044c416ec680b5ff9af0227bd698521666e8b1a1ea1b041fbae8":863591,"8df29d9494d19f47fd5d97c6a73474c6f657e9f81c1a607c431d02befdf3810f":31561787,"8f0cdff0c5bca8ed24d91c415f428d8b208f4991087723f38c1c28b59896de89":826064,"8f2151a7fb75454f5167a8df8758ec02ab02c0302893851bad7caa6b729822fb":4344092,"92d79e2725718b84aed486473bdfcbe6bba3e7094922d4bead8a121cfa346372":17141051,"93427195fac4125722ed778707478ef78cb77b3fdf1ed5b93bee9fd36e30a8ec":793049,"93d4ca4412db269cc4164cbfa04c08edd0f65690c8264d6215a0522d4a13ec1a":3075948,"94b660f37c9c29a904b48498a7202846faaeef16f30668f356336c29cefc0f63":2808304,"96efba97d4bb93ab362e5569bea0f115184d2f68d63b67305ee663c18e32fbeb":6449612,"970c98d174fc01e0339fbabbf45af36a4be3f26f819ec1a5ea1189f71e091889":796275,"992bd4fe0c88dc5693515c5e872459c32bc43329db775d3d3349d480449354ec":2623776,"99c44e9690a7ed2c1f13468765c3b1db2b8a8ae739980e4056d45dca613a1966":17141051,"9ae0beed517ad39a95b4e1ae95be4ddfdeba8b004139886d40a3a50874e16aa6":835773,"9cbc02094ac2ebd75211b3bb6789a9d6fa112ce3c08e897f1645f18b21fbab00":925436,"9d15df58b60048366de4f7b6e727157ffdaea3a0fd1c1759ce232b057e2f991c":31561787,"9d701f7b9c7472ff0a02154983d67136ef50052b5955fbf32ced0eb8377d235c":4847184,"a220363d60391f7ce3df8ec9785424dbc00c24d5786d1a4308cf8ca3ed3385c2":798793,"a2dd1462abd17cccbbf3fefc562131f06b293f8ff6a5efad73ebb0176810d835":772941,"a34fc5cc2f52733f64e37f8512cf1ddc4723c08a7a1a59d01fc2b6e641fc2280":31561787,"a3fee2fcd39df975da28666c536adff60147dce59062fca6097bb42fb2a52500":17141051,"a6a856a89acc6bbf970b6c5e51fe705bee6fe2b8007a3c31ae54ca2c6fd69aad":3149580,"aa0efa194b3dbd2da129ba0b8db8ef139126cb0914e57072f62061294746f1e2":31561787,"aa326306c177e11129de5bfeba518abc499c0b6005492766748a9c9ea6f4c712":17141051,"aa50a74f15e9ef8cf27a5b905c17037bd9d67883afde71b34c4138f9507fedfc":4655776,"aa7daf6cfc85c0cd2c10e2944d66f6da55497c9c6408789f3adfded4074c2fb1":6385944,"aa98c415e5beb1c5ee2f7d2508a3bbba949be223d7d9e5e1788ad0ae8598dda5":17141051,"ad9750f3b41cb5686e561608271a0dc935fc827bf43226e579a6f48a3f6b5f11":4625968,"adae8854b9d17cb4c2b72ec8a6a67e44a3d800497b5bb360376d07c74f88688f":2044456,"aded6993c36e440284d11cec3f6b8aef9c0e43188a772d80be342a713adf223d":772004,"ae659d7045fc2e5d6ba50583586a5d94ee4358d92c019847e37b57a0e627faa8":31561787,"aea901a6bd8722962551c0349b8570af684444028b62bbff465be9931e6e9800":4793596,"af01dbec5a1555ddad7c4b19878ecda00e6f9d179ca76a40ab2413de6b081cb0":4197836,"afb882ad10c9540c12fa105e1e5418a54ec8117f11c4f17d998adf1d445e308c":5017972,"afc1dcb25774e61f513fe722e037744a18c23063ba799bb01f5cdec5cc79b502":31561787,"afe891a57dc54974e322fc30feda41f32b5d7d2697a03bfc649dac5e079ae81e":3518528,"b06349522bf053e4a6f01efc4d1450e4fe35717a938a82831988c087229c9619":795349,"b0b59716bcc8f46b8dc6ab5c32a2732acaad42a5a6d9ae9b472526a1bb0d71d4":31561787,"b103314260d3979df36ad51a51095d81f5b306619a2543451617959822edacda":809319,"b1c9763567bfa24082fee43a9c4cc05b8ceada949fa52f6686b11f70ce481238":3419024,"b26291f063ce216a74239275f0485534a38111203e59d42a2a56ba62d6eeb196":8617516,"b295dfefa7022a62e105276e8c39fdfd67bffe588f4fd78583edd4e04ee0cb3b":4964208,"b2ae22b4d7bc4295d25b8a55559ebbdbd8f728bc8de5c3d6f110bd44ce7d8962":2542096,"b2f51df0bc14b9f89a29d39652a80167ef413eb1579957ecea825cb0a7575c60":4256516,"b473f6fe41cdb7c1dbeeb714fc50314feab77b0af2b2da6f7830ee14492dd847":3504820,"b625d3dcdfa2b4bbec496c9a0a30d169c917464ac5ea75506c0699972fea95f0":995429,"b63c8d5f8fdc1fcb8bbb2d20c751faab94af67ee1822427665119c93a11f6596":17141051,"b7f9c70823052f60c257eb1c4eff893abea3648aa9d1c23c8774e1e5ef061434":31561787,"b811d67aca11e12e6bd956c1b4a1e74c6162d71e9ac259bfff415fbb90c3f666":3319896,"b9392fcd9c53b802628d33a160f6eb52ca3d25a07ec9e015ab93b6bd5c7e8033":796018,"bb4922718f8ca6d746ad090c0a88110a664dc050ee3f311bce33698b4e1679e9":4030624,"bc9fe1743f2ef0b91c71506c47b0344ef9d3ce6047becfbced81c6c6dbb6109b":812108,"bd18594ac5a7f1d9997e7ea5bd80272082219cf8b1ce604766e4f207eb86abbf":17140836,"bd7148a6eef3df7d631f4ad1ebc01cd5770404a224c3c35eb54a901ac5340563":31561787,"bd9b65504acc6d9726dd281f7defc2adb7c2c22d0688fe2f84697de25197c8c5":806952,"be2e4b60b2be35d8f32e3f68f0a3a567e6a4a27c521d5a9fd6017d1e47599e37":31561787,"be8fec4866c9ed2cf669adaea2e259c4c22f34838032eb0ee117c10fcb968c4c":3936428,"bec08e5408932c3813ccfb565ab7003d334dd6ca148c9d2bd074e17b8c0be1b1":31561787,"bf36943053883d6c0fc98c2985f676a0a37042e796bad0e3df0a813d9d5393f4":843153,"c09588ca5662b230ed65bd39a07f58d9f7dd21c3a19e4aeb1bff39bf3b297c56":807708,"c1df823cdd116180ecb8c22b3a76e8f6cb7d0eb9df55363fa2f826e5c194134e":4082680,"c1f182330fb8c80778da36dd6e5bde59464db2390f623ea62817081cc759695a":802440,"c2acd9241eb8a1e5b13a43efa5723628839d6e3b3dc7b93e2f20990a6ab81e24":2856724,"c461749c8315f6417104cf4df32e5063e86cb101203f9629512294c1c8ab5337":17141051,"c4fd3cbcec4e7c8a80b7c0656092fb482b9f266b1e8c6cb171f81af394f0f899":1097357,"c6b2150c85a18cae437d4e7245ef29d4b3629b2c611fce812d115a59c3b80efe":1109047,"c815273b31074492eaab0ccd78d33d7ac16f94088707ab2492abaedcb9ee0b75":31561787,"c82fd6ed3794b79fb9dde0718a22324502a408a9eca73497b5d0a4b8024ec6de":17141051,"c901d1f5910315e0791720fa6f1275d79565e59d85013cf66b2f98cd9ba58ce1":3303648,"c944e753f298bbdf6506388de7257fb48cbd12c83e2807e2c284fc323771895b":4397908,"c9ef83603e41f78d41fa601ba9c7196be58518bd964bfe364f325665bc8bc7d0":3860080,"cad75f2c3eccb9545b571ca32f235e6ffaae6d8a77bfa808cf8068948c421f10":802190,"cb152765d1e71ea3cf96fdb339c764b7201be7b9ab32e20cfebcf16a20fc0939":757250,"cc07976874c905e859918be71d3fe993c9ec8696d986db2418bb1a16ff4ea500":4517876,"ccb4c31c9e1899d77a200e71a86958e6ef6c8649627d0bbf3f873b57d9f236bd":3970340,"cfa6a9e601d74686b117f041eb1ad9de94c34219110b67367d570a9e27026a46":808888,"d0cbd7a04e20c3a45bcf29260967db26a97c4787c03a9d867df0465bc104cec2":820820,"d183786cae59a5df06d5b00c58e3ec2a5791d302240a65540fc6a1da2b66eada":3864788,"d242745eadff6f345784fccf1d58046061501b28c8190ba5912a9da5f056cd2f":4691708,"d26e1c5a01f917c38ccda17d1bf116024ac4d988105e1bbf70bc5e8f9191c57a":31561787,"d27c676d9d761c2abfffec83956e32b2923f3f745b56acdbd84c49d888cdc94e":31561787,"d2c285755d37f710458f1a49db5391a123e4e41ca7bd9829dd87cc61e4907ee6":31561787,"d3374ab5267a73ee1aa1d926a298bd349426835f40856991ee959bc5cd4f9fce":4662492,"d37f72bcab6e7bc52fd223350f95521b5810bb2486a97275f86077988fced3f4":3515428,"d43baa7ab565a6cdc2bc230a4ab6fcaf7b4a871e53e42cc7128e55871ef36086":31561787,"d534a8a29537e2539cac09d23360f27291765a030d424e108b9b0cabaa593672":4820648,"d54b9bc278558444c5c25df5ae7339b73eee55cf79705f19fec672b6d55d959c":3359096,"d729397a42dba5801f330927a9956527161d6e0711b59fcea7cd2e862e6f36cc":1065636,"d7d7b364673f633763c9f8f2e8ee9c7a184e92f4086e8b84abe870a2a8dbe5d5":3540052,"d891404d1436a7334df12539fe30a26f9e9f2b80bd42fdb8b5f8849e8a1e942b":4057188,"d89eedf6cbbcb30d7ed4b0b092189196ac2b010ec0c3ede33a6676b17ea1c95e":801522,"d9f46182823d5bbc84201252b2dfcac28f63e561f0ec827ed858f241864c9def":816726,"da044600f961c4c977e747cc9fb8afd4c05829629033d344a575a93807ea1cba":827026,"db5c9415591f8a35c5c72046227b9c9398acade5df8afb5e6ac9f11f7d6650d5":17141051,"dbfd4f8dc95da9c575164f7fc95ef00a2fb5f7d9f51b656559f99eeebdb57c87":3054364,"dccff06320cb87aaa6f93c246038b453d0d0c6f47fa3acd1162f104ac6a2c43f":5155408,"dd57e1d68316ae32f9ba3f77223f317ce39cd1ef72e69e6b06b7c1d1ba954052":1056197,"de4bf2b9ffb4d910e32720ec3a43655fb6f4062ce5219332f824fc1bdca7a5f4":17141051,"de8af5f87e231ee4016cec4bb482e6b584cb1ca34dcb624fc7b8398f25bb35df":952371,"df3c6b7e9aa74ab4cce9f4ec73a44aac80be05fcd41ae55198a92c07c5ee3109":807623,"df844b3a6df906b2e0682fb7765694f35b351854db00f964896d9c8c365fbff3":31561787,"dfed9c3e08e85a22feac7748a20fa981dca94f358115af2f45d704b9cc944cc8":823444,"dff594318ab7d8b7b60b844ab98ebe6b932ae8045fab15235404c787715965b3":1359697,"dff852d317f80169899e2e1132277cf922fa7a117b060e09a14dd19c0e1a02b8":4214476,"e1a1298cc2cf3968f3d7cc3b36bc463a4e1bf154272e8fb2f15142b54edc4349":894960,"e2610211d3b9577d012638fe7e7e74ed7b4b708ce96b9e792e67c282a6492daa":4636248,"e2b30db98ac6706efc893067a74e51f36f015a8f820fe8a4f0f5052fa6a22f30":31561787,"e2ec7b13ba6148eba309244ee17dc935f1b71e95bbf57154216f6247877abb7e":17141051,"e33af359fd58c8958104b1b74b3ea302800ccba2f125c1629e09d7f9dd9a3804":31561787,"e37ac6e6f131704c85deb94a657aa20afbb44db2879f44aec9c33a34f4467587":17141051,"e3887341f18bcc7787d9b59eb1229b56eefce18d49b7ebf1e62c55d65a377321":31561787,"e5f50fba646e0d3cedf2957575aa84c3bdca6798ce32ccd63c956fc043d774a3":4489412,"e661dfdd88aa9ff9606f237a60c910d97c2e710960199589579f628c5d8aa899":4355920,"e7542557fc6dbafacddae7b48e67fcdb07bd67b3fb55a76139edf366eca5dbdb":17141051,"e789be33dfdb639e98f5cf9eb01aa945ec3c882f68f3c8860389cf846f0112d8":4605984,"ea3cd4ee09de190df265c78d84260e277a9a8a3ddff05eb55d72afe7fc0fdbf4":17141051,"ea44d146f6b4614586654d91d7b677ee617e2367be2eccd72e81aa0fa359b92c":2832156,"eba6bd9575251525f1941640ea0b6527a06e72a46421579eafea04d635ee20a8":4990588,"ebe0ebd2e652a03e2f23c2209b8c297930df2c5da9391c4afe7762ec04af899a":840767,"ed328e589a3ccd70fd3ce7773fc3c01d8b7b18c687464cacf17fd40a8c0daadd":811353,"ed8bb4a811e1c45a259e91052080d25e5c8b4e2df0e59cb1521c04a57855ef97":31561787,"edfb7eb47b98a2689b804ab3614c31b24f1257aa54b1154da3d85e1ae8152d9f":4128360,"ee4b8ce15c8e1237c5f7a2d04741341beb0a5d5c09820f7ec08f13ee2b212755":815154,"eeed3d8c2c78ec7011b31b2419e1d2dfdf2a7cc0ee0dbb1fcd164c934cb5d328":17141051,"f0a31e26b381d6340b069da4d505e11d18ac91e42f0189d37ed5fe6aa3685ed4":31561787,"f27814dffca6102255ed7a338f2a83c16905a07e09444016187c768aaf9ac7b6":820048,"f28d03817b718806c9262e3d76960efb8cbd04d0721307c8e23edcae9364150a":31561787,"f3d1aec4ee5246d6a6ee5dc7ed4c6b18f6071c7baca69bf1344aef675b95515d":3356348,"f456a49e437ccb4a547e4b51480e29c8b83f11e26a3713af35b078cd4dd255cc":4320484,"f687821f4074063031b7857bd61232b4ef520f3cbac5a80d59993b27bf10a032":4724124,"f70a501324743668b031bee19cd001a66839e8e5dfc0b4a1c44d5ea99d4e8d66":31561787,"f71f279069e19a9a9317fd4fcbdffa6b2c621ee6fcaa369a92046fb7fb572735":1009700,"f81f13eef703a4e0650ffc3138a0f4bab7b6c8bfd173ef1b7bda68d16b8bc7e8":17141051,"fa6c8220d3f1c41eb75b720859971dbe3acb6bf63691656c58faa4cdc28d918d":17141051,"fcf1f5f36dd586db7078e938252f17ecb90ae6f2d1b28952fc3878738f81336a":31561787,"fea6d0e1ea5d5e8e5f7207e4572867fb8f8d8b3f5f983a33067a06b218ab287f":4367596,"ff7e366ff4228107e58d76ca348e7dea2eb325452363d68e0047e97fb483e40e":793868,"ff987741ff15a5d94fff16cbef28f2b0a85a6e9547d982fad60ac09d16d11270":31561787,"ffc0db5c5de708fb4dd6440b1d6b1e4645ad48a8963d98d9240aec8bb044d0f9":31561635,"ffe5ef2ce3f2e944055e35310bab186f6a70d533a0ee4394adf716a0e383afbb":43849787};
export const TRANSLATE_CHUNK = 16 * 1024 * 1024;
const TRANSLATE_NOTICE = `On-device translation models for the Parano1d World Android app.

Firefox Translations models, Mozilla, MPL-2.0: https://mozilla.org/MPL/2.0/
Source: Mozilla's published list (Firefox Remote Settings, translations-models). Each file is copied byte for
byte, checked against Mozilla's published SHA-256, and served here in pieces of 16 MiB named <sha256>.<n>.

The app downloads a language only when you choose to, joins the pieces, checks the whole file's hash, and then
translates on the phone. No message text is ever sent here or anywhere else.
`;
export async function translateModel(request, env, u, pins = TRANSLATE_PINS) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const rest = u.pathname.slice('/translate-models/'.length), plain = (t, status, extra = {}) => new Response(request.method === 'HEAD' ? null : t, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...extra } });
  if (rest === '' || rest === 'LICENSE') return plain(TRANSLATE_NOTICE, 200, { 'cache-control': 'public, max-age=3600' });
  const m = /^v2\/([0-9a-f]{64})\.(0|[1-9]\d{0,2})$/.exec(rest), size = m && Object.hasOwn(pins, m[1]) ? pins[m[1]] : null;
  if (!m || !Number.isSafeInteger(size) || size <= 0) return plain('Not found', 404, { 'cache-control': 'public, max-age=300' });
  const n = Number(m[2]), pieces = Math.ceil(size / TRANSLATE_CHUNK); if (n >= pieces) return plain('Not found', 404, { 'cache-control': 'public, max-age=300' });
  const want = n === pieces - 1 ? size - n * TRANSLATE_CHUNK : TRANSLATE_CHUNK;
  let res; try { res = await env.ASSETS.fetch(new Request(new URL('/translate-models/' + rest, u.origin), { method: 'GET', headers: { 'accept-encoding': 'identity' } })); } catch { return plain('Translation files are not available right now', 503, { 'retry-after': '3600' }); }
  if (res.status !== 200 || /^text\/html/i.test(res.headers.get('content-type') || '')) { await res.body?.cancel(); return plain('Translation files are not set up yet', 503, { 'retry-after': '3600' }); }
  const enc = res.headers.get('content-encoding'), len = res.headers.get('content-length');
  if (enc && enc !== 'identity') { await res.body?.cancel(); return plain('Not found', 404); }
  let body = res.body;
  if (len === null) { const buf = await res.arrayBuffer(); if (buf.byteLength !== want) return plain('Not found', 404); body = buf; }
  else if (Number(len) !== want) { await res.body?.cancel(); return plain('Not found', 404); }
  if (request.method === 'HEAD') { if (body && body.cancel) await body.cancel(); body = null; }
  return new Response(body, { status: 200, encodeBody: 'manual', headers: { 'content-type': 'application/octet-stream', 'content-length': String(want), 'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
}

export default {
  async fetch(request, rawEnv, ctx) {
    { const refused = regionRefusal(request); if (refused) return refused; }
    const env = Object.assign(Object.create(rawEnv), { GATEWAY_URL: typeof rawEnv.GATEWAY_URL === 'string' ? rawEnv.GATEWAY_URL.trim().replace(/\/+$/, '') : rawEnv.GATEWAY_URL, GATEWAY_KEY: typeof rawEnv.GATEWAY_KEY === 'string' ? rawEnv.GATEWAY_KEY.trim() : rawEnv.GATEWAY_KEY });
    const u = new URL(request.url);
    if (u.hostname.startsWith('play.') && !env.GAME_LIVE) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return withSecurityHeaders(new Response('Method not allowed', { status: 405 }), u.pathname);
      const asset = /^\/(play-soon\.css|play-soon\.js|parano1d-world-logo(?:-light)?\.png|favicon\.ico|favicon-(?:16|32|64)\.png|apple-touch-icon\.png)$/.test(u.pathname) ? u.pathname : '/play-soon';
      let res = await env.ASSETS.fetch(new Request(new URL(asset, u.origin), { method: request.method, headers: request.headers }));
      const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (loc) res = await env.ASSETS.fetch(new Request(new URL(loc, u.origin), { method: request.method, headers: request.headers }));
      if (res.status >= 300 && res.status < 400) res = new Response('Coming soon', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      return withSecurityHeaders(res, asset === '/play-soon' ? '/play-soon.html' : asset);
    }
    if (u.hostname.startsWith('go.')) return goHost(request, env, u);
    if (u.pathname.startsWith('/translate-models/')) return translateModel(request, env, u);
    { const big = u.pathname.match(BIG_DOWNLOAD); if (big) return bigDownload(request, env, u, big[1]); }
    if ((u.pathname === '/roadmap' || u.pathname === '/about' || u.pathname === '/film') && (request.method === 'GET' || request.method === 'HEAD'))
      return withSecurityHeaders(new Response(null, { status: 302, headers: { location: { '/roadmap': '/#Roadmap', '/about': '/#About', '/film': '/#Film' }[u.pathname], 'cache-control': 'no-store' } }), u.pathname);
    if (u.pathname === '/.well-known/p1w-features.json') { if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
      const got = await signedFeatures(env), h = { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
      return got ? new Response(request.method === 'HEAD' ? null : got.text, { status: 200, headers: { ...h, 'content-type': 'application/json; charset=utf-8' } }) : new Response('Not published yet', { status: 404, headers: { ...h, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=60' } }); }
    if (u.pathname === '/.well-known/security.txt') return new Response(SECURITY_TXT, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
    if (u.pathname === '/.well-known/apple-app-site-association') { const ids = await appIds(env, request.url); if (!ids) return new Response('Not found', { status: 404 }); return new Response(aasa(ids), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } }); }
    if (u.pathname === '/.well-known/assetlinks.json') { const l = assetLinks(env, await appIds(env, request.url)); return l.length ? new Response(JSON.stringify(l), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } }) : new Response('Not found', { status: 404 }); }
    { const m = u.pathname.match(/^\/mining\/pair\/([A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4})\/?$/);
      if (m) return new Response(null, { status: 302, headers: { location: '/#Mining/pair/' + m[1].toUpperCase(), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }); }
    if (u.pathname.startsWith(PREFIX + '/')) return handleApi(request, env, fetch, typeof caches !== 'undefined' ? caches.default : null);
    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/gift\//.test(u.pathname)) return giftLinkPage(u);
    if ((request.method === 'GET' || request.method === 'HEAD') && /^\/(s|l)\//.test(u.pathname)) { const sp = await storesSharePage(request, u, env).catch(() => null); if (sp) return sp; }
    if (request.method !== 'GET' && request.method !== 'HEAD') return withSecurityHeaders(new Response('Method not allowed', { status: 405 }), u.pathname);
    return withSecurityHeaders(await env.ASSETS.fetch(request), u.pathname);
  },
};

export const ESCROW = Object.freeze({ BLOCKS_PER_DAY: 2880, LOCK_DAYS: 45, DIGITAL_DAYS: 7, MAX_FEE: 60_000,
  RELEASE_GRACE_MS: 7 * 86400_000, REFUND_GRACE_MS: 7 * 86400_000 });
const escrowDays = l => l.kind === 'physical' ? (l.handling_days || 3) + 2 + ESCROW.LOCK_DAYS : ESCROW.DIGITAL_DAYS;
const escrowDeadlineAt = o => (o.escrow_at || o.created) + (o.escrow_deadline - o.tip_at_create) * 30_000;
const ACCEPT_MS = 24 * 3600_000;

const escrowOn = env => env?.STORES_ESCROW === 'sandbox';
export const STORES = Object.freeze({ HOLD_MS: 10 * 60_000, LATE_MS: 60 * 60_000, LATE_PAID_MS: 24 * 3600_000, REFUND_OWED_MS: 5 * 86400_000, SIGN_LOCK_MS: 15 * 60_000, CAP_COUNT: 195, CAP_CENTS: 490_000, PAYOUT_WAIT_MS: 48 * 3600_000,
  SESSION_MS: 30 * 86400_000, PURGE_MS: 90 * 86400_000, MAX_IMG: 400_000, MAX_IMGS_PER_USER: 120, LOCK_AFTER: 8, LOCK_MS: 15 * 60_000, MIN_CENTS: 10, MAX_CENTS: 2_000_000, KDF_ROUNDS: 300_000, TERMS: 1 });
export const STORE_CATEGORIES = Object.freeze(['Clothing', 'Accessories', 'Home', 'Art', 'Collectibles', 'Electronics', 'Books', 'Digital', 'NFTs', 'Other']);
export const STORE_TAXONOMY = Object.freeze({
  'Apparel & accessories': ['Tops', 'Hoodies & sweatshirts', 'Jackets', 'Pants & shorts', 'Shoes', 'Hats', 'Bags', 'Jewelry', 'Watches', 'Sunglasses'],
  'Electronics': ['Phones', 'Computers & laptops', 'Tablets', 'Audio & headphones', 'Cameras & drones', 'Consoles', 'TV & home theater', 'Smart home', 'Parts & cables'],
  'Crypto hardware': ['Hardware wallets (sealed)', 'Steel seed backups (blank)', 'GPUs', 'Mining rigs', 'ASIC miners', 'Node hardware', 'Cooling & power'],
  'Collectibles': ['Trading cards', 'Coins & paper money', 'Sports memorabilia', 'Toys & figures', 'Comics', 'Stamps', 'Vintage & antiques'],
  'Art & NFTs': ['NFTs', 'Prints & posters', 'Original paintings', 'Photography', 'Sculpture', 'Digital art files'],
  'Digital goods': ['Software licenses', 'E-books', 'Music & samples', 'Fonts & templates', '3D models', 'Courses'],
  'Games': ['Parano1d World coin packs', 'Video games', 'Retro games', 'Board & card games', 'Controllers & accessories'],
  'Home & living': ['Decor', 'Kitchen', 'Furniture', 'Lighting', 'Bedding', 'Garden', 'Tools & DIY'],
  'Health & beauty': ['Skincare', 'Hair care', 'Fragrance', 'Makeup', 'Fitness equipment'],
  'Books, music & film': ['Books', 'Vinyl', 'CDs & cassettes', 'Movies', 'Instruments', 'Audio gear'],
  'Sports & outdoors': ['Bikes', 'Camping & hiking', 'Fitness', 'Fishing', 'Team sports', 'Water sports', 'Winter sports'],
  'Auto & moto': ['Car parts', 'Motorcycle parts', 'Tools', 'Electronics', 'Care & detailing'],
  'Services': ['Design', 'Web & app development', 'Writing & translation', 'Video & photo', 'Tutoring', 'Repairs', 'Mining setup help'],
  'Handmade': ['Bags & totes', 'Jewelry', 'Candles & soap', 'Ceramics', 'Knitwear', 'Woodwork'],
  'Pets': ['Beds & furniture', 'Toys', 'Collars & leads', 'Grooming', 'Aquarium'],
});
export const STORE_LEGACY_GROUP = Object.freeze({ Clothing: 'Apparel & accessories', Accessories: 'Apparel & accessories', Home: 'Home & living', Art: 'Art & NFTs', Collectibles: 'Collectibles', Electronics: 'Electronics', Books: 'Books, music & film', Digital: 'Digital goods', NFTs: 'Art & NFTs' });
export function stCategoryOk(c) {
  c = String(c || ''); if (STORE_CATEGORIES.includes(c) || Object.hasOwn(STORE_TAXONOMY, c)) return c;
  const [g, sub, extra] = c.split(' › '); return extra === undefined && Object.hasOwn(STORE_TAXONOMY, g) && STORE_TAXONOMY[g].includes(sub) ? c : null;
}
export function stCategoryWhere(c) {
  const ok = stCategoryOk(c); if (!ok) return null;
  if (ok.includes(' › ') || !Object.hasOwn(STORE_TAXONOMY, ok)) return { sql: ' AND l.category=?', args: [ok] };
  const legacy = Object.keys(STORE_LEGACY_GROUP).filter(k => STORE_LEGACY_GROUP[k] === ok);
  return { sql: ` AND (l.category=? OR l.category LIKE ? ESCAPE '!'${legacy.map(() => ' OR l.category=?').join('')})`, args: [ok, ok.replace(/[!%_]/g, m => '!' + m) + ' › %', ...legacy] };
}
const ST_RESERVED = /^(admin|administrator|root|support|help|official|moderator|mod|staff|team|security|system|owner|parano1d.*|paranoid.*|p1w.*|noid|noidium.*|koajent.*|store|stores|shop|market|null|undefined)$/i;
const ST_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS st_users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pw_salt TEXT NOT NULL, pw_mac TEXT NOT NULL, totp_enc TEXT, totp_on INTEGER NOT NULL DEFAULT 0, totp_last INTEGER NOT NULL DEFAULT 0, recovery TEXT NOT NULL, display_name TEXT, anonymous INTEGER NOT NULL DEFAULT 1, ship_from TEXT, payout TEXT, payout_pending TEXT, payout_due INTEGER, tax_on INTEGER NOT NULL DEFAULT 0, tax_bp INTEGER NOT NULL DEFAULT 0, tax_region TEXT, terms INTEGER NOT NULL DEFAULT 0, verified INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0, paused INTEGER NOT NULL DEFAULT 0, pause_reason TEXT, last_login INTEGER, wallets TEXT NOT NULL DEFAULT '{}', wallets_pending TEXT, wallets_due INTEGER, accept_off TEXT NOT NULL DEFAULT '[]', buyer_wallets TEXT, returns TEXT, payout_since INTEGER, escrow_on INTEGER NOT NULL DEFAULT 0, escrow_auto INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_recover (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, message TEXT NOT NULL, state TEXT NOT NULL, created INTEGER NOT NULL, due INTEGER, fin_nonce TEXT, fin_message TEXT, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_stores (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL UNIQUE, slug TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, tagline TEXT, about TEXT, policies TEXT, links TEXT, logo TEXT, banner TEXT, sale_pct INTEGER, sale_start INTEGER, sale_end INTEGER, status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_updates (id INTEGER PRIMARY KEY AUTOINCREMENT, store_id TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_listings (id TEXT PRIMARY KEY, seller_id TEXT NOT NULL, in_store INTEGER NOT NULL DEFAULT 1, kind TEXT NOT NULL, cond TEXT NOT NULL DEFAULT 'new', title TEXT NOT NULL, description TEXT, category TEXT, price_cents INTEGER, price_up_at INTEGER NOT NULL DEFAULT 0, sale_pct INTEGER, sale_cents INTEGER, sale_start INTEGER, sale_end INTEGER, qty INTEGER, ship_cents INTEGER NOT NULL DEFAULT 0, ships_to TEXT NOT NULL DEFAULT 'US', digital_enc TEXT, nft_col TEXT, nft_serial TEXT, images TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'active', views INTEGER NOT NULL DEFAULT 0, sold INTEGER NOT NULL DEFAULT 0, handling_days INTEGER NOT NULL DEFAULT 3, returns TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_images (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, type TEXT NOT NULL, bytes BLOB NOT NULL, sha TEXT, created INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS st_images_sha ON st_images (sha)`,
  `CREATE TABLE IF NOT EXISTS st_orders (id TEXT PRIMARY KEY, listing_id TEXT NOT NULL, seller_id TEXT NOT NULL, buyer_id TEXT NOT NULL, title TEXT NOT NULL, kind TEXT NOT NULL, cond TEXT NOT NULL, qty INTEGER NOT NULL, unit_cents INTEGER NOT NULL, was_cents INTEGER NOT NULL, coupon_id TEXT, discount_cents INTEGER NOT NULL DEFAULT 0, ship_cents INTEGER NOT NULL DEFAULT 0, tax_cents INTEGER NOT NULL DEFAULT 0, total_cents INTEGER NOT NULL, cap_cents INTEGER NOT NULL DEFAULT 0, counts_cap INTEGER NOT NULL DEFAULT 0, asset TEXT NOT NULL DEFAULT 'NOID', micro TEXT NOT NULL, pay_to TEXT NOT NULL, noid_usd REAL NOT NULL, tip_at_create INTEGER NOT NULL, claimed_txid TEXT, paid_txid TEXT UNIQUE, paid_height INTEGER, confirmations INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, ship_enc TEXT, ship_region TEXT, ship_country TEXT, carrier TEXT, tracking TEXT, checked INTEGER NOT NULL DEFAULT 0, late INTEGER NOT NULL DEFAULT 0, digital_snap TEXT, ship_by INTEGER, late_ship INTEGER NOT NULL DEFAULT 0, problem_kind TEXT, problem_state TEXT, problem_due INTEGER, refund_to TEXT, refund_txid TEXT, pay_from TEXT, escrow_open TEXT, escrow_deadline INTEGER, escrow_reserve TEXT, escrow_state TEXT, escrow_txid TEXT, escrow_by TEXT, escrow_buyer TEXT, escrow_at INTEGER, accepted_at INTEGER, paid_at INTEGER, escrow_done_at INTEGER, refunded_at INTEGER, decline_reason TEXT, reminded INTEGER NOT NULL DEFAULT 0, track_status TEXT, track_checked INTEGER NOT NULL DEFAULT 0, shipped_at INTEGER, delivered_at INTEGER, delivered_by TEXT, returns_snap TEXT, ret_state TEXT, ret_kind TEXT, ret_reason TEXT, ret_due INTEGER, ret_addr_enc TEXT, ret_carrier TEXT, ret_tracking TEXT, ret_track_status TEXT, created INTEGER NOT NULL, expires INTEGER NOT NULL, updated INTEGER NOT NULL, purge_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS st_events (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, at INTEGER NOT NULL, who TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_reviews (order_id TEXT PRIMARY KEY, listing_id TEXT NOT NULL, seller_id TEXT NOT NULL, buyer_id TEXT NOT NULL, stars INTEGER NOT NULL, text TEXT, created INTEGER NOT NULL, reply TEXT, reply_at INTEGER, hidden INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS st_coupons (id TEXT PRIMARY KEY, seller_id TEXT NOT NULL, code_mac TEXT NOT NULL UNIQUE, label TEXT NOT NULL, pct INTEGER, cents INTEGER, min_cents INTEGER NOT NULL DEFAULT 0, max_uses INTEGER, uses INTEGER NOT NULL DEFAULT 0, ends INTEGER, active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS st_reports (id TEXT PRIMARY KEY, target_kind TEXT NOT NULL, target_id TEXT NOT NULL, reason TEXT NOT NULL, text TEXT, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open')`,
  `CREATE TABLE IF NOT EXISTS st_clicks (seller_id TEXT NOT NULL, tag TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (seller_id, tag, day))`,
  `CREATE TABLE IF NOT EXISTS st_alert_keys (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, hash TEXT NOT NULL UNIQUE, label TEXT NOT NULL, created INTEGER NOT NULL, last_seen INTEGER)`,
  `CREATE INDEX IF NOT EXISTS st_listings_seller ON st_listings (seller_id, status)`,
  `CREATE INDEX IF NOT EXISTS st_listings_recent ON st_listings (status, created)`,
  `CREATE INDEX IF NOT EXISTS st_orders_seller ON st_orders (seller_id, status, created)`,
  `CREATE INDEX IF NOT EXISTS st_orders_buyer ON st_orders (buyer_id, created)`,
  `CREATE INDEX IF NOT EXISTS st_orders_pay ON st_orders (pay_to, status)`,
  `CREATE TABLE IF NOT EXISTS st_amounts (pay_to TEXT NOT NULL, micro TEXT NOT NULL, order_id TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY (pay_to, micro))`,
  `CREATE TABLE IF NOT EXISTS st_paystate (order_id TEXT PRIMARY KEY, sign_at INTEGER, seen_txid TEXT, seen_at INTEGER, hold_listing TEXT, hold_qty INTEGER NOT NULL DEFAULT 0, hold_until INTEGER, old_micros TEXT)`,
  `CREATE TABLE IF NOT EXISTS st_extra (txid TEXT PRIMARY KEY, order_id TEXT NOT NULL, seller_id TEXT NOT NULL, buyer_id TEXT NOT NULL, asset TEXT NOT NULL DEFAULT 'NOID', micro TEXT NOT NULL, height INTEGER, refund_to TEXT, why TEXT NOT NULL, state TEXT NOT NULL, refund_txid TEXT, created INTEGER NOT NULL, due INTEGER NOT NULL, refunded_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS st_extra_order ON st_extra (order_id)`,
  `CREATE INDEX IF NOT EXISTS st_extra_seller ON st_extra (seller_id, state)`,
  `CREATE INDEX IF NOT EXISTS st_paystate_hold ON st_paystate (hold_qty, hold_until)`,
  `CREATE INDEX IF NOT EXISTS st_events_order ON st_events (order_id, at)`,
  `CREATE INDEX IF NOT EXISTS st_reviews_seller ON st_reviews (seller_id, created)`,
];
const stReady = new WeakMap();
async function stDb(env) {
  const db = env.STORES_DB; if (!db || typeof db.prepare !== 'function') return null;
  if (!stReady.has(db)) stReady.set(db, db.batch(ST_SCHEMA.map(s => db.prepare(s))).catch(e => { stReady.delete(db); throw e; }));
  await stReady.get(db); return db;
}
const stEnc = new TextEncoder(), stDec = new TextDecoder();
const stHex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const stB64u = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const stUnB64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const stRand = n => stB64u(crypto.getRandomValues(new Uint8Array(n)));
const stId = () => stRand(9).replace(/[-_]/g, 'x');
const stEq = (a, b) => { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0); return d === 0; };
const stKeyCache = new Map();
async function stKeys(env) {
  const secret = String(env.STORES_SECRET || ''); if (secret.length < 32) return null;
  if (stKeyCache.has(secret)) return stKeyCache.get(secret);
  const base = await crypto.subtle.importKey('raw', stEnc.encode(secret), 'HKDF', false, ['deriveKey']);
  const kd = info => ({ name: 'HKDF', hash: 'SHA-256', salt: stEnc.encode('parano1d-world-stores'), info: stEnc.encode(info) });
  const keys = { mac: await crypto.subtle.deriveKey(kd('mac'), base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
    enc: await crypto.subtle.deriveKey(kd('enc'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  stKeyCache.set(secret, keys); return keys;
}
const stMac = async (k, s) => stHex(await crypto.subtle.sign('HMAC', k.mac, stEnc.encode(s)));
async function stSeal(k, value) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.enc, stEnc.encode(JSON.stringify(value))); return 'v1.' + stB64u(iv) + '.' + stB64u(ct); }
async function stOpen(k, sealed) { try { const [v, iv, ct] = String(sealed || '').split('.'); if (v !== 'v1') return null; return JSON.parse(stDec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: stUnB64u(iv) }, k.enc, stUnB64u(ct)))); } catch { return null; } }
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const b32encode = bytes => { let bits = 0, val = 0, out = ''; for (const b of bytes) { val = ((val << 8) | b) & 0xffff; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; };
const b32decode = s => { let bits = 0, val = 0; const out = []; for (const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g, '')) { val = ((val << 5) | B32.indexOf(c)) & 0xffff; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); };
export async function totpCode(secretB32, step) {
  const key = await crypto.subtle.importKey('raw', b32decode(secretB32), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8); new DataView(msg.buffer).setUint32(0, Math.floor(step / 2 ** 32)); new DataView(msg.buffer).setUint32(4, step >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg)); const o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000).padStart(6, '0');
}
async function stTotpOk(k, db, user, code, now) {
  if (!user.totp_on || !/^\d{6}$/.test(String(code || ''))) return false;
  const sec = await stOpen(k, user.totp_enc); if (!sec?.s) return false;
  const step = Math.floor(now / 30_000);
  for (const s of [step - 1, step, step + 1]) {
    if (s <= user.totp_last) continue;
    if (stEq(await totpCode(sec.s, s), code)) { await db.prepare('UPDATE st_users SET totp_last=? WHERE id=? AND totp_last<?').bind(s, user.id, s).run(); user.totp_last = s; return true; }
  }
  return false;
}
const stClean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/g, '').trim().slice(0, max);
const stInt = (v, lo, hi) => { const n = Number(v); return Number.isSafeInteger(n) && n >= lo && n <= hi ? n : null; };
const B32M = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
export function addressChecksumOk(a) {
  if (typeof a !== 'string' || !/^o1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{20,140}$/.test(a)) return false;
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1;
  for (const v of [3, 0, 15, ...[...a.slice(2)].map(ch => B32M.indexOf(ch))]) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ v; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; }
  return c === 0x2bc830a3;
}
const stAddr = a => addressChecksumOk(a) ? a : null;
const stOk = (body, status = 200, cookie = null) => { const r = json({ ok: true, ...body }, status); if (cookie) r.headers.append('set-cookie', cookie); return r; };
const stErr = (error, status = 400, extra = {}) => json({ ok: false, error, ...extra }, status);
const stCookie = (token, maxAge) => `__Host-p1ws=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const stIsApp = request => request.headers.get('sec-fetch-site') === null && /^parano1d-wallet-(ios|android)$/.test(request.headers.get('x-p1w-client') || '');
const stTokenOf = request => { const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-p1ws=([A-Za-z0-9_-]{40,64})/); if (m) return m[1];
  const a = stIsApp(request) ? (request.headers.get('authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{40,64})$/) : null; return a ? a[1] : null; };
function stLinks(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 6).map(x => { const label = stClean(x?.label, 40); let url; try { url = new URL(String(x?.url || '')); } catch { return null; }
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 300) return null; return { label: label || url.hostname, url: url.href }; }).filter(Boolean);
}
export function stActiveSale(l, store, now) {
  const on = (s, e) => (!s || s <= now) && (!e || e > now);
  if ((l.sale_pct || l.sale_cents) && on(l.sale_start, l.sale_end)) {
    const p = l.sale_cents ? Math.min(l.sale_cents, l.price_cents) : Math.round(l.price_cents * (100 - l.sale_pct) / 100);
    return p < l.price_cents ? { cents: Math.max(1, p), ends: l.sale_end || null, pct: l.sale_pct || Math.round((1 - p / l.price_cents) * 100) } : null;
  }
  if (store && store.sale_pct && l.in_store && on(store.sale_start, store.sale_end)) { const p = Math.round(l.price_cents * (100 - store.sale_pct) / 100); return p < l.price_cents ? { cents: Math.max(1, p), ends: store.sale_end || null, pct: store.sale_pct, storeWide: true } : null; }
  return null;
}
const stPublicName = u => u ? (u.anonymous || !u.display_name ? '@' + u.username : u.display_name) : null;
async function stRatings(db, sellerId) { const r = await db.prepare('SELECT COUNT(*) n, AVG(stars) a, SUM(stars=5) s5, SUM(stars=4) s4, SUM(stars=3) s3, SUM(stars=2) s2, SUM(stars=1) s1 FROM st_reviews WHERE seller_id=? AND hidden=0').bind(sellerId).first(); return { count: r?.n || 0, avg: r?.n ? Math.round(r.a * 10) / 10 : null, stars: [r?.s1 || 0, r?.s2 || 0, r?.s3 || 0, r?.s4 || 0, r?.s5 || 0] }; }
function stListingOut(l, store, now, seller = null) {
  const sale = l.kind === 'nft' ? null : stActiveSale(l, store, now);
  return { id: l.id, kind: l.kind, cond: l.cond, title: l.title, description: l.description || '', category: l.category, priceCents: l.price_cents, sale, images: JSON.parse(l.images || '[]'),
    qty: l.qty, reserved: l.qty === 0 && l.status === 'active', shipsTo: l.ships_to, status: l.status, sold: l.sold, shipCents: l.ship_cents, created: l.created, inStore: !!l.in_store, nft: l.kind === 'nft' ? { collection: l.nft_col, serial: l.nft_serial } : null,
    handlingDays: l.handling_days, returns: stReturnsOf(l, seller), returnsOwn: !!l.returns,
    store: store ? { slug: store.slug, name: store.name } : null, seller: seller ? { name: stPublicName(seller), username: seller.username, verified: !!seller.verified, shipFrom: seller.ship_from || null } : null };
}
async function stGw(env, remoteFetch, name, q = {}) {
  const gw = gatewayUrl(env); if (!gw || !env.GATEWAY_KEY) throw new Error('Our node is not connected right now.');
  const u = new URL(`${gw}/v1/${name}`); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, String(v));
  const r = await remoteFetch(u.toString(), { headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, accept: 'application/json', 'user-agent': 'Parano1dWorld-Stores/1.0' }, signal: AbortSignal.timeout(9000), redirect: 'manual' });
  const j = await r.json().catch(() => null); if (!r.ok || !j?.ok) throw new Error(j?.error || `Our node answered HTTP ${r.status}`); return j;
}
async function stPrice(env, remoteFetch, now) {
  const p = (await stGw(env, remoteFetch, 'price')).price; const usd = Number(p?.usd), at = Date.parse(p?.updated || '');
  if (!(usd > 0) || !(Math.abs(now - at) < 10 * 60_000)) throw new Error('No fresh NOID price right now. Try again in a minute.'); return usd;
}
export async function stCap(db, sellerId, now) {
  const r = await db.prepare("SELECT COUNT(*) n, COALESCE(SUM(cap_cents),0) c FROM st_orders WHERE seller_id=? AND counts_cap=1 AND status NOT IN ('expired','cancelled','declined') AND created>?").bind(sellerId, now - 365 * 86400_000).first();
  const count = r?.n || 0, cents = r?.c || 0, pct = Math.max(count / STORES.CAP_COUNT, cents / STORES.CAP_CENTS);
  return { count, cents, limitCount: STORES.CAP_COUNT, limitCents: STORES.CAP_CENTS, pct: Math.round(pct * 1000) / 10, warn: pct >= 0.95 ? 'near' : pct >= 0.8 ? 'approaching' : null, reached: count >= STORES.CAP_COUNT || cents >= STORES.CAP_CENTS };
}
async function stQuote(db, k, { listing, store, seller, qty, coupon, ship, now }) {
  if (listing && listing.qty === 0 && listing.status === 'active') throw new Error('Reserved: someone is paying for the last one. If their payment doesn\u2019t arrive within the hour, it comes back on sale.');
  if (listing && (listing.status === 'sold' || listing.qty === 0)) throw new Error('Just sold. This item is no longer available.');
  if (!listing || listing.status !== 'active' || listing.kind === 'nft') throw new Error('This item is not for sale right now.');
  if (seller.suspended || seller.paused || !seller.payout) throw new Error('This store is paused and not taking orders right now.');
  if (listing.qty !== null && listing.qty < qty) throw new Error(listing.qty ? `Only ${listing.qty} left.` : 'Sold out.');
  const sale = stActiveSale(listing, store, now), unit = sale ? sale.cents : listing.price_cents, subtotal = unit * qty;
  let discount = 0, couponRow = null;
  if (coupon) {
    const code = stClean(coupon, 24).toUpperCase(); if (!/^[A-Z0-9-]{3,24}$/.test(code)) throw new Error('That coupon code is not valid.');
    couponRow = await db.prepare('SELECT * FROM st_coupons WHERE code_mac=? AND seller_id=? AND active=1').bind(await stMac(k, 'coupon|' + seller.id + '|' + code), seller.id).first();
    if (!couponRow || (couponRow.ends && couponRow.ends <= now) || (couponRow.max_uses !== null && couponRow.uses >= couponRow.max_uses)) throw new Error('That coupon code is not valid or has ended.');
    if (subtotal < couponRow.min_cents) throw new Error(`That coupon needs an order of at least $${(couponRow.min_cents / 100).toFixed(2)}.`);
    discount = couponRow.pct ? Math.floor(subtotal * couponRow.pct / 100) : Math.min(couponRow.cents, subtotal - 1);
  }
  const shipCents = listing.kind === 'physical' ? listing.ship_cents : 0;
  if (listing.kind === 'physical') {
    if (!ship) throw new Error('Enter a shipping address.');
    if (listing.ships_to === 'US' && ship.country !== 'US') throw new Error('This seller ships to the United States only.');
  }
  const taxable = seller.tax_on && listing.kind === 'physical' && ship?.country === 'US' && seller.tax_region && ship.region === seller.tax_region;
  const tax = taxable ? Math.round((subtotal - discount) * seller.tax_bp / 10000) : 0;
  const total = subtotal - discount + shipCents + tax;
  if (total < STORES.MIN_CENTS) throw new Error('The order total is too small.');
  return { unit, was: listing.price_cents, sale, subtotal, discount, coupon: couponRow, shipCents, tax, total, capCents: subtotal - discount + shipCents, countsCap: listing.kind === 'physical' && listing.cond === 'new' };
}
const stShip = s => {
  if (!s || typeof s !== 'object') throw new Error('Enter your full shipping address.');
  const o = { name: stClean(s.name, 80), line1: stClean(s.line1, 120), line2: stClean(s.line2, 120), city: stClean(s.city, 60), region: stClean(s.region, 40).toUpperCase(), postal: stClean(s.postal, 20), country: stClean(s.country, 2).toUpperCase() };
  if (!o.name || !o.line1 || !o.city || !o.postal || !/^[A-Z]{2}$/.test(o.country)) throw new Error('Enter your full shipping address.');
  if (o.country === 'US' && !/^[A-Z]{2}$/.test(o.region)) throw new Error('Choose your state.');
  return o;
};
export function stFindPayment(rows, o, micros = [String(o.micro)], skip = new Set()) {
  const ok = r => r && r.provenance === 'node-verified' && Number.isSafeInteger(r.height) && r.height > o.tip_at_create && micros.includes(String(r.receivedMicro)) && /^[a-f0-9]{64}$/.test(r.txid || '') && !skip.has(r.txid);
  return (o.claimed_txid && rows.find(r => r.txid === o.claimed_txid && ok(r))) || rows.find(ok) || null;
}
const stEvent = (db, id, who, kind, text, now) => db.prepare('INSERT INTO st_events (order_id, at, who, kind, text) VALUES (?,?,?,?,?)').bind(id, now, who, kind, stClean(text, 1000)).run();
export const RETURN_DAYS = [7, 14, 30];
function stReturnsClean(v) { if (!v || typeof v !== 'object' || v.accept !== true) return { accept: false };
  return { accept: true, days: RETURN_DAYS.includes(Number(v.days)) ? Number(v.days) : 14, pays: v.pays === 'seller' ? 'seller' : 'buyer', exchanges: v.exchanges === true }; }
function stReturnsOf(l, seller) { let p = null; try { p = l.returns ? JSON.parse(l.returns) : null; } catch {} if (!p) try { p = seller?.returns ? JSON.parse(seller.returns) : null; } catch {}
  return l.kind === 'physical' ? stReturnsClean(p) : { accept: false }; }
export const TRACK = Object.freeze({ EVERY_MS: 30 * 60_000, OK_WINDOW_MS: 2 * 86400_000, UNKNOWN_AFTER_MS: 3 * 86400_000 });
export function trackParse(j) {
  const t = j?.data?.trackings?.[0]; if (!t) return { status: 'unknown', deliveredAt: null };
  const ev = Array.isArray(t.events) ? t.events : [], m = String(t.shipment?.statusMilestone || ev[0]?.statusMilestone || '').toLowerCase();
  const status = m === 'delivered' ? 'delivered' : m === 'out_for_delivery' ? 'out' : m === 'in_transit' || m === 'available_for_pickup' ? 'transit' : m === 'failed_attempt' || m === 'exception' ? 'exception' : m === 'info_received' ? 'label' : ev.length ? 'transit' : 'unknown';
  const d = ev.find(e => String(e?.statusMilestone || '').toLowerCase() === 'delivered'), at = d ? Date.parse(d.occurrenceDatetime || d.datetime || '') : NaN;
  return { status, deliveredAt: status === 'delivered' ? (Number.isFinite(at) ? at : null) : null };
}
async function stTrack(env, remoteFetch, number) {
  if (!env.TRACKING_KEY || !number) return null;
  try { const r = await remoteFetch('https://api.ship24.com/public/v1/trackers/track', { method: 'POST', headers: { authorization: 'Bearer ' + env.TRACKING_KEY, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ trackingNumber: String(number).replace(/[ -]/g, '') }), signal: AbortSignal.timeout(15000), redirect: 'manual' });
    if (!r.ok) return null; const t = await r.text(); if (t.length > 512_000) return null; return trackParse(JSON.parse(t)); } catch { return null; }
}
const TRACK_TEXT = { label: 'The carrier has the shipping label.', transit: 'The carrier has the package: in transit.', out: 'Out for delivery.', exception: 'The carrier reports a delivery problem.' };
async function stTrackOrder(db, env, remoteFetch, o, now, force = false) {
  const fwd = o.status === 'shipped' && o.tracking, back = o.ret_state === 'shipped_back' && o.ret_tracking;
  if ((!fwd && !back) || !env.TRACKING_KEY || (!force && now - (o.track_checked || 0) < TRACK.EVERY_MS)) return o;
  await db.prepare('UPDATE st_orders SET track_checked=? WHERE id=?').bind(now, o.id).run(); o.track_checked = now;
  if (fwd) { const t = await stTrack(env, remoteFetch, o.tracking);
    if (t && t.status !== (o.track_status || 'unknown')) {
      if (t.status === 'delivered') { const at = Math.min(now, Math.max(t.deliveredAt || now, o.shipped_at || o.created));
        await db.prepare("UPDATE st_orders SET status='delivered', track_status='delivered', delivered_at=?, delivered_by='carrier', updated=? WHERE id=? AND status='shipped'").bind(at, now, o.id).run();
        await stEvent(db, o.id, 'system', 'status', 'The carrier confirms delivery. The buyer has 2 days to say everything is OK or to report an issue.', now); Object.assign(o, { status: 'delivered', track_status: 'delivered', delivered_at: at, delivered_by: 'carrier' }); }
      else { await db.prepare('UPDATE st_orders SET track_status=?, updated=? WHERE id=?').bind(t.status, now, o.id).run(); if (TRACK_TEXT[t.status]) await stEvent(db, o.id, 'system', 'tracking', TRACK_TEXT[t.status], now); o.track_status = t.status; } }
    else if (t && t.status === 'unknown' && !o.late_ship && now - (o.shipped_at || now) > TRACK.UNKNOWN_AFTER_MS) {
      await db.prepare('UPDATE st_orders SET late_ship=1, updated=? WHERE id=?').bind(now, o.id).run(); o.late_ship = 1; await stEvent(db, o.id, 'system', 'status', 'No carrier recognises this tracking number after 3 days. The buyer can report a problem.', now); } }
  if (back) { const t = await stTrack(env, remoteFetch, o.ret_tracking);
    if (t && t.status !== (o.ret_track_status || 'unknown')) { await db.prepare('UPDATE st_orders SET ret_track_status=?, updated=? WHERE id=?').bind(t.status, now, o.id).run(); o.ret_track_status = t.status;
      if (t.status === 'delivered') { await db.prepare("UPDATE st_orders SET ret_state='received', ret_due=? WHERE id=? AND ret_state='shipped_back'").bind(now + 5 * 86400_000, o.id).run(); Object.assign(o, { ret_state: 'received', ret_due: now + 5 * 86400_000 });
        await stEvent(db, o.id, 'system', 'status', o.ret_kind === 'exchange' ? 'The carrier confirms the return reached the seller. The seller has 5 days to send the replacement.' : 'The carrier confirms the return reached the seller. The seller has 5 days to refund.', now); } } }
  return o;
}
function stNeed(o, isSeller, now) {
  if (isSeller && o._owed) return 'Send back an extra payment';
  if (!isSeller && o._owedNoAddr) return 'Add a refund address';
  if (isSeller) {
    if (o.status === 'requested') return 'Accept or decline';
    if (o.escrow_state === 'locked' && !o.escrow_txid && o.escrow_deadline && now >= escrowDeadlineAt(o) && o.delivered_by !== 'carrier') return 'Refund the buyer';
    if (o.status === 'paid' && o.kind === 'physical') return o.ship_by && now > o.ship_by ? 'Ship now (late)' : 'Ship it';
    if (o.ret_state === 'requested') return 'Answer the return request'; if (o.ret_state === 'received') return o.ret_kind === 'exchange' ? 'Send the replacement' : 'Refund the buyer';
    if (o.problem_state === 'open') return 'Fix the problem or refund';
    return null; }
  if (o.status === 'awaiting' || o.status === 'accepted') return 'Pay'; if (o.ret_state === 'accepted') return 'Send the item back';
  if (o.status === 'delivered' && o.escrow_state === 'locked' && !o.escrow_txid && !o.problem_state && !o.ret_state) return 'Confirm and release payment';
  if (o.status === 'delivered' && !o.problem_state && !o.ret_state && o.delivered_at && now - o.delivered_at < TRACK.OK_WINDOW_MS) return 'Confirm everything is OK';
  return null;
}
async function stMarkOwed(db, rows) {
  const ids = rows.map(o => o.id); if (!ids.length) return rows;
  const xs = []; for (let i = 0; i < ids.length; i += 90) xs.push(...((await db.prepare(`SELECT order_id, refund_to FROM st_extra WHERE state IN ('owed','late') AND order_id IN (${ids.slice(i, i + 90).map(() => '?').join(',')})`).bind(...ids.slice(i, i + 90)).all()).results || []));
  for (const o of rows) { const mine = xs.filter(x => x.order_id === o.id); o._owed = mine.length > 0; o._owedNoAddr = mine.some(x => !x.refund_to); }
  return rows;
}
async function stOpenWithOwed(db, uid) {
  const rs = (await db.prepare("SELECT * FROM st_orders WHERE ((buyer_id=? OR seller_id=?) AND status NOT IN ('expired','cancelled','declined','completed')) OR id IN (SELECT order_id FROM st_extra WHERE state IN ('owed','late') AND (seller_id=? OR buyer_id=?)) ORDER BY updated DESC LIMIT 200").bind(uid, uid, uid, uid).all()).results || [];
  await stMarkOwed(db, rs); return rs.sort((a, b) => (b._owed ? 1 : 0) - (a._owed ? 1 : 0));
}
const stOrderRow = (o, isSeller, now) => ({ id: o.id, title: o.title, qty: o.qty, kind: o.kind, status: o.status, totalCents: o.total_cents, micro: o.micro, asset: o.asset || 'NOID', created: o.created, updated: o.updated, shipRegion: isSeller ? o.ship_region : undefined, shipCountry: isSeller ? o.ship_country : undefined, confirmations: o.confirmations,
  shipBy: o.ship_by, lateShip: !!o.late_ship, tracking: o.tracking, trackStatus: o.track_status || null, escrow: o.escrow_state || null, problem: o.problem_state || null, ret: o.ret_state || null, owed: !!o._owed || !!o._owedNoAddr, need: stNeed(o, isSeller, now),
  group: o._owed || o._owedNoAddr ? 'issues' : ['awaiting', 'requested', 'accepted'].includes(o.status) ? 'topay' : ['expired', 'cancelled', 'declined'].includes(o.status) ? 'closed' : o.problem_state === 'open' || o.problem_state === 'unresolved' || (o.ret_state && !['declined', 'refunded', 'exchanged', 'closed'].includes(o.ret_state)) ? 'issues' : o.status === 'paid' ? 'toship' : o.status === 'shipped' ? 'shipped' : o.status === 'delivered' ? 'delivered' : 'done' });
export const WALLET_PROOF_TAG = 'parano1d-world:wallet-proof:v1\n';
export const RECOVERY = Object.freeze({ WAIT_MS: 7 * 86400_000, PAYOUT_AGE_MS: 30 * 86400_000, CHALLENGE_MS: 30 * 60_000 });
async function stProofAnchor(message) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', stEnc.encode(WALLET_PROOF_TAG + message)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function stWalletProof(env, remoteFetch, proof, message) {
  const gw = gatewayUrl(env); if (!gw || !env.GATEWAY_KEY) throw new Error('Our node is not connected right now. Try again in a minute.');
  const pages = String(proof?.pages_hex || '').toLowerCase(), intent = String(proof?.intent_hex || '').toLowerCase();
  if (!/^[0-9a-f]{646}$/.test(pages) || !/^(?:[0-9a-f]{2})+$/.test(intent) || intent.length > 400_000) throw new Error('That wallet proof is not valid.');
  if (pages.slice(0, 64) !== await stProofAnchor(message)) throw new Error('That wallet proof is for a different request.');
  const r = await remoteFetch(`${gw}/v1/wallet/prove`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'content-type': 'application/json', 'user-agent': 'Parano1dWorld-Stores/1.0' }, body: JSON.stringify({ pages_hex: pages, intent_hex: intent }), signal: AbortSignal.timeout(20000), redirect: 'manual' });
  const j = await r.json().catch(() => null); if (!r.ok || !j?.ok || !stAddr(j.address) || j.anchor_hex !== pages.slice(0, 64)) throw new Error('That wallet proof does not verify.');
  return j.address;
}
async function stLockbox(env, remoteFetch, buyer, seller, l, tip) {
  const terms = { buyer, seller, deadline: tip + escrowDays(l) * ESCROW.BLOCKS_PER_DAY, maxFee: ESCROW.MAX_FEE };
  const er = await remoteFetch(`${gatewayUrl(env)}/v1/wallet/escrow`, { method: 'POST', headers: { authorization: 'Bearer ' + env.GATEWAY_KEY, 'content-type': 'application/json', 'user-agent': 'Parano1dWorld-Stores/1.0' }, body: JSON.stringify(terms), signal: AbortSignal.timeout(9000), redirect: 'manual' });
  const e = await er.json().catch(() => null);
  if (!er.ok || !e?.ok || !stAddr(e.address) || !/^[0-9a-f]{1398}$/.test(e.openingHex || '') || e.buyer !== terms.buyer || e.seller !== terms.seller || e.deadline !== terms.deadline || e.maxFee !== terms.maxFee) throw new Error('Protected payment isn\u2019t available right now. Try again in a minute, or pay the seller directly.');
  return e;
}
const stAmountUntil = (expires, lateMs = STORES.LATE_MS) => expires + lateMs + STORES.LATE_PAID_MS;
async function stClaimAmount(db, payTo, micro, orderId, until, now) {
  if (await db.prepare("SELECT 1 FROM st_orders WHERE pay_to=? AND micro=? AND id<>? AND (status IN ('awaiting','requested','accepted') OR expires>?)").bind(payTo, String(micro), orderId, now - STORES.LATE_PAID_MS - 3 * STORES.LATE_MS).first()) return false;
  const r = await db.prepare('INSERT INTO st_amounts (pay_to, micro, order_id, until) VALUES (?,?,?,?) ON CONFLICT(pay_to, micro) DO UPDATE SET order_id=excluded.order_id, until=MAX(st_amounts.until, excluded.until) WHERE st_amounts.until<? OR st_amounts.order_id=excluded.order_id')
    .bind(payTo, String(micro), orderId, until, now).run();
  return !!r.meta?.changes;
}
async function stPickMicro(db, payTo, totalCents, usd, now, orderId, until, add = 0n, avoid = []) {
  const base = BigInt(Math.round(totalCents / 100 / usd * 1e6)) / 1000n * 1000n;
  return stPickFree(db, payTo, until, orderId, now, t => (base + BigInt(t) + BigInt(add)).toString(), avoid);
}
async function stPickFree(db, payTo, until, orderId, now, amountOf, avoid = []) {
  const lo = amountOf(1), hi = amountOf(999), numeric = /^\d+$/.test(lo) && /^\d+$/.test(hi) && lo.length === hi.length;
  let taken = new Set();
  if (numeric) { const a = (await db.prepare('SELECT micro FROM st_amounts WHERE pay_to=? AND micro BETWEEN ? AND ? AND until>=? AND order_id<>?').bind(payTo, lo, hi, now, orderId).all()).results || [];
    const b = (await db.prepare("SELECT micro FROM st_orders WHERE pay_to=? AND micro BETWEEN ? AND ? AND id<>? AND (status IN ('awaiting','requested','accepted') OR expires>?)").bind(payTo, lo, hi, orderId, now - STORES.LATE_PAID_MS - 3 * STORES.LATE_MS).all()).results || [];
    taken = new Set([...a, ...b].map(r => String(r.micro))); }
  for (const m of avoid) taken.add(String(m));
  const free = []; for (let t = 1; t <= 999; t++) { const m = amountOf(t); if (!taken.has(m)) free.push(m); }
  for (let i = 0; i < 8 && free.length; i++) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % free.length, m = free.splice(j, 1)[0]; if (await stClaimAmount(db, payTo, m, orderId, until, now)) return m; }
  throw new Error('This seller is very busy. Try again in a minute.');
}
const stPayState = async (db, id) => (await db.prepare('SELECT * FROM st_paystate WHERE order_id=?').bind(id).first()) || null;
async function stPayStateSet(db, id, fields) {
  const k = Object.keys(fields); await db.prepare(`INSERT INTO st_paystate (order_id, ${k.join(', ')}) VALUES (?${', ?'.repeat(k.length)}) ON CONFLICT(order_id) DO UPDATE SET ${k.map(x => `${x}=excluded.${x}`).join(', ')}`).bind(id, ...k.map(x => fields[x])).run();
}
export function stMicrosOf(o, ps) { let old = []; try { old = JSON.parse(ps?.old_micros || '[]'); } catch {} return [String(o.micro), ...old.map(String)].filter((x, i, a) => x !== '0' && a.indexOf(x) === i); }
const ESCROW_TERMS_TEXT = d => ' Protected payment: the money is locked on the chain. Until block ' + d.toLocaleString('en-US') + ' only the buyer can release it, and only to the seller. After that only the seller can send it, and only back to the buyer. Nobody else holds a key.';
async function stEscrowConfirm(db, env, remoteFetch, o, now) {
  const refund = o.escrow_by === 'seller';
  const to = refund ? o.escrow_buyer : (await db.prepare('SELECT payout FROM st_users WHERE id=?').bind(o.seller_id).first())?.payout; let got = false;
  if (!to) return false;
  try { const a = await stGw(env, remoteFetch, 'address', { id: to, page: 1 }); got = (a.history || []).some(r => r.txid === o.escrow_txid && r.provenance === 'node-verified' && BigInt(r.receivedMicro || 0) >= BigInt(o.micro) - BigInt(o.escrow_reserve || 0)); } catch {}
  if (!got) return false;
  if (refund) {
    const r = await db.prepare("UPDATE st_orders SET escrow_state='refunded', status='refunded', refund_txid=?, escrow_done_at=?, refunded_at=?, problem_state=CASE WHEN problem_state IN ('open','unresolved') THEN 'refunded' ELSE problem_state END, ret_state=CASE WHEN ret_state IS NOT NULL AND ret_state NOT IN ('declined','closed','exchanged') THEN 'refunded' ELSE ret_state END, updated=?, purge_at=? WHERE id=? AND escrow_state='locked'").bind(o.escrow_txid, now, now, now, now, o.id).run();
    if (r.meta?.changes) await stEvent(db, o.id, 'system', 'status', 'The seller refunded the buyer from the lockbox (confirmed on our node).', now);
    return true; }
  const r = await db.prepare("UPDATE st_orders SET escrow_state='released', escrow_done_at=?, status=CASE WHEN status IN ('paid','shipped') THEN 'delivered' ELSE status END, delivered_at=COALESCE(delivered_at, ?), delivered_by=COALESCE(delivered_by, 'buyer'), updated=? WHERE id=? AND escrow_state='locked'").bind(now, now, now, o.id).run();
  if (r.meta?.changes) await stEvent(db, o.id, 'system', 'status', 'Payment released to the seller (confirmed on our node).', now);
  return true;
}
async function stRemind(db, now) {
  const D = 86400_000, rows = (await db.prepare("SELECT * FROM st_orders WHERE escrow_state='locked' AND paid_txid IS NOT NULL AND escrow_txid IS NULL LIMIT 100").all()).results || [];
  for (const o of rows) { let f = o.reminded || 0; const add = async (bit, who, text) => { if (f & bit) return; f |= bit; await stEvent(db, o.id, 'system', 'status', text, now); };
    const quiet = !o.problem_state && !o.ret_state, dl = escrowDeadlineAt(o);
    if (o.status === 'delivered' && o.delivered_at && quiet) {
      if (now > o.delivered_at + 2 * D) await add(1, 'buyer', 'Reminder for the buyer: the carrier confirmed delivery. If everything is OK, release the payment. If not, report a problem or ask for a return.');
      if (now > o.delivered_at + 5 * D) await add(2, 'buyer', `Reminder for the buyer: release the payment or report a problem by ${new Date(o.delivered_at + ESCROW.RELEASE_GRACE_MS).toUTCString().slice(0, 16)}. After that you can\u2019t start new protected orders until you do.`); }
    if (now > dl - 7 * D && now < dl) await add(4, 'seller', `Reminder: the lockbox deadline is ${new Date(dl).toUTCString().slice(0, 16)}. Until then only the buyer can release it, and only to the seller. After it the seller can only refund the buyer.`);
    if (now >= dl && o.delivered_by !== 'carrier') await add(8, 'seller', 'The deadline has passed. The buyer can no longer release this payment. Seller: refund the buyer from the lockbox on this order page within 7 days, or the store is paused.');
    if (now >= dl + 5 * D && o.delivered_by !== 'carrier') await add(16, 'seller', 'Seller: 2 days left to refund the buyer from the lockbox before the store is paused.');
    if (f !== (o.reminded || 0)) await db.prepare('UPDATE st_orders SET reminded=? WHERE id=?').bind(f, o.id).run(); }
}
async function stBuyerOverdue(db, buyerId, now) {
  return !!(await db.prepare("SELECT 1 FROM st_orders WHERE buyer_id=? AND escrow_state='locked' AND escrow_txid IS NULL AND status='delivered' AND delivered_at IS NOT NULL AND delivered_at<? AND problem_state IS NULL AND ret_state IS NULL LIMIT 1").bind(buyerId, now - ESCROW.RELEASE_GRACE_MS).first());
}
async function stBuyerTrust(db, buyerId, now) {
  const c = await db.prepare(`SELECT SUM(CASE WHEN paid_txid IS NOT NULL THEN 1 ELSE 0 END) paid,
      SUM(CASE WHEN escrow_state='released' THEN 1 ELSE 0 END) released,
      SUM(CASE WHEN escrow_state='locked' AND status='delivered' AND delivered_at<? AND problem_state IS NULL AND ret_state IS NULL THEN 1 ELSE 0 END) overdue,
      SUM(CASE WHEN problem_state IS NOT NULL THEN 1 ELSE 0 END) problems FROM st_orders WHERE buyer_id=?`).bind(now - ESCROW.RELEASE_GRACE_MS, buyerId).first() || {};
  return { paidOrders: c.paid || 0, released: c.released || 0, overdueReleases: c.overdue || 0, problemsOpened: c.problems || 0 };
}
async function stExpire(db, o, now, why = null, holdUntil = 0) {
  const r = await db.prepare(`UPDATE st_orders SET status='expired', escrow_state=CASE WHEN escrow_state IN ('requested','accepted') THEN NULL ELSE escrow_state END, updated=? WHERE id=? AND status IN ('awaiting','requested','accepted')`).bind(now, o.id).run(); if (!r.meta?.changes) return;
  if (holdUntil > now) await stPayStateSet(db, o.id, { hold_listing: o.listing_id, hold_qty: o.qty, hold_until: holdUntil });
  else await db.prepare("UPDATE st_listings SET qty=qty+? WHERE id=? AND qty IS NOT NULL AND status IN ('active','paused')").bind(o.qty, o.listing_id).run();
  if (o.coupon_id) await db.prepare('UPDATE st_coupons SET uses=MAX(0,uses-1) WHERE id=?').bind(o.coupon_id).run();
  await stEvent(db, o.id, 'system', 'status', why || 'The price hold ended without a payment, so the order was closed. Nothing was charged.', now); o.status = 'expired';
}
async function stReleaseHolds(db, now) {
  const rs = (await db.prepare('SELECT p.order_id, p.hold_listing, p.hold_qty FROM st_paystate p JOIN st_orders o ON o.id=p.order_id WHERE p.hold_qty>0 AND p.hold_until<? AND o.paid_txid IS NULL LIMIT 50').bind(now).all()).results || [];
  for (const h of rs) { const r = await db.prepare('UPDATE st_paystate SET hold_qty=0 WHERE order_id=? AND hold_qty>0').bind(h.order_id).run(); if (!r.meta?.changes) continue;
    await db.prepare("UPDATE st_listings SET qty=qty+? WHERE id=? AND qty IS NOT NULL AND status IN ('active','paused')").bind(h.hold_qty, h.hold_listing).run(); }
}
async function stOwe(db, o, txid, micro, height, why, now) {
  const r = await db.prepare("INSERT INTO st_extra (txid, order_id, seller_id, buyer_id, asset, micro, height, refund_to, why, state, created, due) VALUES (?,?,?,?,?,?,?,?,?,'owed',?,?) ON CONFLICT(txid) DO NOTHING")
    .bind(txid, o.id, o.seller_id, o.buyer_id, o.asset || 'NOID', String(micro), height ?? null, o.pay_from || o.refund_to || null, why, now, now + STORES.REFUND_OWED_MS).run();
  if (!r.meta?.changes) return false;
  const amt = (o.asset && o.asset !== 'NOID') ? formatAsset(o.asset, micro) + ' ' + o.asset : (Number(micro) / 1e6).toFixed(6) + ' NOID';
  await stEvent(db, o.id, 'system', 'status', why === 'double' ? `A second payment of ${amt} arrived for this order (transaction ${txid.slice(0, 12)}…). Refund owed: the seller must send it back within 5 days.` : `Refund owed: ${amt} was paid after the item sold out. The seller must send it back within 5 days.`, now);
  return true;
}
async function stScanExtra(db, o, rows, micros, now) {
  for (const r of rows) {
    if (!(r && r.provenance === 'node-verified' && Number.isSafeInteger(r.height) && r.height > o.tip_at_create && micros.includes(String(r.receivedMicro)) && /^[a-f0-9]{64}$/.test(r.txid || '') && r.txid !== o.paid_txid)) continue;
    if (await db.prepare('SELECT 1 FROM st_orders WHERE paid_txid=?').bind(r.txid).first()) continue;
    const own = await db.prepare('SELECT order_id FROM st_amounts WHERE pay_to=? AND micro=?').bind(o.pay_to, String(r.receivedMicro)).first(); if (own && own.order_id !== o.id) continue;
    await stOwe(db, o, r.txid, r.receivedMicro, r.height, 'double', now);
  }
}
const stDirectNoid = o => (!o.asset || o.asset === 'NOID') && !o.escrow_open;
async function stCheck(db, env, remoteFetch, o, now, force = false) {
  const watchExtra = stDirectNoid(o) && o.paid_txid && now - (o.paid_at || 0) < STORES.LATE_PAID_MS;
  const open = o.status === 'awaiting' || (['expired', 'cancelled'].includes(o.status) && now - o.created < STORES.LATE_PAID_MS) || (['paid', 'shipped', 'delivered'].includes(o.status) && o.paid_txid && o.confirmations < 6) || watchExtra;
  if (!open || (!force && now - o.checked < 15_000)) return o;
  await db.prepare('UPDATE st_orders SET checked=? WHERE id=?').bind(now, o.id).run(); o.checked = now;
  const lateMs = o.asset && o.asset !== 'NOID' ? PAY_ASSETS[o.asset].late : o.accepted_at ? Math.max(STORES.LATE_MS, o.accepted_at + ACCEPT_MS - o.expires) : STORES.LATE_MS;
  const ps = await stPayState(db, o.id), micros = stMicrosOf(o, ps);
  let hit = null;
  if (o.asset && o.asset !== 'NOID') {
    if (o.paid_txid) return o;
    let r; try { r = await checkExternal(env, remoteFetch, o); } catch { return o; }
    if (r.why && r.why !== o.ext_note) { o.ext_note = r.why; }
    if (r.seen && !ps?.seen_at) await stPayStateSet(db, o.id, { seen_txid: r.txid || null, seen_at: now });
    if (!r.paid) { if (o.status === 'awaiting' && !r.seen && now > o.expires + lateMs) await stExpire(db, o, now); return o; }
    hit = { txid: r.txid, height: r.height, confirmations: 6 };
  }
  const rows = [];
  if (!hit) try { for (let page = 1; page <= 3; page++) { const a = await stGw(env, remoteFetch, 'address', { id: o.pay_to, page }); if (!Array.isArray(a.history)) break; rows.push(...a.history); if (page >= (a.pages || 1) || (a.history.at(-1)?.height ?? 0) <= o.tip_at_create) break; } }
  catch { return o; }
  if (!hit && o.paid_txid) { const r = rows.find(x => x.txid === o.paid_txid); if (r) { const c = Number(r.confirmations) || 0; if (c !== o.confirmations) { await db.prepare('UPDATE st_orders SET confirmations=?, updated=? WHERE id=?').bind(c, now, o.id).run(); o.confirmations = c; } }
    if (watchExtra) await stScanExtra(db, o, rows, micros, now);
    return o; }
  if (!hit) { const used = new Set(); for (const r of rows) if (micros.includes(String(r.receivedMicro)) && await db.prepare('SELECT 1 FROM st_orders WHERE paid_txid=? AND id<>?').bind(r.txid, o.id).first()) used.add(r.txid);
    hit = stFindPayment(rows, o, micros, used); }
  if (!hit) {
    if (o.status !== 'awaiting' || now <= o.expires + lateMs) return o;
    if (o.claimed_txid && now <= o.expires + lateMs + STORES.LATE_MS) { let pend = false; try { pend = !!(await stGw(env, remoteFetch, 'tx', { id: o.claimed_txid })).pending; } catch { return o; }
      if (pend) { if (!ps?.seen_at) { await stPayStateSet(db, o.id, { seen_txid: o.claimed_txid, seen_at: now }); await stEvent(db, o.id, 'system', 'status', 'Your payment is waiting for a block. The item stays reserved for you until it confirms.', now); } return o; } }
    await stExpire(db, o, now); return o; }
  const late = ['expired', 'cancelled'].includes(o.status) ? 1 : 0;
  try {
    const r = await db.prepare(`UPDATE st_orders SET status=?, paid_txid=?, paid_height=?, confirmations=?, late=?, paid_at=?, updated=? WHERE id=? AND status IN ('awaiting','expired','cancelled') AND paid_txid IS NULL`)
      .bind(o.kind === 'digital' ? 'delivered' : 'paid', hit.txid, hit.height, Number(hit.confirmations) || 1, late, now, now, o.id).run();
    if (!r.meta?.changes) return o;
  } catch { await stEvent(db, o.id, 'system', 'note', 'A payment was seen, but that transaction already paid another order.', now); return o; }
  await stEvent(db, o.id, 'system', 'status', `${o.asset && o.asset !== 'NOID' ? PAY_ASSETS[o.asset].name + ' payment confirmed by two independent sources' : 'Payment received'} in block ${hit.height}${late ? ' (after the price hold ended)' : ''}.`, now);
  if (late) {
    const held = ps?.hold_qty > 0 && (await db.prepare('UPDATE st_paystate SET hold_qty=0 WHERE order_id=? AND hold_qty>0').bind(o.id).run()).meta?.changes;
    const r = held ? { meta: { changes: 1 } } : await db.prepare('UPDATE st_listings SET qty=qty-? WHERE id=? AND (qty IS NULL OR qty>=?)').bind(o.qty, o.listing_id, o.qty).run();
    if (!r.meta?.changes) { await db.prepare('UPDATE st_orders SET late=2 WHERE id=?').bind(o.id).run(); await stEvent(db, o.id, 'system', 'status', 'Paid after the item sold out. The seller must refund this payment from their wallet.', now);
      await stOwe(db, { ...o, paid_txid: hit.txid }, hit.txid, o.asset && o.asset !== 'NOID' ? o.micro : (rows.find(x => x.txid === hit.txid)?.receivedMicro ?? o.micro), hit.height, 'soldout', now); }
    if (o.coupon_id) await db.prepare('UPDATE st_coupons SET uses=uses+1 WHERE id=?').bind(o.coupon_id).run(); }
  await db.prepare('UPDATE st_listings SET sold=sold+? WHERE id=?').bind(o.qty, o.listing_id).run();
  if (o.kind === 'physical') { const hd = (await db.prepare('SELECT handling_days FROM st_listings WHERE id=?').bind(o.listing_id).first())?.handling_days || 3; const by = now + (hd + 2) * 86400_000; await db.prepare('UPDATE st_orders SET ship_by=? WHERE id=?').bind(by, o.id).run(); await stEvent(db, o.id, 'system', 'status', `The seller must ship by ${new Date(by).toISOString().slice(0, 10)} with tracking.`, now); }
  await db.prepare("UPDATE st_listings SET status='sold' WHERE id=? AND qty=0 AND NOT EXISTS (SELECT 1 FROM st_orders WHERE listing_id=? AND status IN ('awaiting','requested','accepted')) AND NOT EXISTS (SELECT 1 FROM st_paystate WHERE hold_listing=? AND hold_qty>0)").bind(o.listing_id, o.listing_id, o.listing_id).run();
  if (o.kind === 'digital') await stEvent(db, o.id, 'system', 'status', 'The download or code is now shown to the buyer.', now);
  const done = await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first();
  if (stDirectNoid(done)) await stScanExtra(db, done, rows, micros, now);
  return done;
}
const stLastMaint = new WeakMap();
async function stMaintain(db, env, remoteFetch, now) {
  const last = stLastMaint.get(db) ?? -Infinity; if (now - last < 60_000 && now >= last) return; stLastMaint.set(db, now);
  await db.prepare('DELETE FROM st_sessions WHERE expires<?').bind(now).run();
  await db.prepare('UPDATE st_orders SET ship_enc=NULL WHERE purge_at IS NOT NULL AND purge_at<? AND ship_enc IS NOT NULL').bind(now).run();
  await db.prepare("UPDATE st_orders SET ret_addr_enc=NULL WHERE purge_at IS NOT NULL AND purge_at<? AND ret_addr_enc IS NOT NULL AND (ret_state IS NULL OR ret_state IN ('declined','refunded','exchanged','closed'))").bind(now).run();
  await db.prepare('UPDATE st_users SET payout=payout_pending, payout_pending=NULL, payout_due=NULL, payout_since=? WHERE payout_pending IS NOT NULL AND payout_due<=?').bind(now, now).run();
  await db.prepare("UPDATE st_orders SET status='completed', updated=? WHERE status='delivered' AND delivered_at IS NOT NULL AND delivered_at<? AND (problem_state IS NULL OR problem_state IN ('resolved','refunded')) AND (ret_state IS NULL OR ret_state IN ('declined','refunded','exchanged','closed')) AND (escrow_state IS NULL OR escrow_state<>'locked')").bind(now, now - TRACK.OK_WINDOW_MS).run();
  await db.prepare("UPDATE st_orders SET status='completed', updated=? WHERE status='delivered' AND updated<?").bind(now, now - 30 * 86400_000).run();
  for (const o of (await db.prepare("SELECT * FROM st_orders WHERE ret_state IN ('requested','received') AND ret_due<? AND problem_state IS NULL LIMIT 20").bind(now).all()).results || []) {
    await db.prepare("UPDATE st_orders SET problem_kind=?, problem_state='open', problem_due=?, updated=? WHERE id=?").bind(o.ret_state === 'requested' ? 'return-ignored' : 'refund-late', now + 7 * 86400_000, now, o.id).run();
    await stEvent(db, o.id, 'system', 'status', o.ret_state === 'requested' ? 'The seller didn\u2019t answer the return request in 3 days. It is now a reported problem.' : 'The seller has the return but hasn\u2019t finished it in 5 days. It is now a reported problem.', now); }
  for (const o of (await db.prepare("SELECT * FROM st_orders WHERE ret_state='accepted' AND ret_due<? LIMIT 20").bind(now).all()).results || []) { await db.prepare("UPDATE st_orders SET ret_state='closed', updated=? WHERE id=?").bind(now, o.id).run(); await stEvent(db, o.id, 'system', 'status', 'The return was closed: the item wasn\u2019t sent back in time.', now); }
  if (env.TRACKING_KEY) for (const o of (await db.prepare("SELECT * FROM st_orders WHERE ((status='shipped' AND tracking IS NOT NULL) OR (ret_state='shipped_back' AND ret_tracking IS NOT NULL)) AND track_checked<? ORDER BY track_checked LIMIT 8").bind(now - 3 * 3600_000).all()).results || []) await stTrackOrder(db, env, remoteFetch, o, now, true);
  await db.prepare('UPDATE st_users SET wallets=wallets_pending, wallets_pending=NULL, wallets_due=NULL WHERE wallets_pending IS NOT NULL AND wallets_due<=?').bind(now).run();
  await stEnforce(db, now);
  const stale = (await db.prepare("SELECT * FROM st_orders WHERE status='awaiting' AND expires<? AND (accepted_at IS NULL OR accepted_at<?) ORDER BY expires LIMIT 10").bind(now - STORES.LATE_MS, now - ACCEPT_MS).all()).results || [];
  for (const o of stale) await stCheck(db, env, remoteFetch, o, now, true);
  await stReleaseHolds(db, now);
  for (const o of (await db.prepare("SELECT * FROM st_orders WHERE ((status IN ('expired','cancelled') AND created>? AND paid_txid IS NULL) OR (paid_txid IS NOT NULL AND paid_at>? AND escrow_open IS NULL AND COALESCE(asset,'NOID')='NOID')) AND checked<? ORDER BY checked LIMIT 4").bind(now - STORES.LATE_PAID_MS, now - STORES.LATE_PAID_MS, now - 5 * 60_000).all()).results || []) await stCheck(db, env, remoteFetch, o, now, true);
  for (const x of (await db.prepare("SELECT * FROM st_extra WHERE state='owed' AND due<? LIMIT 50").bind(now).all()).results || []) {
    await db.prepare("UPDATE st_extra SET state='late' WHERE txid=? AND state='owed'").bind(x.txid).run();
    await stEvent(db, x.order_id, 'system', 'status', 'The seller did not send back the extra payment within 5 days. It now counts as a problem against the seller, and Parano1d World reviews it.', now); }
  await db.prepare("UPDATE st_users SET paused=1, pause_reason='extra payments not refunded' WHERE paused=0 AND id IN (SELECT seller_id FROM st_extra WHERE state='late' GROUP BY seller_id HAVING COUNT(*)>=2)").run();
  const waiting = (await db.prepare("SELECT * FROM st_orders WHERE status IN ('requested','accepted') AND expires<? LIMIT 20").bind(now).all()).results || [];
  for (const o of waiting) await stExpire(db, o, now, o.status === 'requested' ? 'The seller didn\u2019t answer within 24 hours, so the order was closed. Nothing was charged.' : 'The order wasn\u2019t paid within 24 hours of the seller accepting, so it was closed. Nothing was charged.');
  await stRemind(db, now);
}
async function stSession(db, k, request, now) {
  const t = stTokenOf(request); if (!t) return null;
  const hash = await stMac(k, 'session|' + t);
  const s = await db.prepare('SELECT s.expires, u.* FROM st_sessions s JOIN st_users u ON u.id=s.user_id WHERE s.hash=?').bind(hash).first();
  if (!s || s.expires < now) return null;
  if (s.expires - now < STORES.SESSION_MS / 2) await db.prepare('UPDATE st_sessions SET expires=? WHERE hash=?').bind(now + STORES.SESSION_MS, hash).run();
  s.sessionHash = hash; return s;
}
async function stNewSession(db, k, userId, now) { const token = stRand(32); await db.prepare('INSERT INTO st_sessions (hash, user_id, expires, created) VALUES (?,?,?,?)').bind(await stMac(k, 'session|' + token), userId, now + STORES.SESSION_MS, now).run(); return stCookie(token, STORES.SESSION_MS / 1000); }
const stAuthOk = a => typeof a === 'string' && /^[a-f0-9]{64}$/.test(a);
async function stRecoveryCodes(k, userId) { const codes = Array.from({ length: 8 }, () => stRand(12).replace(/[-_]/g, 'z').slice(0, 12).toUpperCase().replace(/(.{4})(?=.)/g, '$1-')); return { codes, macs: await Promise.all(codes.map(c => stMac(k, 'recovery|' + userId + '|' + c))) }; }
const stStoreOut = s => ({ slug: s.slug, name: s.name, tagline: s.tagline || '', about: s.about || '', policies: s.policies || '', links: JSON.parse(s.links || '[]'), logo: s.logo, banner: s.banner, sale: s.sale_pct ? { pct: s.sale_pct, start: s.sale_start, end: s.sale_end } : null, status: s.status, created: s.created });
function stAccepts() { return ['NOID']; }
const ST_BUYER_ASSETS = ['NOID'];
const ST_NOID_ONLY = 'The market takes NOID only.';
async function stBuyerWallets(k, u) { const v = u.buyer_wallets ? await stOpen(k, u.buyer_wallets) : null; return Array.isArray(v) ? v : []; }
const ALERT_WORD = { message: 'New message', tracking: 'Tracking update', status: 'Order update', note: 'Order update' };
export async function stAlerts(db, u, now, since = 0) {
  const open = await stOpenWithOwed(db, u.id);
  const items = []; for (const o of open) { const isS = o.seller_id === u.id, n = stNeed(o, isS, now); if (n) items.push({ id: o.id, title: o.title, need: n, role: isS ? 'seller' : 'buyer', due: isS && o.status === 'paid' ? o.ship_by || null : null }); }
  const after = Math.max(Number(since) || 0, now - 7 * 86400_000);
  const ev = (await db.prepare("SELECT e.id, e.order_id, e.at, e.who, e.kind, e.text, o.title, o.seller_id, o.buyer_id FROM st_events e JOIN st_orders o ON o.id=e.order_id WHERE (o.buyer_id=? OR o.seller_id=?) AND e.at>? ORDER BY e.at DESC LIMIT 30").bind(u.id, u.id, after).all()).results || [];
  const events = ev.map(e => { const role = e.seller_id === u.id ? 'seller' : 'buyer'; if (e.who === role) return null;
    const word = e.kind === 'status' && /^(?:Paid\b|Payment received)/i.test(e.text) ? (role === 'seller' ? 'New paid order' : 'Payment confirmed') : e.kind === 'status' && /shipped/i.test(e.text) ? 'Shipped' : e.kind === 'status' && /delivered/i.test(e.text) ? 'Delivered' : ALERT_WORD[e.kind] || 'Order update';
    return { id: e.id, orderId: e.order_id, title: e.title, role, label: word, at: e.at }; }).filter(Boolean);
  const newOrders = (await db.prepare("SELECT id, title, created FROM st_orders WHERE seller_id=? AND created>? AND status NOT IN ('expired','cancelled') ORDER BY created DESC LIMIT 10").bind(u.id, after).all()).results || [];
  for (const o of newOrders) events.push({ id: 'o' + o.id, orderId: o.id, title: o.title, role: 'seller', label: 'New order', at: o.created });
  events.sort((a, b) => b.at - a.at);
  return { at: now, needs: { buyer: items.filter(i => i.role === 'buyer').length, seller: items.filter(i => i.role === 'seller').length }, items: items.slice(0, 20), events: events.slice(0, 30), link: 'https://parano1dworld.com/#Stores/orders' };
}
async function stMe(db, u, now, k, env = null) {
  const store = await db.prepare('SELECT * FROM st_stores WHERE owner_id=?').bind(u.id).first();
  const rec = await db.prepare("SELECT due FROM st_recover WHERE user_id=? AND state='waiting'").bind(u.id).first();
  const open = await stOpenWithOwed(db, u.id);
  const needs = { buyer: [], seller: [] };
  for (const o of open) { const isS = o.seller_id === u.id, n = stNeed(o, isS, now); if (n) (isS ? needs.seller : needs.buyer).push({ id: o.id, title: o.title, need: n }); }
  return { user: { username: u.username, displayName: u.display_name, anonymous: !!u.anonymous, publicName: stPublicName(u), totpOn: !!u.totp_on, terms: u.terms >= STORES.TERMS, shipFrom: u.ship_from, payout: u.payout, payoutPending: u.payout_pending, payoutDue: u.payout_due, taxOn: !!u.tax_on, taxBp: u.tax_bp, taxRegion: u.tax_region, verified: !!u.verified, suspended: !!u.suspended,
    wallets: JSON.parse(u.wallets || '{}'), walletsPending: u.wallets_pending ? JSON.parse(u.wallets_pending) : null, walletsDue: u.wallets_due, recoveryDue: rec ? rec.due : null, needs: { buyer: needs.buyer.length, seller: needs.seller.length, first: (needs.seller[0] || needs.buyer[0]) ? { ...(needs.seller[0] || needs.buyer[0]), role: needs.seller[0] ? 'seller' : 'buyer' } : null }, escrowOffer: !!u.escrow_on, escrowAuto: u.escrow_auto !== 0, escrowAvailable: escrowOn(env), returns: (() => { try { return stReturnsClean(JSON.parse(u.returns || 'null')); } catch { return { accept: false }; } })(), accepts: stAccepts(u), acceptOff: JSON.parse(u.accept_off || '[]'), buyerWallets: k ? await stBuyerWallets(k, u) : [],
    canSell: !!(u.totp_on && u.terms >= STORES.TERMS && u.payout && !u.suspended) }, store: store ? stStoreOut(store) : null, cap: await stCap(db, u.id, now) };
}
export function stImageType(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) { for (let i = 0; i < Math.min(b.length - 6, 65536); i++) if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0) return null; return 'image/jpeg'; }
  if (b.length > 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b[i] === x)) return 'image/png';
  if (b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
async function stImagesOk(db, ids, ownerId) {
  if (!Array.isArray(ids) || ids.length > 6) throw new Error('Up to 6 pictures per item.');
  const out = [];
  for (const id of ids) { if (!/^[A-Za-z0-9]{12}$/.test(String(id))) throw new Error('A picture is not valid.'); const r = await db.prepare('SELECT 1 FROM st_images WHERE id=? AND owner_id=?').bind(id, ownerId).first(); if (!r) throw new Error('A picture is missing. Upload it again.'); out.push(String(id)); }
  return out;
}
const ST_KEYLIKE = new Set(['auth', 'newAuth', 'txid', 'extra', 'nftCollection', 'data', 'id', 'orderId', 'listingId']);
export function stHasSecret(b, depth = 0) {
  if (depth > 3 || !b || typeof b !== 'object') return false;
  for (const [key, v] of Object.entries(b)) {
    if (typeof v === 'string' && !ST_KEYLIKE.has(key)) { const t = v.trim().toLowerCase();
      if (/(^|[^a-f0-9])[a-f0-9]{64}([^a-f0-9]|$)/.test(t) || /p1wenc1\./.test(t) || /^([a-z]{3,8}[\s,]+){11,23}[a-z]{3,8}$/.test(t)) return true; }
    else if (v && typeof v === 'object' && stHasSecret(v, depth + 1)) return true;
  }
  return false;
}
async function stPayFrom(k, me, asset, id) { if (!id) return null; const w = (await stBuyerWallets(k, me)).find(x => x.id === String(id) && x.asset === asset); return w ? w.address : null; }
async function stCreateExternal({ db, k, me, l, seller, q, qty, ship, asset, payTo, payFrom, env, remoteFetch, now }) {
  if (!payTo) throw new Error('This seller does not take that asset.');
  const usd = await assetPrice(asset, remoteFetch, now);
  const id = 'S' + stId().toUpperCase().slice(0, 11);
  const units = await stPickFree(db, payTo, stAmountUntil(now + STORES.HOLD_MS, PAY_ASSETS[asset].late), id, now, t => assetAmount(asset, q.total, usd, t - 1).toString());
  if (l.qty !== null) { const r = await db.prepare('UPDATE st_listings SET qty=qty-? WHERE id=? AND qty>=?').bind(qty, l.id, qty).run(); if (!r.meta?.changes) throw new Error((await db.prepare("SELECT 1 FROM st_listings WHERE id=? AND status='active' AND qty=0").bind(l.id).first()) ? 'Reserved: someone is paying for the last one. If their payment doesn\u2019t arrive within the hour, it comes back on sale.' : 'Just sold. This item is no longer available.'); }
  if (q.coupon) { const r = await db.prepare('UPDATE st_coupons SET uses=uses+1 WHERE id=? AND (max_uses IS NULL OR uses<max_uses)').bind(q.coupon.id).run(); if (!r.meta?.changes) { if (l.qty !== null) await db.prepare('UPDATE st_listings SET qty=qty+? WHERE id=?').bind(qty, l.id).run(); throw new Error('That coupon has run out.'); } }
  await db.prepare(`INSERT INTO st_orders (id, listing_id, seller_id, buyer_id, title, kind, cond, qty, unit_cents, was_cents, coupon_id, discount_cents, ship_cents, tax_cents, total_cents, cap_cents, counts_cap, asset, micro, pay_to, noid_usd, tip_at_create, status, ship_enc, ship_region, ship_country, digital_snap, pay_from, created, expires, updated)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,'awaiting',?,?,?,?,?,?,?,?)`).bind(id, l.id, seller.id, me.id, l.title, l.kind, l.cond, qty, q.unit, q.was, q.coupon?.id || null, q.discount, q.shipCents, q.tax, q.total, q.capCents, q.countsCap ? 1 : 0,
    asset, units, payTo, usd, ship ? await stSeal(k, ship) : null, ship?.region || null, ship?.country || null, l.digital_enc || null, payFrom || null, now, now + STORES.HOLD_MS, now).run();
  await db.prepare('UPDATE st_orders SET returns_snap=? WHERE id=?').bind(JSON.stringify(stReturnsOf(l, seller)), id).run();
  await stEvent(db, id, 'system', 'status', `Order placed. ${formatAsset(asset, units)} ${asset} held for 10 minutes at $${usd.toFixed(asset === 'USDT' ? 4 : 2)} per ${asset}.${['ETH', 'USDT'].includes(asset) ? ' After paying, paste the transaction hash here.' : ''}`, now);
  return stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(id).first(), me, now);
}
export async function stTrust(db, sellerId, now) {
  const u = await db.prepare('SELECT created, verified FROM st_users WHERE id=?').bind(sellerId).first();
  const c = await db.prepare(`SELECT
      SUM(CASE WHEN paid_txid IS NOT NULL AND (status IN ('delivered','completed') OR (status='shipped' AND updated<?)) AND COALESCE(problem_state,'')<>'unresolved' THEN 1 ELSE 0 END) done,
      SUM(CASE WHEN kind='physical' AND paid_txid IS NOT NULL AND ship_by IS NOT NULL THEN 1 ELSE 0 END) shipped_n,
      SUM(CASE WHEN kind='physical' AND late_ship=1 THEN 1 ELSE 0 END) late_n,
      SUM(CASE WHEN problem_state='open' THEN 1 ELSE 0 END) open_p,
      SUM(CASE WHEN problem_state='unresolved' THEN 1 ELSE 0 END) bad_p,
      SUM(CASE WHEN problem_state IN ('refunded','resolved') THEN 1 ELSE 0 END) fixed_p
    FROM st_orders WHERE seller_id=?`).bind(now - 14 * 86400_000, sellerId).first() || {};
  const completed = c.done || 0, days = u ? Math.floor((now - u.created) / 86400_000) : 0;
  return { days, completed, onTimePct: c.shipped_n ? Math.round(100 * (c.shipped_n - (c.late_n || 0)) / c.shipped_n) : null, openProblems: c.open_p || 0, unresolved: c.bad_p || 0, fixedProblems: c.fixed_p || 0,
    newSeller: completed < 5 || days < 14, verified: !!u?.verified };
}
async function stSellerCanTake(db, seller, totalCents, now) {
  const t = await stTrust(db, seller.id, now);
  if (t.unresolved >= 2) throw new Error('This seller is not taking orders right now.');
  if (t.newSeller) { const w = await db.prepare("SELECT COUNT(*) n FROM st_orders WHERE seller_id=? AND kind='physical' AND status='paid'").bind(seller.id).first();
    if ((w?.n || 0) >= 5) throw new Error('This new seller has 5 orders waiting to ship. Try again after they ship.'); }
}
async function stEnforce(db, now) {
  const late = (await db.prepare("SELECT id, seller_id, ship_by FROM st_orders WHERE kind='physical' AND status='paid' AND late_ship=0 AND ship_by IS NOT NULL AND ship_by<? LIMIT 50").bind(now).all()).results || [];
  for (const o of late) { await db.prepare('UPDATE st_orders SET late_ship=1 WHERE id=?').bind(o.id).run(); await stEvent(db, o.id, 'system', 'status', 'Not shipped by the deadline. The buyer can now report a problem and ask for a refund.', now); }
  await db.prepare("UPDATE st_users SET paused=1, pause_reason='late shipping' WHERE paused=0 AND id IN (SELECT seller_id FROM st_orders WHERE kind='physical' AND status='paid' AND late_ship=1 GROUP BY seller_id HAVING COUNT(*)>=2)").run();
  await db.prepare("UPDATE st_users SET paused=1, pause_reason='protected payment not refunded' WHERE paused=0 AND id IN (SELECT seller_id FROM st_orders WHERE escrow_state='locked' AND escrow_txid IS NULL AND COALESCE(delivered_by,'')<>'carrier' AND created + (escrow_deadline - tip_at_create) * 30000 + ? < ?)").bind(ESCROW.REFUND_GRACE_MS, now).run();
  const due = (await db.prepare("SELECT id FROM st_orders WHERE problem_state='open' AND problem_due<? LIMIT 50").bind(now).all()).results || [];
  for (const o of due) { await db.prepare("UPDATE st_orders SET problem_state='unresolved' WHERE id=?").bind(o.id).run(); await stEvent(db, o.id, 'system', 'status', 'The seller did not fix this or refund within 7 days. It now counts against the seller, and Parano1d World reviews it.', now); }
  await db.prepare("UPDATE st_users SET paused=1, pause_reason='unresolved problems' WHERE paused=0 AND id IN (SELECT seller_id FROM st_orders WHERE problem_state='unresolved' AND updated>? GROUP BY seller_id HAVING COUNT(*)>=2)").bind(now - 90 * 86400_000).run();
}
export function stOffPlatform(t) {
  const s = String(t);
  return /\bo1[a-z0-9]{30,}\b|\b(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}\b|\b0x[0-9a-fA-F]{40}\b|\bt[13][a-zA-HJ-NP-Z0-9]{33}\b/.test(s)
    || /\b(venmo|cash ?app|zelle|paypal|western union|moneygram|wire transfer|gift ?cards?|telegram|whats ?app|signal|wechat|discord|t\.me\/|wa\.me\/)\b/i.test(s);
}
const STORE_GET = new Set(['home', 'search', 'store', 'listing', 'reviews', 'img']);
export async function storesApi(request, u, env, remoteFetch, now = Date.now()) {
  const path = u.pathname.slice('/api/stores/'.length);
  const db = await stDb(env).catch(() => null), k = await stKeys(env);
  if (!db || !k) return stErr('Stores open soon.', 200, { closed: true });
  if (path.startsWith('owner/')) return stOwnerApi(request, path.slice(6), env, db, k, now);
  if (path === 'alerts/feed' && request.method === 'GET') {
    const m = (request.headers.get('authorization') || '').match(/^Bearer (p1wa_[A-Za-z0-9_-]{40,64})$/); if (!m) return stErr('Alert key required', 401);
    const key = await db.prepare('SELECT a.id kid, u.* FROM st_alert_keys a JOIN st_users u ON u.id=a.user_id WHERE a.hash=?').bind(await stMac(k, 'alerts|' + m[1])).first();
    if (!key || key.suspended) return stErr('This alert link was removed. Link the extension again from the market account page.', 401, { revoked: true });
    await db.prepare('UPDATE st_alert_keys SET last_seen=? WHERE id=?').bind(now, key.kid).run();
    return stOk(await stAlerts(db, key, now, stInt(u.searchParams.get('since') || 0, 0, 9e15) || 0));
  }
  if (request.method === 'GET') {
    if (!STORE_GET.has(path)) return stErr('Not found', 404);
    if (path !== 'img' && request.headers.get('sec-fetch-site') === 'cross-site') return stErr('Same-origin requests only', 403);
    try { await stMaintain(db, env, remoteFetch, now); } catch {}
    return stPublicGet(path, u, db, now);
  }
  if (request.method !== 'POST') return stErr('Method not allowed', 405);
  if (!sameSiteOrApp(request)) return stErr('Same-origin requests only', 403);
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) return stErr('JSON required', 415);
  const text = await request.text(); if (text.length > (path === 'img/upload' ? 560_000 : /^recover\/wallet-(?:prove|finish)$/.test(path) ? 420_000 : 24_000)) return stErr('Too large', 413);
  let b; try { b = JSON.parse(text); } catch { return stErr('Invalid JSON'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return stErr('Invalid request');
  try {
    try { await stMaintain(db, env, remoteFetch, now); } catch {}
    if (stHasSecret(b)) return stErr('That looks like a wallet recovery key or phrase. Never type it here: the store never needs it.');
    const res = await stPost(path, b, request, env, remoteFetch, db, k, now);
    const set = stIsApp(request) ? res.headers.get('set-cookie') : null, tok = set && set.match(/^__Host-p1ws=([A-Za-z0-9_-]{40,64});/);
    if (tok) { const j = await res.json(); return json({ ...j, session: { token: tok[1], expires: now + STORES.SESSION_MS } }, res.status); }
    return res;
  } catch (e) { return stErr(stClean(e?.message || 'Something went wrong', 200)); }
}
async function stPublicGet(path, u, db, now) {
  const q = u.searchParams;
  if (path === 'img') {
    const id = q.get('id') || ''; if (!/^[A-Za-z0-9]{12}$/.test(id)) return new Response('Not found', { status: 404 });
    const r = await db.prepare('SELECT type, bytes FROM st_images WHERE id=?').bind(id).first(); if (!r) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
    return new Response(r.bytes instanceof ArrayBuffer ? r.bytes : new Uint8Array(r.bytes), { status: 200, headers: { 'content-type': ['image/jpeg', 'image/png', 'image/webp'].includes(r.type) ? r.type : 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'content-disposition': 'inline', 'cross-origin-resource-policy': 'cross-origin' } });
  }
  const sellerOf = id => db.prepare('SELECT id, username, display_name, anonymous, verified, ship_from, suspended, paused, returns, escrow_on FROM st_users WHERE id=?').bind(id).first();
  if (path === 'home' || path === 'search') {
    const page = stInt(q.get('page') || 1, 1, 50) || 1, cat = q.get('cat') || '', kind = q.get('kind') || '', term = stClean(q.get('q') || '', 60).toLowerCase();
    const RATING = '(SELECT AVG(r.stars) FROM st_reviews r WHERE r.seller_id=l.seller_id AND r.hidden=0)', NREV = '(SELECT COUNT(*) FROM st_reviews r WHERE r.seller_id=l.seller_id AND r.hidden=0)';
    let sql = `SELECT l.*, s.slug s_slug, s.name s_name, s.sale_pct s_sale_pct, s.sale_start s_sale_start, s.sale_end s_sale_end, s.status s_status, u.escrow_on u_escrow, u.verified u_verified, ${RATING} u_avg, ${NREV} u_nrev FROM st_listings l JOIN st_users u ON u.id=l.seller_id LEFT JOIN st_stores s ON s.owner_id=l.seller_id AND l.in_store=1 WHERE l.status='active' AND (l.qty IS NULL OR l.qty>0) AND u.suspended=0 AND u.paused=0`;
    const args = [], cw = stCategoryWhere(cat);
    if (cw) { sql += cw.sql; args.push(...cw.args); }
    if (['physical', 'digital', 'nft'].includes(kind)) { sql += ' AND l.kind=?'; args.push(kind); }
    if (term) { sql += " AND (lower(l.title) LIKE ? ESCAPE '!' OR lower(l.description) LIKE ? ESCAPE '!')"; const t = '%' + term.replace(/[!%_]/g, m => '!' + m) + '%'; args.push(t, t); }
    const cents = k => /^\d{1,9}$/.test(q.get(k) || '') ? stInt(q.get(k), 0, STORES.MAX_CENTS) : null, minc = cents('minc'), maxc = cents('maxc');
    if (minc !== null) { sql += ' AND l.price_cents>=?'; args.push(minc); }
    if (maxc !== null) { sql += ' AND l.price_cents<=?'; args.push(maxc); }
    const conds = String(q.get('cond') || '').split(',').filter(c => ['new', 'like', 'used'].includes(c));
    if (conds.length) { sql += ` AND l.kind='physical' AND l.cond IN (${conds.map(() => '?').join(',')})`; args.push(...conds); }
    if (q.get('prot') === '1') sql += ' AND u.escrow_on=1';
    if (q.get('ver') === '1') sql += ' AND u.verified=1';
    if (q.get('stars') === '4') sql += ` AND ${RATING}>=4`;
    const sort = { plo: 'l.price_cents ASC, l.created DESC', phi: 'l.price_cents DESC, l.created DESC', top: 'l.sold DESC, l.views DESC, l.created DESC' }[q.get('sort')] || 'l.created DESC';
    sql += ` ORDER BY ${sort} LIMIT 25 OFFSET ?`; args.push((page - 1) * 24);
    const rows = (await db.prepare(sql).bind(...args).all()).results || [];
    const outOf = l => ({ ...stListingOut(l, l.s_slug && l.s_status === 'open' ? { slug: l.s_slug, name: l.s_name, sale_pct: l.s_sale_pct, sale_start: l.s_sale_start, sale_end: l.s_sale_end } : null, now), protectedPay: !!l.u_escrow, verified: !!l.u_verified, rating: l.u_nrev ? { avg: Math.round(l.u_avg * 10) / 10, count: l.u_nrev } : null });
    const listings = rows.slice(0, 24).map(outOf);
    let stores = [], trending = [], catCounts = {};
    if (path === 'home') {
      const sr = (await db.prepare("SELECT s.*, (SELECT COUNT(*) FROM st_listings l WHERE l.seller_id=s.owner_id AND l.status='active' AND (l.qty IS NULL OR l.qty>0) AND l.in_store=1) items, (SELECT COUNT(*) FROM st_reviews r WHERE r.seller_id=s.owner_id AND r.hidden=0) nrev, (SELECT AVG(stars) FROM st_reviews r WHERE r.seller_id=s.owner_id AND r.hidden=0) avg FROM st_stores s JOIN st_users u ON u.id=s.owner_id WHERE s.status='open' AND u.suspended=0 AND u.paused=0 ORDER BY nrev DESC, s.updated DESC LIMIT 12").all()).results || [];
      stores = sr.filter(s => s.items > 0).map(s => ({ ...stStoreOut(s), items: s.items, rating: { count: s.nrev, avg: s.nrev ? Math.round(s.avg * 10) / 10 : null } }));
      const tr = (await db.prepare(`SELECT l.*, s.slug s_slug, s.name s_name, s.sale_pct s_sale_pct, s.sale_start s_sale_start, s.sale_end s_sale_end, s.status s_status, u.escrow_on u_escrow, u.verified u_verified, ${RATING} u_avg, ${NREV} u_nrev FROM st_listings l JOIN st_users u ON u.id=l.seller_id LEFT JOIN st_stores s ON s.owner_id=l.seller_id AND l.in_store=1 WHERE l.status='active' AND (l.qty IS NULL OR l.qty>0) AND u.suspended=0 AND u.paused=0 AND l.created>? ORDER BY l.sold DESC, l.views DESC, l.created DESC LIMIT 8`).bind(now - 7 * 86400_000).all()).results || [];
      trending = tr.map(outOf);
      for (const r of (await db.prepare("SELECT l.category c, COUNT(*) n FROM st_listings l JOIN st_users u ON u.id=l.seller_id WHERE l.status='active' AND (l.qty IS NULL OR l.qty>0) AND u.suspended=0 AND u.paused=0 GROUP BY l.category").all()).results || []) {
        const g = String(r.c || '').split(' › ')[0], group = STORE_LEGACY_GROUP[g] || g; catCounts[group] = (catCounts[group] || 0) + r.n; }
    }
    return stOk({ listings, more: rows.length > 24, stores, trending, catCounts, categories: STORE_CATEGORIES, taxonomy: STORE_TAXONOMY });
  }
  if (path === 'store') {
    const slug = q.get('slug') || ''; if (!/^[a-z0-9-]{3,32}$/i.test(slug)) return stErr('Store not found', 404);
    const s = await db.prepare('SELECT * FROM st_stores WHERE slug=?').bind(slug).first(); const seller = s && await sellerOf(s.owner_id);
    if (!s || s.status !== 'open' || !seller || seller.suspended) return stErr('Store not found', 404);
    const only = ['physical', 'digital', 'nft'].includes(q.get('kind')) ? q.get('kind') : null;
    const ls = seller.paused ? [] : ((await db.prepare("SELECT * FROM st_listings WHERE seller_id=? AND in_store=1 AND status='active' AND (qty IS NULL OR qty>0) ORDER BY created DESC LIMIT 120").bind(s.owner_id).all()).results || []).filter(l => !only || l.kind === only);
    const reviews = (await db.prepare('SELECT r.stars, r.text, r.created, r.reply, l.title, (SELECT o.escrow_state FROM st_orders o WHERE o.id=r.order_id) esc FROM st_reviews r JOIN st_listings l ON l.id=r.listing_id WHERE r.seller_id=? AND r.hidden=0 ORDER BY r.created DESC LIMIT 20').bind(s.owner_id).all()).results || [];
    const updates = (await db.prepare('SELECT text, created FROM st_updates WHERE store_id=? ORDER BY created DESC LIMIT 20').bind(s.id).all()).results || [];
    const sales = await db.prepare('SELECT COUNT(*) n FROM st_orders WHERE seller_id=? AND paid_txid IS NOT NULL').bind(s.owner_id).first();
    const recovering = await db.prepare("SELECT due FROM st_recover WHERE user_id=? AND state='waiting'").bind(s.owner_id).first();
    return stOk({ recovering: recovering ? recovering.due : null, protectedPay: !!seller.escrow_on, paused: !!seller.paused, trust: await stTrust(db, s.owner_id, now), store: stStoreOut(s), seller: { name: stPublicName(seller), username: seller.username, verified: !!seller.verified, shipFrom: seller.ship_from || null, since: s.created }, rating: await stRatings(db, s.owner_id), sales: sales?.n || 0,
      listings: ls.map(l => stListingOut(l, s, now)), reviews: reviews.map(r => ({ stars: r.stars, text: r.text || '', created: r.created, reply: r.reply || '', item: r.title, protected: !!r.esc })), updates });
  }
  if (path === 'listing') {
    const id = q.get('id') || ''; if (!/^[A-Za-z0-9]{12}$/.test(id)) return stErr('Item not found', 404);
    const l = await db.prepare('SELECT * FROM st_listings WHERE id=?').bind(id).first(); const seller = l && await sellerOf(l.seller_id);
    if (!l || ['removed', 'draft'].includes(l.status) || !seller || seller.suspended) return stErr('Item not found', 404);
    const s = l.in_store ? await db.prepare("SELECT * FROM st_stores WHERE owner_id=? AND status='open'").bind(l.seller_id).first() : null;
    await db.prepare('UPDATE st_listings SET views=views+1 WHERE id=?').bind(id).run();
    const reviews = (await db.prepare('SELECT stars, text, created, reply, (SELECT o.escrow_state FROM st_orders o WHERE o.id=st_reviews.order_id) esc FROM st_reviews WHERE listing_id=? AND hidden=0 ORDER BY created DESC LIMIT 10').bind(id).all()).results || [];
    return stOk({ listing: { ...stListingOut(l, s, now, seller), sold: l.status === 'sold' || (l.qty === 0 && l.status !== 'active'), reserved: l.qty === 0 && l.status === 'active', paused: !!seller.paused, handlingDays: l.handling_days, protectedPay: !!seller.escrow_on && l.kind !== 'nft' }, rating: await stRatings(db, l.seller_id), trust: await stTrust(db, l.seller_id, now), reviews });
  }
  if (path === 'reviews') {
    const user = q.get('seller') || ''; const seller = /^[a-z0-9_]{3,24}$/i.test(user) ? await db.prepare('SELECT id FROM st_users WHERE username=?').bind(user).first() : null; if (!seller) return stErr('Seller not found', 404);
    const page = stInt(q.get('page') || 1, 1, 100) || 1;
    const rs = (await db.prepare('SELECT r.stars, r.text, r.created, r.reply, l.title, (SELECT o.escrow_state FROM st_orders o WHERE o.id=r.order_id) esc FROM st_reviews r JOIN st_listings l ON l.id=r.listing_id WHERE r.seller_id=? AND r.hidden=0 ORDER BY r.created DESC LIMIT 20 OFFSET ?').bind(seller.id, (page - 1) * 20).all()).results || [];
    return stOk({ reviews: rs.map(r => ({ stars: r.stars, text: r.text || '', created: r.created, reply: r.reply || '', item: r.title, protected: !!r.esc })) });
  }
  return stErr('Not found', 404);
}
async function stOrderOut(db, k, o, viewer, now = Date.now()) {
  await stMarkOwed(db, [o]);
  const isSeller = viewer.id === o.seller_id, isBuyer = viewer.id === o.buyer_id;
  const events = (await db.prepare('SELECT at, who, kind, text FROM st_events WHERE order_id=? ORDER BY at, id').bind(o.id).all()).results || [];
  const l = await db.prepare('SELECT digital_enc, images FROM st_listings WHERE id=?').bind(o.listing_id).first();
  const seller = await db.prepare('SELECT username, display_name, anonymous, ship_from, verified FROM st_users WHERE id=?').bind(o.seller_id).first();
  const store = await db.prepare('SELECT slug, name, logo FROM st_stores WHERE owner_id=?').bind(o.seller_id).first();
  const buyer = (isSeller || isBuyer) ? await db.prepare('SELECT username FROM st_users WHERE id=?').bind(o.buyer_id).first() : null;
  const review = await db.prepare('SELECT stars, text, created, reply FROM st_reviews WHERE order_id=?').bind(o.id).first();
  const paidOk = o.paid_txid && o.confirmations >= 1;
  return { id: o.id, role: isSeller ? 'seller' : 'buyer', listingId: o.listing_id, title: o.title, kind: o.kind, cond: o.cond, qty: o.qty, unitCents: o.unit_cents, wasCents: o.was_cents, discountCents: o.discount_cents, shipCents: o.ship_cents, taxCents: o.tax_cents, totalCents: o.total_cents,
    asset: o.asset || 'NOID', amount: o.asset && o.asset !== 'NOID' ? formatAsset(o.asset, o.micro) : null, payUri: o.asset && o.asset !== 'NOID' ? payUri(o.asset, o.pay_to, o.micro) : null, needsTxid: ['ETH', 'USDT'].includes(o.asset) && !o.claimed_txid && o.status === 'awaiting',
    micro: o.micro, payTo: o.pay_to, noidUsd: o.noid_usd, status: o.status, paidTxid: o.paid_txid, paidHeight: o.paid_height, confirmations: o.confirmations, claimed: !!o.claimed_txid, late: !!o.late, oversold: o.late === 2, created: o.created, expires: o.expires, carrier: o.carrier, tracking: o.tracking,
    image: JSON.parse(l?.images || '[]')[0] || null, seller: { name: stPublicName(seller), shipFrom: seller?.ship_from || null, verified: !!seller?.verified, store: store ? { slug: store.slug, name: store.name, logo: store.logo || null } : null }, buyer: buyer ? '@' + buyer.username : null,
    ship: (isSeller || isBuyer) && o.ship_enc && (isBuyer || ['paid', 'shipped'].includes(o.status) || (o.ret_kind === 'exchange' && ['accepted', 'shipped_back', 'received'].includes(o.ret_state))) ? await stOpen(k, o.ship_enc) : null, shipRegion: o.ship_region, shipCountry: o.ship_country,
    digital: isBuyer && o.kind === 'digital' && paidOk && o.digital_snap ? (await stOpen(k, o.digital_snap))?.t || '' : null,
    payFrom: (isSeller || isBuyer) ? o.pay_from || null : null, need: stNeed(o, isSeller, now),
    track: o.tracking ? { status: o.track_status || null, verified: !!o.track_status && o.track_status !== 'unknown' } : null, deliveredAt: o.delivered_at || null, deliveredBy: o.delivered_by || null, okUntil: o.delivered_at ? o.delivered_at + TRACK.OK_WINDOW_MS : null,
    returns: await (async () => { let pol = { accept: false }; try { pol = stReturnsClean(JSON.parse(o.returns_snap || 'null')); } catch {}
      const until = pol.accept && o.delivered_at ? o.delivered_at + pol.days * 86400_000 : null;
      return { policy: pol, until, state: o.ret_state || null, kind: o.ret_kind || null, reason: (isSeller || isBuyer) ? o.ret_reason || null : null, due: o.ret_due || null, carrier: o.ret_carrier || null, tracking: o.ret_tracking || null, trackStatus: o.ret_track_status || null,
        address: (isSeller || (isBuyer && ['accepted', 'shipped_back'].includes(o.ret_state))) && o.ret_addr_enc ? await stOpen(k, o.ret_addr_enc) : null,
        canRequest: isBuyer && pol.accept && !o.ret_state && !o.problem_state && ['delivered', 'completed'].includes(o.status) && !!until && now < until }; })(), buyerTrust: isSeller ? await stBuyerTrust(db, o.buyer_id, now) : null,
    acceptBy: o.status === 'requested' || o.status === 'accepted' ? o.expires : null, declineReason: o.status === 'declined' ? o.decline_reason || '' : null, refundTxid: (isSeller || isBuyer) ? o.refund_txid || null : null, paidAt: o.paid_at || null, shippedAt: o.shipped_at || null, refundedAt: o.refunded_at || null,
    protectedPending: ['requested', 'accepted'].includes(o.status),
    escrow: o.escrow_open ? { refundReady: now >= escrowDeadlineAt(o), buyer: (isSeller || isBuyer) ? o.escrow_buyer : null, by: o.escrow_by || null, releaseReady: ['delivered', 'completed'].includes(o.status) || o.kind !== 'physical', address: o.pay_to, openingHex: o.escrow_open, deadline: o.escrow_deadline, deadlineAt: escrowDeadlineAt(o), reserveMicro: o.escrow_reserve, state: o.escrow_state, txid: o.escrow_txid, doneAt: o.escrow_done_at || null, seller: (await db.prepare('SELECT payout FROM st_users WHERE id=?').bind(o.seller_id).first())?.payout || null } : null, shipBy: o.ship_by, lateShip: !!o.late_ship, problem: o.problem_state ? { kind: o.problem_kind, state: o.problem_state, due: o.problem_due, refundTo: (isSeller || isBuyer) ? o.refund_to : null, refundTxid: o.refund_txid } : null,
    refundTo: (isSeller || isBuyer) ? o.refund_to || null : null,
    holdEnded: o.status === 'awaiting' && now > o.expires, serverNow: now,
    payOpen: isBuyer && o.status === 'awaiting' && now <= o.expires && !o.claimed_txid && !o.paid_txid && !(o.escrow_open && o.accepted_at && now > o.accepted_at + ACCEPT_MS),
    rehold: isBuyer && o.status === 'awaiting' && now > o.expires && !o.escrow_open && (!o.asset || o.asset === 'NOID') && !o.claimed_txid && !o.paid_txid,
    reserved: ['expired', 'cancelled'].includes(o.status) && !o.paid_txid ? !!(await stPayState(db, o.id))?.hold_qty : false,
    extras: (isSeller || isBuyer) ? ((await db.prepare('SELECT txid, micro, height, refund_to, why, state, refund_txid, due, refunded_at FROM st_extra WHERE order_id=? ORDER BY created').bind(o.id).all()).results || [])
      .map(x => ({ txid: x.txid, micro: x.micro, amount: o.asset && o.asset !== 'NOID' ? formatAsset(o.asset, x.micro) : null, height: x.height, refundTo: x.refund_to, why: x.why, state: x.state, refundTxid: x.refund_txid, due: x.due, refundedAt: x.refunded_at })) : [],
    payable: isBuyer && (o.status === 'accepted' || (o.status === 'awaiting' && !!o.escrow_open && now > o.expires && !o.claimed_txid && !o.paid_txid && (!o.accepted_at || now < o.accepted_at + ACCEPT_MS))),
    canReport: isBuyer && !!o.paid_txid && !o.problem_state && !['refunded', 'completed'].includes(o.status) && (o.kind !== 'physical' || o.status !== 'paid' || (o.ship_by && now > o.ship_by)) && (!o.delivered_at || now < o.delivered_at + TRACK.OK_WINDOW_MS),
    events, review: review ? { stars: review.stars, text: review.text || '', created: review.created, reply: review.reply || '' } : null,
    canReview: isBuyer && !review && paidOk && ['paid', 'shipped', 'delivered', 'completed'].includes(o.status) };
}
const stFail = async (db, u, now) => db.prepare('UPDATE st_users SET failed=failed+1, locked_until=CASE WHEN failed+1>=? THEN ? ELSE locked_until END WHERE id=?').bind(STORES.LOCK_AFTER, now + STORES.LOCK_MS, u.id).run();
async function stPost(path, b, request, env, remoteFetch, db, k, now) {
  const userByName = n => /^[a-z0-9_]{3,24}$/i.test(String(n || '')) ? db.prepare('SELECT * FROM st_users WHERE username=?').bind(String(n)).first() : null;
  if (path === 'register') {
    const username = stClean(b.username, 24);
    if (!/^[a-z0-9_]{3,24}$/i.test(username)) throw new Error('Usernames are 3 to 24 letters, numbers or _.');
    if (ST_RESERVED.test(username)) throw new Error('That username is reserved. Choose another.');
    if (!stAuthOk(b.auth)) throw new Error('Invalid request');
    if (b.terms !== true) throw new Error('Accept the terms to create an account.');
    if (await userByName(username)) throw new Error('That username is taken.');
    const id = stId(), salt = stRand(16), rc = await stRecoveryCodes(k, id);
    await db.prepare('INSERT INTO st_users (id, username, pw_salt, pw_mac, recovery, terms, created) VALUES (?,?,?,?,?,?,?)').bind(id, username, salt, await stMac(k, 'pw|' + salt + '|' + b.auth), JSON.stringify(rc.macs), STORES.TERMS, now).run();
    return stOk({ username, recoveryCodes: rc.codes }, 200, await stNewSession(db, k, id, now));
  }
  if (path === 'login') {
    const u = await userByName(b.username);
    if (u && u.locked_until > now) throw new Error('Too many wrong tries. Wait 15 minutes and try again.');
    const pwOk = u && stAuthOk(b.auth) && stEq(await stMac(k, 'pw|' + u.pw_salt + '|' + b.auth), u.pw_mac);
    if (!pwOk) { if (u) await stFail(db, u, now); throw new Error('Wrong username or password.'); }
    if (u.suspended) throw new Error('This account is suspended.');
    if (u.totp_on) { if (!b.code) return stOk({ needCode: true }); if (!(await stTotpOk(k, db, u, b.code, now))) { await stFail(db, u, now); throw new Error('That authenticator code is not right.'); } }
    await db.prepare('UPDATE st_users SET failed=0, last_login=? WHERE id=?').bind(now, u.id).run();
    await db.prepare("UPDATE st_recover SET state='cancelled', updated=? WHERE user_id=? AND state IN ('challenge','waiting')").bind(now, u.id).run();
    return stOk({ username: u.username }, 200, await stNewSession(db, k, u.id, now));
  }
  if (path === 'recover/wallet-start' || path === 'recover/wallet-prove' || path === 'recover/wallet-finish') {
    const u = await userByName(b.username); if (!u || u.suspended) throw new Error('That account can\u2019t be recovered this way.');
    if (u.locked_until > now) throw new Error('Too many wrong tries. Wait 15 minutes and try again.');
    if (!u.payout) throw new Error('This account has no payout wallet on file, so it can\u2019t be recovered with a wallet.');
    if (now - (u.payout_since || u.created) < RECOVERY.PAYOUT_AGE_MS || u.payout_pending) throw new Error('The payout wallet was set or changed in the last 30 days, so it can\u2019t be used for recovery yet.');
    const waiting = await db.prepare("SELECT * FROM st_recover WHERE user_id=? AND state='waiting'").bind(u.id).first();
    const fresh = async (label) => { const nonce = stId(), message = `${label} Parano1d World store account @${u.username} \u00b7 ${new Date(now).toISOString().slice(0, 10)} \u00b7 ${nonce}`; return { nonce, message }; };
    if (path === 'recover/wallet-start') {
      if (waiting && now < waiting.due) return stOk({ waiting: true, due: waiting.due });
      if ((await db.prepare('SELECT COUNT(*) n FROM st_recover WHERE user_id=? AND created>?').bind(u.id, now - 86400_000).first())?.n >= 6) throw new Error('Too many recovery tries today. Try again tomorrow.');
      if (waiting) { const c = await fresh('Finish recovering'); await db.prepare('UPDATE st_recover SET fin_nonce=?, fin_message=?, updated=? WHERE id=?').bind(c.nonce, c.message, now, waiting.id).run(); return stOk({ ready: true, ...c, addressHint: u.payout.slice(0, 10) + '…' + u.payout.slice(-6) }); }
      const c = await fresh('Recover'); await db.batch([db.prepare("DELETE FROM st_recover WHERE user_id=? AND state='challenge' AND created<?").bind(u.id, now - RECOVERY.CHALLENGE_MS), db.prepare("INSERT INTO st_recover (id, user_id, message, state, created, updated) VALUES (?,?,?,'challenge',?,?)").bind(c.nonce, u.id, c.message, now, now)]);
      return stOk({ ...c, addressHint: u.payout.slice(0, 10) + '…' + u.payout.slice(-6) });
    }
    if (path === 'recover/wallet-prove') {
      const row = await db.prepare("SELECT * FROM st_recover WHERE id=? AND user_id=? AND state='challenge'").bind(String(b.nonce || ''), u.id).first();
      if (!row || now - row.created > RECOVERY.CHALLENGE_MS) throw new Error('That request has expired. Start again.');
      if (waiting) throw new Error('A recovery is already waiting for this account.');
      let addr = null; try { addr = await stWalletProof(env, remoteFetch, b.proof, row.message); } catch (e) { await stFail(db, u, now); throw e; }
      if (addr !== u.payout) { await stFail(db, u, now); throw new Error('That is not this account\u2019s payout wallet.'); }
      await db.prepare("UPDATE st_recover SET state='waiting', due=?, updated=? WHERE id=?").bind(now + RECOVERY.WAIT_MS, now, row.id).run();
      return stOk({ waiting: true, due: now + RECOVERY.WAIT_MS });
    }
    if (!waiting || now < waiting.due || !waiting.fin_nonce || waiting.fin_nonce !== String(b.nonce || '')) throw new Error('This recovery isn\u2019t ready to finish.');
    if (!stAuthOk(b.newAuth)) throw new Error('Choose a new password.');
    let addr = null; try { addr = await stWalletProof(env, remoteFetch, b.proof, waiting.fin_message); } catch (e) { await stFail(db, u, now); throw e; }
    if (addr !== u.payout) { await stFail(db, u, now); throw new Error('That is not this account\u2019s payout wallet.'); }
    const salt = stRand(16), rc = await stRecoveryCodes(k, u.id);
    await db.batch([db.prepare('UPDATE st_users SET pw_salt=?, pw_mac=?, recovery=?, totp_on=0, totp_enc=NULL, failed=0 WHERE id=?').bind(salt, await stMac(k, 'pw|' + salt + '|' + b.newAuth), JSON.stringify(rc.macs), u.id),
      db.prepare('DELETE FROM st_sessions WHERE user_id=?').bind(u.id), db.prepare("UPDATE st_recover SET state='done', updated=? WHERE id=?").bind(now, waiting.id)]);
    return stOk({ username: u.username, recoveryCodes: rc.codes }, 200, await stNewSession(db, k, u.id, now));
  }
  if (path === 'recover') {
    const u = await userByName(b.username);
    if (u && u.locked_until > now) throw new Error('Too many wrong tries. Wait 15 minutes and try again.');
    const code = stClean(b.code, 20).toUpperCase(), macs = u ? JSON.parse(u.recovery || '[]') : [];
    const m = u && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) ? await stMac(k, 'recovery|' + u.id + '|' + code) : null, i = m ? macs.findIndex(x => stEq(x, m)) : -1;
    if (!u || i < 0 || !stAuthOk(b.newAuth)) { if (u) await stFail(db, u, now); throw new Error('That username and recovery code don’t match.'); }
    macs.splice(i, 1); const salt = stRand(16);
    await db.batch([db.prepare('UPDATE st_users SET pw_salt=?, pw_mac=?, recovery=?, totp_on=0, totp_enc=NULL, failed=0, payout_due=CASE WHEN payout_pending IS NOT NULL THEN ? ELSE payout_due END WHERE id=?').bind(salt, await stMac(k, 'pw|' + salt + '|' + b.newAuth), JSON.stringify(macs), now + STORES.PAYOUT_WAIT_MS, u.id), db.prepare('DELETE FROM st_sessions WHERE user_id=?').bind(u.id)]);
    return stOk({ username: u.username, codesLeft: macs.length }, 200, await stNewSession(db, k, u.id, now));
  }
  if (path === 'report') {
    const kind = ['listing', 'store'].includes(b.kind) ? b.kind : null, id = stClean(b.id, 40), reason = ['prohibited', 'counterfeit', 'scam', 'copyright', 'offensive', 'other'].includes(b.reason) ? b.reason : null;
    if (!kind || !reason || !/^[A-Za-z0-9-]{3,40}$/.test(id)) throw new Error('Choose what is wrong.');
    await db.prepare('INSERT INTO st_reports (id, target_kind, target_id, reason, text, created) VALUES (?,?,?,?,?,?)').bind(stId(), kind, id, reason, stClean(b.text, 1000), now).run();
    return stOk({ reported: true });
  }
  const me = await stSession(db, k, request, now);
  if (!me) return stErr('Sign in first.', 401, { signedOut: true });
  if (me.suspended && path !== 'logout' && path !== 'me') return stErr('This account is suspended.', 403);
  const fresh = async () => stMe(db, await db.prepare('SELECT * FROM st_users WHERE id=?').bind(me.id).first(), now, k, env);
  if (path === 'logout') { await db.prepare('DELETE FROM st_sessions WHERE hash=?').bind(me.sessionHash).run(); return stOk({}, 200, stCookie('x'.repeat(43), 0)); }
  if (path === 'me') return stOk(await stMe(db, me, now, k, env));
  if (path === 'alerts') return stOk(await stAlerts(db, me, now, stInt(b.since ?? 0, 0, 9e15) || 0));
  if (path === 'alerts/key') {
    const n = await db.prepare('SELECT COUNT(*) n FROM st_alert_keys WHERE user_id=?').bind(me.id).first(); if ((n?.n || 0) >= 5) throw new Error('You already have 5 alert links. Remove one first.');
    const token = 'p1wa_' + stRand(32), id = stId();
    await db.prepare('INSERT INTO st_alert_keys (id, user_id, hash, label, created) VALUES (?,?,?,?,?)').bind(id, me.id, await stMac(k, 'alerts|' + token), stClean(b.label || 'Chrome extension', 40) || 'Chrome extension', now).run();
    return stOk({ id, token }); }
  if (path === 'alerts/keys') return stOk({ keys: ((await db.prepare('SELECT id, label, created, last_seen FROM st_alert_keys WHERE user_id=? ORDER BY created DESC').bind(me.id).all()).results || []).map(x => ({ id: x.id, label: x.label, created: x.created, lastSeen: x.last_seen })) });
  if (path === 'alerts/revoke') { await db.prepare('DELETE FROM st_alert_keys WHERE id=? AND user_id=?').bind(String(b.id || ''), me.id).run(); return stOk({}); }
  if (path === 'totp-setup') {
    if (me.totp_on) throw new Error('The authenticator is already on.');
    const s = b32encode(crypto.getRandomValues(new Uint8Array(20)));
    await db.prepare('UPDATE st_users SET totp_enc=? WHERE id=?').bind(await stSeal(k, { s }), me.id).run();
    return stOk({ secret: s, uri: `otpauth://totp/Parano1d%20World%20Stores:${encodeURIComponent(me.username)}?secret=${s}&issuer=Parano1d%20World%20Stores&algorithm=SHA1&digits=6&period=30` });
  }
  if (path === 'totp-enable') {
    if (me.totp_on) throw new Error('The authenticator is already on.');
    me.totp_on = 1; if (!(await stTotpOk(k, db, me, b.code, now))) throw new Error('That code is not right. Check the time on your phone and try the next code.');
    await db.prepare('UPDATE st_users SET totp_on=1 WHERE id=?').bind(me.id).run(); return stOk(await fresh());
  }
  if (path === 'password') {
    if (!stAuthOk(b.auth) || !stAuthOk(b.newAuth) || !stEq(await stMac(k, 'pw|' + me.pw_salt + '|' + b.auth), me.pw_mac)) { await stFail(db, me, now); throw new Error('Your current password is not right.'); }
    if (me.totp_on && !(await stTotpOk(k, db, me, b.code, now))) throw new Error('Enter a current authenticator code.');
    const salt = stRand(16);
    await db.batch([db.prepare('UPDATE st_users SET pw_salt=?, pw_mac=? WHERE id=?').bind(salt, await stMac(k, 'pw|' + salt + '|' + b.newAuth), me.id), db.prepare('DELETE FROM st_sessions WHERE user_id=? AND hash<>?').bind(me.id, me.sessionHash)]);
    return stOk({ changed: true });
  }
  if (path === 'recovery-new') {
    if (!me.totp_on || !(await stTotpOk(k, db, me, b.code, now))) throw new Error('Enter a current authenticator code.');
    const rc = await stRecoveryCodes(k, me.id); await db.prepare('UPDATE st_users SET recovery=? WHERE id=?').bind(JSON.stringify(rc.macs), me.id).run(); return stOk({ recoveryCodes: rc.codes });
  }
  if (path === 'profile') {
    const shipFrom = b.shipFrom ? stClean(b.shipFrom, 2).toUpperCase() : null; if (shipFrom && !/^[A-Z]{2}$/.test(shipFrom)) throw new Error('Choose the country you ship from.');
    const taxBp = b.taxOn ? stInt(b.taxBp, 1, 1500) : 0, region = b.taxOn ? stClean(b.taxRegion, 2).toUpperCase() : null;
    if (b.taxOn && (taxBp === null || !/^[A-Z]{2}$/.test(region || ''))) throw new Error('Enter your sales tax rate (0.01% to 15%) and your state.');
    await db.prepare('UPDATE st_users SET display_name=?, anonymous=?, ship_from=?, tax_on=?, tax_bp=?, tax_region=? WHERE id=?').bind(stClean(b.displayName, 60) || null, b.anonymous === false ? 0 : 1, shipFrom, b.taxOn ? 1 : 0, taxBp || 0, region, me.id).run();
    return stOk(await fresh());
  }
  if (path === 'payout') {
    const a = stAddr(String(b.address || '').trim().toLowerCase()); if (!a) throw new Error('That address is not valid (its checksum doesn\u2019t match). Copy the whole address from your wallet again.');
    if (!me.totp_on) throw new Error('Turn on the authenticator first.');
    if (!(await stTotpOk(k, db, me, b.code, now))) throw new Error('Enter a current authenticator code.');
    if (!me.payout) await db.prepare('UPDATE st_users SET payout=?, payout_since=? WHERE id=?').bind(a, now, me.id).run();
    else if (a !== me.payout) await db.prepare('UPDATE st_users SET payout_pending=?, payout_due=? WHERE id=?').bind(a, now + STORES.PAYOUT_WAIT_MS, me.id).run();
    return stOk(await fresh());
  }
  if (path === 'wallets') {
    const asset = null; if (!asset) throw new Error(ST_NOID_ONLY);
    if (!me.totp_on || !(await stTotpOk(k, db, me, b.code, now))) throw new Error('Enter a current authenticator code.');
    const cur = JSON.parse(me.wallets || '{}'), next = { ...cur };
    if (b.remove === true) delete next[asset]; else { const a = await payAddressOk(asset, b.address); if (!a) throw new Error(asset === 'ZEC' ? 'Enter a transparent Zcash address (t1… or t3…). Shielded addresses can\u2019t be checked.' : 'That address is not valid (its checksum doesn\u2019t match). Copy it from your wallet again.'); next[asset] = a; }
    if (!cur[asset] || b.remove === true) await db.prepare('UPDATE st_users SET wallets=? WHERE id=?').bind(JSON.stringify(next), me.id).run();
    else await db.prepare('UPDATE st_users SET wallets_pending=?, wallets_due=? WHERE id=?').bind(JSON.stringify(next), now + STORES.PAYOUT_WAIT_MS, me.id).run();
    return stOk(await fresh());
  }
  if (path === 'accept') {
    const asset = null; if (!asset) throw new Error(ST_NOID_ONLY);
    let off = []; try { off = JSON.parse(me.accept_off || '[]'); } catch {} off = off.filter(x => x !== asset); if (b.on === false) off.push(asset);
    await db.prepare('UPDATE st_users SET accept_off=? WHERE id=?').bind(JSON.stringify(off), me.id).run(); return stOk(await fresh());
  }
  if (path === 'buyer-wallets') {
    let list = await stBuyerWallets(k, me);
    if (b.remove) list = list.filter(x => x.id !== String(b.remove));
    else { const asset = ST_BUYER_ASSETS.includes(b.asset || 'NOID') ? 'NOID' : null; if (!asset) throw new Error(ST_NOID_ONLY);
      if (stHasSecret(b.label) || stHasSecret(b.address)) throw new Error('Never enter a recovery key or phrase here. Only a receiving address.');
      const a = asset === 'NOID' ? stAddr(String(b.address || '').trim().toLowerCase()) : await payAddressOk(asset === 'USDT' ? 'ETH' : asset, b.address);
      if (!a) throw new Error(asset === 'ZEC' ? 'Enter a transparent Zcash address (t1… or t3…).' : 'That address is not valid (its checksum doesn\u2019t match). Copy it from your wallet again.');
      if (list.length >= 10) throw new Error('You can save up to 10 wallets.');
      if (list.some(x => x.asset === asset && x.address === a)) throw new Error('That wallet is already saved.');
      list.push({ id: stB64u(crypto.getRandomValues(new Uint8Array(6))), asset, address: a, label: stClean(b.label, 40) || null }); }
    await db.prepare('UPDATE st_users SET buyer_wallets=? WHERE id=?').bind(list.length ? await stSeal(k, list) : null, me.id).run(); return stOk(await fresh());
  }
  if (path === 'payout-cancel') { await db.prepare('UPDATE st_users SET payout_pending=NULL, payout_due=NULL, wallets_pending=NULL, wallets_due=NULL WHERE id=?').bind(me.id).run(); return stOk(await fresh()); }
  if (path === 'img/upload') {
    if (!me.totp_on) throw new Error('Turn on the authenticator before adding pictures.');
    let bytes; try { bytes = stUnB64u(String(b.data || '')); } catch { throw new Error('That picture could not be read.'); }
    if (bytes.length < 100 || bytes.length > STORES.MAX_IMG) throw new Error('Pictures must be under 400 KB.');
    const type = stImageType(bytes); if (!type) throw new Error('Use a JPEG, PNG or WebP picture (camera location data must be removed).');
    const n = await db.prepare('SELECT COUNT(*) n FROM st_images WHERE owner_id=?').bind(me.id).first(); if ((n?.n || 0) >= STORES.MAX_IMGS_PER_USER) throw new Error('Picture limit reached. Remove old items first.');
    const sha = stHex(await crypto.subtle.digest('SHA-256', bytes));
    if (await db.prepare('SELECT 1 FROM st_images WHERE sha=? AND owner_id<>?').bind(sha, me.id).first()) throw new Error('Another seller already uses this exact picture. Use your own photos of the item you have.');
    const id = stId(); await db.prepare('INSERT INTO st_images (id, owner_id, type, bytes, sha, created) VALUES (?,?,?,?,?,?)').bind(id, me.id, type, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), sha, now).run();
    return stOk({ id });
  }
  if (path === 'order/quote' || path === 'order/create') {
    const l = /^[A-Za-z0-9]{12}$/.test(String(b.listingId || '')) ? await db.prepare('SELECT * FROM st_listings WHERE id=?').bind(String(b.listingId)).first() : null;
    if (!l) throw new Error('This item is not for sale right now.');
    const seller = await db.prepare('SELECT * FROM st_users WHERE id=?').bind(l.seller_id).first();
    if (seller.id === me.id) throw new Error('This is your own item.');
    const store = l.in_store ? await db.prepare("SELECT * FROM st_stores WHERE owner_id=? AND status='open'").bind(l.seller_id).first() : null;
    const qty = stInt(b.qty ?? 1, 1, 20); if (!qty) throw new Error('Choose a quantity from 1 to 20.');
    const ship = l.kind === 'physical' ? (path === 'order/quote' && !b.ship ? { country: 'US', region: '' } : stShip(b.ship)) : null;
    const q = await stQuote(db, k, { listing: l, store, seller, qty, coupon: b.coupon, ship, now });
    if (q.countsCap) { const cap = await stCap(db, seller.id, now); if (cap.count + 1 > STORES.CAP_COUNT || cap.cents + q.capCents > STORES.CAP_CENTS) throw new Error('This seller has reached this year’s limit for new items on Parano1d World. Try again later.'); }
    const out = { subtotalCents: q.subtotal, unitCents: q.unit, wasCents: q.was, sale: q.sale, discountCents: q.discount, shipCents: q.shipCents, taxCents: q.tax, totalCents: q.total };
    if (path === 'order/create') await stSellerCanTake(db, seller, q.total, now);
    const wallets = JSON.parse(seller.wallets || '{}'), accepts = stAccepts(seller);
    if (b.asset && b.asset !== 'NOID') throw new Error(ST_NOID_ONLY);
    const asset = 'NOID';
    if (path === 'order/quote') { let noid = null, approx = null; try { const usd = await stPrice(env, remoteFetch, now); noid = Math.round(q.total / 100 / usd * 1e6); } catch {}
      if (asset !== 'NOID') try { approx = formatAsset(asset, assetAmount(asset, q.total, await assetPrice(asset, remoteFetch, now), 0)); } catch {}
      return stOk({ quote: { ...out, approxMicro: noid, accepts, asset, approxAsset: approx, escrow: escrowOn(env) && seller.escrow_on && l.kind !== 'nft' ? { feeReserveMicro: String(ESCROW.MAX_FEE), days: escrowDays(l), sellerAccepts: !seller.escrow_auto, blocked: await stBuyerOverdue(db, me.id, now) } : null } }); }
    if (asset !== 'NOID') return stOk({ order: await stCreateExternal({ db, k, me, l, seller, q, qty, ship, asset, payTo: wallets[asset === 'USDT' ? 'ETH' : asset], payFrom: await stPayFrom(k, me, asset, b.payFrom), env, remoteFetch, now }) });
    const usd = await stPrice(env, remoteFetch, now);
    const tip = (await stGw(env, remoteFetch, 'status')).chain?.height; if (!Number.isInteger(tip)) throw new Error('Our node is restarting. Checkout opens again in a minute.');
    const id = 'S' + stId().toUpperCase().slice(0, 11);
    let micro = '0', escw = null, requested = false, buyerAddr = null;
    if (b.escrow === true) {
      if (!escrowOn(env)) throw new Error('Protected payment isn\u2019t available yet.');
      if (!seller.escrow_on || l.kind === 'nft') throw new Error('This seller doesn\u2019t offer protected payment on this item.');
      if (b.escrowAck !== true) throw new Error('Confirm that you understand how protected payment works.');
      if (await stBuyerOverdue(db, me.id, now)) throw new Error('You have a delivered order whose payment you haven\u2019t released. Release it or report a problem before starting another protected order.');
      buyerAddr = stAddr(String(b.buyerAddress || '').trim().toLowerCase()); if (!buyerAddr) throw new Error('Choose the wallet on this device that will pay and release the payment.');
      if (buyerAddr === seller.payout) throw new Error('You can\u2019t use the seller\u2019s own wallet.');
      if (!seller.escrow_auto) requested = true;
      else escw = await stLockbox(env, remoteFetch, buyerAddr, seller.payout, l, tip);
    }
    if (!requested) micro = await stPickMicro(db, escw ? escw.address : seller.payout, q.total, usd, now, id, stAmountUntil(now + STORES.HOLD_MS), escw ? BigInt(ESCROW.MAX_FEE) : 0n);
    if (l.qty !== null) { const r = await db.prepare('UPDATE st_listings SET qty=qty-? WHERE id=? AND qty>=?').bind(qty, l.id, qty).run(); if (!r.meta?.changes) throw new Error((await db.prepare("SELECT 1 FROM st_listings WHERE id=? AND status='active' AND qty=0").bind(l.id).first()) ? 'Reserved: someone is paying for the last one. If their payment doesn\u2019t arrive within the hour, it comes back on sale.' : 'Just sold. This item is no longer available.'); }
    if (q.coupon) { const r = await db.prepare('UPDATE st_coupons SET uses=uses+1 WHERE id=? AND (max_uses IS NULL OR uses<max_uses)').bind(q.coupon.id).run(); if (!r.meta?.changes) { if (l.qty !== null) await db.prepare('UPDATE st_listings SET qty=qty+? WHERE id=?').bind(qty, l.id).run(); throw new Error('That coupon has run out.'); } }
    await db.prepare(`INSERT INTO st_orders (id, listing_id, seller_id, buyer_id, title, kind, cond, qty, unit_cents, was_cents, coupon_id, discount_cents, ship_cents, tax_cents, total_cents, cap_cents, counts_cap, micro, pay_to, noid_usd, tip_at_create, status, ship_enc, ship_region, ship_country, digital_snap, pay_from, escrow_open, escrow_deadline, escrow_reserve, escrow_state, created, expires, updated)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, l.id, seller.id, me.id, l.title, l.kind, l.cond, qty, q.unit, q.was, q.coupon?.id || null, q.discount, q.shipCents, q.tax, q.total, q.capCents, q.countsCap ? 1 : 0,
      requested ? '0' : micro, requested ? '' : escw ? escw.address : seller.payout, requested ? 0 : usd, tip, requested ? 'requested' : 'awaiting', ship ? await stSeal(k, ship) : null, ship?.region || null, ship?.country || null, l.digital_enc || null, await stPayFrom(k, me, 'NOID', b.payFrom), escw?.openingHex || null, escw?.deadline || null, escw ? String(ESCROW.MAX_FEE) : null, escw ? 'locked' : requested ? 'requested' : null, now, now + (requested ? ACCEPT_MS : STORES.HOLD_MS), now).run();
    await db.prepare('UPDATE st_orders SET returns_snap=?, escrow_buyer=?, escrow_at=? WHERE id=?').bind(JSON.stringify(stReturnsOf(l, seller)), buyerAddr, escw ? now : null, id).run();
    await stEvent(db, id, 'system', 'status', requested ? 'Protected order requested. The seller has 24 hours to confirm they can ship it. You pay only after they accept. Nothing has been charged.' : `Order placed. ${(Number(micro) / 1e6).toFixed(6)} NOID held for 10 minutes at $${usd.toFixed(4)} per NOID.${escw ? ESCROW_TERMS_TEXT(escw.deadline) : ''}`, now);
    return stOk({ order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(id).first(), me, now) });
  }
  const orderFor = async (role = 'any') => { const id = String(b.id || ''); if (!/^S[A-Z0-9]{11}$/.test(id)) throw new Error('Order not found.'); const o = await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(id).first();
    if (!o || !((role !== 'seller' && o.buyer_id === me.id) || (role !== 'buyer' && o.seller_id === me.id))) throw new Error('Order not found.'); return o; };
  if (path === 'order/get') { let o = await stTrackOrder(db, env, remoteFetch, await stCheck(db, env, remoteFetch, await orderFor(), now), now); if (o.escrow_state === 'locked' && o.escrow_txid && await stEscrowConfirm(db, env, remoteFetch, o, now)) o = await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(); return stOk({ order: await stOrderOut(db, k, o, me, now) }); }
  if (path === 'seller/escrow-accept') {
    const o = await orderFor('seller'); if (o.status !== 'requested') throw new Error('This order isn\u2019t waiting for you.');
    if (b.accept === true) { await db.prepare("UPDATE st_orders SET status='accepted', escrow_state='accepted', accepted_at=?, expires=?, updated=? WHERE id=? AND status='requested'").bind(now, now + ACCEPT_MS, now, o.id).run();
      await stEvent(db, o.id, 'seller', 'status', 'The seller accepted: they confirm the item is ready to ship. The buyer has 24 hours to pay into the lockbox.', now); }
    else { const why = stClean(b.reason, 200) || null; await db.prepare('UPDATE st_orders SET decline_reason=? WHERE id=?').bind(why, o.id).run();
      await stExpire(db, o, now, 'The seller declined this order' + (why ? ': ' + why : '.') + ' Nothing was charged.');
      await db.prepare("UPDATE st_orders SET status='declined' WHERE id=? AND status='expired'").bind(o.id).run(); }
    return stOk({ order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(), me, now) });
  }
  if (path === 'order/hold') {
    const o = await orderFor('buyer'); if (!escrowOn(env)) throw new Error('Protected payment isn\u2019t available yet.');
    const out = await stOrderOut(db, k, o, me, now); if (!out.payable) throw new Error('This order can\u2019t be paid now.');
    const l = await db.prepare('SELECT * FROM st_listings WHERE id=?').bind(o.listing_id).first(), seller = await db.prepare('SELECT * FROM st_users WHERE id=?').bind(o.seller_id).first();
    if (!seller || seller.paused || seller.suspended) throw new Error('This seller is not taking orders right now.');
    const usd = await stPrice(env, remoteFetch, now);
    let e = o.escrow_open ? { address: o.pay_to, openingHex: o.escrow_open, deadline: o.escrow_deadline } : null, tip = o.tip_at_create;
    if (e) {
      let empty = false; try { const a = await stGw(env, remoteFetch, 'address', { id: e.address, page: 1 }); empty = Array.isArray(a.history) && a.history.length === 0; } catch {}
      if (!empty) throw new Error('Something was already sent to this lockbox. Wait for it to confirm on this page.'); }
    else { tip = (await stGw(env, remoteFetch, 'status')).chain?.height; if (!Number.isInteger(tip)) throw new Error('Our node is restarting. Try again in a minute.');
      e = await stLockbox(env, remoteFetch, o.escrow_buyer, seller.payout, l, tip); }
    const micro = await stPickMicro(db, e.address, o.total_cents, usd, now, o.id, stAmountUntil(now + STORES.HOLD_MS, Math.max(STORES.LATE_MS, (o.accepted_at || now) + ACCEPT_MS - now)), BigInt(ESCROW.MAX_FEE));
    await db.prepare("UPDATE st_orders SET status='awaiting', escrow_state='locked', micro=?, pay_to=?, noid_usd=?, tip_at_create=?, escrow_open=?, escrow_deadline=?, escrow_reserve=?, escrow_at=COALESCE(escrow_at, ?), expires=?, updated=? WHERE id=? AND status IN ('accepted','awaiting') AND paid_txid IS NULL")
      .bind(micro, e.address, usd, tip, e.openingHex, e.deadline, String(ESCROW.MAX_FEE), now, now + STORES.HOLD_MS, now, o.id).run();
    await stEvent(db, o.id, 'system', 'status', `${(Number(micro) / 1e6).toFixed(6)} NOID held for 10 minutes at $${usd.toFixed(4)} per NOID.${o.escrow_open ? '' : ESCROW_TERMS_TEXT(e.deadline)}`, now);
    return stOk({ order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(), me, now) });
  }
  if (path === 'order/sign') {
    const o = await orderFor('buyer'); if (b.release === true) { await db.prepare('UPDATE st_paystate SET sign_at=NULL WHERE order_id=?').bind(o.id).run(); return stOk({}); }
    if (o.paid_txid || o.claimed_txid) throw new Error('A payment for this order was already sent. This page updates when it is in a block.');
    if (o.status !== 'awaiting') throw new Error('This order can\u2019t be paid now.');
    if (now > o.expires) throw new Error('This price hold ended. Don\u2019t send a payment. Start again to get a new price.');
    await db.prepare('INSERT INTO st_paystate (order_id) VALUES (?) ON CONFLICT(order_id) DO NOTHING').bind(o.id).run();
    const r = await db.prepare('UPDATE st_paystate SET sign_at=? WHERE order_id=? AND (sign_at IS NULL OR sign_at<?)').bind(now, o.id, now - STORES.SIGN_LOCK_MS).run();
    if (!r.meta?.changes) throw new Error('A payment for this order is already being signed. Wait for it on this page.');
    return stOk({ expires: o.expires, micro: o.micro, payTo: o.pay_to });
  }
  if (path === 'order/rehold') {
    const o = await orderFor('buyer'); if (o.escrow_open || o.status !== 'awaiting' || (o.asset && o.asset !== 'NOID')) throw new Error('This order can\u2019t get a new price here.');
    if (now <= o.expires) throw new Error('The price is still held. Pay it before the timer ends.');
    const ps = await stPayState(db, o.id); if (o.claimed_txid || o.paid_txid || (ps?.sign_at && now - ps.sign_at < STORES.SIGN_LOCK_MS)) throw new Error('A payment for this order was already sent. Wait for it on this page.');
    const seller = await db.prepare('SELECT * FROM st_users WHERE id=?').bind(o.seller_id).first(); if (!seller || seller.paused || seller.suspended || seller.payout !== o.pay_to) throw new Error('This seller is not taking orders right now. Cancel this order.');
    const usd = await stPrice(env, remoteFetch, now), micro = await stPickMicro(db, o.pay_to, o.total_cents, usd, now, o.id, stAmountUntil(now + STORES.HOLD_MS), 0n, stMicrosOf(o, ps));
    const old = stMicrosOf(o, ps).filter(m => m !== micro).slice(0, 12);
    const r = await db.prepare("UPDATE st_orders SET micro=?, noid_usd=?, expires=?, updated=? WHERE id=? AND status='awaiting' AND paid_txid IS NULL AND claimed_txid IS NULL").bind(micro, usd, now + STORES.HOLD_MS, now, o.id).run();
    if (!r.meta?.changes) throw new Error('This order changed. Reload the page.');
    await stPayStateSet(db, o.id, { old_micros: JSON.stringify(old), sign_at: null });
    await stEvent(db, o.id, 'system', 'status', `New price: ${(Number(micro) / 1e6).toFixed(6)} NOID held for 10 minutes at $${usd.toFixed(4)} per NOID. Send only this amount, once.`, now);
    return stOk({ order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(), me, now) });
  }
  if (path === 'order/extra-address') {
    const o = await orderFor('buyer'), a = stAddr(String(b.address || '').trim().toLowerCase()); if (!a) throw new Error('Enter a Parano1d address (o1…).');
    const r = await db.prepare("UPDATE st_extra SET refund_to=? WHERE order_id=? AND txid=? AND state IN ('owed','late') AND refund_txid IS NULL").bind(a, o.id, String(b.txid || '')).run();
    if (!r.meta?.changes) throw new Error('Nothing is owed back on that payment.');
    await stEvent(db, o.id, 'buyer', 'status', 'The buyer added the address for the refund of the extra payment.', now); return stOk({});
  }
  if (path === 'order/claim') {
    const o = await orderFor('buyer'), txid = String(b.txid || '').trim().toLowerCase(); if (!(['ETH', 'USDT'].includes(o.asset) ? /^0x[a-f0-9]{64}$/ : /^[a-f0-9]{64}$/).test(txid)) throw new Error('That is not a transaction ID for this payment.');
    const from = (!o.asset || o.asset === 'NOID') ? stAddr(String(b.from || '').trim().toLowerCase()) : null; if (from && !o.pay_from) { await db.prepare('UPDATE st_orders SET pay_from=? WHERE id=? AND pay_from IS NULL').bind(from, o.id).run(); o.pay_from = from; }
    if (o.status === 'awaiting' && !o.claimed_txid) { await db.prepare("UPDATE st_orders SET claimed_txid=? WHERE id=? AND status='awaiting'").bind(txid, o.id).run(); o.claimed_txid = txid; await stEvent(db, o.id, 'buyer', 'status', 'Payment sent from the buyer’s wallet. Waiting for a block.', now); }
    return stOk({ order: await stOrderOut(db, k, await stCheck(db, env, remoteFetch, o, now, true), me, now) });
  }
  if (path === 'returns/policy') {
    const pol = b.policy === null ? null : stReturnsClean(b.policy);
    if (b.listingId) { const r = await db.prepare('UPDATE st_listings SET returns=?, updated=? WHERE id=? AND seller_id=?').bind(pol ? JSON.stringify(pol) : null, now, String(b.listingId), me.id).run(); if (!r.meta?.changes) throw new Error('Item not found.'); return stOk({}); }
    await db.prepare('UPDATE st_users SET returns=? WHERE id=?').bind(JSON.stringify(pol || { accept: false }), me.id).run(); return stOk(await fresh());
  }
  if (path === 'order/ok') {
    const o = await orderFor('buyer'); if (o.status !== 'delivered' || o.problem_state === 'open' || (o.ret_state && !['declined', 'refunded', 'exchanged', 'closed'].includes(o.ret_state))) throw new Error('This order can\u2019t be completed right now.');
    if (o.escrow_state === 'locked') throw new Error('Release the protected payment to complete this order.');
    await db.prepare("UPDATE st_orders SET status='completed', updated=? WHERE id=?").bind(now, o.id).run(); await stEvent(db, o.id, 'buyer', 'status', 'The buyer says everything is OK. Order complete.', now); return stOk({});
  }
  if (path === 'order/return') {
    const o = await orderFor('buyer'); let pol = { accept: false }; try { pol = stReturnsClean(JSON.parse(o.returns_snap || 'null')); } catch {}
    if (!pol.accept) throw new Error('This seller doesn\u2019t take returns on this item. If it never arrived or isn\u2019t as described, report a problem instead.');
    if (!['delivered', 'completed'].includes(o.status) || !o.delivered_at) throw new Error('A return can be asked for after delivery.');
    if (now > o.delivered_at + pol.days * 86400_000) throw new Error(`The ${pol.days}-day return window has ended.`);
    if (o.ret_state || o.problem_state) throw new Error('This order already has a return or a reported problem.');
    const kind = b.kind === 'exchange' && pol.exchanges ? 'exchange' : 'refund', reason = stClean(b.reason, 600); if (!reason) throw new Error('Say why you\u2019re returning it.');
    if (stOffPlatform(reason)) throw new Error('For your safety, payment details and outside contacts can\u2019t be sent here.');
    const rt = String(b.refundTo || '').trim() || o.pay_from || '';
    const refundTo = kind === 'exchange' && !rt ? null : (o.asset && o.asset !== 'NOID' ? await payAddressOk(o.asset === 'USDT' ? 'ETH' : o.asset, rt) : stAddr(rt.toLowerCase()));
    if (kind === 'refund' && !refundTo) throw new Error('Enter a valid address in the same currency you paid with, for the refund.');
    await db.prepare("UPDATE st_orders SET ret_state='requested', ret_kind=?, ret_reason=?, ret_due=?, refund_to=COALESCE(?, refund_to), status=CASE WHEN status='completed' THEN 'delivered' ELSE status END, updated=? WHERE id=?").bind(kind, reason, now + 3 * 86400_000, refundTo, now, o.id).run();
    await stEvent(db, o.id, 'buyer', 'status', `The buyer asked for ${kind === 'exchange' ? 'an exchange' : 'a return and refund'}. The seller has 3 days to answer.`, now); return stOk({});
  }
  if (path === 'order/return-shipped') {
    const o = await orderFor('buyer'); if (o.ret_state !== 'accepted') throw new Error('The seller hasn\u2019t accepted a return on this order.');
    const carrier = stClean(b.carrier, 30), tracking = stClean(b.tracking, 60); if (!/^[A-Za-z0-9 -]{8,60}$/.test(tracking)) throw new Error('Enter the return\u2019s tracking number, so its arrival can be confirmed.');
    const norm = tracking.replace(/[ -]/g, '').toUpperCase();
    if (await db.prepare("SELECT 1 FROM st_orders WHERE (tracking IS NOT NULL AND REPLACE(REPLACE(UPPER(tracking),' ',''),'-','')=?) OR (id<>? AND ret_tracking IS NOT NULL AND REPLACE(REPLACE(UPPER(ret_tracking),' ',''),'-','')=?)").bind(norm, o.id, norm).first()) throw new Error('That tracking number is already on an order. Enter the return package\u2019s own number.');
    await db.prepare("UPDATE st_orders SET ret_state='shipped_back', ret_carrier=?, ret_tracking=?, ret_track_status=NULL, track_checked=0, ret_due=?, updated=? WHERE id=?").bind(carrier || null, tracking, now + 30 * 86400_000, now, o.id).run();
    await stEvent(db, o.id, 'buyer', 'tracking', `Return sent${carrier ? ' with ' + carrier : ''}. Tracking ${tracking}.`, now); return stOk({});
  }
  if (path === 'seller/return') {
    const o = await orderFor('seller'), act = b.action;
    if (act === 'accept') { if (o.ret_state !== 'requested') throw new Error('There is no return request to answer.'); const addr = stShip(b.address);
      await db.prepare("UPDATE st_orders SET ret_state='accepted', ret_addr_enc=?, ret_due=?, updated=? WHERE id=?").bind(await stSeal(k, addr), now + 10 * 86400_000, now, o.id).run();
      await stEvent(db, o.id, 'seller', 'status', 'The seller accepted the return. The buyer has 10 days to send it back with tracking.', now); return stOk({}); }
    if (act === 'decline') { if (o.ret_state !== 'requested') throw new Error('There is no return request to answer.'); const why = stClean(b.reason, 600); if (!why) throw new Error('Say why you are declining.');
      await db.prepare("UPDATE st_orders SET ret_state='declined', problem_kind='return-declined', problem_state='open', problem_due=?, updated=? WHERE id=?").bind(now + 7 * 86400_000, now, o.id).run();
      await stEvent(db, o.id, 'seller', 'status', `The seller declined the return: ${why}`, now); return stOk({}); }
    if (act === 'received') { if (o.ret_state !== 'shipped_back') throw new Error('The return isn\u2019t on its way yet.');
      await db.prepare("UPDATE st_orders SET ret_state='received', ret_due=?, updated=? WHERE id=?").bind(now + 5 * 86400_000, now, o.id).run(); await stEvent(db, o.id, 'seller', 'status', 'The seller has the return.', now); return stOk({}); }
    if (act === 'exchanged') { if (o.ret_state !== 'received' || o.ret_kind !== 'exchange') throw new Error('The return must arrive before the replacement is sent.');
      const carrier = stClean(b.carrier, 30), tracking = stClean(b.tracking, 60); if (!/^[A-Za-z0-9 -]{8,60}$/.test(tracking)) throw new Error('Enter the replacement\u2019s tracking number.');
      const norm = tracking.replace(/[ -]/g, '').toUpperCase(); if (await db.prepare("SELECT 1 FROM st_orders WHERE (tracking IS NOT NULL AND REPLACE(REPLACE(UPPER(tracking),' ',''),'-','')=?) OR (ret_tracking IS NOT NULL AND REPLACE(REPLACE(UPPER(ret_tracking),' ',''),'-','')=?)").bind(norm, norm).first()) throw new Error('That tracking number is already on an order. Each package needs its own.');
      await db.prepare("UPDATE st_orders SET ret_state='exchanged', status='shipped', carrier=?, tracking=?, shipped_at=?, track_status=NULL, track_checked=0, delivered_at=NULL, delivered_by=NULL, problem_state=CASE WHEN problem_state='open' THEN 'resolved' ELSE problem_state END, updated=? WHERE id=?").bind(carrier || null, tracking, now, now, o.id).run();
      await stEvent(db, o.id, 'seller', 'tracking', `Replacement shipped${carrier ? ' with ' + carrier : ''}. Tracking ${tracking}.`, now); return stOk({}); }
    throw new Error('Unknown action.');
  }
  if (path === 'order/escrow-done') {
    const o = await orderFor(), txid = String(b.txid || '').trim().toLowerCase(); if (!o.escrow_open || o.escrow_state !== 'locked') throw new Error('This order has no locked payment.');
    if (!/^[a-f0-9]{64}$/.test(txid) || !o.paid_txid) throw new Error('That is not a transaction ID for this payment.');
    if (o.escrow_txid !== txid) { await db.prepare('UPDATE st_orders SET escrow_txid=?, escrow_by=?, updated=? WHERE id=?').bind(txid, me.id === o.buyer_id ? 'buyer' : 'seller', now, o.id).run(); Object.assign(o, { escrow_txid: txid, escrow_by: me.id === o.buyer_id ? 'buyer' : 'seller' });
      await stEvent(db, o.id, o.escrow_by, 'status', o.escrow_by === 'buyer' ? 'The buyer released the payment. Waiting for a block.' : 'The seller is refunding the buyer from the lockbox. Waiting for a block.', now); }
    const done = await stEscrowConfirm(db, env, remoteFetch, o, now);
    return stOk({ pending: !done, order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(), me, now) });
  }
  if (path === 'order/cancel') { const o = await orderFor('buyer'); if (!['awaiting', 'requested', 'accepted'].includes(o.status) || o.claimed_txid) throw new Error('This order can’t be cancelled now.');
    { const ps = await stPayState(db, o.id); if (ps?.sign_at && now - ps.sign_at < STORES.SIGN_LOCK_MS) throw new Error('A payment for this order is being sent. Wait for it on this page.'); }
    if (o.status === 'awaiting' && o.escrow_open) { let empty = false; try { const a = await stGw(env, remoteFetch, 'address', { id: o.pay_to, page: 1 }); empty = Array.isArray(a.history) && a.history.length === 0; } catch {}
      if (!empty) throw new Error('Something was already sent to this order\u2019s lockbox, so it can\u2019t be cancelled. Wait for it to confirm on this page.'); } await stExpire(db, o, now, 'Cancelled by the buyer. Nothing was charged.', o.status === 'awaiting' && !o.escrow_open ? o.expires + (o.asset && o.asset !== 'NOID' ? PAY_ASSETS[o.asset].late : STORES.LATE_MS) : 0); await db.prepare("UPDATE st_orders SET status='cancelled' WHERE id=?").bind(o.id).run(); return stOk({}); }
  if (path === 'order/message') { const o = await orderFor(), t = stClean(b.text, 1000); if (!t) throw new Error('Write a message.'); if (stOffPlatform(t)) throw new Error('For your safety, payment details, wallet addresses and outside contacts can\u2019t be sent here. Pay and refund only through the order page.'); await stEvent(db, o.id, o.seller_id === me.id ? 'seller' : 'buyer', 'message', t, now); return stOk({ order: await stOrderOut(db, k, o, me, now) }); }
  if (path === 'order/received') { const o = await orderFor('buyer'); if (!['paid', 'shipped'].includes(o.status) || !o.paid_txid) throw new Error('This order isn’t on its way yet.'); await db.prepare("UPDATE st_orders SET status='delivered', delivered_at=?, delivered_by='buyer', updated=?, purge_at=? WHERE id=?").bind(now, now, now + STORES.PURGE_MS, o.id).run(); await stEvent(db, o.id, 'buyer', 'status', 'The buyer says it arrived.', now); return stOk({}); }
  if (path === 'order/problem') {
    const o = await orderFor('buyer'), kind = ['not-received', 'not-as-described', 'other'].includes(b.kind) ? b.kind : null; if (!kind) throw new Error('Choose what went wrong.');
    if (!o.paid_txid) throw new Error('This order was not paid.'); if (o.problem_state) throw new Error('A problem is already open for this order.');
    if (o.kind === 'physical' && kind === 'not-received' && o.status === 'paid' && !(o.ship_by && now > o.ship_by)) throw new Error('The seller still has time to ship. You can report it after ' + new Date(o.ship_by || now).toISOString().slice(0, 10) + '.');
    const rt = String(b.refundTo || '').trim() || o.pay_from || '';
    const refundTo = o.asset && o.asset !== 'NOID' ? await payAddressOk(o.asset === 'USDT' ? 'ETH' : o.asset, rt) : stAddr(rt.toLowerCase());
    if (!refundTo) throw new Error('Enter a valid address in the same currency you paid with, for the refund.');
    await db.prepare("UPDATE st_orders SET problem_kind=?, problem_state='open', problem_due=?, refund_to=?, updated=? WHERE id=?").bind(kind, now + 7 * 86400_000, refundTo, now, o.id).run();
    await stEvent(db, o.id, 'buyer', 'status', `Problem reported: ${kind === 'not-received' ? 'not received' : kind === 'not-as-described' ? 'not as described' : 'other'}. ${stClean(b.text, 600)} The seller has 7 days to fix it or refund.`, now);
    return stOk({ order: await stOrderOut(db, k, await db.prepare('SELECT * FROM st_orders WHERE id=?').bind(o.id).first(), me, now) });
  }
  if (path === 'order/resolved') { const o = await orderFor('buyer'); if (o.problem_state !== 'open') throw new Error('No open problem.'); await db.prepare("UPDATE st_orders SET problem_state='resolved', updated=? WHERE id=?").bind(now, o.id).run(); await stEvent(db, o.id, 'buyer', 'status', 'The buyer marked the problem as solved.', now); return stOk({}); }
  if (path === 'orders/mine') { const rs = (await db.prepare('SELECT * FROM st_orders WHERE buyer_id=? ORDER BY created DESC LIMIT 60').bind(me.id).all()).results || []; await stMarkOwed(db, rs); return stOk({ orders: rs.map(o => stOrderRow(o, false, now)) }); }
  if (path === 'review') {
    const o = await db.prepare('SELECT * FROM st_orders WHERE id=? AND buyer_id=?').bind(String(b.orderId || ''), me.id).first();
    if (!o || !o.paid_txid || o.confirmations < 1 || !['paid', 'shipped', 'delivered', 'completed'].includes(o.status)) throw new Error('You can review an item after you paid for it.');
    const stars = stInt(b.stars, 1, 5); if (!stars) throw new Error('Choose 1 to 5 stars.');
    try { await db.prepare('INSERT INTO st_reviews (order_id, listing_id, seller_id, buyer_id, stars, text, created) VALUES (?,?,?,?,?,?,?)').bind(o.id, o.listing_id, o.seller_id, me.id, stars, stClean(b.text, 1000), now).run(); }
    catch { throw new Error('You already reviewed this order.'); }
    return stOk({ reviewed: true });
  }
  const sellerReady = () => { if (!me.totp_on) throw new Error('Turn on the authenticator to sell.'); if (!me.payout) throw new Error('Add the wallet address you get paid to.'); };
  if (path === 'escrow/offer') {
    sellerReady(); if (b.on === true && !escrowOn(env)) throw new Error('Protected payment isn\u2019t available yet.');
    if (b.on === true && !me.escrow_on && b.ack !== true) throw new Error('Confirm that you understand how protected payment works.');
    await db.prepare('UPDATE st_users SET escrow_on=?, escrow_auto=? WHERE id=?').bind(b.on === true ? 1 : 0, b.auto === false ? 0 : 1, me.id).run(); return stOk(await fresh());
  }
  if (path === 'store/save') {
    sellerReady();
    const slug = stClean(b.slug, 32).toLowerCase(), name = stClean(b.name, 60);
    if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(slug)) throw new Error('The store link is 3 to 32 letters, numbers or dashes.');
    if (ST_RESERVED.test(slug) && !me.verified) throw new Error('That store link is reserved. Choose another.');
    if (!name) throw new Error('Give your store a name.');
    const imgs = await stImagesOk(db, [b.logo, b.banner].filter(Boolean), me.id);
    const salePct = b.salePct ? stInt(b.salePct, 1, 90) : null; if (b.salePct && !salePct) throw new Error('A store-wide sale is 1% to 90% off.');
    const ex = await db.prepare('SELECT * FROM st_stores WHERE owner_id=?').bind(me.id).first();
    if (await db.prepare('SELECT 1 FROM st_stores WHERE slug=? AND owner_id<>?').bind(slug, me.id).first()) throw new Error('That store link is taken.');
    const v = [slug, name, stClean(b.tagline, 120), stClean(b.about, 4000), stClean(b.policies, 4000), JSON.stringify(stLinks(b.links)), b.logo && imgs.includes(b.logo) ? b.logo : null, b.banner && imgs.includes(b.banner) ? b.banner : null, salePct, salePct ? stInt(b.saleStart, 0, 9e15) : null, salePct ? stInt(b.saleEnd, 0, 9e15) : null];
    if (ex) await db.prepare('UPDATE st_stores SET slug=?, name=?, tagline=?, about=?, policies=?, links=?, logo=?, banner=?, sale_pct=?, sale_start=?, sale_end=?, updated=? WHERE owner_id=?').bind(...v, now, me.id).run();
    else await db.prepare('INSERT INTO st_stores (id, owner_id, slug, name, tagline, about, policies, links, logo, banner, sale_pct, sale_start, sale_end, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(stId(), me.id, ...v, now, now).run();
    return stOk(await fresh());
  }
  if (path === 'store/update') { sellerReady(); const s = await db.prepare('SELECT id FROM st_stores WHERE owner_id=?').bind(me.id).first(); if (!s) throw new Error('Open your store first.'); const t = stClean(b.text, 1000); if (!t) throw new Error('Write the update.'); await db.prepare('INSERT INTO st_updates (store_id, text, created) VALUES (?,?,?)').bind(s.id, t, now).run(); return stOk({}); }
  if (path === 'listing/save') {
    sellerReady();
    const kind = ['physical', 'digital', 'nft'].includes(b.kind) ? b.kind : null; if (!kind) throw new Error('Choose what you are selling.');
    const title = stClean(b.title, 90); if (title.length < 3) throw new Error('Give the item a title.');
    const cond = kind === 'physical' ? (['used', 'like'].includes(b.cond) ? b.cond : 'new') : 'new';
    const category = stCategoryOk(b.category) || (kind === 'nft' ? 'Art & NFTs › NFTs' : kind === 'digital' ? 'Digital goods' : 'Other');
    const status = ['active', 'paused'].includes(b.status) ? b.status : 'active';
    const price = kind === 'nft' ? null : stInt(b.priceCents, STORES.MIN_CENTS, STORES.MAX_CENTS); if (kind !== 'nft' && price === null) throw new Error('Set a price from $0.10 to $20,000.');
    const qty = b.qty === null || b.qty === undefined || b.qty === '' ? (kind === 'physical' ? 1 : null) : stInt(b.qty, 0, 100000); if (qty === null && kind === 'physical') throw new Error('Enter how many you have.');
    const shipCents = kind === 'physical' ? stInt(b.shipCents ?? 0, 0, 50000) : 0; if (shipCents === null) throw new Error('Shipping is $0 to $500.');
    const shipsTo = b.shipsTo === 'WORLD' ? 'WORLD' : 'US';
    if (kind === 'physical' && !me.ship_from) throw new Error('Set the country you ship from in your profile first.');
    let nftCol = null, nftSerial = null;
    if (kind === 'nft') { nftCol = String(b.nftCollection || ''); nftSerial = String(b.nftSerial || ''); if (!/^[a-f0-9]{64}$/.test(nftCol) || !/^\d{1,20}$/.test(nftSerial)) throw new Error('Choose the NFT (collection and number). List it for sale on the NFT marketplace first.'); }
    const images = await stImagesOk(db, b.images || [], me.id); if (!images.length && kind !== 'nft') throw new Error('Add at least one picture.');
    const digital = kind === 'digital' ? stClean(b.digital, 2000) : ''; if (kind === 'digital' && !digital && !b.id) throw new Error('Enter the download link or code the buyer receives.');
    const sale = { pct: b.salePct ? stInt(b.salePct, 1, 90) : null, cents: b.saleCents ? stInt(b.saleCents, 1, STORES.MAX_CENTS) : null, start: b.saleStart ? stInt(b.saleStart, 0, 9e15) : null, end: b.saleEnd ? stInt(b.saleEnd, 0, 9e15) : null };
    if ((b.salePct && !sale.pct) || (sale.cents && price !== null && sale.cents >= price)) throw new Error('A sale price must be lower than the regular price.');
    if (sale.end && sale.start && sale.end <= sale.start) throw new Error('A sale must end after it starts.');
    if (status === 'active' && kind === 'physical' && cond === 'new') { const cap = await stCap(db, me.id, now); if (cap.reached) throw new Error('You have reached this year’s limit for new items (195 sales or $4,900 in 12 months). New physical listings can go live again as older sales pass 12 months.'); }
    const inStore = b.inStore === false ? 0 : 1, handling = kind === 'physical' ? (stInt(b.handlingDays ?? 3, 1, 10) || 3) : 1;
    if (price !== null && status === 'active') { const t = await stTrust(db, me.id, now);
      if (t.newSeller && price > 15000) throw new Error('New sellers can list items up to $150 until they have 5 completed sales and 14 days on Parano1d World. This keeps buyers safe.');
      if (price > 50000 && !me.verified && t.completed < 25) throw new Error('Items over $500 need 25 completed sales or a verified seller badge.'); }
    if (kind === 'nft') {
      let ok = false; try { const c = await stGw(env, remoteFetch, 'collection', { id: nftCol }); ok = (c.collection?.listings || []).some(x => String(x.serial) === nftSerial && x.seller === me.payout); } catch { throw new Error('Our node can\u2019t confirm that NFT right now. Try again in a minute.'); }
      if (!ok) throw new Error('That NFT isn\u2019t listed for sale on the NFT marketplace by your payout wallet. List it there first.'); }
    if (b.id) {
      const ex = await db.prepare('SELECT * FROM st_listings WHERE id=? AND seller_id=?').bind(String(b.id), me.id).first(); if (!ex || ex.status === 'removed') throw new Error('Item not found.'); if (ex.status === 'sold') throw new Error('This item sold. List it again as a new item.');
      const upAt = price !== null && ex.price_cents !== null && price > ex.price_cents ? now : ex.price_up_at;
      if ((sale.pct || sale.cents) && upAt && now - upAt < 14 * 86400_000) throw new Error('You raised this price in the last 14 days, so a sale can’t show it as the old price yet.');
      await db.prepare('UPDATE st_listings SET handling_days=?, in_store=?, kind=?, cond=?, title=?, description=?, category=?, price_cents=?, price_up_at=?, sale_pct=?, sale_cents=?, sale_start=?, sale_end=?, qty=?, ship_cents=?, ships_to=?, digital_enc=COALESCE(?, digital_enc), nft_col=?, nft_serial=?, images=?, status=?, updated=? WHERE id=?')
        .bind(handling, inStore, kind, cond, title, stClean(b.description, 5000), category, price, upAt, sale.pct, sale.cents, sale.start, sale.end, qty, shipCents, shipsTo, digital ? await stSeal(k, { t: digital }) : null, nftCol, nftSerial, JSON.stringify(images), status, now, ex.id).run();
      return stOk({ id: ex.id });
    }
    if (sale.pct || sale.cents) throw new Error('Save the item at its regular price first; a sale can start later.');
    const n = await db.prepare("SELECT COUNT(*) n FROM st_listings WHERE seller_id=? AND status<>'removed'").bind(me.id).first(); if ((n?.n || 0) >= 300) throw new Error('Listing limit reached (300).');
    const id = stId();
    await db.prepare('INSERT INTO st_listings (id, handling_days, seller_id, in_store, kind, cond, title, description, category, price_cents, qty, ship_cents, ships_to, digital_enc, nft_col, nft_serial, images, status, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, handling, me.id, inStore, kind, cond, title, stClean(b.description, 5000), category, price, qty, shipCents, shipsTo, digital ? await stSeal(k, { t: digital }) : null, nftCol, nftSerial, JSON.stringify(images), status, now, now).run();
    return stOk({ id });
  }
  if (path === 'listing/remove') { const r = await db.prepare("UPDATE st_listings SET status='paused', updated=? WHERE id=? AND seller_id=? AND status<>'removed'").bind(now, String(b.id || ''), me.id).run(); if (!r.meta?.changes) throw new Error('Item not found.'); return stOk({}); }
  if (path === 'seller/listings') { const rs = (await db.prepare("SELECT * FROM st_listings WHERE seller_id=? AND status<>'removed' ORDER BY created DESC LIMIT 300").bind(me.id).all()).results || []; const s = await db.prepare('SELECT * FROM st_stores WHERE owner_id=?').bind(me.id).first(); return stOk({ listings: rs.map(l => ({ ...stListingOut(l, s, now, me), views: l.views, salePlan: { pct: l.sale_pct, cents: l.sale_cents, start: l.sale_start, end: l.sale_end } })) }); }
  if (path === 'seller/orders') {
    const rs = (await db.prepare("SELECT * FROM st_orders WHERE seller_id=? AND status<>'cancelled' ORDER BY created DESC LIMIT 100").bind(me.id).all()).results || [];
    for (const o of rs.filter(o => o.status === 'awaiting').slice(0, 5)) Object.assign(o, await stCheck(db, env, remoteFetch, o, now));
    await stMarkOwed(db, rs); return stOk({ orders: rs.map(o => stOrderRow(o, true, now)) });
  }
  if (path === 'seller/extra-refund') {
    const o = await orderFor('seller'), x = await db.prepare("SELECT * FROM st_extra WHERE order_id=? AND txid=? AND state IN ('owed','late')").bind(o.id, String(b.extra || '')).first();
    if (!x) throw new Error('Nothing is owed back on that payment.');
    if (!x.refund_to) throw new Error('The buyer hasn\u2019t given a refund address yet. Ask them in the order messages.');
    const txid = String(b.txid || '').trim().toLowerCase(); if (!/^[a-f0-9]{64}$/.test(txid)) throw new Error('Enter the transaction ID of your refund payment.');
    if (txid === x.txid || await db.prepare('SELECT 1 FROM st_extra WHERE refund_txid=?').bind(txid).first() || await db.prepare('SELECT 1 FROM st_orders WHERE refund_txid=? OR paid_txid=?').bind(txid, txid).first()) throw new Error('That transaction is already used for something else.');
    let ok = false; try { const a = await stGw(env, remoteFetch, 'address', { id: x.refund_to, page: 1 }); ok = (a.history || []).some(r => r.txid === txid && r.provenance === 'node-verified' && BigInt(r.receivedMicro || 0) >= BigInt(x.micro)); } catch {}
    if (!ok) throw new Error('Our node doesn\u2019t show that refund reaching the buyer\u2019s address in full yet. Wait for a block and try again.');
    await db.prepare("UPDATE st_extra SET state='refunded', refund_txid=?, refunded_at=? WHERE txid=?").bind(txid, now, x.txid).run();
    await stEvent(db, o.id, 'seller', 'status', `The extra payment was sent back to the buyer in transaction ${txid} (confirmed on our node).`, now); return stOk({});
  }
  if (path === 'seller/order-update') {
    const o = await orderFor('seller'), act = b.action;
    if (act === 'shipped') { if (o.status !== 'paid' || o.confirmations < 1) throw new Error('Ship after the payment has a confirmation.'); const carrier = stClean(b.carrier, 30), tracking = stClean(b.tracking, 60);
      if (o.kind === 'physical' && !tracking) throw new Error('Enter the tracking number. Packages must ship with tracking so delivery can be confirmed.');
      if (tracking && !/^[A-Za-z0-9 -]{8,60}$/.test(tracking)) throw new Error('That tracking number doesn’t look right.');
      const norm = tracking.replace(/[ -]/g, '').toUpperCase();
      if (norm && await db.prepare("SELECT 1 FROM st_orders WHERE id<>? AND tracking IS NOT NULL AND REPLACE(REPLACE(UPPER(tracking),' ',''),'-','')=?").bind(o.id, norm).first()) throw new Error('That tracking number is already on another order. Each package needs its own.');
      if (norm && env.TRACKING_KEY) { const t = await stTrack(env, remoteFetch, norm); if (t?.status === 'delivered') throw new Error('The carrier says that tracking number was already delivered. Enter this package\u2019s own number.'); }
      await db.prepare("UPDATE st_orders SET status='shipped', carrier=?, tracking=?, shipped_at=?, track_status=NULL, track_checked=0, updated=?, purge_at=? WHERE id=?").bind(carrier || null, tracking || null, now, now, now + STORES.PURGE_MS, o.id).run(); await stEvent(db, o.id, 'seller', 'tracking', tracking ? `Shipped${carrier ? ' with ' + carrier : ''}. Tracking ${tracking}.` : 'Shipped.', now); return stOk({}); }
    if (act === 'refunded') {
      if (o.escrow_state === 'locked') throw new Error(o.escrow_deadline && now >= escrowDeadlineAt(o) ? 'This payment is still in the lockbox. Refund it from the lockbox on this order page.' : 'This payment is still in the lockbox. Before the deadline only the buyer can move it; after the deadline you refund the buyer from the lockbox on this order page.');
      const txid = String(b.txid || '').trim().toLowerCase(); if (!/^(0x)?[a-f0-9]{64}$/.test(txid) || !o.paid_txid) throw new Error('Enter the transaction ID of your refund payment.');
      const to = o.refund_to; let verified = false;
      if (to && (!o.asset || o.asset === 'NOID')) { try { const a = await stGw(env, remoteFetch, 'address', { id: to, page: 1 }); verified = (a.history || []).some(r => r.txid === txid && r.provenance === 'node-verified' && BigInt(r.receivedMicro || 0) >= BigInt(o.micro)); } catch {}
        if (!verified) throw new Error('Our node doesn\u2019t show that refund reaching the buyer\u2019s refund address in full yet. Wait for a block and try again.'); }
      await db.prepare("UPDATE st_orders SET status='refunded', refunded_at=?, refund_txid=?, problem_state=CASE WHEN problem_state IS NOT NULL THEN 'refunded' ELSE problem_state END, ret_state=CASE WHEN ret_state IS NOT NULL THEN 'refunded' ELSE ret_state END, updated=?, purge_at=? WHERE id=?").bind(now, txid, now, now, o.id).run();
      await stEvent(db, o.id, 'seller', 'status', `Refunded by the seller in transaction ${txid}${verified ? ' (confirmed on our node)' : ' (not checked: ' + (o.asset || 'NOID') + ' refunds are reported by the seller)'}.`, now); return stOk({}); }
    throw new Error('Unknown action.');
  }
  if (path === 'review/reply') { const r = await db.prepare('UPDATE st_reviews SET reply=?, reply_at=? WHERE order_id=? AND seller_id=?').bind(stClean(b.text, 1000) || null, now, String(b.orderId || ''), me.id).run(); if (!r.meta?.changes) throw new Error('Review not found.'); return stOk({}); }
  if (path === 'coupon/save') {
    sellerReady(); const code = stClean(b.code, 24).toUpperCase(); if (!/^[A-Z0-9-]{3,24}$/.test(code)) throw new Error('Coupon codes are 3 to 24 letters, numbers or dashes.');
    const pct = b.pct ? stInt(b.pct, 1, 90) : null, cents = b.cents ? stInt(b.cents, 1, STORES.MAX_CENTS) : null; if (!pct === !cents) throw new Error('Choose a percent off or an amount off.');
    const n = await db.prepare('SELECT COUNT(*) n FROM st_coupons WHERE seller_id=? AND active=1').bind(me.id).first(); if ((n?.n || 0) >= 50) throw new Error('Up to 50 active coupons.');
    try { await db.prepare('INSERT INTO st_coupons (id, seller_id, code_mac, label, pct, cents, min_cents, max_uses, ends, created) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(stId(), me.id, await stMac(k, 'coupon|' + me.id + '|' + code), code, pct, cents, stInt(b.minCents ?? 0, 0, STORES.MAX_CENTS) || 0, b.maxUses ? stInt(b.maxUses, 1, 100000) : null, b.ends ? stInt(b.ends, now, 9e15) : null, now).run(); }
    catch { throw new Error('You already have that coupon code.'); }
    return stOk({});
  }
  if (path === 'coupon/list') { const rs = (await db.prepare('SELECT id, label, pct, cents, min_cents, max_uses, uses, ends, active FROM st_coupons WHERE seller_id=? ORDER BY created DESC LIMIT 100').bind(me.id).all()).results || []; return stOk({ coupons: rs }); }
  if (path === 'coupon/off') { await db.prepare('UPDATE st_coupons SET active=0 WHERE id=? AND seller_id=?').bind(String(b.id || ''), me.id).run(); return stOk({}); }
  if (path === 'seller/stats') {
    const since = now - 30 * 86400_000;
    const clicks = (await db.prepare('SELECT tag, SUM(n) n FROM st_clicks WHERE seller_id=? AND day>=? GROUP BY tag ORDER BY n DESC LIMIT 30').bind(me.id, new Date(since).toISOString().slice(0, 10)).all()).results || [];
    const sales = await db.prepare('SELECT COUNT(*) n, COALESCE(SUM(total_cents),0) c FROM st_orders WHERE seller_id=? AND paid_txid IS NOT NULL AND created>?').bind(me.id, since).first();
    const views = await db.prepare('SELECT COALESCE(SUM(views),0) v FROM st_listings WHERE seller_id=?').bind(me.id).first();
    return stOk({ clicks, sales30: { count: sales?.n || 0, cents: sales?.c || 0 }, views: views?.v || 0, rating: await stRatings(db, me.id), cap: await stCap(db, me.id, now) });
  }
  if (path === 'seller/export') {
    const year = stInt(b.year, 2026, 2100) || new Date(now).getUTCFullYear(), from = Date.UTC(year, 0, 1), to = Date.UTC(year + 1, 0, 1);
    const rs = (await db.prepare('SELECT * FROM st_orders WHERE seller_id=? AND paid_txid IS NOT NULL AND created>=? AND created<? ORDER BY created').bind(me.id, from, to).all()).results || [];
    const c = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^[=+\-@\t\r]/, "'$&") + '"';
    const csv = ['order,date,item,quantity,item_usd,discount_usd,shipping_usd,sales_tax_usd,total_usd,noid,noid_price_usd,txid,ship_state,ship_country,status', ...rs.map(o => [o.id, new Date(o.created).toISOString().slice(0, 10), o.title, o.qty, (o.unit_cents * o.qty / 100).toFixed(2), (o.discount_cents / 100).toFixed(2), (o.ship_cents / 100).toFixed(2), (o.tax_cents / 100).toFixed(2), (o.total_cents / 100).toFixed(2), (Number(o.micro) / 1e6).toFixed(6), o.noid_usd, o.paid_txid, o.ship_region, o.ship_country, o.status].map(c).join(','))].join('\n');
    return stOk({ csv, year });
  }
  return stErr('Not found', 404);
}
async function stOwnerApi(request, path, env, db, k, now) {
  const key = String(env.STORES_OWNER_KEY || ''), auth = request.headers.get('authorization') || '';
  if (key.length < 32 || !stEq(auth, 'Bearer ' + key) || request.headers.get('sec-fetch-site')) return stErr('Not authorized', 401);
  if (path === 'summary' && request.method === 'GET') {
    const n = async (sql, ...a) => (await db.prepare(sql).bind(...a).first())?.n || 0;
    const reports = (await db.prepare("SELECT * FROM st_reports WHERE status='open' ORDER BY created DESC LIMIT 100").all()).results || [];
    for (const r of reports) { if (r.target_kind === 'listing') { const l = await db.prepare('SELECT l.title, l.status, u.username FROM st_listings l JOIN st_users u ON u.id=l.seller_id WHERE l.id=?').bind(r.target_id).first(); r.target = l ? { title: l.title, status: l.status, seller: l.username } : null; } else { const s = await db.prepare('SELECT s.name, s.status, u.username FROM st_stores s JOIN st_users u ON u.id=s.owner_id WHERE s.slug=?').bind(r.target_id).first(); r.target = s ? { title: s.name, status: s.status, seller: s.username } : null; } }
    return stOk({ counts: { users: await n('SELECT COUNT(*) n FROM st_users'), stores: await n("SELECT COUNT(*) n FROM st_stores WHERE status='open'"), listings: await n("SELECT COUNT(*) n FROM st_listings WHERE status='active'"), paid30: await n('SELECT COUNT(*) n FROM st_orders WHERE paid_txid IS NOT NULL AND created>?', now - 30 * 86400_000) },
      nearCap: (await db.prepare("SELECT u.username, COUNT(*) n, SUM(o.cap_cents) c FROM st_orders o JOIN st_users u ON u.id=o.seller_id WHERE o.counts_cap=1 AND o.status NOT IN ('expired','cancelled') AND o.created>? GROUP BY o.seller_id HAVING n>=156 OR c>=392000").bind(now - 365 * 86400_000).all()).results || [], reports,
      pausedSellers: (await db.prepare("SELECT username, pause_reason FROM st_users WHERE paused=1 LIMIT 100").all()).results || [],
      recoveries: (await db.prepare("SELECT u.username, r.state, r.created, r.due, r.updated FROM st_recover r JOIN st_users u ON u.id=r.user_id WHERE r.state<>'challenge' ORDER BY r.updated DESC LIMIT 50").all()).results || [],
      inactive: (await db.prepare("SELECT u.username, s.slug, s.name, COALESCE(u.last_login, u.created) seen, u.paused FROM st_stores s JOIN st_users u ON u.id=s.owner_id WHERE COALESCE(u.last_login, u.created)<? ORDER BY seen LIMIT 100").bind(now - 180 * 86400_000).all()).results || [] });
  }
  if (path === 'action' && request.method === 'POST') {
    let b; try { b = JSON.parse(await request.text()); } catch { return stErr('Invalid JSON'); }
    const id = String(b?.id || ''), act = b?.action;
    const rep = /^[A-Za-z0-9]{12}$/.test(id) ? await db.prepare('SELECT * FROM st_reports WHERE id=?').bind(id).first() : null;
    const sellerOf = async r => r.target_kind === 'listing' ? (await db.prepare('SELECT seller_id s FROM st_listings WHERE id=?').bind(r.target_id).first())?.s : (await db.prepare('SELECT owner_id s FROM st_stores WHERE slug=?').bind(r.target_id).first())?.s;
    if (act === 'dismiss' && rep) { await db.prepare("UPDATE st_reports SET status='dismissed' WHERE id=?").bind(id).run(); return stOk({}); }
    if (act === 'take-down' && rep) { if (rep.target_kind === 'listing') await db.prepare("UPDATE st_listings SET status='removed', updated=? WHERE id=?").bind(now, rep.target_id).run(); else await db.prepare("UPDATE st_stores SET status='removed', updated=? WHERE slug=?").bind(now, rep.target_id).run();
      await db.prepare("UPDATE st_reports SET status='actioned' WHERE target_kind=? AND target_id=?").bind(rep.target_kind, rep.target_id).run(); return stOk({}); }
    if (act === 'suspend-seller' && rep) { const s = await sellerOf(rep); if (!s) return stErr('Seller not found', 404); await db.batch([db.prepare('UPDATE st_users SET suspended=1 WHERE id=?').bind(s), db.prepare('DELETE FROM st_sessions WHERE user_id=?').bind(s), db.prepare("UPDATE st_reports SET status='actioned' WHERE id=?").bind(id)]); return stOk({}); }
    const SET = { unsuspend: 'suspended=0', verify: 'verified=1', unverify: 'verified=0', pause: "paused=1, pause_reason='owner'", unpause: 'paused=0, pause_reason=NULL' };
    if (Object.hasOwn(SET, act) && /^[a-z0-9_]{3,24}$/i.test(String(b.username || ''))) { await db.prepare(`UPDATE st_users SET ${SET[act]} WHERE username=?`).bind(String(b.username)).run(); return stOk({}); }
    return stErr('Unknown action');
  }
  return stErr('Not found', 404);
}
const stAttr = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GIFT_DESIGNS = Object.freeze(['shield', 'gold', 'neon', 'midnight', 'paper', 'noidblack', 'noidglow', 'christmas', 'holidays', 'newyear', 'birthday', 'thanks', 'congrats', 'love', 'present', 'halloween', 'graduation', 'arcade']);
export function giftLinkPage(u) {
  const m = u.pathname.match(/^\/gift\/([a-z]{3,16})\/?$/), d = m && GIFT_DESIGNS.includes(m[1]) ? m[1] : 'shield';
  const site = 'https://parano1dworld.com', img = `${site}/img/gift-og/${d}.jpg`, t = 'A Parano1d gift card for you', desc = 'Tap to open it in the Parano1d app or on parano1dworld.com.';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${t}</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${desc}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Parano1d World"><meta property="og:title" content="${t}"><meta property="og:description" content="${desc}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:url" content="${site}/gift/${d}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${img}"><meta name="robots" content="noindex">
<script src="/gift-open.js"></script></head><body><noscript><p>Open <a href="/#Gift">Parano1d World</a> and paste your gift card link on the Claim page.</p></noscript></body></html>`;
  return new Response(html, { status: 200, headers: { ...SECURITY_HEADERS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'", 'cache-control': 'public, max-age=3600', 'referrer-policy': 'no-referrer' } });
}
export async function storesSharePage(request, u, env, now = Date.now()) {
  const m = u.pathname.match(/^\/(s|l)\/([A-Za-z0-9-]{3,32})\/?$/); if (!m) return null;
  const db = await stDb(env).catch(() => null); if (!db) return null;
  const tag = /^[a-z0-9-]{1,24}$/i.test(u.searchParams.get('c') || '') ? u.searchParams.get('c').toLowerCase() : 'link';
  let title, desc, img, target, seller;
  if (m[1] === 's') { const s = await db.prepare("SELECT s.*, u.suspended FROM st_stores s JOIN st_users u ON u.id=s.owner_id WHERE s.slug=? AND s.status='open'").bind(m[2]).first(); if (!s || s.suspended) return null;
    title = s.name; desc = (s.tagline || 'A store on Parano1d World') + ' · Paid in NOID, wallet to wallet.'; img = s.banner || s.logo; target = '/#Stores/s/' + s.slug; seller = s.owner_id;
  } else { const l = await db.prepare("SELECT l.*, u.suspended FROM st_listings l JOIN st_users u ON u.id=l.seller_id WHERE l.id=? AND l.status='active' AND (l.qty IS NULL OR l.qty>0)").bind(m[2]).first(); if (!l || l.suspended) return null;
    const s = l.in_store ? await db.prepare("SELECT * FROM st_stores WHERE owner_id=? AND status='open'").bind(l.seller_id).first() : null, sale = l.kind === 'nft' ? null : stActiveSale(l, s, now);
    title = l.title; desc = (l.kind === 'nft' ? 'NFT on the Parano1d chain' : `$${((sale ? sale.cents : l.price_cents) / 100).toFixed(2)}${sale ? ` (was $${(l.price_cents / 100).toFixed(2)})` : ''} · Paid in NOID`) + (s ? ' · ' + s.name : '') + ' · Parano1d World'; img = JSON.parse(l.images || '[]')[0]; target = '/#Stores/l/' + l.id; seller = l.seller_id; }
  try { await db.prepare('INSERT INTO st_clicks (seller_id, tag, day, n) VALUES (?,?,?,1) ON CONFLICT(seller_id, tag, day) DO UPDATE SET n=n+1').bind(seller, tag, new Date(now).toISOString().slice(0, 10)).run(); } catch {}
  const site = 'https://parano1dworld.com', image = img ? `${site}/api/stores/img?id=${img}` : `${site}/brand/store-icon-512.png`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${stAttr(title)} | Parano1d World</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${stAttr(desc)}">
<meta property="og:type" content="product"><meta property="og:site_name" content="Parano1d World"><meta property="og:title" content="${stAttr(title)}"><meta property="og:description" content="${stAttr(desc)}"><meta property="og:image" content="${stAttr(image)}"><meta property="og:url" content="${stAttr(site + u.pathname)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${stAttr(title)}"><meta name="twitter:description" content="${stAttr(desc)}"><meta name="twitter:image" content="${stAttr(image)}">
<meta http-equiv="refresh" content="0;url=${stAttr(target)}"><link rel="canonical" href="${stAttr(site + u.pathname)}"></head><body><p><a href="${stAttr(target)}">Open ${stAttr(title)} on Parano1d World</a></p></body></html>`;
  return new Response(html, { status: 200, headers: { ...SECURITY_HEADERS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'", 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

export const PAY_ASSETS = Object.freeze({
  BTC: { name: 'Bitcoin', dec: 8, tail: 1n, show: 8, late: 3 * 3600_000, conf: 2, cg: 'bitcoin', cb: 'BTC-USD' },
  ETH: { name: 'Ether', dec: 18, tail: 10n ** 12n, show: 6, late: 3600_000, cg: 'ethereum', cb: 'ETH-USD' },
  USDT: { name: 'Tether USD (Ethereum)', dec: 6, tail: 100n, show: 4, late: 3600_000, cg: 'tether', cb: 'USDT-USD' },
  ZEC: { name: 'Zcash (transparent)', dec: 8, tail: 1n, show: 8, late: 3600_000, conf: 10, cg: 'zcash', cb: 'ZEC-USD' },
});
export const USDT_CONTRACT = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
async function b58check(s) {
  let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  const bytes = []; while (n > 0n) { bytes.unshift(Number(n & 255n)); n >>= 8n; } for (const c of s) { if (c !== '1') break; bytes.unshift(0); }
  if (bytes.length < 5) return null; const body = new Uint8Array(bytes.slice(0, -4)), sum = bytes.slice(-4);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await crypto.subtle.digest('SHA-256', body)));
  return sum.every((x, i) => x === h[i]) ? body : null;
}
function bech32Ok(a, hrp) {
  const s = a.toLowerCase(); if (s !== a && a.toUpperCase() !== a) return false; const p = s.lastIndexOf('1'); if (s.slice(0, p) !== hrp || s.length > 90) return false;
  const data = [...s.slice(p + 1)].map(c => B32M.indexOf(c)); if (data.some(x => x < 0) || data.length < 7) return false;
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1;
  for (const v of [...[...hrp].map(ch => ch.charCodeAt(0) >> 5), 0, ...[...hrp].map(ch => ch.charCodeAt(0) & 31), ...data]) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ v; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; }
  return data[0] === 0 ? c === 1 : c === 0x2bc830a3;
}
export async function payAddressOk(asset, a) {
  a = String(a || '').trim();
  if (asset === 'BTC') { if (/^bc1/i.test(a)) return bech32Ok(a, 'bc') ? a.toLowerCase() : null; const b = /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(a) ? await b58check(a) : null; return b && b.length === 21 && (b[0] === 0 || b[0] === 5) ? a : null; }
  if (asset === 'ETH' || asset === 'USDT') return /^0x[0-9a-fA-F]{40}$/.test(a) && !/^0x0{40}$/i.test(a) ? a.toLowerCase() : null;
  if (asset === 'ZEC') { const b = /^t[13][1-9A-HJ-NP-Za-km-z]{33}$/.test(a) ? await b58check(a) : null; return b && b.length === 22 && b[0] === 0x1c && (b[1] === 0xb8 || b[1] === 0xbd) ? a : null; }
  return null;
}
const pjson = async (remoteFetch, url, init = {}) => { const r = await remoteFetch(url, { ...init, headers: { accept: 'application/json', 'user-agent': 'Parano1dWorld-Stores/1.0', ...(init.headers || {}) }, redirect: 'manual', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
const priceCache = new Map();
export async function assetPrice(asset, remoteFetch, now) {
  const a = PAY_ASSETS[asset]; const hit = priceCache.get(asset); if (hit && now - hit.at < 60_000) return hit.usd;
  const [cg, cb] = await Promise.all([pjson(remoteFetch, `https://api.coingecko.com/api/v3/simple/price?ids=${a.cg}&vs_currencies=usd`).then(j => Number(j?.[a.cg]?.usd)).catch(() => NaN),
    pjson(remoteFetch, `https://api.coinbase.com/v2/prices/${a.cb}/spot`).then(j => Number(j?.data?.amount)).catch(() => NaN)]);
  if (!(cg > 0) || !(cb > 0) || Math.abs(cg - cb) / Math.min(cg, cb) > 0.01) throw new Error(`No agreed ${a.name} price right now. Try again in a minute, or pay in NOID.`);
  const usd = (cg + cb) / 2; priceCache.set(asset, { usd, at: now }); return usd;
}
export function assetAmount(asset, cents, usd, rnd) {
  const a = PAY_ASSETS[asset], units = BigInt(Math.ceil(cents / 100 / usd * 10 ** Math.min(a.dec, 12))) * 10n ** BigInt(Math.max(0, a.dec - 12));
  const step = a.tail * 1000n; return (units / step + 1n) * step + a.tail * BigInt(1 + (rnd % 999));
}
export const formatAsset = (asset, units) => { const a = PAY_ASSETS[asset], d = 10n ** BigInt(a.dec), u = BigInt(units); const frac = (u % d).toString().padStart(a.dec, '0').slice(0, a.show).replace(/0+$/, ''); return `${u / d}${frac ? '.' + frac : ''}`; };
export function payUri(asset, to, units) {
  const amt = formatAsset(asset, units);
  if (asset === 'BTC') return `bitcoin:${to}?amount=${amt}`;
  if (asset === 'ZEC') return `zcash:${to}?amount=${amt}`;
  if (asset === 'ETH') return `ethereum:${to}@1?value=${BigInt(units).toString()}`;
  return `ethereum:${USDT_CONTRACT}@1/transfer?address=${to}&uint256=${BigInt(units).toString()}`;
}
const ETH_RPCS = env => [env.ETH_RPC_1 || 'https://ethereum-rpc.publicnode.com', env.ETH_RPC_2 || 'https://rpcfree.com/ethereum-rpc'].filter(u => /^https:\/\/[a-z0-9.-]+(\/[\w./-]*)?$/i.test(u));
async function rpc(remoteFetch, url, method, params) { const j = await pjson(remoteFetch, url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); if (j.error) throw new Error(String(j.error.message || 'rpc error')); return j.result; }
async function ethView(remoteFetch, url, asset, txid, to, units) {
  const [tx, rc, fin] = await Promise.all([rpc(remoteFetch, url, 'eth_getTransactionByHash', [txid]), rpc(remoteFetch, url, 'eth_getTransactionReceipt', [txid]), rpc(remoteFetch, url, 'eth_getBlockByNumber', ['finalized', false])]);
  if (!tx || !rc || rc.status !== '0x1' || !rc.blockNumber) return { ok: false, why: 'not in a block yet' };
  const block = Number(BigInt(rc.blockNumber)), finalized = Number(BigInt(fin?.number || '0x0'));
  let pays = false;
  if (asset === 'ETH') pays = String(tx.to || '').toLowerCase() === to && BigInt(tx.value || '0x0') === BigInt(units);
  else pays = (rc.logs || []).some(l => String(l.address).toLowerCase() === USDT_CONTRACT && l.topics?.[0] === TRANSFER_TOPIC && ('0x' + String(l.topics?.[2] || '').slice(-40)).toLowerCase() === to && BigInt(l.data || '0x0') === BigInt(units));
  const bt = pays ? Number(BigInt((await rpc(remoteFetch, url, 'eth_getBlockByNumber', [rc.blockNumber, false]))?.timestamp || '0x0')) * 1000 : 0;
  return { ok: pays, final: block <= finalized, block, time: bt };
}
async function esploraView(remoteFetch, base, to) {
  const [txs, tip] = await Promise.all([pjson(remoteFetch, `${base}/address/${to}/txs`), remoteFetch(`${base}/blocks/tip/height`, { redirect: 'manual', signal: AbortSignal.timeout(10000) }).then(r => r.text()).then(Number)]);
  return (Array.isArray(txs) ? txs : []).map(t => ({ txid: t.txid, height: t.status?.confirmed ? t.status.block_height : null, time: (t.status?.block_time || 0) * 1000, conf: t.status?.confirmed ? tip - t.status.block_height + 1 : 0,
    value: (t.vout || []).filter(v => v.scriptpubkey_address === to).reduce((s, v) => s + BigInt(v.value || 0), 0n) }));
}
async function zecViews(env, remoteFetch, to) {
  if (!/^https:\/\//.test(String(env.ZEC_RPC_URL || ''))) throw new Error('Zcash checking is not set up.');
  const bc = await pjson(remoteFetch, `https://api.blockchair.com/zcash/dashboards/address/${to}?transaction_details=true&limit=50`);
  const tipA = Number(bc?.context?.state || 0), list = bc?.data?.[to]?.transactions || [];
  const a = list.map(t => ({ txid: t.hash, height: t.block_id > 0 ? t.block_id : null, time: Date.parse((t.time || '') + 'Z') || 0, conf: t.block_id > 0 ? tipA - t.block_id + 1 : 0, value: BigInt(Math.max(0, Number(t.balance_change) || 0)) }));
  const b = [];
  for (const t of a.slice(0, 20)) { try { const r = await rpc(remoteFetch, env.ZEC_RPC_URL, 'getrawtransaction', [t.txid, 1]);
    b.push({ txid: r.txid, height: r.height ?? null, conf: Number(r.confirmations) || 0, time: (r.blocktime || 0) * 1000, value: (r.vout || []).filter(v => (v.scriptPubKey?.addresses || []).includes(to)).reduce((s, v) => s + BigInt(v.valueZat ?? Math.round(v.value * 1e8)), 0n) }); } catch {} }
  return [a, b];
}
export async function checkExternal(env, remoteFetch, o) {
  const a = PAY_ASSETS[o.asset], units = BigInt(o.micro), since = o.created - 10 * 60_000;
  if (o.asset === 'ETH' || o.asset === 'USDT') {
    if (!o.claimed_txid) return { paid: false, why: 'Paste the transaction hash from your wallet after paying.' };
    const views = await Promise.all(ETH_RPCS(env).map(u => ethView(remoteFetch, u, o.asset, o.claimed_txid, o.pay_to, units).catch(e => ({ ok: false, why: e.message }))));
    if (views.length < 2 || !views.every(v => v.ok)) return { paid: false, why: views.find(v => !v.ok)?.why || 'not matched by both sources' };
    if (views[0].block !== views[1].block || views[0].time < since) return { paid: false, why: 'sources disagree or the payment is older than the order' };
    if (!views.every(v => v.final)) return { paid: false, seen: true, why: 'waiting for the block to be finalized (about 13 minutes)' };
    return { paid: true, txid: o.claimed_txid, height: views[0].block, conf: 1 };
  }
  const [x, y] = o.asset === 'BTC' ? await Promise.all([esploraView(remoteFetch, 'https://mempool.space/api', o.pay_to), esploraView(remoteFetch, 'https://blockstream.info/api', o.pay_to)]) : await zecViews(env, remoteFetch, o.pay_to);
  const need = o.asset === 'BTC' && o.total_cents > 100_000 ? 3 : a.conf;
  const hits = x.filter(t => t.value === units && (!o.claimed_txid || t.txid === o.claimed_txid || true));
  for (const t of hits) { const u = y.find(z => z.txid === t.txid);
    if (!u || u.value !== units || u.height !== t.height) continue;
    if (t.height === null) return { paid: false, seen: true, why: 'seen, waiting for a block' };
    if (t.time && t.time < since) continue;
    if (Math.min(t.conf, u.conf) < need) return { paid: false, seen: true, why: `${Math.min(t.conf, u.conf)} of ${need} confirmations` };
    return { paid: true, txid: t.txid, height: t.height, conf: Math.min(t.conf, u.conf) }; }
  return { paid: false, why: 'not seen yet' };
}
