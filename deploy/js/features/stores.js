import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { GROUPS as CATS, OFFICIAL, NOT_ALLOWED, groupOf, subOf, catLabel, suggestCategory } from './market-taxonomy.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { panel, esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { getPrice, lastPrice } from '../core/price.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { formatMicro, isPublicAddress, normalizeAddress } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as V from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { qrSvg } from './receive.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { payLinkFor } from './charge.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { planNoid, planEscrow, authorizeAndSubmit, pendingList, walletProof } from './wallet-send.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { confirmWithPin } from './vault-ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { parseEscrow } from '../engine/escrow.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { reviewPayment, approvalOk, reviewDigest } from './payment-review.js?v=20261122b-v252-cacc9602f-0338806c3f';

export const KDF_ROUNDS = 300_000;
const US = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const COUNTRIES = [['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['AU', 'Australia'], ['DE', 'Germany'], ['FR', 'France'], ['NL', 'Netherlands'], ['IE', 'Ireland'], ['NZ', 'New Zealand'], ['JP', 'Japan'], ['MX', 'Mexico'], ['ES', 'Spain'], ['IT', 'Italy'], ['SE', 'Sweden'], ['CH', 'Switzerland']];
const STATUS = { requested: 'Waiting for the seller', accepted: 'Accepted · ready to pay', declined: 'Declined by the seller', awaiting: 'Waiting for payment', paid: 'Paid', shipped: 'Shipped', delivered: 'Delivered', completed: 'Completed', expired: 'Closed (not paid)', cancelled: 'Cancelled', refunded: 'Refunded' };
export const usd = c => '$' + (Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const img = id => `/api/stores/img?id=${encodeURIComponent(id)}`;
const starBars = r => r?.count && r.stars ? `<div class="s2-starbars" aria-label="Star breakdown">${[5, 4, 3, 2, 1].map(n => { const c = r.stars[n - 1] || 0; return `<div><span>${n}★</span><progress max="${esc(r.count)}" value="${esc(c)}"></progress><small>${esc(c)}</small></div>`; }).join('')}</div>` : '';
const revTag = r => r.protected ? '✓ Proven buyer · protected payment' : '✓ Proven buyer';
const ESCROW_DAYS = 47;
const stars = n => n ? `<span class="s2-stars" aria-label="${esc(n)} out of 5">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>` : '';
const noidOf = cents => { const p = lastPrice(); return p && +p.usd > 0 ? (cents / 100 / +p.usd) : null; };
const approxNoid = cents => { const n = noidOf(cents); return n === null ? '' : `≈ ${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 2 : 0 })} NOID`; };
export function timeLeft(ms) { if (ms <= 0) return 'ended'; const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${Math.max(1, m)}m`; }
const shareBase = () => location.origin;

export async function stretch(username, password) {
  const enc = new TextEncoder(), salt = await crypto.subtle.digest('SHA-256', enc.encode('parano1d-world-stores|' + username.toLowerCase()));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: KDF_ROUNDS }, key, 256);
  return [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function api(path, body = {}) {
  const r = await fetch('/api/stores/' + path, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null); if (!j) throw new Error(`The site answered HTTP ${r.status}. Try again.`);
  if (j.signedOut) me = null; if (!j.ok) throw Object.assign(new Error(String(j.error || 'Request failed').slice(0, 240)), { j }); return j;
}
async function get(path) { const r = await fetch('/api/stores/' + path, { redirect: 'error', credentials: 'same-origin', cache: 'no-store' }); const j = await r.json().catch(() => null); if (!j) throw new Error(`HTTP ${r.status}`); if (!j.ok) throw Object.assign(new Error(j.error || 'Not found'), { j }); return j; }
let me = null;
async function loadMe() { try { me = await api('me'); } catch { me = null; } return me; }
const closedView = msg => panel(`<div class="s2-closed"><img src="/brand/store-icon-512.png" alt="" width="160" height="160"/><h2>Stores open soon</h2><p class="muted">${esc(msg || 'Sellers’ stores are being set up. Check back soon.')}</p></div>`, 'feature-panel');

const trustLine = t => t ? (t.newSeller ? `<span class="s2-new">New seller</span> · joined ${t.days ? esc(t.days) + ' day' + (t.days === 1 ? '' : 's') + ' ago' : 'today'}` : `<b>${esc(t.completed)}</b> completed sales`)
  + (t.onTimePct !== null && t.onTimePct !== undefined ? ` · <b>${esc(t.onTimePct)}%</b> shipped on time` : '') + (t.unresolved ? ` · <span class="s2-warn">${esc(t.unresolved)} unresolved problem${t.unresolved === 1 ? '' : 's'}</span>` : '') : '';
const coinBadge = () => '<img src="/brand/noid-coin-128.png" alt="" width="28" height="28"/>';
const ASSET_NAME = { NOID: 'NOID' };
const ordersCount = () => { const nd = me?.user?.needs; return nd ? (nd.buyer || 0) : 0; };
const tabsBar = active => { const q = new URLSearchParams(location.hash.split('?')[1] || ''), cat = q.get('cat') || '';
  return `<nav class="mk-top" aria-label="Market">
    <a class="mk-brand" href="#Stores">${svgIcon('Stores')}<b>Market</b></a>
    <form class="mk-search" id="s2-search" role="search"><span class="mk-sicon"><svg class="ui-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></span><input id="s2-q" type="search" placeholder="Search the market" value="${esc(q.get('q') || '')}" maxlength="60" aria-label="Search the market"/>
      <select id="s2-cat" aria-label="Category"><option value="">All categories</option>${CATS.map(g => `<option${groupOf(cat) === g.name ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select><button class="btn primary" type="submit">Search</button></form>
    <div class="mk-topbtns"><a class="btn ${active === 'sell' ? 'primary' : 'subtle'}" href="#Stores/sell">${svgIcon('Plus')} Sell</a><a class="btn ${active === 'orders' ? 'primary' : 'subtle'}" href="#Stores/orders">Orders${ordersCount() ? ` <span class="mk-count">${esc(ordersCount())}</span>` : ''}</a><a class="btn ${active === 'account' ? 'primary' : 'subtle'}" href="#Stores/account" id="s2-acct">Account</a></div></nav>`; };
const SEARCH_KEYS = ['q', 'cat', 'kind', 'pmin', 'pmax', 'cond', 'prot', 'ver', 'stars', 'sort'];
const marketHash = p => '#Stores' + ([...p.keys()].length ? '?' + p : '');
export const stores = {
  title: 'Stores',
  render: ctx => { const p = ctx?.params || []; const v = p[0] || 'browse';
    return `<div class="mk">${tabsBar(v === 'o' ? 'orders' : v)}<div id="s2-needs" class="s2-needs" role="status" hidden></div><div id="s2-body">${panel('<p class="muted">Loading…</p>', 'feature-panel')}</div></div>`; },
  async attach(ctx) {
    const [v, id, sub] = ctx.params || [];
    getPrice().catch(() => {});
    const body = el('s2-body'); if (!body) return;
    el('s2-search').onsubmit = e => { e.preventDefault(); const p = new URLSearchParams(location.hash.split('?')[1] || ''); const t = el('s2-q').value.trim();
      t ? p.set('q', t) : p.delete('q'); const c = el('s2-cat').value; if (c && groupOf(p.get('cat')) !== c) p.set('cat', c); else if (!c) p.delete('cat'); location.hash = marketHash(p); };
    await loadMe(); const a = el('s2-acct'); if (a && me) a.textContent = '@' + me.user.username;
    const nb = el('s2-needs'), nd = me?.user?.needs;
    if (nb && nd && (nd.buyer || nd.seller) && v !== 'o') { nb.hidden = false; const total = nd.buyer + nd.seller;
      setHTML(nb, `<b>${esc(total)} order${total === 1 ? '' : 's'} need${total === 1 ? 's' : ''} you</b> · ${esc(nd.first.need)}: <span translate="no">${esc(nd.first.title)}</span> <a class="btn subtle mini" href="#Stores/o/${esc(nd.first.id)}">Open</a>${nd.buyer && nd.seller ? ' <a class="btn subtle mini" href="#Stores/orders">My orders</a> <a class="btn subtle mini" href="#Stores/sell/orders">Sales</a>' : ` <a class="btn subtle mini" href="${nd.seller ? '#Stores/sell/orders' : '#Stores/orders'}">See all</a>`}`); }
    try {
      if (v === 's') return await storeView(id);
      if (v === 'l') return await listingView(id);
      if (v === 'o' && sub === 'receipt') return await receiptView(id);
      if (v === 'o') return await orderView(id);
      if (v === 'orders') return await ordersView();
      if (v === 'account') return accountView();
      if (v === 'sell') return await sellView(id || 'overview');
      if (v === 'terms') return termsView();
      if (v === 'categories') return categoriesView();
      return await browseView(ctx);
    } catch (x) { if (x.j?.closed) return setHTML(el('s2-body'), closedView()); setHTML(el('s2-body'), panel(`<h2>Something went wrong</h2><p class="error"><span translate="no">${esc(x.message)}</span></p><a class="btn subtle" href="#Stores">Back to the market</a>`, 'feature-panel')); }
  },
};

const noidText = cents => { const n = noidOf(cents); return n === null ? '' : `≈ ${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 2 : 0 })} NOID`; };
const priceStack = (cents, was) => { const n = noidText(cents);
  return n ? `<b class="mk-noid">${esc(n)}</b><small class="mk-usd">${usd(cents)}${was ? ` <s>${usd(was)}</s>` : ''}</small>` : `<b class="mk-noid">${usd(cents)}</b>${was ? `<small class="mk-usd"><s>${usd(was)}</s></small>` : ''}`; };
const ratingLine = r => r?.count ? `★ ${esc(r.avg)} <span class="muted">(${esc(r.count)})</span>` : '<span class="muted">New seller</span>';
function card(l) {
  const cents = l.sale ? l.sale.cents : l.priceCents;
  return `<a class="s2-card mk-card" href="#Stores/l/${esc(l.id)}"><div class="s2-pic">${l.images[0] ? `<img src="${img(l.images[0])}" alt="" loading="lazy" width="300" height="300"/>` : '<span class="s2-noimg" aria-hidden="true">◫</span>'}${l.sale ? `<span class="s2-badge">−${esc(l.sale.pct)}%</span>` : ''}${l.status === 'sold' || l.qty === 0 ? '<span class="s2-badge s2-sold">Sold out</span>' : ''}${l.protectedPay ? `<span class="mk-prot">${svgIcon('Shield')} Protected</span>` : ''}</div>
    <div class="s2-meta"><span class="s2-title"><span translate="no">${esc(l.title)}</span></span><span class="s2-price">${l.kind === 'nft' ? '<b class="mk-noid">NFT</b>' : priceStack(cents, l.sale ? l.priceCents : 0)}</span>
      <small class="s2-by">${l.store ? esc(l.store.name) : 'Single listing'}${l.verified ? ' <span class="mk-ver" title="Verified seller">✓</span>' : ''} · ${ratingLine(l.rating)}</small></div></a>`;
}
const storeTile = s => `<a class="s2-storecard mk-storecard" href="#Stores/s/${esc(s.slug)}"><div class="s2-sbanner">${s.banner ? `<img src="${img(s.banner)}" alt="" loading="lazy"/>` : ''}</div><div class="s2-slogo">${s.logo ? `<img src="${img(s.logo)}" alt="" loading="lazy"/>` : `<span class="mk-ini">${esc(initials(s.name))}</span>`}</div><b><span translate="no">${esc(s.name)}</span></b><small class="muted">${s.tagline ? esc(s.tagline) + ' · ' : ''}${s.rating.count ? `★ ${esc(s.rating.avg)} · ` : ''}${esc(s.items)} item${s.items === 1 ? '' : 's'}</small></a>`;
const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const HOW = `<div class="card-label">HOW BUYING WORKS</div><ul class="cg-rules"><li><b>Wallet to wallet.</b> You pay the seller's own address. Parano1d World never holds your money.</li><li><b>Dollar prices, paid in NOID.</b> The NOID amount is set from the live price and held for 10 minutes.</li><li><b>Paid means on-chain.</b> An order is paid when our node sees your payment in a block.</li><li><b>Real reviews.</b> Only people who paid for an order can review it.</li><li><b>Peer to peer.</b> Every sale is between you and the seller. Parano1d World isn’t a party, can’t reverse a blockchain payment, and doesn’t decide disputes. Check the seller’s ratings and record before you buy.</li></ul><p class="muted small"><a href="#Stores/terms">Store terms and banned items</a> · <a href="#Stores/categories">All categories</a></p>`;
const SAVED_KEY = 'p1w.market.saved';
const savedSearches = () => { try { const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.q === 'string').slice(0, 10) : []; } catch { return []; } };
const saveSearches = list => { try { localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 10))); } catch {} };
const searchLabel = p => [p.get('q') ? `“${p.get('q')}”` : '', p.get('cat') ? catLabel(p.get('cat')) : ''].filter(Boolean).join(' in ') || 'Everything';

async function browseView(ctx) {
  const p = new URLSearchParams(location.hash.split('?')[1] || '');
  for (const k of [...p.keys()]) if (!SEARCH_KEYS.includes(k)) p.delete(k);
  return [...p.keys()].length ? resultsView(p) : homeView();
}
async function homeView() {
  const j = await get('home'), counts = j.catCounts || {}, trending = (j.trending || []).length ? j.trending : j.listings.slice(0, 8);
  const saved = savedSearches();
  setHTML(el('s2-body'), `<section class="mk-hero"><div><h1>Buy and sell anything, paid in NOID.</h1><p>You pay the seller's own wallet straight from yours. Nobody in the middle holds your money.</p>
      <ul class="mk-ticks"><li>✓ NOID only, one tap</li><li>✓ Protected payment option</li><li>✓ Ratings from real buyers</li></ul></div>
      <div class="mk-herobtns"><a class="btn primary" href="#Stores/sell">${svgIcon('Plus')} Start selling</a><a class="btn subtle" href="#Stores/categories">All categories</a></div></section>
    <div class="mk-cats" role="list">${CATS.map(g => `<a role="listitem" class="mk-cat" href="#Stores?cat=${encodeURIComponent(g.name)}">${svgIcon(g.icon)}<b><span translate="no">${esc(g.name)}</span></b><small>${counts[g.name] ? esc(counts[g.name]) + ' for sale' : 'Be the first'}</small></a>`).join('')}</div>
    <a class="mk-official" href="#Shop"><img src="/brand/store-icon-192.png" alt="" width="72" height="72"/><div><span class="card-label">OFFICIAL STORE</span><b>Parano1d World merch</b><p>Hoodies, tees and caps. Pay with NOID or a Parano1d merch gift card.</p></div><span class="btn primary">Shop merch ›</span></a>
    ${saved.length ? `<section class="mk-sec"><div class="mk-sechead"><h2 class="s2-h">Your saved searches</h2></div><div class="s2-chips">${saved.map((x, i) => `<a class="s2-chip" href="${esc('#Stores?' + x.q)}">${esc(x.label)}</a><button class="mk-x" type="button" data-unsave="${i}" aria-label="Remove saved search ${esc(x.label)}">✕</button>`).join('')}</div></section>` : ''}
    ${j.listings.length ? `<section class="mk-sec"><div class="mk-sechead"><h2 class="s2-h">Trending this week</h2><a href="#Stores?sort=top">See all</a></div><div class="s2-grid">${trending.map(card).join('')}</div></section>` : ''}
    ${j.stores?.length ? `<section class="mk-sec"><div class="mk-sechead"><h2 class="s2-h">Stores to know</h2></div><div class="s2-stores">${j.stores.map(storeTile).join('')}</div></section>` : ''}
    <section class="mk-sec"><div class="mk-sechead"><h2 class="s2-h">New items</h2>${j.listings.length ? '<a href="#Stores?sort=new">See all</a>' : ''}</div>
    ${j.listings.length ? `<div class="s2-grid">${j.listings.map(card).join('')}</div>` : panel(`<div class="s2-empty"><img src="/brand/store-icon-192.png" alt="" width="96" height="96"/><h3>No items yet</h3><p class="muted">Be the first: open a store or list a single item in a few minutes.</p><a class="btn primary" href="#Stores/sell">Start selling</a></div>`, 'feature-panel')}</section>
    ${panel(HOW, 'feature-panel')}`);
  document.querySelectorAll('[data-unsave]').forEach(b => b.onclick = () => { const l = savedSearches(); l.splice(Number(b.dataset.unsave), 1); saveSearches(l); homeView(); });
}
async function resultsView(p) {
  const price = lastPrice(), rate = price && +price.usd > 0 ? +price.usd : null, cat = p.get('cat') || '', group = groupOf(cat), sub = subOf(cat), G = CATS.find(g => g.name === group);
  const toCents = v => rate && /^\d+(\.\d+)?$/.test(v || '') ? String(Math.round(Number(v) * rate * 100)) : '';
  const qs = new URLSearchParams(); for (const k of ['q', 'cat', 'kind', 'cond', 'prot', 'ver', 'stars', 'sort']) if (p.get(k)) qs.set(k, p.get(k));
  if (toCents(p.get('pmin'))) qs.set('minc', toCents(p.get('pmin'))); if (toCents(p.get('pmax'))) qs.set('maxc', toCents(p.get('pmax')));
  const j = await get('search?' + qs), conds = (p.get('cond') || '').split(',').filter(Boolean);
  const go = mut => { const n = new URLSearchParams(p); mut(n); location.hash = marketHash(n); };
  const chips = [p.get('q') && ['q', `“${p.get('q')}”`], (p.get('pmin') || p.get('pmax')) && ['price', `${p.get('pmin') || 0}–${p.get('pmax') || '∞'} NOID`], conds.length && ['cond', conds.map(c => ({ new: 'New', like: 'Like new', used: 'Used' })[c]).join(', ')], p.get('prot') && ['prot', 'Protected payment'], p.get('ver') && ['ver', 'Verified stores'], p.get('stars') && ['stars', '4 stars and up'], p.get('kind') && ['kind', ({ physical: 'Physical', digital: 'Digital', nft: 'NFTs' })[p.get('kind')]]].filter(Boolean);
  const title = `${p.get('q') ? esc(p.get('q')) : 'Everything'}${cat ? ` in ${esc(sub || group)}` : ''}`;
  setHTML(el('s2-body'), `<div class="mk-browse">
    <details class="mk-fwrap" id="mk-fwrap"><summary class="btn subtle">Filters${chips.length ? ` <span class="mk-count">${esc(chips.length)}</span>` : ''}</summary></details><aside class="mk-filters" aria-label="Filters"><a class="mk-back" href="#Stores">‹ Market</a>
      <div class="mk-fgroup"><div class="card-label">CATEGORY</div><a class="mk-fcat${cat ? '' : ' on'}" href="#" data-cat="">All</a>${G ? `<a class="mk-fcat${sub ? '' : ' on'}" href="#" data-cat="${esc(G.name)}">${esc(G.name)}</a>${G.subs.map(s => `<a class="mk-fcat mk-fsub${sub === s ? ' on' : ''}" href="#" data-cat="${esc(G.name + ' › ' + s)}">${esc(s)}</a>`).join('')}` : CATS.map(g => `<a class="mk-fcat" href="#" data-cat="${esc(g.name)}"><span translate="no">${esc(g.name)}</span></a>`).join('')}</div>
      <div class="mk-fgroup"><div class="card-label">PRICE (NOID)</div>${rate ? `<form class="mk-price" id="mk-price"><input id="mk-pmin" inputmode="decimal" placeholder="Min" value="${esc(p.get('pmin') || '')}" aria-label="Lowest price in NOID"/><span>–</span><input id="mk-pmax" inputmode="decimal" placeholder="Max" value="${esc(p.get('pmax') || '')}" aria-label="Highest price in NOID"/><button class="btn subtle mini" type="submit">Go</button></form>` : '<p class="muted small">Waiting for the NOID price…</p>'}</div>
      <div class="mk-fgroup"><div class="card-label">CONDITION</div>${[['new', 'New'], ['like', 'Like new'], ['used', 'Used']].map(([v, t]) => `<label class="s2-check"><input type="checkbox" data-cond="${v}"${conds.includes(v) ? ' checked' : ''}/> ${t}</label>`).join('')}</div>
      <div class="mk-fgroup"><div class="card-label">TYPE</div><select id="mk-kind" aria-label="Type"><option value="">Everything</option><option value="physical"${p.get('kind') === 'physical' ? ' selected' : ''}>Physical items</option><option value="digital"${p.get('kind') === 'digital' ? ' selected' : ''}>Digital</option><option value="nft"${p.get('kind') === 'nft' ? ' selected' : ''}>NFTs</option></select></div>
      <div class="mk-fgroup"><div class="card-label">BUY WITH CONFIDENCE</div>${[['prot', 'Protected payment'], ['ver', 'Verified stores only'], ['stars', '4 stars and up']].map(([k, t]) => `<label class="mk-toggle"><span>${t}</span><input type="checkbox" role="switch" data-flag="${k}"${p.get(k) ? ' checked' : ''}/></label>`).join('')}</div>
    </aside>
    <section class="mk-results"><div class="mk-reshead"><div><h1>${title}</h1><small class="muted">${esc(j.listings.length)}${j.more ? '+' : ''} result${j.listings.length === 1 ? '' : 's'}</small></div>
      <label class="mk-sort"><span class="visually-hidden">Sort</span><select id="mk-sort">${[['', 'Sort: Newest'], ['top', 'Sort: Most popular'], ['plo', 'Sort: Price, low to high'], ['phi', 'Sort: Price, high to low']].map(([v, t]) => `<option value="${v}"${(p.get('sort') || '') === v || (v === '' && p.get('sort') === 'new') ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      ${chips.length ? `<div class="s2-chips mk-active">${chips.map(([k, t]) => `<button class="s2-chip on" type="button" data-drop="${k}">${esc(t)} ✕</button>`).join('')}<button class="btn link mini" type="button" data-drop="all">Clear all</button></div>` : ''}
      ${j.listings.length ? `<div class="s2-grid">${j.listings.map(card).join('')}</div>` : panel(`<div class="s2-empty"><img src="/brand/store-icon-192.png" alt="" width="96" height="96"/><h3>Nothing matches yet</h3><p class="muted">Try fewer filters, or be the first to list one.</p><a class="btn primary" href="#Stores/sell">Start selling</a></div>`, 'feature-panel')}
      <div class="mk-save"><b>Can't find it?</b> <button class="btn link" type="button" id="mk-save">Save this search</button> <span class="muted">and it shows on the market page each time you come back.</span><span class="muted small" id="mk-saveout" role="status"></span></div>
    </section></div>`);
  const fw = el('mk-fwrap'); fw.ontoggle = () => document.querySelector('.mk-filters').classList.toggle('open', fw.open);
  document.querySelectorAll('[data-cat]').forEach(a => a.onclick = e => { e.preventDefault(); go(n => { a.dataset.cat ? n.set('cat', a.dataset.cat) : n.delete('cat'); }); });
  document.querySelectorAll('[data-cond]').forEach(c => c.onchange = () => go(n => { const v = [...document.querySelectorAll('[data-cond]:checked')].map(x => x.dataset.cond); v.length ? n.set('cond', v.join(',')) : n.delete('cond'); }));
  document.querySelectorAll('[data-flag]').forEach(c => c.onchange = () => go(n => { c.checked ? n.set(c.dataset.flag, c.dataset.flag === 'stars' ? '4' : '1') : n.delete(c.dataset.flag); }));
  el('mk-kind').onchange = () => go(n => { el('mk-kind').value ? n.set('kind', el('mk-kind').value) : n.delete('kind'); });
  el('mk-sort').onchange = () => go(n => { el('mk-sort').value ? n.set('sort', el('mk-sort').value) : n.delete('sort'); });
  if (el('mk-price')) el('mk-price').onsubmit = e => { e.preventDefault(); go(n => { for (const k of ['pmin', 'pmax']) { const v = el('mk-' + k).value.trim().replace(/,/g, ''); /^\d+(\.\d+)?$/.test(v) ? n.set(k, v) : n.delete(k); } }); };
  document.querySelectorAll('[data-drop]').forEach(b => b.onclick = () => go(n => { const k = b.dataset.drop; if (k === 'all') { for (const x of SEARCH_KEYS) if (x !== 'sort') n.delete(x); } else if (k === 'price') { n.delete('pmin'); n.delete('pmax'); } else n.delete(k); }));
  el('mk-save').onclick = () => { const list = savedSearches(), q = p.toString(); if (!list.some(x => x.q === q)) list.unshift({ q, label: searchLabel(p) }); saveSearches(list); el('mk-saveout').textContent = ' Saved.'; };
}
function categoriesView() {
  setHTML(el('s2-body'), `<div class="mk-allcats"><a class="mk-back" href="#Stores">‹ Market</a><h1>All categories</h1><p class="muted">Every listing sits in one category and one subcategory, so browsing and filters stay exact. Sellers pick from this list.</p>
    <div class="mk-catgrid">${[OFFICIAL, ...CATS].map(g => `<section class="mk-catcard"><div class="mk-sechead"><h2>${svgIcon(g.icon)} <span translate="no">${esc(g.name)}</span></h2><a href="${g === OFFICIAL ? '#Shop' : '#Stores?cat=' + encodeURIComponent(g.name)}">See all ›</a></div>${g.note ? `<p class="muted small"><span translate="no">${esc(g.note)}</span></p>` : ''}<div class="mk-subs">${g.subs.map(s => `<a href="${g === OFFICIAL ? '#Shop' : '#Stores?cat=' + encodeURIComponent(g.name + ' › ' + s)}">${esc(s)}</a>`).join('')}</div></section>`).join('')}</div>
    <section class="mk-notallowed">${svgIcon('Block')}<div><h2>Not allowed on the market</h2><p>${esc(NOT_ALLOWED)} Listings like these are removed and reported to moderation.</p></div></section></div>`);
}

async function storeView(slug) {
  const j = await get('store?slug=' + encodeURIComponent(slug || '')); const s = j.store;
  const live = j.listings.filter(l => l.status === 'active'), cats = [...new Set(live.map(l => l.category))];
  const storeSale = s.sale && (!s.sale.start || s.sale.start <= Date.now()) && (!s.sale.end || s.sale.end > Date.now()) ? s.sale : null;
  setHTML(el('s2-body'), `<div class="s2-store">
    <div class="s2-banner">${s.banner ? `<img src="${img(s.banner)}" alt=""/>` : ''}</div>
    <div class="s2-head"><div class="s2-logo">${s.logo ? `<img src="${img(s.logo)}" alt=""/>` : '<img src="/brand/store-icon-192.png" alt=""/>'}</div>
      <div class="s2-name"><h1><span translate="no">${esc(s.name)}</span></h1>${j.seller.verified ? '<span class="s2-verified">✓ Verified seller</span>' : ''}
      ${s.tagline ? `<p class="muted">${esc(s.tagline)}</p>` : ''}${j.recovering ? `<p class="s2-warn" id="s2-recnote">Account recovery in progress until ${esc(new Date(j.recovering).toLocaleDateString())}.</p>` : ''}<p class="s2-facts">${trustLine(j.trust)}</p><p class="s2-facts">${j.rating.count ? `${stars(j.rating.avg)} <b>${esc(j.rating.avg)}</b> · ${esc(j.rating.count)} review${j.rating.count === 1 ? '' : 's'} · ` : ''}<b>${esc(j.sales)}</b> sale${j.sales === 1 ? '' : 's'}${j.seller.shipFrom ? ` · Ships from <b>${esc(j.seller.shipFrom)}</b>` : ''} · Run by <span translate="no">${esc(j.seller.name)}</span></p></div>
      <div class="s2-actions"><button class="btn primary" type="button" id="s2-share">Share store</button><button class="btn subtle" type="button" id="s2-report">Report</button></div></div>
    ${j.paused ? '<div class="s2-salebar s2-paused">This store is paused. Its items are not for sale right now.</div>' : ''}
    ${storeSale ? `<div class="s2-salebar">Store-wide sale: <b>${esc(storeSale.pct)}% off</b>${storeSale.end ? ` · ends in ${esc(timeLeft(storeSale.end - Date.now()))}` : ''}</div>` : ''}
    <div class="s2-tabs" role="tablist"><button role="tab" aria-selected="true" data-t="shop">Shop · ${esc(live.length)}</button><button role="tab" aria-selected="false" data-t="reviews">Reviews</button><button role="tab" aria-selected="false" data-t="about">About</button><button role="tab" aria-selected="false" data-t="policies">Policies</button><button role="tab" aria-selected="false" data-t="updates">Updates</button></div>
    <div id="s2-tab"></div></div>`);
  const tab = t => { document.querySelectorAll('.s2-tabs [data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t))); const box = el('s2-tab');
    if (t === 'shop') { setHTML(box, `${cats.length > 1 ? `<div class="s2-chips">${['All', ...cats].map((c, i) => `<button class="s2-chip${i ? '' : ' on'}" type="button" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}<div class="s2-grid" id="s2-items">${j.listings.map(card).join('') || '<p class="muted">No items yet.</p>'}</div>`);
      document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); const c = b.dataset.c; setHTML(el('s2-items'), j.listings.filter(l => c === 'All' || l.category === c).map(card).join('')); }); }
    if (t === 'reviews') setHTML(box, j.reviews.length ? j.reviews.map(r => `<div class="s2-review">${stars(r.stars)} <small class="muted">${esc(r.item)} · ${esc(new Date(r.created).toLocaleDateString())} · ${revTag(r)}</small><p><span translate="no">${esc(r.text)}</span></p>${r.reply ? `<p class="s2-reply"><b>Seller:</b> <span translate="no">${esc(r.reply)}</span></p>` : ''}</div>`).join('') : '<p class="muted">No reviews yet. Only buyers with a paid order can review.</p>');
    if (t === 'about') setHTML(box, `<div class="s2-prose">${s.about ? esc(s.about).replace(/\n/g, '<br/>') : '<span class="muted">The seller has not written about the store yet.</span>'}</div>${s.links.length ? `<h3>Links</h3><ul class="s2-links">${s.links.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(x.label)} ↗</a></li>`).join('')}</ul>` : ''}<p class="muted small">Open since ${esc(new Date(s.created).toLocaleDateString())}.</p>`);
    if (t === 'policies') setHTML(box, `<div class="s2-prose">${s.policies ? esc(s.policies).replace(/\n/g, '<br/>') : '<span class="muted">No store policies yet. Payments are final once in a block; refunds come from the seller as a new payment.</span>'}</div>`);
    if (t === 'updates') setHTML(box, j.updates.length ? j.updates.map(u => `<div class="s2-update"><small class="muted">${esc(new Date(u.created).toLocaleDateString())}</small><p><span translate="no">${esc(u.text)}</span></p></div>`).join('') : '<p class="muted">No updates yet.</p>');
  };
  document.querySelectorAll('.s2-tabs [data-t]').forEach(b => b.onclick = () => tab(b.dataset.t)); tab('shop');
  el('s2-share').onclick = () => shareSheet({ title: s.name, path: '/s/' + s.slug, text: `${s.name} on Parano1d World` });
  el('s2-report').onclick = () => reportSheet('store', s.slug);
}

async function listingView(id) {
  const j = await get('listing?id=' + encodeURIComponent(id || '')); const l = j.listing;
  const price = l.sale ? l.sale.cents : l.priceCents, out = l.sold || l.paused || l.status !== 'active' || l.qty === 0, phys = l.kind === 'physical';
  const condWord = { new: 'New', like: 'Like new', used: 'Used' }[l.cond] || 'New';
  const facts = phys ? [condWord, l.qty !== null ? `${l.qty} left` : '', `Ships in ${l.handlingDays || 3} day${(l.handlingDays || 3) === 1 ? '' : 's'}${l.seller.shipFrom ? ' from ' + l.seller.shipFrom : ''}`, l.shipCents ? usd(l.shipCents) + ' shipping' : 'Free shipping', l.shipsTo === 'US' ? 'to the United States' : 'to most countries'].filter(Boolean)
    : l.kind === 'digital' ? ['Digital', 'Delivered on your order page once your payment is in a block'] : ['NFT on the Parano1d chain'];
  const chips = [l.protectedPay && 'Protected payment', phys && l.returns?.accept && `${l.returns.days}-day returns`, phys && 'Tracked shipping', l.seller.verified && 'Verified seller'].filter(Boolean);
  const nm = l.store ? l.store.name : l.seller.name, buyWord = noidText(price) ? `Buy for ${noidText(price).replace('≈ ', '≈ ')}` : 'Buy now';
  setHTML(el('s2-body'), `<a class="mk-back" href="#Stores${l.category ? '?cat=' + encodeURIComponent(l.category) : ''}">‹ ${esc(l.category ? catLabel(l.category) : 'Market')}</a><div class="s2-item mk-item">
    <div class="s2-gallery">${l.images.length ? `<div class="s2-main"><img id="s2-mainimg" src="${img(l.images[0])}" alt="${esc(l.title)}"/></div>${l.images.length > 1 ? `<div class="s2-thumbs">${l.images.map((x, i) => `<button type="button" data-i="${esc(x)}" class="${i ? '' : 'on'}" aria-label="Picture ${i + 1}"><img src="${img(x)}" alt=""/></button>`).join('')}</div>` : ''}` : '<div class="s2-main s2-noimg">◫</div>'}</div>
    <div class="s2-info"><div class="mk-buybox">
      ${l.store ? `<a class="s2-storelink" href="#Stores/s/${esc(l.store.slug)}"><span translate="no">${esc(l.store.name)}</span></a>` : `<span class="s2-storelink">Sold by <span translate="no">${esc(l.seller.name)}</span></span>`}
      <h1><span translate="no">${esc(l.title)}</span></h1>
      ${l.kind === 'nft' ? '<p class="s2-pricebig">NFT on the Parano1d chain</p>' : `<p class="s2-pricebig">${noidText(price) ? `<b>${esc(noidText(price))}</b> ` : ''}<span class="mk-usdbig">${usd(price)}</span>${l.sale ? ` <s class="s2-was">${usd(l.priceCents)}</s> <span class="s2-badge">−${esc(l.sale.pct)}%</span>` : ''}</p><p class="muted small" id="s2-approx">Priced in dollars, paid in NOID: the NOID amount is set from the live price and held for 10 minutes at checkout.</p>${l.sale?.ends ? `<p class="s2-ends">Sale ends in ${esc(timeLeft(l.sale.ends - Date.now()))}</p>` : ''}`}
      <p class="mk-facts">${facts.map(esc).join(' · ')}</p>
      ${chips.length ? `<div class="mk-chips">${chips.map(c => `<span>${svgIcon(c === 'Protected payment' ? 'Shield' : c === 'Verified seller' ? 'Security' : 'Info')} ${esc(c)}</span>`).join('')}</div>` : ''}
      ${l.kind === 'nft' ? `<a class="btn primary s2-buy" href="#Market/c/${esc(l.nft.collection)}">Buy on the NFT marketplace</a>` : out ? `<button class="btn subtle s2-buy" disabled type="button">${l.paused ? 'Store paused' : l.reserved ? 'Reserved · someone is paying for it' : l.sold || l.qty === 0 ? 'Sold' : 'Not for sale right now'}</button>` : `<div class="s2-buyrow"><label class="visually-hidden" for="s2-qty">Quantity</label><select id="s2-qty">${Array.from({ length: Math.min(20, l.qty ?? 20) }, (_, i) => `<option>${i + 1}</option>`).join('')}</select><button class="btn primary s2-buy" type="button" id="s2-buy">${esc(buyWord)}</button></div>`}
      ${l.protectedPay ? '<p class="muted small" id="s2-protected"><b>Protected payment available</b> <span class="s2-new">Test</span>: your NOID is locked on the chain until you release it to the seller, or it can only come back to you.</p>' : ''}
      <div class="s2-actions"><button class="btn subtle mini" type="button" id="s2-share">Share</button><button class="btn subtle mini" type="button" id="s2-report">Report</button></div></div>
      <a class="mk-seller" href="${l.store ? '#Stores/s/' + esc(l.store.slug) : '#Stores'}"><span class="mk-ini">${esc(initials(nm))}</span><div><b>${esc(nm)}${l.seller.verified ? ' <span class="s2-verified">✓ Verified</span>' : ''}</b><small class="s2-facts">${j.rating.count ? `★ ${esc(j.rating.avg)} · ${esc(j.rating.count)} review${j.rating.count === 1 ? '' : 's'} · ` : ''}${trustLine(j.trust)}</small></div><span aria-hidden="true">›</span></a>
      <p class="muted small s2-p2p">Sold by an independent seller. Parano1d World isn’t a party to the sale and doesn’t hold payments. You pay ${l.store ? esc(l.store.name) : 'the seller'}'s own wallet; there is no market fee. <a href="#Stores/terms">Store terms</a></p>
      ${phys ? `<p class="muted small" id="s2-returns">${esc(returnsText(l.returns))}</p><p class="muted small">Ships within ${esc(l.handlingDays || 3)} business days with tracking. If it doesn’t, you can report it and ask for a refund.</p>` : ''}
      <h3>About this item</h3><div class="s2-prose">${esc(l.description || 'No description.').replace(/\n/g, '<br/>')}</div>
      <h3>Reviews ${j.rating.count ? `<small class="muted">★ ${esc(j.rating.avg)} from ${esc(j.rating.count)} buyer${j.rating.count === 1 ? '' : 's'} of this seller</small>` : ''}</h3>${starBars(j.rating)}
      ${j.reviews.length ? j.reviews.map(r => `<div class="s2-review">${stars(r.stars)} <small class="muted">${revTag(r)} · ${esc(new Date(r.created).toLocaleDateString())}</small><p><span translate="no">${esc(r.text)}</span></p>${r.reply ? `<p class="s2-reply"><b>Seller:</b> <span translate="no">${esc(r.reply)}</span></p>` : ''}</div>`).join('') : '<p class="muted">No reviews of this item yet.</p>'}
      ${l.kind !== 'nft' ? `<div class="mk-how"><div class="card-label">HOW PAYING WORKS</div><ol><li>Tap Buy, check the total, enter your wallet PIN.</li>${l.protectedPay ? '<li>With Protected payment, the NOID waits in a lockbox only you can release to the seller.</li>' : '<li>Your NOID goes straight to the seller’s own wallet.</li>'}<li>${phys ? 'The seller ships with tracking; you confirm or report a problem.' : 'Your download link or code appears on your order page.'}</li></ol></div>` : ''}
    </div></div>`);
  document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { el('s2-mainimg').src = img(b.dataset.i); document.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('on', x === b)); });
  el('s2-share').onclick = () => shareSheet({ title: l.title, path: '/l/' + l.id, text: `${l.title}${l.kind !== 'nft' ? ' · ' + usd(price) : ''} · paid in NOID`, listing: l });
  el('s2-report').onclick = () => reportSheet('listing', l.id);
  if (el('s2-buy')) el('s2-buy').onclick = () => checkout(l, Number(el('s2-qty').value) || 1);
}

function shareSheet({ title, path, text, listing = null }) {
  const link = tag => shareBase() + path + (tag ? '?c=' + encodeURIComponent(tag) : '');
  modal(`<div class="eyebrow">SHARE</div><h2><span translate="no">${esc(title)}</span></h2>
    <div class="s2-sharelink"><code id="sh2-link">${esc(link('link'))}</code><button class="btn subtle" type="button" id="sh2-copy">Copy</button></div>
    <div class="s2-sharebtns"><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link('x'))}">Post on X</a><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link('facebook'))}">Facebook</a><a class="btn subtle" target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${encodeURIComponent(link('telegram'))}&text=${encodeURIComponent(text)}">Telegram</a></div>
    <div class="qr-box s2-qr" id="sh2-qr"></div>
    ${listing ? '<div class="s2-sharebtns"><button class="btn primary" type="button" id="sh2-img169">Picture for X (16:9)</button><button class="btn subtle" type="button" id="sh2-img11">Square picture</button></div>' : ''}
    <p class="muted small" id="sh2-out" role="status">Links show a preview card with the picture and price. Each link counts clicks for the seller (only a total, nothing about who clicked).</p>`, { label: 'Share' });
  try { setHTML(el('sh2-qr'), qrSvg(link('qr'))); } catch {}
  el('sh2-copy').onclick = async () => { try { await copyText(link('link')); el('sh2-out').textContent = 'Link copied.'; } catch { el('sh2-out').textContent = 'Copy blocked by this browser.'; } };
  if (listing) { el('sh2-img169').onclick = () => promoImage(listing, 1600, 900); el('sh2-img11').onclick = () => promoImage(listing, 1080, 1080); }
}
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Picture not available')); i.src = src; }); }
export async function promoImage(l, W, H, { download = true } = {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const sq = W === H, A = '#7ef01f';
  g.fillStyle = '#030503'; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(W * 0.75, H * 0.35, 10, W * 0.75, H * 0.35, W * 0.6); rg.addColorStop(0, 'rgba(70,230,34,0.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(70,230,34,0.07)'; g.lineWidth = 1; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const box = sq ? { x: 90, y: 90, w: W - 180, h: H * 0.5 } : { x: W * 0.52, y: 80, w: W * 0.42, h: H - 160 };
  g.fillStyle = '#0c140c'; g.strokeStyle = '#2f5a2a'; g.lineWidth = 3; g.beginPath(); g.roundRect(box.x, box.y, box.w, box.h, 28); g.fill(); g.stroke();
  if (l.images[0]) { try { const im = await loadImage(img(l.images[0])); const r = Math.min((box.w - 40) / im.width, (box.h - 40) / im.height), w = im.width * r, h = im.height * r; g.save(); g.beginPath(); g.roundRect(box.x + 20, box.y + 20, box.w - 40, box.h - 40, 18); g.clip(); g.drawImage(im, box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h); g.restore(); } catch {} }
  const tx = sq ? 90 : 90, maxW = sq ? W - 180 : W * 0.44; let y = sq ? box.y + box.h + 90 : 150;
  try { const logo = await loadImage(`/parano1d-world-logo.png?v=${ASSET_V}"`.slice(0, -1)); g.drawImage(logo, tx, sq ? 24 : 40, 56, 56); } catch {}
  g.fillStyle = A; g.font = '800 22px "DM Sans", system-ui, sans-serif'; g.fillText((l.store ? l.store.name : 'PARANO1D WORLD STORES').toUpperCase().slice(0, 40), tx + (sq ? 70 : 0), sq ? 62 : y - 40);
  g.fillStyle = '#ecfff3'; g.font = `400 ${sq ? 64 : 84}px Anton, Impact, "DM Sans", sans-serif`;
  const words = l.title.toUpperCase().split(/\s+/); let line = '', lines = [];
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; } lines.push(line); lines = lines.slice(0, 3);
  for (const ln of lines) { y += sq ? 64 : 88; g.fillText(ln, tx, y); }
  y += sq ? 70 : 100;
  if (l.kind !== 'nft') { const now = l.sale ? l.sale.cents : l.priceCents; g.fillStyle = A; g.font = `800 ${sq ? 64 : 76}px "DM Sans", system-ui, sans-serif`; g.fillText(usd(now), tx, y);
    if (l.sale) { const w = g.measureText(usd(now)).width; g.fillStyle = '#9cb8a7'; g.font = `600 ${sq ? 36 : 40}px "DM Sans", sans-serif`; const was = usd(l.priceCents); g.fillText(was, tx + w + 28, y); const ww = g.measureText(was).width; g.fillRect(tx + w + 28, y - 13, ww, 3);
      g.fillStyle = A; g.font = '800 28px "DM Sans", sans-serif'; g.fillText(`${l.sale.pct}% OFF`, tx, y + 50); y += 50; }
    y += sq ? 52 : 60; g.fillStyle = '#b8d4c1'; g.font = `500 ${sq ? 28 : 32}px "DM Sans", sans-serif`; g.fillText('Paid in NOID at the live rate · wallet to wallet', tx, y); }
  g.fillStyle = '#7ef01f'; g.beginPath(); g.roundRect(tx, H - (sq ? 120 : 140), sq ? 360 : 380, 70, 16); g.fill(); g.fillStyle = '#041006'; g.font = '800 30px "DM Sans", sans-serif'; g.fillText('Shop on Parano1d World', tx + 24, H - (sq ? 74 : 94));
  g.fillStyle = '#cfe9d6'; g.font = '700 26px "DM Sans", sans-serif'; g.fillText('parano1dworld.com/l/' + l.id, tx + (sq ? 0 : 410), H - (sq ? 30 : 94));
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  if (download && blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${l.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}-${W}x${H}.png`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); const o = el('sh2-out'); if (o) o.textContent = 'Picture saved to your downloads. Post it with the link.'; }
  return blob;
}
function reportSheet(kind, id) {
  modal(`<div class="eyebrow">REPORT</div><h2>What's wrong?</h2><form id="rp-form" class="form-stack"><label class="input-label" for="rp-reason">REASON</label><select id="rp-reason"><option value="prohibited">Banned or illegal item</option><option value="counterfeit">Fake or counterfeit</option><option value="scam">Scam or didn't deliver</option><option value="copyright">Uses my work without permission</option><option value="offensive">Offensive</option><option value="other">Something else</option></select><label class="input-label" for="rp-text">DETAILS (OPTIONAL)</label><textarea id="rp-text" rows="3" maxlength="1000"></textarea><button class="btn primary" type="submit">Send report</button><p class="muted small" id="rp-out" role="status">Reports go to the Parano1d World team. Copyright owners can also send a takedown notice through the Support page.</p></form>`, { label: 'Report' });
  el('rp-form').onsubmit = async e => { e.preventDefault(); try { await api('report', { kind, id, reason: el('rp-reason').value, text: el('rp-text').value }); el('rp-out').textContent = 'Thank you. The report was sent.'; } catch (x) { el('rp-out').textContent = x.message; } };
}

function needAccount(then) {
  modal(`<div class="eyebrow">STORES ACCOUNT</div><h2>Sign in to buy</h2><p class="muted">Your account keeps your orders, tracking and messages with the seller in one place.</p><div id="s2-authbox"></div>`, { label: 'Sign in' });
  authForms(el('s2-authbox'), async () => { closeModal(); await then(); });
}
async function checkout(l, qty) {
  if (!me) return needAccount(async () => { await loadMe(); checkout(l, qty); });
  const phys = l.kind === 'physical';
  modal(`<div class="eyebrow">CHECKOUT</div><h2>Review and pay</h2>
    <div class="mk-coitem">${l.images[0] ? `<img src="${img(l.images[0])}" alt="" width="64" height="64"/>` : ''}<div><b><span translate="no">${esc(l.title)}</span></b><small class="muted">${phys ? esc({ new: 'New', like: 'Like new', used: 'Used' }[l.cond] || 'New') + ' · ' : ''}${esc(l.store ? l.store.name : l.seller.name)}</small></div></div>
    <div class="mk-paywith"><div class="input-label">PAY WITH</div><div class="mk-paycard on">${coinBadge()}<div><b>NOID</b><small class="muted">From your wallet, one tap with your PIN</small></div><span aria-hidden="true">✓</span></div><p class="muted small">Merch gift cards work only in the official <a href="#Shop">Parano1d World store</a>. Every other store is paid in NOID.</p></div>
    <form id="co2-form" class="form-stack" novalidate>
    <label class="input-label" for="co2-qty">QUANTITY</label><input id="co2-qty" inputmode="numeric" value="${esc(qty)}" maxlength="2"/>
    ${phys ? `<fieldset class="s2-ship"><legend class="input-label">SHIP TO</legend><input id="co2-name" placeholder="Full name" autocomplete="name" maxlength="80"/><input id="co2-l1" placeholder="Address" autocomplete="address-line1" maxlength="120"/><input id="co2-l2" placeholder="Apartment, suite (optional)" autocomplete="address-line2" maxlength="120"/><input id="co2-city" placeholder="City" autocomplete="address-level2" maxlength="60"/>
      <select id="co2-country" autocomplete="country">${COUNTRIES.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select><select id="co2-state" autocomplete="address-level1"><option value="">State</option>${US.map(s => `<option>${s}</option>`).join('')}</select><input id="co2-region" placeholder="Region / province" maxlength="40" hidden/><input id="co2-postal" placeholder="ZIP / postal code" autocomplete="postal-code" maxlength="20"/>
      <p class="muted small">Only this seller sees your address, and it is deleted 90 days after delivery.</p></fieldset>` : ''}
    <div id="co2-escrow" class="s2-paybox" hidden><label class="s2-check"><input type="checkbox" id="co2-esc"/> <b>Protected payment</b> <span class="s2-new">Test</span></label>
      <p class="muted small" id="co2-esctext"></p><div id="co2-escwrow" hidden><label class="input-label" for="co2-escw">PAY AND RELEASE FROM</label><select id="co2-escw"></select>
      <ul class="s2-esclist small"><li>Until the deadline only <b>you</b> can move this money, and only <b>to the seller</b>. Release it when your order arrives.</li><li>After the deadline only <b>the seller</b> can move it, and only <b>back to you</b>.</li><li>Nobody can pay themselves. Parano1d World holds no key and can’t release, refund, freeze or recover it.</li><li>If neither of you acts, the money stays locked. A release can’t be undone.</li></ul>
      <label class="s2-check small"><input type="checkbox" id="co2-escack"/> I understand how protected payment works</label></div></div>
    <div id="co2-fromrow"><label class="input-label" for="co2-from">PAY FROM</label><select id="co2-from"></select></div>
    <label class="input-label" for="co2-coupon">COUPON (OPTIONAL)</label><input id="co2-coupon" maxlength="24" autocomplete="off" spellcheck="false"/>
    <dl class="vx-review txs-dl" id="co2-sum"><dt>Total</dt><dd>…</dd></dl>
    <p class="error" id="co2-err" role="alert"></p>
    <p class="muted small s2-p2p">Peer-to-peer sale: you buy from the seller, not from Parano1d World. Blockchain payments are final, and Parano1d World can’t reverse, refund or recover them. <a href="#Stores/terms">Store terms</a></p>
    <button class="btn primary full" type="submit" id="co2-go">Place order and pay</button>
    <p class="muted small" id="co2-note">The NOID amount is held for 10 minutes. You pay the seller's own wallet; Parano1d World takes no fee.</p></form>`, { label: 'Checkout' });
  const ship = () => { if (!phys) return undefined; const c = el('co2-country').value; return { name: el('co2-name').value, line1: el('co2-l1').value, line2: el('co2-l2').value, city: el('co2-city').value, country: c, region: c === 'US' ? el('co2-state').value : el('co2-region').value, postal: el('co2-postal').value }; };
  let asset = 'NOID', escWallets = []; try { escWallets = await V.wallets(); } catch {}
  const escRow = q => { const box = el('co2-escrow'); if (!box) return; box.hidden = !(q?.escrow && asset === 'NOID' && escWallets.length);
    if (box.hidden) { el('co2-esc').checked = false; return; }
    if (q.escrow.blocked) { el('co2-esc').checked = false; el('co2-esc').disabled = true; el('co2-esctext').textContent = 'Not available: you have a delivered order whose protected payment you haven\u2019t released. Release it or report a problem first.'; return; }
    el('co2-esctext').textContent = `Your NOID is locked on the chain for up to ${q.escrow.days} days: only you can release it, and only to the seller. If it isn\u2019t released by then, only the seller can send it, and only back to you. Nobody else, including Parano1d World, holds a key.${q.escrow.sellerAccepts ? ' The seller first confirms they can ship (within 24 hours); you pay only after they accept.' : ''} A network-fee reserve of ${formatMicro(BigInt(q.escrow.feeReserveMicro))} NOID is added; whatever the network fee doesn\u2019t use goes with the payment. Test mode only.`;
    if (el('co2-escw').options.length) return;
    setHTML(el('co2-escw'), escWallets.map(w => `<option value="${esc(w.addresses[0].address)}">${esc(w.nickname)} · ${esc(w.addresses[0].address.slice(0, 6))}…${esc(w.addresses[0].address.slice(-4))}</option>`).join(''));
    el('co2-esc').onchange = () => { const on = el('co2-esc').checked; el('co2-escwrow').hidden = !on; el('co2-fromrow').hidden = on;
      el('co2-go').textContent = on ? (q.escrow.sellerAccepts ? 'Request protected order' : 'Place order and pay the lockbox') : 'Place order and pay';
      el('co2-note').textContent = on ? (q.escrow.sellerAccepts ? 'Nothing is charged until the seller accepts. Then the NOID amount is held for 10 minutes and you pay the order\u2019s own lockbox.' : 'The NOID amount is held for 10 minutes. You pay the order\u2019s own lockbox; Parano1d World takes no fee and holds no key.') : 'The NOID amount is held for 10 minutes. You pay the seller\u2019s own wallet; Parano1d World takes no fee.'; }; };
  const fromOpts = () => { const saved = (me?.user?.buyerWallets || []).filter(w => w.asset === asset);
    setHTML(el('co2-from'), (asset === 'NOID' ? '<option value="">This device\u2019s NOID wallet (one tap)</option>' : '') + saved.map(w => `<option value="${esc(w.id)}">${esc(w.label || ASSET_NAME[w.asset])} · ${esc(w.address.slice(0, 8))}…${esc(w.address.slice(-4))}</option>`).join('') + (asset !== 'NOID' ? '<option value="">Another wallet</option>' : ''));
    };
  fromOpts();
  const req = () => ({ listingId: l.id, qty: Number(el('co2-qty').value) || 1, coupon: el('co2-coupon').value.trim() || undefined, ship: ship(), asset, payFrom: el('co2-from').value || undefined, ...(el('co2-esc')?.checked && asset === 'NOID' ? { escrow: true, escrowAck: !!el('co2-escack')?.checked, buyerAddress: el('co2-escw').value } : {}) });
  let qSeq = 0; const shipDone = s => s && s.name.trim() && s.line1.trim() && s.city.trim() && s.postal.trim() && s.region;
  const quote = async () => { const my = ++qSeq; el('co2-err').textContent = ''; try { const s = ship(); const r = await api('order/quote', { ...req(), ship: shipDone(s) ? s : undefined }); if (my !== qSeq || !el('co2-sum')) return; const q = r.quote; escRow(q);
    setHTML(el('co2-sum'), `<dt>Items</dt><dd>${usd(q.subtotalCents)}${q.sale ? ` <small class="muted">(sale, was ${usd(q.wasCents * (Number(el('co2-qty').value) || 1))})</small>` : ''}</dd>${q.discountCents ? `<dt>Coupon</dt><dd>−${usd(q.discountCents)}</dd>` : ''}${phys ? `<dt>Shipping</dt><dd>${q.shipCents ? usd(q.shipCents) : 'Free'}</dd>` : ''}${q.taxCents ? `<dt>Sales tax</dt><dd>${usd(q.taxCents)}</dd>` : ''}<dt class="txs-total">Total</dt><dd class="txs-total">${usd(q.totalCents)}${asset === 'NOID' ? (q.approxMicro ? ` <small class="muted">≈ ${esc(formatMicro(BigInt(q.approxMicro)))} NOID</small>` : '') : (q.approxAsset ? ` <small class="muted">≈ ${esc(q.approxAsset)} ${esc(asset)}</small>` : '')}</dd>`);
    }
    catch (x) { if (my === qSeq && el('co2-err')) el('co2-err').textContent = x.message; } };
  if (phys) { ['co2-name', 'co2-l1', 'co2-city', 'co2-postal', 'co2-region'].forEach(i => { if (el(i)) el(i).addEventListener('change', quote); }); el('co2-country').onchange = () => { const us = el('co2-country').value === 'US'; el('co2-state').hidden = !us; el('co2-region').hidden = us; quote(); }; el('co2-state').onchange = quote; }
  el('co2-qty').onchange = quote; el('co2-coupon').onchange = quote; quote();
  el('co2-form').onsubmit = async e => { e.preventDefault(); const b = el('co2-go'); b.disabled = true; b.textContent = 'Placing the order…';
    try { const o = (await api('order/create', req())).order; closeModal(); if (o.status === 'requested') { location.hash = '#Stores/o/' + o.id; return; } await pay(o); }
    catch (x) { el('co2-err').textContent = x.message; } finally { if (el('co2-go')) { b.disabled = false; el('co2-esc')?.checked ? el('co2-esc').onchange?.() : (b.textContent = 'Place order and pay'); } } };
}
const signing = new Set(); let holdTimer = null;
const signedKey = 'p1w.st.signed';
function markSigned(id) { signing.add(id); try { const a = JSON.parse(sessionStorage.getItem(signedKey) || '[]'); if (!a.includes(id)) sessionStorage.setItem(signedKey, JSON.stringify([...a, id].slice(-50))); } catch {} }
function wasSigned(id) { if (signing.has(id)) return true; try { return JSON.parse(sessionStorage.getItem(signedKey) || '[]').includes(id); } catch { return false; } }
const holdEndedMsg = '<h2>This price hold ended</h2><p><b>Don\u2019t send a payment.</b> Start again on the order page to get a new price.</p>';
async function pay(o) {
  try { o = (await api('order/get', { id: o.id })).order; } catch {}
  if (o.claimed || o.paidTxid || wasSigned(o.id)) return modal('<h2>Payment already sent</h2><p class="muted">A payment for this order was already sent. Its page updates when it is in a block. Don\u2019t send it again.</p>', { label: 'Payment already sent' });
  if (!o.payOpen) return modal(holdEndedMsg, { label: 'Price hold ended' });
  let ws = []; try { ws = await V.wallets(); } catch {}
  const amount = formatMicro(BigInt(o.micro)).replace(/,/g, '');
  if (o.escrow) {
    let e = null; try { e = parseEscrow(o.escrow.openingHex); } catch {}
    if (!e || e.address !== o.payTo || e.seller !== o.escrow.seller) return modal('<h2>Payment stopped</h2><p>This order\u2019s lockbox doesn\u2019t match its terms, so nothing was paid. Please report the order.</p>', { label: 'Payment stopped' });
    ws = ws.filter(w => w.addresses[0].address === e.buyer);
    if (!ws.length) return modal('<h2>Use the wallet you chose</h2><p class="muted">Pay a protected order from the wallet you chose at checkout. Only that wallet can release the payment later. Open this order on the device that has it.</p>', { label: 'Protected payment' });
  }
  if (!ws.length) return payElsewhereSheet(o);
  modal(`<div class="eyebrow">PAY ORDER ${esc(o.id)}</div><h2><span translate="no">${esc(o.title)}</span></h2><div class="txs-hero"><img class="txs-coin" src="/brand/noid-coin-128.png" alt="" width="34" height="34"/><div class="pr-amount">${esc(formatMicro(BigInt(o.micro)))} <small>NOID</small></div></div>
    <p class="muted">${usd(o.totalCents)} at $${esc(Number(o.noidUsd).toFixed(4))} per NOID · held until ${esc(new Date(o.expires).toLocaleTimeString())}</p>
    <label class="input-label" for="py-from">PAY FROM</label><select id="py-from">${ws.map(w => `<option value="${esc(w.addresses[0].address)}">${esc(w.nickname)} · ${esc(w.addresses[0].address.slice(0, 6))}…${esc(w.addresses[0].address.slice(-4))}</option>`).join('')}</select>
    <div class="txs-actions"><button class="btn primary" type="button" id="py-go">Review and pay</button><button class="btn subtle" type="button" id="py-other">Pay from another wallet</button></div><p class="error" id="py-err" role="alert"></p>`, { label: 'Pay order' });
  el('py-other').onclick = () => payElsewhereSheet(o);
  el('py-go').onclick = async () => {
    const owner = normalizeAddress(el('py-from').value), w = ws.find(x => x.addresses[0].address === owner); const b = el('py-go'); b.disabled = true; b.textContent = 'Preparing…';
    if (!V.state().unlocked) { el('py-err').textContent = 'Your wallet is locked. Unlock it in Wallet, then come back to this order.'; b.disabled = false; b.textContent = 'Review and pay'; return; }
    let plan; try { plan = await planNoid(owner, o.payTo, BigInt(o.micro)); } catch (x) { el('py-err').textContent = x.message; b.disabled = false; b.textContent = 'Review and pay'; return; }
    const fee = formatMicro(plan.fee) + ' NOID', total = formatMicro(plan.total) + ' NOID';
    const ok = await reviewPayment({ title: o.escrow ? 'Pay into the protected lockbox' : 'Pay ' + (o.seller.store?.name || o.seller.name), to: o.payTo, amount, fee, total, extra: [['Order', o.id], ['Item', o.title], ['Price', usd(o.totalCents)], ...(o.escrow ? [['Released to', (o.seller.store?.name || o.seller.name) + ' · only by you'], ['If not released by', new Date(o.escrow.deadlineAt).toLocaleDateString() + ' · it can then only come back to you']] : [])], action: 'Sign & pay' });
    if (!approvalOk(ok, { to: o.payTo, amount, digest: await reviewDigest({ to: o.payTo, amount, fee, total }) })) return;
    if (signing.has(o.id)) return;
    signing.add(o.id);
    try { const g = await api('order/sign', { id: o.id }); if (g.micro !== o.micro || g.payTo !== o.payTo) throw new Error('This order changed. Reload the page.'); }
    catch (x) { signing.delete(o.id); if (el('py-err')) el('py-err').textContent = x.message; b.disabled = false; b.textContent = 'Review and pay'; return; }
    let r; try { r = await authorizeAndSubmit({ walletId: w.id, owner, to: o.payTo, units: BigInt(o.micro), plan, label: 'Store order ' + o.id }); } catch (x) { r = { ok: false, error: x.message }; }
    if (r.ok && r.txid) { markSigned(o.id); let claimed = false; for (let i = 0; i < 3 && !claimed; i++) { try { await api('order/claim', { id: o.id, txid: r.txid, from: owner }); claimed = true; } catch { await new Promise(z => setTimeout(z, 1500)); } } setTimeout(() => { toPending(o.id, 'NOID'); }, 1500); }
    else if (!r.txid) { signing.delete(o.id); try { await api('order/sign', { id: o.id, release: true }); } catch {} }
  };
}
async function escrowAct(o, isSeller, redraw) {
  let ws = []; try { ws = await V.wallets(); } catch {}
  let e; try { e = parseEscrow(o.escrow.openingHex); } catch { return modal('<h2>Stopped</h2><p>This lockbox doesn\u2019t match its terms.</p>', { label: 'Stopped' }); }
  const mine = isSeller ? e.seller : e.buyer, w = ws.find(x => x.addresses[0].address === mine);
  if (!w) return modal(`<h2>Use the right wallet</h2><p class="muted">${isSeller ? 'Refund from your payout wallet' : 'Release with the wallet you paid from'} (${esc(mine.slice(0, 8))}…${esc(mine.slice(-4))}). Open this order on the device that has it.</p>`, { label: 'Protected payment' });
  if (!V.state().unlocked) return modal('<h2>Unlock your wallet</h2><p class="muted">Unlock it in Wallet, then come back to this order.</p>', { label: 'Protected payment' });
  modal('<h2>Preparing\u2026</h2><div class="ws-spin" aria-hidden="true"></div><p class="muted" id="ea-out" role="status">Checking the lockbox on our node.</p>', { label: 'Protected payment' });
  let plan; try { plan = await planEscrow(mine, o.escrow); } catch (x) { if (el('ea-out')) el('ea-out').textContent = x.message; return; }
  const amount = formatMicro(plan.amount).replace(/,/g, ''), fee = formatMicro(plan.fee) + ' NOID';
  const ok = await reviewPayment({ title: plan.release ? 'Release payment to the seller' : 'Refund the buyer from the lockbox', to: plan.to, amount, fee, total: formatMicro(plan.amount + plan.fee) + ' NOID', extra: [['Order', o.id], ['From', 'Protected lockbox'], ['Item', o.title]], action: plan.release ? 'Sign & release' : 'Sign & refund' });
  if (!approvalOk(ok, { to: plan.to, amount, digest: await reviewDigest({ to: plan.to, amount, fee, total: formatMicro(plan.amount + plan.fee) + ' NOID' }) })) return;
  const r = await authorizeAndSubmit({ walletId: w.id, owner: mine, to: plan.to, units: plan.amount, plan, label: (plan.release ? 'Release ' : 'Refund ') + o.id });
  if (!r.ok || !r.txid) return;
  try { await api('order/escrow-done', { id: o.id, txid: r.txid }); } catch {}
  setTimeout(() => { closeModal(); redraw(); }, 1800);
}
function toPending(id, asset) { const h = '#Stores/o/' + id; if (location.hash === h) return pendingPopup(id, asset); addEventListener('hashchange', () => setTimeout(() => pendingPopup(id, asset), 60), { once: true }); location.hash = h; }
function pendingPopup(id, asset) {
  const need = 'Waiting for the payment to be in a block on our node';
  modal(`<div class="s2-pend" role="status" aria-live="polite"><div class="s2-spin" aria-hidden="true"></div><div class="eyebrow">ORDER ${esc(id)}</div><h2 id="pp-h">Payment pending</h2><p class="muted" id="pp-t">${esc(need)}. You can close this; the order keeps updating.</p>
    <ol class="s2-steps" id="pp-steps"><li class="on">Sent</li><li id="pp-s2">Seen</li><li id="pp-s3">Confirmed</li></ol><div class="txs-actions"><a class="btn primary" href="#Stores/o/${esc(id)}" id="pp-view">View order</a><button class="btn subtle" type="button" id="pp-hide">Hide</button></div></div>`, { label: 'Payment pending' });
  let stop = false; const end = () => { stop = true; };
  el('pp-hide').onclick = () => { end(); closeModal(); }; el('pp-view').onclick = () => { end(); closeModal(); };
  const tick = async () => { if (stop || !el('pp-steps')) return;
    try { const o = (await api('order/get', { id })).order;
      if (o.confirmations > 0 || o.claimed) el('pp-s2')?.classList.add('on');
      if (o.status !== 'awaiting') { el('pp-s2')?.classList.add('on'); el('pp-s3')?.classList.add('on'); document.querySelector('.s2-pend')?.classList.add(o.status === 'expired' ? 'bad' : 'ok');
        el('pp-h').textContent = o.status === 'expired' ? 'Not paid in time' : 'Payment confirmed \u2713'; el('pp-t').textContent = o.status === 'expired' ? 'The hold ran out. If you did pay, it is still matched for 24 hours.' : 'The seller has been told. Track the order for updates.'; return; }
    } catch {}
    setTimeout(tick, 8000); };
  setTimeout(tick, 3000);
}
function payElsewhereSheet(o) {
  if (!o.payOpen || o.claimed || o.paidTxid) return modal(o.claimed || o.paidTxid ? '<h2>Payment already sent</h2><p class="muted">Don\u2019t send it again. This order\u2019s page updates when it is in a block.</p>' : holdEndedMsg, { label: 'Payment closed' });
  const offset = (o.serverNow || Date.now()) - Date.now();
  const amount = formatMicro(BigInt(o.micro)).replace(/,/g, ''), link = payLinkFor(o.payTo, BigInt(o.micro));
  modal(`<div class="eyebrow">PAY ORDER ${esc(o.id)}</div><h2>Send exactly ${esc(amount)} NOID</h2><p class="muted">From any Parano1d wallet. The last digits identify this order, so send the exact amount before ${esc(new Date(o.expires).toLocaleTimeString())}.</p>
    <div class="qr-box" id="pe2-qr"></div><div class="input-label">TO THE SELLER'S ADDRESS</div><div class="address-display">${highlight(o.payTo)}</div>
    <div class="txs-actions"><button class="btn subtle" type="button" id="pe2-amt">Copy amount</button><button class="btn subtle" type="button" id="pe2-addr">Copy address</button><a class="btn primary" href="#Stores/o/${esc(o.id)}" id="pe2-done">I've paid · track my order</a></div><p class="muted small" id="pe2-out" role="status"></p>`, { label: 'Pay from another wallet' });
  try { setHTML(el('pe2-qr'), qrSvg(link)); } catch {}
  el('pe2-amt').onclick = () => copyText(amount).then(() => { el('pe2-out').textContent = 'Amount copied.'; }, () => {});
  el('pe2-addr').onclick = () => copyText(o.payTo).then(() => { el('pe2-out').textContent = 'Address copied.'; }, () => {});
  el('pe2-done').onclick = () => closeModal();
  const watch = setInterval(() => { const box = el('pe2-qr'); if (!box) return clearInterval(watch);
    if (Date.now() + offset > o.expires) { clearInterval(watch); modal(holdEndedMsg + `<div class="txs-actions"><a class="btn primary" href="#Stores/o/${esc(o.id)}" id="pe2-back">Back to the order</a></div>`, { label: 'Price hold ended' }); el('pe2-back').onclick = () => closeModal(); } }, 1000);
}

let orderTimer = null;
async function receiptView(id) {
  if (!me) return setHTML(el('s2-body'), panel('<h2 class="rc-h">Sign in to see this receipt</h2>', 'feature-panel'));
  const o = (await api('order/get', { id })).order, noid = !o.asset || o.asset === 'NOID';
  if (!o.paidTxid) return setHTML(el('s2-body'), panel(`<h2 class="rc-h">No receipt yet</h2><p class="muted">A receipt is available once the payment is confirmed on the chain.</p><a class="btn subtle" href="#Stores/o/${esc(o.id)}">Back to the order</a>`, 'feature-panel'));
  const when = t => t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const day = t => t ? new Date(t).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—';
  const country = c => (COUNTRIES.find(([k]) => k === c) || [c, c || ''])[1];
  const paidAmt = noid ? formatMicro(BigInt(o.micro)) + ' NOID' : o.amount + ' ' + o.asset;
  const units = noid ? Number(o.micro) / 1e6 : Number(o.amount), rate = Number(o.noidUsd) || 0;
  const paidUsd = rate && units ? '$' + (units * rate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;
  const sym = noid ? 'NOID' : o.asset, store = o.seller.store, site = location.origin;
  const line = (k, v, cls = '') => v === null || v === undefined || v === '' ? '' : `<div class="rc-line${cls ? ' ' + cls : ''}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
  const tx = (k, v) => v ? `<div class="rc-line rc-tx"><dt>${esc(k)}</dt><dd class="mono">${esc(v)}</dd></div>` : '';
  const ship = o.ship ? [o.ship.name, o.ship.line1, o.ship.line2, `${o.ship.city}, ${o.ship.region} ${o.ship.postal}`, country(o.ship.country)].filter(Boolean) : null;
  const state = o.escrow?.state === 'released' ? 'Released to the seller' : o.status === 'refunded' ? 'Refunded' : STATUS[o.status] || o.status;
  setHTML(el('s2-body'), `<article class="s2-receipt" aria-label="Receipt">
    <div class="rc-head"><div class="rc-brand"><img src="/parano1d-world-logo.png?v=${ASSET_V}" alt="" width="52" height="52"/><div><b>Parano1d World</b><small>Stores · ${esc(location.host)}</small></div></div>
      <div class="rc-title"><h1 class="rc-h1">Receipt</h1><span class="rc-badge rc-${esc(o.status)}">${esc(state)}</span><small>Order <b class="mono">${esc(o.id)}</b></small><small>Paid ${esc(when(o.paidAt))}</small></div></div>
    <section class="rc-parties">
      <div><h2 class="rc-h">Sold by</h2><div class="rc-party">${store?.logo ? `<img src="${img(store.logo)}" alt="" width="44" height="44"/>` : ''}<div><b>${esc(store?.name || o.seller.name)}</b>${store ? `<span><span translate="no">${esc(o.seller.name)}</span>${o.seller.verified ? ' · Verified seller' : ''}</span>` : ''}${o.seller.shipFrom ? `<span>Ships from ${esc(country(o.seller.shipFrom))}</span>` : ''}${store ? `<span class="mono small">${esc(site.replace(/^https?:\/\//, ''))}/s/${esc(store.slug)}</span>` : ''}</div></div></div>
      <div><h2 class="rc-h">Bought by</h2><div class="rc-party"><div><b>${esc(o.buyer || 'Buyer')}</b>${ship ? ship.map(x => `<span>${esc(x)}</span>`).join('') : o.shipCountry ? `<span>${esc(o.shipRegion ? o.shipRegion + ', ' : '')}${esc(country(o.shipCountry))}</span>` : o.kind === 'digital' ? '<span>Digital delivery</span>' : ''}</div></div></div>
    </section>
    <section class="rc-item">${o.image ? `<img src="${img(o.image)}" alt="" width="96" height="96"/>` : ''}<div><h2 class="rc-itemname"><span translate="no">${esc(o.title)}</span></h2>
      <span>${esc(({ physical: 'Physical item', digital: 'Digital item', nft: 'NFT' })[o.kind] || o.kind)} · ${esc(o.cond)} · Qty ${esc(o.qty)} × ${usd(o.unitCents)}</span><span class="mono small">${esc(site.replace(/^https?:\/\//, ''))}/l/${esc(o.listingId)}</span></div></section>
    <section class="rc-cols">
      <div><h2 class="rc-h">Amount</h2><dl>${line('Items', usd(o.unitCents * o.qty))}${o.discountCents ? line('Discount', '−' + usd(o.discountCents)) : ''}${o.kind === 'physical' ? line('Shipping', o.shipCents ? usd(o.shipCents) : 'Free') : ''}${o.taxCents ? line('Sales tax (collected by the seller)', usd(o.taxCents)) : ''}${line('Total (USD)', usd(o.totalCents), 'rc-total')}
        ${line('Amount paid', paidAmt, 'rc-paid')}${paidUsd ? line('Value when paid', `${paidUsd} at $${rate.toLocaleString('en-US', { maximumFractionDigits: 6 })} per ${sym}`) : ''}${o.escrow ? line('Network-fee reserve (included)', formatMicro(BigInt(o.escrow.reserveMicro || 0)) + ' NOID') : ''}</dl></div>
      <div><h2 class="rc-h">Payment</h2><dl>${line('Method', o.escrow ? 'Protected payment (on-chain lockbox)' : noid ? 'NOID, wallet to wallet' : ASSET_NAME[o.asset] + ', wallet to wallet')}${line('Ordered', when(o.created))}${line('Paid', when(o.paidAt))}${o.paidHeight ? line('Block', Number(o.paidHeight).toLocaleString('en-US')) : ''}${line('Confirmations', o.confirmations ? String(o.confirmations) + (o.confirmations >= 6 ? '+' : '') : null)}${tx('Paid to', o.payTo)}${tx('Payment transaction', o.paidTxid)}</dl></div>
    </section>
    ${o.kind === 'physical' ? `<section><h2 class="rc-h">Delivery</h2><dl class="rc-kv">${line('Carrier', o.carrier)}${tx('Tracking number', o.tracking)}${line('Tracking status', o.track?.status ? (TRACKS[o.track.status] || o.track.status) + (o.track.verified ? ' (from the carrier)' : '') : o.tracking ? 'Not checked yet' : null)}${line('Ship by', day(o.shipBy))}${line('Shipped', o.shippedAt ? when(o.shippedAt) : o.tracking ? null : 'Not shipped yet')}${line('Delivered', o.deliveredAt ? when(o.deliveredAt) + (o.deliveredBy === 'carrier' ? ' · confirmed by the carrier' : ' · confirmed by the buyer') : null)}</dl></section>` : ''}
    ${o.escrow ? `<section><h2 class="rc-h">Protected payment</h2><dl class="rc-kv">${tx('Lockbox', o.escrow.address)}${line('Deadline', `Block ${Number(o.escrow.deadline).toLocaleString('en-US')} (about ${day(o.escrow.deadlineAt)})`)}${line('Rule', 'Before the deadline only the buyer can release it, only to the seller. After it only the seller can send it, only back to the buyer.')}${line('State', ({ locked: 'Locked', released: 'Released to the seller', refunded: 'Refunded to the buyer' })[o.escrow.state] || o.escrow.state)}${o.escrow.state !== 'locked' ? line(o.escrow.state === 'released' ? 'Released' : 'Refunded', when(o.escrow.doneAt)) + tx(o.escrow.state === 'released' ? 'Release transaction' : 'Refund transaction', o.escrow.txid) : ''}</dl></section>` : ''}
    ${o.status === 'refunded' && !o.escrow ? `<section><h2 class="rc-h">Refund</h2><dl class="rc-kv">${line('Refunded', when(o.refundedAt))}${tx('Refund transaction', o.refundTxid)}</dl></section>` : ''}
    <div class="rc-foot"><p>This is a record of a sale between the buyer and the seller. Parano1d World is not the seller and not a party to the sale; it shows what its node and the carrier reported. Blockchain payments are final, and Parano1d World can’t reverse, refund or recover them. Sales tax and other taxes are the seller’s responsibility. This is not a tax invoice from Parano1d World.</p>
      <p class="small">Receipt printed ${esc(when(Date.now()))} · Order ${esc(o.id)} · ${esc(location.host)}</p></div>
    <div class="txs-actions rc-actions"><button class="btn primary" type="button" id="s2-rprint">Print or save as PDF</button><a class="btn subtle" href="#Stores/o/${esc(o.id)}">Back to the order</a></div>
  </article>`);
  el('s2-rprint').onclick = () => print();
}
async function orderView(id) {
  if (!me) return setHTML(el('s2-body'), panel('<h2>Sign in to see this order</h2><div id="s2-authbox"></div>', 'feature-panel')), authForms(el('s2-authbox'), () => orderView(id));
  clearInterval(orderTimer);
  const draw = async () => {
    if (!el('s2-body') || !location.hash.includes(id)) { clearInterval(orderTimer); return; }
    const o = (await api('order/get', { id })).order, seller = o.role === 'seller';
    const step = ['awaiting', 'paid', 'shipped', 'delivered'].indexOf(o.status === 'completed' ? 'delivered' : o.status);
    setHTML(el('s2-body'), `<div class="s2-order">${panel(`<div class="s2-ohead">${o.image ? `<img src="${img(o.image)}" alt="" width="88" height="88"/>` : ''}<div><div class="eyebrow">ORDER ${esc(o.id)} · ${seller ? 'YOU ARE THE SELLER' : esc(o.seller.store?.name || o.seller.name)}</div><h2><span translate="no">${esc(o.title)}</span>${o.qty > 1 ? ' × ' + esc(o.qty) : ''}</h2><p class="s2-ostatus s2-st-${esc(o.status)}">${esc(STATUS[o.status] || o.status)}${o.late ? ' (paid after the hold)' : ''}</p>${o.oversold ? `<p class="s2-warn">${seller ? 'This payment arrived after the item sold out. Refund it from your wallet, then record the refund below.' : 'Your payment arrived after the item sold out. The seller must refund it.'}</p>` : ''}</div></div>
      ${o.kind === 'physical' && step >= 0 ? `<ol class="s2-steps">${['Ordered', 'Paid', 'Shipped', 'Delivered'].map((t, i) => `<li class="${i <= step ? 'on' : ''}">${t}</li>`).join('')}</ol>` : ''}
      <dl class="vx-review txs-dl"><dt>Total</dt><dd>${usd(o.totalCents)}${o.protectedPending ? '' : ' · ' + (o.asset && o.asset !== 'NOID' ? esc(o.amount) + ' ' + esc(o.asset) : esc(formatMicro(BigInt(o.micro))) + ' NOID')}</dd>${o.shipBy && o.kind === 'physical' ? `<dt>Ship by</dt><dd>${esc(new Date(o.shipBy).toLocaleDateString())}${o.lateShip ? ' · <b class="s2-warn">late</b>' : ''}</dd>` : ''}${o.taxCents ? `<dt>Sales tax</dt><dd>${usd(o.taxCents)}</dd>` : ''}${o.paidTxid ? `<dt>Payment</dt><dd><a href="#Explorer/tx/${esc(o.paidTxid)}" class="mono">${esc(o.paidTxid.slice(0, 16))}…</a> · ${esc(o.confirmations)} confirmation${o.confirmations === 1 ? '' : 's'}</dd>` : ''}${o.tracking ? `<dt>Tracking</dt><dd>${esc(o.carrier || '')} <b class="mono">${esc(o.tracking)}</b></dd>` : ''}${seller && o.buyer ? `<dt>Buyer</dt><dd>${esc(o.buyer)}</dd>` : ''}</dl>
      ${o.status === 'requested' ? `<div class="s2-paybox s2-escbox"><div class="input-label">PROTECTED ORDER · WAITING FOR THE SELLER</div>${seller ? `<p>The buyer wants to pay into a lockbox. Accept only if the item is in hand and you can ship it by the ship-by date: once paid, the lockbox can\u2019t be cancelled early, and after its deadline the money can only go back to the buyer. Answer by ${esc(new Date(o.acceptBy).toLocaleString())}.</p><div class="txs-actions"><button class="btn primary" type="button" id="od-accept">Accept, I can ship it</button></div><details class="s2-refund"><summary>Decline</summary><form id="od-decline" class="form-stack"><input id="od-dwhy" maxlength="200" placeholder="Reason (optional, shown to the buyer)"/><button class="btn subtle" type="submit">Decline the order</button></form></details>` : `<p>The seller confirms they can ship before you pay. They have until ${esc(new Date(o.acceptBy).toLocaleString())}. Nothing has been charged.</p><button class="btn subtle" type="button" id="od-cancel">Cancel order</button>`}</div>` : ''}
      ${o.status === 'accepted' && !seller ? `<div class="s2-paybox s2-escbox"><div class="input-label">PROTECTED ORDER · ACCEPTED</div><p>The seller confirmed they can ship. Pay into the lockbox by ${esc(new Date(o.acceptBy).toLocaleString())}. The NOID price is held for 10 minutes once you start.</p><button class="btn primary" type="button" id="od-hold">Pay into the lockbox</button> <button class="btn subtle" type="button" id="od-cancel">Cancel order</button></div>` : ''}
      ${o.status === 'accepted' && seller ? '<p class="muted">You accepted. Waiting for the buyer to pay into the lockbox. Don\u2019t ship until this order shows Paid.</p>' : ''}
      ${o.status === 'declined' ? `<p class="muted">Declined by the seller${o.declineReason ? ': ' + esc(o.declineReason) : '.'} Nothing was charged.</p>` : ''}
      ${o.status === 'awaiting' && !seller && o.payable ? '<div class="s2-paybox"><p>The 10-minute price hold ended. Nothing was sent to the lockbox yet.</p><button class="btn primary" type="button" id="od-hold">Hold a new price and pay</button></div>' : ''}
      ${o.status === 'awaiting' && !seller && !o.payable ? `<div class="s2-paybox">${o.claimed ? '<p>Your payment was sent. This page updates when it is in a block. Don\u2019t send it again.</p><div class="ws-spin" aria-hidden="true"></div>' : o.payOpen && !signing.has(o.id) ? `<p>Pay <b>${o.asset && o.asset !== 'NOID' ? esc(o.amount) + ' ' + esc(o.asset) : esc(formatMicro(BigInt(o.micro))) + ' NOID'}</b> once, within <span id="od-left">${esc(timeLeft(o.expires - (o.serverNow || Date.now())))}</span>.</p><button class="btn primary" type="button" id="od-pay">Pay now</button> <button class="btn subtle" type="button" id="od-cancel">Cancel order</button>` : o.holdEnded ? `<p class="s2-warn" id="od-ended"><b>This price hold ended. Don\u2019t send a payment.</b> Start again to get a new price.</p><p class="muted small">If you already sent it from another wallet, it still counts for this order: wait here and it will show as paid.</p><div class="txs-actions">${o.rehold ? '<button class="btn primary" type="button" id="od-rehold">Start again with a new price</button>' : ''}<button class="btn subtle" type="button" id="od-cancel">Cancel order</button></div>` : '<p>Waiting for this order\u2019s payment.</p>'}</div>` : ''}
      ${o.extras && o.extras.some(x => x.state !== 'refunded') ? `<div class="s2-paybox s2-owed" role="status"><div class="input-label">REFUND OWED</div>${o.extras.filter(x => x.state !== 'refunded').map(x => { const a = x.amount ? esc(x.amount) + ' ' + esc(o.asset) : esc(formatMicro(BigInt(x.micro))) + ' NOID';
        return seller ? `<p><b>Send back ${a}.</b> ${x.why === 'double' ? 'The buyer paid this order twice' : 'This payment arrived after the item sold out'} (transaction <a class="mono" href="#Explorer/tx/${esc(x.txid)}">${esc(x.txid.slice(0, 12))}…</a>). Refund it by ${esc(new Date(x.due).toLocaleDateString())}${x.state === 'late' ? ' · <b class="s2-warn">overdue, counts as a problem</b>' : ''}.</p>${x.refundTo ? `<p class="small">To <span class="mono">${esc(x.refundTo)}</span>, exactly ${a}.</p><div class="txs-actions"><a class="btn primary" href="#Send?to=${encodeURIComponent(x.refundTo)}&amount=${encodeURIComponent(formatMicro(BigInt(x.micro)).replace(/,/g, ''))}">Send the refund</a></div><form class="form-stack od-xref" data-x="${esc(x.txid)}"><input placeholder="Refund transaction ID" maxlength="64" class="mono" aria-label="Refund transaction ID"/><button class="btn subtle" type="submit">I sent it · check on our node</button></form>` : '<p class="muted small">Waiting for the buyer’s refund address. Ask them in the messages below.</p>'}`
          : `<p><b>You paid twice. The seller owes you ${a}.</b> ${x.why === 'double' ? 'A second payment arrived for this order.' : 'Your payment arrived after the item sold out.'} Contact them in the messages below. They have until ${esc(new Date(x.due).toLocaleDateString())}${x.state === 'late' ? ' (overdue: Parano1d World reviews it)' : ''}.</p>${x.refundTo ? `<p class="small">Refund goes to <span class="mono">${esc(x.refundTo)}</span>.</p>` : `<form class="form-stack od-xaddr" data-x="${esc(x.txid)}"><label class="input-label">YOUR REFUND ADDRESS</label><input placeholder="o1…" class="mono" aria-label="Your refund address"/><button class="btn primary" type="submit">Send it to the seller</button></form>`}`; }).join('')}</div>` : ''}
      ${o.extras && o.extras.some(x => x.state === 'refunded') ? `<p class="muted small">Extra payment sent back by the seller${o.extras.filter(x => x.state === 'refunded').map(x => ` · <a class="mono" href="#Explorer/tx/${esc(x.refundTxid)}">${esc(x.refundTxid.slice(0, 12))}…</a>`).join('')} (confirmed on our node).</p>` : ''}
      ${o.digital ? `<div class="s2-digital"><div class="input-label">YOUR DOWNLOAD OR CODE</div><code id="od-digital">${esc(o.digital)}</code> <button class="btn subtle mini" type="button" id="od-dcopy">Copy</button></div>` : ''}
      ${o.ship ? `<div class="s2-shipto"><div class="input-label">${seller ? 'SHIP TO' : 'SHIPPING TO'}</div><p><span translate="no">${esc(o.ship.name)}</span><br/>${esc(o.ship.line1)}${o.ship.line2 ? '<br/>' + esc(o.ship.line2) : ''}<br/>${esc(o.ship.city)}, ${esc(o.ship.region)} ${esc(o.ship.postal)}<br/>${esc(o.ship.country)}</p></div>` : ''}
      ${seller && o.status === 'paid' && o.kind === 'physical' ? `<form class="form-stack s2-shipform" id="od-ship"><div class="input-label">MARK AS SHIPPED</div><input id="od-carrier" placeholder="Carrier (USPS, UPS…)" maxlength="30"/><input id="od-track" placeholder="Tracking number (required)" maxlength="60" required/><button class="btn primary" type="submit">Mark shipped</button><p class="muted small">Delivery is confirmed by the carrier from this number. Each package needs its own.</p></form>` : ''}
      ${seller && o.paidTxid && o.status !== 'refunded' ? `<details class="s2-refund"><summary>Record a refund</summary><p class="muted small">Send the refund from your wallet first (Send page), then paste its transaction ID.</p><form id="od-refund" class="form-stack"><input id="od-rtx" placeholder="Refund transaction ID" maxlength="64" class="mono"/><button class="btn subtle" type="submit">Record refund</button></form></details>` : ''}
      ${!seller && ['paid', 'shipped'].includes(o.status) && o.kind === 'physical' && o.escrow?.state !== 'locked' ? '<button class="btn subtle" type="button" id="od-arrived">It arrived</button>' : ''}
      ${o.track && ['shipped', 'delivered'].includes(o.status) ? `<p class="s2-track s2-tr-${esc(o.track.status || 'none')}"><b>${esc(o.track.status ? TRACKS[o.track.status] || '' : 'Tracking not checked yet')}</b> · ${o.track.verified ? 'confirmed by the carrier' : 'waiting for the carrier'}</p>` : ''}
      ${o.status === 'delivered' && !o.problem && !(o.returns.state && !['declined', 'refunded', 'exchanged', 'closed'].includes(o.returns.state)) ? `<div class="s2-paybox"><div class="input-label">DELIVERED · ${o.deliveredBy === 'carrier' ? 'CONFIRMED BY THE CARRIER' : 'CONFIRMED BY THE BUYER'}</div><p>${seller ? `The buyer has until ${esc(new Date(o.okUntil).toLocaleString())} to say everything is OK or to report an issue.` : `Check your order. You have until ${esc(new Date(o.okUntil).toLocaleString())} to report an issue.`}</p>${!seller && o.escrow?.state !== 'locked' ? '<button class="btn primary" type="button" id="od-ok">Everything is OK</button>' : ''}</div>` : ''}
      ${seller && o.buyerTrust ? `<p class="muted small s2-btrust">Buyer: ${esc(o.buyerTrust.paidOrders)} paid order${o.buyerTrust.paidOrders === 1 ? '' : 's'} · ${esc(o.buyerTrust.released)} protected payment${o.buyerTrust.released === 1 ? '' : 's'} released${o.buyerTrust.overdueReleases ? ` · <b>${esc(o.buyerTrust.overdueReleases)} delivered but not released</b>` : ''} · ${esc(o.buyerTrust.problemsOpened)} problem${o.buyerTrust.problemsOpened === 1 ? '' : 's'} reported</p>` : ''}
      ${o.escrow ? `<div class="s2-paybox s2-escbox"><div class="input-label">PROTECTED PAYMENT · ${esc(({ locked: 'LOCKED', released: 'RELEASED', refunded: 'REFUNDED' })[o.escrow.state] || '')}</div>
        <p>${o.escrow.state === 'locked' ? (seller ? (o.escrow.refundReady ? `The deadline has passed. Only you can move this payment now, and only back to the buyer. Refund it so the order is closed fairly; a seller who leaves it locked is paused.` : `The buyer\u2019s payment is locked on-chain and only the buyer can release it, only to you. Ship with tracking: when the carrier confirms delivery the buyer is asked to release it. After ${esc(new Date(o.escrow.deadlineAt).toLocaleDateString())} (block ${esc(Number(o.escrow.deadline).toLocaleString('en-US'))}) it can only go back to the buyer.`) : (o.escrow.refundReady ? `The deadline has passed. You can\u2019t release it any more; only the seller can send it, and only back to you.` : `Your payment is locked on-chain. Only you can release it, and only to the seller. Release it when your order arrives. If it isn\u2019t released by ${esc(new Date(o.escrow.deadlineAt).toLocaleDateString())}, only the seller can send it, and only back to you.`)) : o.escrow.state === 'released' ? 'Released to the seller.' : 'Refunded to the buyer from the lockbox.'}${o.escrow.txid && o.escrow.state === 'locked' ? ' <b>Waiting for a block\u2026</b>' : ''}</p>
        <p class="muted small mono">Lockbox ${esc(o.escrow.address.slice(0, 12))}…${esc(o.escrow.address.slice(-6))}</p>
        ${o.escrow.state === 'locked' && o.paidTxid ? (seller ? (o.escrow.refundReady ? '<button class="btn primary" type="button" id="od-esc">Refund the buyer</button>' : '') : o.escrow.refundReady ? '' : o.escrow.releaseReady ? '<button class="btn primary" type="button" id="od-esc">Everything is OK · release payment</button>' : '<p class="muted small">The release button appears when delivery is confirmed.</p><details class="s2-refund"><summary>Release early</summary><p class="s2-warn">Delivery isn\u2019t confirmed yet. A release can\u2019t be undone: only release early if you already have your order.</p><button class="btn subtle" type="button" id="od-esc">Release anyway</button></details>') : ''}</div>` : ''}
      ${o.returns.state ? `<div class="s2-paybox"><div class="input-label">${o.returns.kind === 'exchange' ? 'EXCHANGE' : 'RETURN'} · ${esc(o.returns.state.replace('_', ' ').toUpperCase())}</div>
        <p>${esc(({ requested: seller ? 'The buyer asked to send this back. Answer within 3 days.' : 'Waiting for the seller to answer (up to 3 days).', accepted: seller ? 'Waiting for the buyer to send it back with tracking.' : 'Send the item to the address below with tracking, then enter the tracking number.', shipped_back: 'The return is on its way to the seller.', received: o.returns.kind === 'exchange' ? 'The seller has the return and must send the replacement within 5 days.' : 'The seller has the return and must refund within 5 days.', refunded: 'Refunded.', exchanged: 'The replacement has shipped.', declined: 'The seller declined this return.', closed: 'Closed: the item wasn\u2019t sent back in time.' })[o.returns.state] || '')}</p>
        ${o.returns.reason ? `<p class="muted small">Reason: ${esc(o.returns.reason)}</p>` : ''}
        ${o.returns.address ? `<div class="s2-shipto"><div class="input-label">RETURN TO</div><p><span translate="no">${esc(o.returns.address.name)}</span><br/>${esc(o.returns.address.line1)}${o.returns.address.line2 ? '<br/>' + esc(o.returns.address.line2) : ''}<br/>${esc(o.returns.address.city)}, ${esc(o.returns.address.region)} ${esc(o.returns.address.postal)}<br/>${esc(o.returns.address.country)}</p></div>` : ''}
        ${o.returns.tracking ? `<p class="muted small">Return tracking: ${esc(o.returns.carrier || '')} <span class="mono">${esc(o.returns.tracking)}</span>${o.returns.trackStatus ? ' · ' + esc(TRACKS[o.returns.trackStatus] || '') : ''}</p>` : ''}
        ${seller && o.returns.state === 'requested' ? `<form id="rt-accept" class="form-stack"><div class="input-label">ACCEPT: WHERE SHOULD IT BE SENT?</div><input id="rt-name" placeholder="Name" maxlength="80" autocomplete="name"/><input id="rt-l1" placeholder="Address" maxlength="120" autocomplete="address-line1"/><div class="s2-two"><input id="rt-city" placeholder="City" maxlength="60"/><input id="rt-region" placeholder="State" maxlength="40"/></div><div class="s2-two"><input id="rt-postal" placeholder="ZIP" maxlength="12"/><input id="rt-country" value="US" maxlength="2" aria-label="Country"/></div><button class="btn primary" type="submit">Accept return</button></form><details class="s2-refund"><summary>Decline</summary><form id="rt-decline" class="form-stack"><textarea id="rt-why" rows="2" maxlength="600" placeholder="Why? The buyer sees this, and it is recorded as a reported problem."></textarea><button class="btn subtle" type="submit">Decline return</button></form></details>` : ''}
        ${!seller && o.returns.state === 'accepted' ? '<form id="rt-ship" class="form-stack"><input id="rt-carrier" placeholder="Carrier (USPS, UPS…)" maxlength="30"/><input id="rt-track" placeholder="Return tracking number (required)" maxlength="60" required/><button class="btn primary" type="submit">I\u2019ve sent it back</button></form>' : ''}
        ${seller && o.returns.state === 'shipped_back' ? '<button class="btn subtle" type="button" id="rt-got">I have the return</button>' : ''}
        ${seller && o.returns.state === 'received' && o.returns.kind === 'exchange' ? '<form id="rt-exch" class="form-stack"><input id="rt-xcarrier" placeholder="Carrier" maxlength="30"/><input id="rt-xtrack" placeholder="Replacement tracking number (required)" maxlength="60" required/><button class="btn primary" type="submit">Replacement shipped</button></form>' : ''}
        ${seller && o.returns.state === 'received' && o.returns.kind !== 'exchange' ? `<p class="muted small">Refund ${o.asset && o.asset !== 'NOID' ? esc(o.amount) + ' ' + esc(o.asset) : esc(formatMicro(BigInt(o.micro))) + ' NOID'} to <span class="mono">${esc(o.problem?.refundTo || o.refundTo || '')}</span> from your wallet, then record it under \u201cRecord a refund\u201d.</p>` : ''}</div>` : ''}
      ${o.returns.canRequest ? `<details class="s2-refund"><summary>Return this item (until ${esc(new Date(o.returns.until).toLocaleDateString())})</summary><form id="rt-req" class="form-stack"><select id="rt-kind"><option value="refund">Return for a refund</option>${o.returns.policy.exchanges ? '<option value="exchange">Exchange it</option>' : ''}</select><textarea id="rt-reason" rows="2" maxlength="600" placeholder="Why are you returning it?"></textarea><input id="rt-to" class="mono" placeholder="${o.payFrom ? 'Refund to the wallet you paid from, or enter another' : 'Your ' + esc(o.asset || 'NOID') + ' address for the refund'}" spellcheck="false" autocomplete="off"/><button class="btn primary" type="submit">Ask for a return</button><p class="muted small">${o.returns.policy.pays === 'seller' ? 'The seller pays return shipping.' : 'You pay return shipping.'} The refund comes from the seller\u2019s wallet once the carrier confirms the return arrived.</p></form></details>` : ''}
      ${o.problem ? `<div class="s2-paybox"><div class="input-label">PROBLEM · ${esc(o.problem.state.toUpperCase())}</div><p>${o.problem.state === 'open' ? `The seller has until ${esc(new Date(o.problem.due).toLocaleDateString())} to fix it or refund.` : o.problem.state === 'unresolved' ? 'The seller didn\u2019t answer in 7 days. This counts against them and the Parano1d World team reviews it.' : o.problem.state === 'refunded' ? 'Refunded.' : 'Solved.'}</p>${o.problem.refundTo ? `<p class="muted small">Refund to: <span class="mono">${esc(o.problem.refundTo)}</span></p>` : ''}${!seller && o.problem.state === 'open' ? '<button class="btn subtle" type="button" id="od-solved">It\u2019s solved</button>' : ''}</div>` : ''}
      ${o.canReport ? `<details class="s2-refund"><summary>Report a problem</summary><form id="od-prob" class="form-stack"><select id="od-pkind"><option value="not-received">It didn\u2019t arrive</option><option value="not-as-described">Not as described</option><option value="other">Something else</option></select><input id="od-pto" class="mono" placeholder="${o.payFrom ? 'Refund to the wallet you paid from, or enter another' : 'Your ' + esc(o.asset || 'NOID') + ' address for a refund'}" spellcheck="false" autocomplete="off"/><textarea id="od-ptext" rows="2" maxlength="600" placeholder="What happened?"></textarea><button class="btn primary" type="submit">Report</button><p class="muted small">The seller has 7 days to fix it or refund. Sellers who don\u2019t are paused and reviewed.</p></form></details>` : ''}
      ${o.paidTxid ? `<p><a class="btn subtle" id="od-receipt" href="#Stores/o/${esc(o.id)}/receipt">View receipt</a></p>` : ''}
      <p class="muted small s2-p2p">Peer-to-peer sale between the buyer and the seller. Parano1d World isn\u2019t a party and can\u2019t move, reverse or recover payments. <a href="#Stores/terms">Store terms</a></p>
      <p class="error" id="od-err" role="alert"></p>`, 'feature-panel')}
      ${o.canReview ? panel(`<div class="mk-review"><h3>${o.status === 'delivered' || o.status === 'completed' ? 'Delivered. How was it?' : 'Review this order'}</h3><p class="muted small"><span translate="no">${esc(o.title)}</span></p><form id="od-review" class="form-stack"><div class="s2-starpick" role="radiogroup" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${n === 5}" data-star="${n}" aria-label="${n} star${n === 1 ? '' : 's'}">★</button>`).join('')}<span class="mk-starword" id="od-starword">Great</span></div>
        <div class="s2-chips" aria-label="Quick tags">${['As described', 'Fast shipping', 'Well packed', 'Good communication'].map(t => `<button type="button" class="s2-chip" data-rtag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
        <label class="input-label" for="od-rtext">TELL OTHER BUYERS (OPTIONAL)</label><textarea id="od-rtext" rows="3" maxlength="1000" placeholder="How was it?"></textarea><p class="muted small">Only buyers with a paid order can review.${o.escrow ? ' Your review shows \u201cprotected payment\u201d because you paid that way.' : ''}</p><button class="btn primary" type="submit">Post review</button></form></div>`, 'feature-panel') : ''}
      ${o.review ? panel(`<h3>${seller ? 'The buyer’s review' : 'Your review'}</h3>${stars(o.review.stars)}<p><span translate="no">${esc(o.review.text)}</span></p>${o.review.reply ? `<p class="s2-reply"><b>Seller:</b> <span translate="no">${esc(o.review.reply)}</span></p>` : seller ? '<form id="od-reply" class="form-stack"><textarea id="od-rep" rows="2" maxlength="1000" placeholder="Reply publicly"></textarea><button class="btn subtle" type="submit">Reply</button></form>' : ''}`, 'feature-panel') : ''}
      ${panel(`<h3>Updates and messages</h3><ol class="s2-events">${o.events.map(e => `<li class="s2-ev-${esc(e.who)}"><small class="muted">${esc(new Date(e.at).toLocaleString())} · ${esc(e.who === 'system' ? 'Parano1d World' : e.who === 'seller' ? 'Seller' : 'Buyer')}</small><p><span translate="no">${esc(e.text)}</span></p></li>`).join('')}</ol><form id="od-msg" class="s2-msgform"><input id="od-mtext" maxlength="1000" placeholder="Message the ${seller ? 'buyer' : 'seller'}" autocomplete="off"/><button class="btn primary" type="submit">Send</button></form><p class="muted small">Never share keys, PINs or recovery codes here.</p>`, 'feature-panel')}</div>`);
    const err = m => { if (el('od-err')) el('od-err').textContent = m; };
    if (el('od-esc')) el('od-esc').onclick = () => escrowAct(o, seller, draw);
    const act = (path, body) => async e => { e?.preventDefault?.(); try { await api(path, { id, ...body() }); draw(); } catch (x) { err(x.message); } };
    if (el('od-ok')) el('od-ok').onclick = act('order/ok', () => ({}));
    if (el('rt-req')) el('rt-req').onsubmit = act('order/return', () => ({ kind: el('rt-kind').value, reason: el('rt-reason').value, refundTo: el('rt-to').value.trim() }));
    if (el('rt-accept')) el('rt-accept').onsubmit = act('seller/return', () => ({ action: 'accept', address: { name: el('rt-name').value, line1: el('rt-l1').value, city: el('rt-city').value, region: el('rt-region').value, postal: el('rt-postal').value, country: el('rt-country').value.toUpperCase() } }));
    if (el('rt-decline')) el('rt-decline').onsubmit = act('seller/return', () => ({ action: 'decline', reason: el('rt-why').value }));
    if (el('rt-ship')) el('rt-ship').onsubmit = act('order/return-shipped', () => ({ carrier: el('rt-carrier').value, tracking: el('rt-track').value }));
    if (el('rt-got')) el('rt-got').onclick = act('seller/return', () => ({ action: 'received' }));
    if (el('rt-exch')) el('rt-exch').onsubmit = act('seller/return', () => ({ action: 'exchanged', carrier: el('rt-xcarrier').value, tracking: el('rt-xtrack').value }));
    if (o.escrow?.state === 'locked') {
      const p = pendingList().find(x => x.label === 'Release ' + o.id || x.label === 'Refund ' + o.id);
      if (p && p.txid !== o.escrow.txid && ['submitted', 'confirmed'].includes(p.state)) api('order/escrow-done', { id: o.id, txid: p.txid }).then(j => { if (!j.pending) draw(); }).catch(() => {}); }
    if (o.escrow?.state === 'locked' && o.escrow.txid && !draw.t) draw.t = setTimeout(() => { draw.t = null; if (location.hash.includes(o.id)) draw(); }, 10000);
    if (el('od-pay')) el('od-pay').onclick = () => pay(o);
    if (el('od-rehold')) el('od-rehold').onclick = async () => { const b = el('od-rehold'); b.disabled = true; try { const n = (await api('order/rehold', { id })).order; await draw(); await pay(n); } catch (x) { b.disabled = false; err(x.message); } };
    document.querySelectorAll('.od-xaddr').forEach(f => { f.onsubmit = async e => { e.preventDefault(); try { await api('order/extra-address', { id, txid: f.dataset.x, address: f.querySelector('input').value.trim() }); draw(); } catch (x) { err(x.message); } }; });
    document.querySelectorAll('.od-xref').forEach(f => { f.onsubmit = async e => { e.preventDefault(); try { await api('seller/extra-refund', { id, extra: f.dataset.x, txid: f.querySelector('input').value.trim().toLowerCase() }); draw(); } catch (x) { err(x.message); } }; });
    if (el('od-prob')) el('od-prob').onsubmit = async e => { e.preventDefault(); try { await api('order/problem', { id, kind: el('od-pkind').value, refundTo: el('od-pto').value.trim(), text: el('od-ptext').value }); draw(); } catch (x) { err(x.message); } };
    if (el('od-solved')) el('od-solved').onclick = async () => { try { await api('order/resolved', { id }); draw(); } catch (x) { err(x.message); } };
    if (el('od-cancel')) el('od-cancel').onclick = async () => { try { await api('order/cancel', { id }); draw(); } catch (x) { err(x.message); } };
    if (el('od-accept')) el('od-accept').onclick = async () => { try { await api('seller/escrow-accept', { id, accept: true }); draw(); } catch (x) { err(x.message); } };
    if (el('od-decline')) el('od-decline').onsubmit = async e => { e.preventDefault(); try { await api('seller/escrow-accept', { id, accept: false, reason: el('od-dwhy').value }); draw(); } catch (x) { err(x.message); } };
    if (el('od-hold')) el('od-hold').onclick = async () => { try { const n = (await api('order/hold', { id })).order; await pay(n); } catch (x) { err(x.message); } };
    if (el('od-dcopy')) el('od-dcopy').onclick = () => copyText(o.digital).catch(() => {});
    if (el('od-arrived')) el('od-arrived').onclick = async () => { try { await api('order/received', { id }); draw(); } catch (x) { err(x.message); } };
    if (el('od-ship')) el('od-ship').onsubmit = async e => { e.preventDefault(); try { await api('seller/order-update', { id, action: 'shipped', carrier: el('od-carrier').value, tracking: el('od-track').value }); draw(); } catch (x) { err(x.message); } };
    if (el('od-refund')) el('od-refund').onsubmit = async e => { e.preventDefault(); try { await api('seller/order-update', { id, action: 'refunded', txid: el('od-rtx').value.trim().toLowerCase() }); draw(); } catch (x) { err(x.message); } };
    if (el('od-msg')) el('od-msg').onsubmit = async e => { e.preventDefault(); const t = el('od-mtext').value.trim(); if (!t) return; try { await api('order/message', { id, text: t }); draw(); } catch (x) { err(x.message); } };
    const WORDS = ['', 'Poor', 'Not great', 'OK', 'Good', 'Great'];
    let starN = 5; document.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { starN = Number(b.dataset.star); if (el('od-starword')) el('od-starword').textContent = WORDS[starN]; document.querySelectorAll('[data-star]').forEach(x => { x.setAttribute('aria-checked', String(x === b)); x.classList.toggle('on', Number(x.dataset.star) <= starN); }); });
    document.querySelectorAll('[data-rtag]').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); const t = el('od-rtext'), tag = b.dataset.rtag;
      const parts = t.value.split(/\s*·\s*/).filter(Boolean); t.value = (on ? [...parts.filter(p => p !== tag), tag] : parts.filter(p => p !== tag)).join(' · '); });
    document.querySelectorAll('[data-star]').forEach(x => x.classList.add('on'));
    if (el('od-review')) el('od-review').onsubmit = async e => { e.preventDefault(); try { await api('review', { orderId: id, stars: starN, text: el('od-rtext').value }); draw(); } catch (x) { err(x.message); } };
    if (el('od-reply')) el('od-reply').onsubmit = async e => { e.preventDefault(); try { await api('review/reply', { orderId: id, text: el('od-rep').value }); draw(); } catch (x) { err(x.message); } };
    clearTimeout(holdTimer); if (o.payOpen && o.expires) holdTimer = setTimeout(() => draw().catch(() => {}), Math.max(1000, o.expires - (o.serverNow || Date.now()) + 1000));
    return o;
  };
  const o = await draw();
  if (o && (['awaiting', 'paid'].includes(o.status) || (o.paidTxid && o.confirmations < 6))) orderTimer = setInterval(() => { if (document.activeElement?.closest?.('form')) return; draw().catch(() => {}); }, 15000);
}
const returnsText = r => r?.accept ? `Returns accepted within ${r.days} days of delivery${r.exchanges ? ', exchanges too' : ''}. ${r.pays === 'seller' ? 'The seller pays return shipping.' : 'The buyer pays return shipping.'}` : 'No returns. If it never arrives or isn\u2019t as described, you can still report a problem.';
const returnsFields = (id, r, withDefault) => `<select id="${id}" aria-label="Returns">${withDefault ? '<option value="store">Use my store policy</option>' : ''}<option value="none"${r && !r.accept ? ' selected' : ''}>No returns</option>${[7, 14, 30].map(d => `<option value="${d}"${r?.accept && r.days === d ? ' selected' : ''}>Returns within ${d} days</option>`).join('')}</select><div class="s2-two"><select id="${id}-pays" aria-label="Who pays return shipping"><option value="buyer">Buyer pays return shipping</option><option value="seller"${r?.pays === 'seller' ? ' selected' : ''}>I pay return shipping</option></select><label class="s2-check"><input type="checkbox" id="${id}-ex"${r?.exchanges ? ' checked' : ''}/> Offer exchanges</label></div>`;
const returnsRead = id => { const v = el(id).value; return v === 'store' ? null : v === 'none' ? { accept: false } : { accept: true, days: Number(v), pays: el(id + '-pays').value, exchanges: el(id + '-ex').checked }; };
const GROUPS = [['all', 'All'], ['need', 'Needs you'], ['topay', 'To pay'], ['toship', 'To ship'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['issues', 'Returns & problems'], ['done', 'Done'], ['closed', 'Closed']];
const TRACKS = { label: 'Label made', transit: 'In transit', out: 'Out for delivery', delivered: 'Delivered', exception: 'Delivery problem', unknown: 'Not found yet' };
function orderList(box, orders, seller, empty) {
  let tab = orders.some(o => o.need) ? 'need' : 'all', q = '';
  const inTab = (o, t) => t === 'all' || (t === 'need' ? !!o.need : o.group === t);
  const draw = () => { const tabs = GROUPS.filter(([k]) => k === 'all' || orders.some(o => inTab(o, k)) && (seller || k !== 'toship' || true));
    const rows = orders.filter(o => inTab(o, tab) && (!q || (o.title + ' ' + o.id + ' ' + (o.tracking || '')).toLowerCase().includes(q))).sort((a, b) => (b.need ? 1 : 0) - (a.need ? 1 : 0) || b.created - a.created);
    setHTML(box, orders.length ? `<div class="s2-otools"><div class="s2-chips" role="tablist" aria-label="Orders">${tabs.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="s2-chip${k === tab ? ' on' : ''}" data-og="${k}">${t} <small>${orders.filter(o => inTab(o, k)).length}</small></button>`).join('')}</div><input id="ol-q" type="search" placeholder="Search by item, order or tracking number" aria-label="Search orders" value="${esc(q)}"/></div>
      ${rows.length ? `<ul class="s2-olist">${rows.map(o => `<li><a href="#Stores/o/${esc(o.id)}"><b><span translate="no">${esc(o.title)}</span>${o.qty > 1 ? ' × ' + esc(o.qty) : ''}</b><span>${usd(o.totalCents)}${o.asset !== 'NOID' ? ' · ' + esc(o.asset) : ''}</span><span class="s2-ostatus s2-st-${esc(o.status)}">${esc(STATUS[o.status] || o.status)}${o.trackStatus && o.status === 'shipped' ? ' · ' + esc(TRACKS[o.trackStatus] || '') : ''}</span>${o.need ? `<span class="s2-need">${esc(o.need)}</span>` : ''}<small class="muted">${esc(o.id)} · ${esc(new Date(o.created).toLocaleDateString())}${o.shipRegion ? ' · ' + esc(o.shipRegion) : ''}${o.escrow === 'locked' ? ' · protected payment locked' : ''}${o.ret ? ' · return ' + esc(o.ret.replace('_', ' ')) : ''}${o.problem === 'open' ? ' · problem open' : ''}</small></a></li>`).join('')}</ul>` : '<p class="muted">Nothing here.</p>'}` : empty);
    box.querySelectorAll('[data-og]').forEach(x => x.onclick = () => { tab = x.dataset.og; draw(); });
    const i = box.querySelector('#ol-q'); if (i) i.oninput = () => { q = i.value.trim().toLowerCase(); const pos = i.selectionStart; draw(); const n = box.querySelector('#ol-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} }; };
  draw();
}
async function ordersView() {
  if (!me) { setHTML(el('s2-body'), panel('<h2>Sign in to see your orders</h2><div id="s2-authbox"></div>', 'feature-panel')); return authForms(el('s2-authbox'), () => ordersView()); }
  const j = await api('orders/mine');
  setHTML(el('s2-body'), panel('<h2>My orders</h2><div id="ol-box"></div>', 'feature-panel'));
  orderList(el('ol-box'), j.orders, false, '<p class="muted">No orders yet.</p><a class="btn primary" href="#Stores">Browse stores</a>');
}

function authForms(box, done) {
  setHTML(box, `<div class="s2-authtabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-a="in">Sign in</button><button type="button" role="tab" aria-selected="false" data-a="up">Create account</button><button type="button" role="tab" aria-selected="false" data-a="rec">Lost password</button></div><form id="au-form" class="form-stack" novalidate></form><p class="muted small"><button type="button" class="s2-linkbtn" id="au-wallet">Lost your password, authenticator and recovery codes? Recover with your payout wallet</button></p>`);
  el('au-wallet').onclick = () => walletRecovery(box, done);
  const show = mode => { document.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.a === mode))); const f = el('au-form');
    setHTML(f, `<label class="input-label" for="au-user">USERNAME</label><input id="au-user" autocomplete="username" maxlength="24" spellcheck="false" autocapitalize="off"/>
      ${mode === 'rec' ? '<label class="input-label" for="au-rc">RECOVERY CODE</label><input id="au-rc" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="14"/>' : ''}
      <label class="input-label" for="au-pw">${mode === 'rec' ? 'NEW PASSWORD' : 'PASSWORD'}</label><input id="au-pw" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" maxlength="200"/>
      ${mode !== 'in' ? '<label class="input-label" for="au-pw2">PASSWORD AGAIN</label><input id="au-pw2" type="password" autocomplete="new-password" maxlength="200"/><p class="muted small">At least 10 characters. Not your wallet PIN or password, and never a recovery phrase.</p>' : ''}
      <div id="au-codebox" hidden><label class="input-label" for="au-code">AUTHENTICATOR CODE</label><input id="au-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"/></div>
      ${mode === 'up' ? '<label class="s2-check"><input type="checkbox" id="au-terms"/> I am 18 or older and accept the <a href="#Stores/terms" target="_blank">store terms</a>.</label>' : ''}
      <p class="error" id="au-err" role="alert"></p><button class="btn primary full" type="submit" id="au-go">${mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Reset password'}</button>`);
    f.onsubmit = async e => { e.preventDefault(); const u = el('au-user').value.trim(), pw = el('au-pw').value, err = el('au-err'); err.textContent = '';
      if (!/^[A-Za-z0-9_]{3,24}$/.test(u)) { err.textContent = 'Usernames are 3 to 24 letters, numbers or _.'; return; }
      if (mode !== 'in' && (pw.length < 10 || pw !== el('au-pw2').value)) { err.textContent = pw.length < 10 ? 'Use at least 10 characters.' : 'The passwords don’t match.'; return; }
      if (mode === 'up' && !el('au-terms').checked) { err.textContent = 'Accept the terms to create an account.'; return; }
      const b = el('au-go'); b.disabled = true; const label = b.textContent; b.textContent = 'Securing your password…';
      try {
        const auth = await stretch(u, pw);
        if (mode === 'in') { const r = await api('login', { username: u, auth, code: el('au-code').value.trim() || undefined }); if (r.needCode) { el('au-codebox').hidden = false; el('au-code').focus(); err.textContent = 'Enter the 6-digit code from your authenticator app.'; return; } }
        else if (mode === 'up') { const r = await api('register', { username: u, auth, terms: true }); await loadMe(); return showCodes(r.recoveryCodes, done); }
        else { await api('recover', { username: u, code: el('au-rc').value.trim(), newAuth: auth }); }
        await loadMe(); done();
      } catch (x) { err.textContent = x.message; } finally { b.disabled = false; b.textContent = label; } };
  };
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => show(b.dataset.a)); show('in');
}
function walletRecovery(box, done) {
  setHTML(box, `<h3>Recover with your payout wallet</h3><p class="muted small">For sellers who lost their password, authenticator and recovery codes. You prove you hold the payout wallet that has been on the account for at least 30 days. Then there is a 7-day wait, shown on your store; signing in normally during it cancels the recovery. Nothing is paid and your recovery key is never asked for.</p>
    <form id="wr-form" class="form-stack" novalidate><label class="input-label" for="wr-user">USERNAME</label><input id="wr-user" autocomplete="username" maxlength="24" spellcheck="false" autocapitalize="off"/><div id="wr-more"></div><p class="error" id="wr-err" role="alert"></p><button class="btn primary full" type="submit" id="wr-go">Continue</button></form>`);
  let step = null;
  const proveWith = async (c) => { let ws = []; try { ws = await V.wallets(); } catch {} const [head, tail] = String(c.addressHint || '').split('…'), w = head && tail ? ws.find(x => x.addresses[0].address.startsWith(head) && x.addresses[0].address.endsWith(tail)) : null;
    if (!w) throw new Error(`Open this page on the device that has the payout wallet (${c.addressHint}).`);
    const address = w.addresses[0].address;
    if (!V.state().unlocked) throw new Error('Unlock that wallet in Wallet first, then come back.');
    if (!(await confirmWithPin({ title: 'Prove you own this wallet', action: 'Sign proof', rows: [['Wallet', address], ['Message', c.message], ['Sends', 'Nothing. No payment is made.']] }))) throw new Error('Cancelled.');
    setHTML(box, '<h3>Signing the proof\u2026</h3><div class="ws-spin" aria-hidden="true"></div><p class="muted">This takes about 20 seconds. Keep this page open.</p>');
    return walletProof(w.id, address, c.message); };
  el('wr-form').onsubmit = async e => { e.preventDefault(); const u = el('wr-user').value.trim(), err = el('wr-err'); err.textContent = '';
    try {
      if (!step) { const c = await api('recover/wallet-start', { username: u });
        if (c.waiting) { setHTML(box, `<h3>Recovery is waiting</h3><p>You can finish on <b>${esc(new Date(c.due).toLocaleString())}</b>. Come back here then. Signing in normally before that cancels it.</p>`); return; }
        step = c;
        if (c.ready) { setHTML(el('wr-more'), '<label class="input-label" for="wr-pw">NEW PASSWORD</label><input id="wr-pw" type="password" autocomplete="new-password" maxlength="200"/><label class="input-label" for="wr-pw2">PASSWORD AGAIN</label><input id="wr-pw2" type="password" autocomplete="new-password" maxlength="200"/>'); el('wr-go').textContent = 'Prove wallet and set password'; el('wr-user').readOnly = true; return; }
        setHTML(el('wr-more'), `<p class="muted small">Payout wallet on file: <span class="mono">${esc(c.addressHint)}</span></p>`); el('wr-go').textContent = 'Prove I own this wallet'; el('wr-user').readOnly = true; return; }
      if (step.ready) { const pw = el('wr-pw').value; if (pw.length < 10 || pw !== el('wr-pw2').value) { err.textContent = pw.length < 10 ? 'Use at least 10 characters.' : 'The passwords don\u2019t match.'; return; }
        const newAuth = await stretch(u, pw), proof = await proveWith(step); const r = await api('recover/wallet-finish', { username: u, nonce: step.nonce, proof, newAuth }); await loadMe(); showCodes(r.recoveryCodes, done); return; }
      const proof = await proveWith(step); const r = await api('recover/wallet-prove', { username: u, nonce: step.nonce, proof });
      setHTML(box, `<h3>Wallet proven</h3><p>The 7-day wait has started. You can finish on <b>${esc(new Date(r.due).toLocaleString())}</b>: come back here, enter your username and set a new password. A notice is shown on your store until then.</p>`);
    } catch (x) { if (el('wr-err')) el('wr-err').textContent = x.message; else setHTML(box, `<p class="error" role="alert"><span translate="no">${esc(x.message)}</span></p><button class="btn subtle" type="button" id="wr-back">Back</button>`), el('wr-back').onclick = () => walletRecovery(box, done); } };
}
function showCodes(codes, done) {
  modal(`<div class="eyebrow">SAVE THESE NOW</div><h2>Your recovery codes</h2><p class="muted">If you forget your password or lose your phone, one of these codes gets you back in. We can’t reset your account any other way. Each works once. They won’t be shown again.</p><ol class="s2-codes mono">${codes.map(c => `<li>${esc(c)}</li>`).join('')}</ol><div class="txs-actions"><button class="btn subtle" type="button" id="rc-copy">Copy codes</button><button class="btn primary" type="button" id="rc-ok">I saved them</button></div><p class="muted small" id="rc-out" role="status"></p>`, { label: 'Recovery codes' });
  el('rc-copy').onclick = () => copyText('Parano1d World Stores recovery codes\n' + codes.join('\n')).then(() => { el('rc-out').textContent = 'Copied. Keep them somewhere safe, not in this browser.'; }, () => {});
  el('rc-ok').onclick = () => { closeModal(); done(); };
}
function accountView() {
  const box = el('s2-body');
  if (!me) { setHTML(box, panel('<h2>Stores account</h2><p class="muted">One account to buy and sell. Your password is protected on this device before it is sent; sellers also use an authenticator app.</p><div id="s2-authbox"></div>', 'feature-panel')); return authForms(el('s2-authbox'), () => { location.hash = '#Stores/account'; accountView(); }); }
  const u = me.user;
  setHTML(box, `${u.recoveryDue ? panel(`<p class="s2-warn">A wallet recovery was started for this account and can finish on ${esc(new Date(u.recoveryDue).toLocaleString())}. You are signed in, so it has been cancelled if it wasn\u2019t you; change your password if you didn\u2019t start it.</p>`, 'feature-panel') : ''}${panel(`<h2>@${esc(u.username)}</h2><p class="muted">Shown to others as <b>${esc(u.publicName)}</b>.</p>
    <form id="ac-prof" class="form-stack"><label class="input-label" for="ac-dn">PUBLIC NAME (OPTIONAL)</label><input id="ac-dn" maxlength="60" value="${esc(u.displayName || '')}"/><label class="s2-check"><input type="checkbox" id="ac-anon"${u.anonymous ? ' checked' : ''}/> Stay anonymous: show only @${esc(u.username)}</label><button class="btn subtle" type="submit">Save</button><p class="muted small" id="ac-pout" role="status"></p></form>`, 'feature-panel')}
    ${panel(`<h3>My wallets</h3><p class="muted">Save the wallets you pay from. At checkout you pick one, and refunds go back to it. Only receiving addresses are saved, encrypted. Never enter a recovery key here.</p>
      <ul class="s2-methods"><li class="on"><img src="/brand/noid-coin-128.png" alt="" width="28" height="28"/><div><b>This device's NOID wallet</b><small class="muted">Connected · pays in one tap</small></div><span class="s2-on">Connected</span></li>
      ${(u.buyerWallets || []).map(w => `<li class="on">${coinBadge(w.asset)}<div><b>${esc(w.label || ASSET_NAME[w.asset])}</b><small class="muted mono">${esc(w.asset)} · ${esc(w.address.slice(0, 10) + '…' + w.address.slice(-6))}</small></div><button type="button" class="btn subtle small" data-bwrm="${esc(w.id)}">Remove</button></li>`).join('')}</ul>
      <form id="ac-bw" class="form-stack"><div class="s2-two"><select id="ac-bwa" aria-label="Currency">${['NOID'].map(a => `<option value="${a}">${esc(ASSET_NAME[a])}</option>`).join('')}</select><input id="ac-bwl" maxlength="40" placeholder="Name (optional)" aria-label="Name"/></div><input id="ac-bwaddr" class="mono" placeholder="Receiving address" spellcheck="false" autocomplete="off" aria-label="Receiving address"/><button class="btn subtle" type="submit">Add wallet</button><p class="error" id="ac-bwerr" role="alert"></p></form>`, 'feature-panel')}
    ${panel(`<h3>Authenticator ${u.totpOn ? '<span class="s2-on">On ✓</span>' : '<span class="s2-off">Off</span>'}</h3>${u.totpOn ? '<p class="muted">Sign-in and payout changes ask for a code from your authenticator app.</p><form id="ac-newrc" class="form-stack"><input id="ac-rccode" inputmode="numeric" maxlength="6" placeholder="Authenticator code"/><button class="btn subtle" type="submit">Make new recovery codes</button></form>' : '<p class="muted">Required to sell. Use any authenticator app (Google Authenticator, Authy, 1Password, Microsoft Authenticator).</p><button class="btn primary" type="button" id="ac-totp">Turn on</button>'}<div id="ac-totpbox"></div>`, 'feature-panel')}
    ${panel(`<h3>Order alerts</h3><p class="muted">New orders, ship-by dates, replies, shipping and delivery. The Parano1d phone apps show them when you sign in to the market there, and the Parano1d World Chrome extension shows them with a badge. Alerts carry the order and its title only: messages and addresses stay on the order page.</p>
      <ul class="s2-methods" id="ac-alkeys"></ul><button class="btn primary" type="button" id="ac-alx">Send alerts to the Chrome extension</button><p class="muted small" id="ac-alout" role="status"></p>`, 'feature-panel')}
    ${panel(`<h3>Password</h3><form id="ac-pw" class="form-stack"><input id="ac-old" type="password" autocomplete="current-password" placeholder="Current password"/><input id="ac-new" type="password" autocomplete="new-password" placeholder="New password (10+ characters)"/>${u.totpOn ? '<input id="ac-pwcode" inputmode="numeric" maxlength="6" placeholder="Authenticator code"/>' : ''}<button class="btn subtle" type="submit">Change password</button><p class="muted small" id="ac-pwout" role="status"></p></form><button class="btn subtle" type="button" id="ac-out">Sign out</button>`, 'feature-panel')}`);
  el('ac-prof').onsubmit = async e => { e.preventDefault(); try { me = await api('profile', { displayName: el('ac-dn').value, anonymous: el('ac-anon').checked, shipFrom: u.shipFrom, taxOn: u.taxOn, taxBp: u.taxBp, taxRegion: u.taxRegion }); el('ac-pout').textContent = 'Saved.'; } catch (x) { el('ac-pout').textContent = x.message; } };
  if (el('ac-totp')) el('ac-totp').onclick = () => totpSetup(el('ac-totpbox'), () => accountView());
  if (el('ac-newrc')) el('ac-newrc').onsubmit = async e => { e.preventDefault(); try { const r = await api('recovery-new', { code: el('ac-rccode').value.trim() }); showCodes(r.recoveryCodes, () => {}); } catch (x) { el('ac-rccode').value = ''; el('ac-rccode').placeholder = x.message; } };
  el('ac-pw').onsubmit = async e => { e.preventDefault(); const n = el('ac-new').value; if (n.length < 10) { el('ac-pwout').textContent = 'Use at least 10 characters.'; return; }
    try { await api('password', { auth: await stretch(u.username, el('ac-old').value), newAuth: await stretch(u.username, n), code: el('ac-pwcode')?.value.trim() || undefined }); el('ac-pwout').textContent = 'Password changed. Other devices were signed out.'; } catch (x) { el('ac-pwout').textContent = x.message; } };
  el('ac-bw').onsubmit = async e => { e.preventDefault(); try { me = await api('buyer-wallets', { asset: el('ac-bwa').value, address: el('ac-bwaddr').value.trim(), label: el('ac-bwl').value.trim() }); accountView(); } catch (x) { el('ac-bwerr').textContent = x.message; } };
  document.querySelectorAll('[data-bwrm]').forEach(x => x.onclick = async () => { try { me = await api('buyer-wallets', { remove: x.dataset.bwrm }); accountView(); } catch (e) { el('ac-bwerr').textContent = e.message; } });
  el('ac-out').onclick = async () => { try { await api('logout'); } catch {} me = null; location.hash = '#Stores'; };
  alertKeys();
  el('ac-alx').onclick = async () => { const out = el('ac-alout'); out.textContent = 'Linking…';
    try { const r = await api('alerts/key', { label: 'Chrome extension' }); const ok = await toExtension(r.token);
      if (!ok) { await api('alerts/revoke', { id: r.id }).catch(() => {}); out.textContent = 'The Parano1d World extension didn\u2019t answer. Install or turn it on in Chrome, reload this page, then try again.'; }
      else out.textContent = 'Linked. The extension checks every few minutes and shows a badge when an order needs you.'; alertKeys(); }
    catch (x) { out.textContent = x.message; } };
}
function toExtension(token) { return new Promise(res => { const t = setTimeout(() => { removeEventListener('message', on); res(false); }, 3000);
  function on(e) { if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'p1w-alerts-linked') return; clearTimeout(t); removeEventListener('message', on); res(e.data.ok === true); }
  addEventListener('message', on); window.postMessage({ type: 'p1w-alerts-link', v: 1, token }, location.origin); }); }
async function alertKeys() { const box = el('ac-alkeys'); if (!box) return; try { const j = await api('alerts/keys');
  setHTML(box, j.keys.map(k => `<li class="on"><div><b>${esc(k.label)}</b><small class="muted">Linked ${esc(new Date(k.created).toLocaleDateString())}${k.lastSeen ? ' · last checked ' + esc(new Date(k.lastSeen).toLocaleString()) : ' · not checked yet'}</small></div><button class="btn subtle mini" type="button" data-alrm="${esc(k.id)}">Remove</button></li>`).join(''));
  box.querySelectorAll('[data-alrm]').forEach(b => b.onclick = async () => { await api('alerts/revoke', { id: b.dataset.alrm }).catch(() => {}); alertKeys(); }); } catch {} }
async function totpSetup(box, done) {
  try { const s = await api('totp-setup');
    setHTML(box, `<ol class="s2-howto"><li>Open your authenticator app and add an account by scanning this code.</li><li>Then type the 6-digit code it shows.</li></ol><div class="qr-box s2-qr" id="tt-qr"></div><p class="muted small">Can’t scan? Enter this key: <code class="mono">${esc(s.secret.replace(/(.{4})/g, '$1 ').trim())}</code></p><form id="tt-form" class="form-stack"><input id="tt-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"/><button class="btn primary" type="submit">Turn on</button><p class="error" id="tt-err" role="alert"></p></form>`);
    try { setHTML(el('tt-qr'), qrSvg(s.uri)); } catch {}
    el('tt-form').onsubmit = async e => { e.preventDefault(); try { me = await api('totp-enable', { code: el('tt-code').value.trim() }); done(); } catch (x) { el('tt-err').textContent = x.message; } };
  } catch (x) { setHTML(box, `<p class="error"><span translate="no">${esc(x.message)}</span></p>`); }
}

async function sellView(tab) {
  const box = el('s2-body');
  if (!me) { setHTML(box, panel('<h2>Sell on Parano1d World</h2><p class="muted">Open a store with your own look, or list a single item. Buyers pay your wallet directly in NOID. No listing fees, no sales fees.</p><div id="s2-authbox"></div>', 'feature-panel')); return authForms(el('s2-authbox'), () => sellView(tab)); }
  const u = me.user;
  if (!u.canSell || !u.shipFrom) return sellSetup();
  const tabs = [['overview', 'Seller hub'], ['listings', 'Items'], ['store', 'Store'], ['orders', 'Orders'], ['promote', 'Promote'], ['settings', 'Settings']];
  setHTML(box, `<div class="s2-sell"><div class="mk-hubhead"><div><h1>Seller hub</h1><small class="muted">${me.store ? esc(me.store.name) + ' · your store' : 'Single listings · open a store any time'}</small></div><div class="mk-hubbtns">${me.store ? `<a class="btn subtle" href="#Stores/s/${esc(me.store.slug)}">View store</a><a class="btn subtle" href="#Stores/sell/store">Edit store</a>` : '<a class="btn subtle" href="#Stores/sell/store">Open a store</a>'}<button class="btn primary" type="button" id="sv-new2">${svgIcon('Plus')} New listing</button></div></div><nav class="s2-selltabs">${tabs.map(([k, t]) => `<a href="#Stores/sell/${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</nav><div id="s2-sellbody"></div></div>`);
  const b = el('s2-sellbody'); el('sv-new2').onclick = () => listingEditor(null);
  if (tab === 'listings') return sellListings(b);
  if (tab === 'store') return sellStore(b);
  if (tab === 'orders') return sellOrders(b);
  if (tab === 'promote') return sellPromote(b);
  if (tab === 'settings') return sellSettings(b);
  const [st, so] = await Promise.all([api('seller/stats'), api('seller/orders').catch(() => ({ orders: [] }))]), cap = st.cap, orders = so.orders || [];
  const needs = orders.filter(o => o.need).sort((x, y) => (y.owed ? 1 : 0) - (x.owed ? 1 : 0) || (x.shipBy || x.created) - (y.shipBy || y.created));
  const count = g => orders.filter(o => o.group === g).length;
  setHTML(b, `<div class="s2-statgrid mk-kpis"><div class="s2-stat"><small>SALES, 30 DAYS</small><b>${esc(st.sales30.count)}</b><span>${usd(st.sales30.cents)}</span></div><div class="s2-stat"><small>TO SHIP</small><b>${esc(count('toship'))}</b><span>${count('toship') ? 'ship before each deadline' : 'all caught up'}</span></div><div class="s2-stat"><small>RATING</small><b>${st.rating.count ? esc(st.rating.avg) + ' ★' : '—'}</b><span>${esc(st.rating.count)} reviews</span></div><div class="s2-stat"><small>ITEM VIEWS</small><b>${esc(st.views)}</b><span>${esc(st.clicks.reduce((s, c) => s + c.n, 0))} link clicks, 30 days</span></div></div>
    ${panel(`<div class="mk-sechead"><h3>Needs you <span class="mk-count">${esc(needs.length)}</span></h3><small class="muted">Oldest first · each shows its deadline</small></div>${needs.length ? `<ul class="mk-needs">${needs.slice(0, 8).map(o => `<li><div><b>${esc(o.need)}</b><small class="muted"><span translate="no">${esc(o.title)}</span>${o.qty > 1 ? ' × ' + esc(o.qty) : ''} · ${usd(o.totalCents)}</small></div><small class="mk-due">${o.shipBy && o.group === 'toship' ? 'Ship by ' + esc(new Date(o.shipBy).toLocaleDateString()) : ''}</small><a class="btn primary mini" href="#Stores/o/${esc(o.id)}">Open</a></li>`).join('')}</ul>` : '<p class="muted">Nothing needs you right now.</p>'}`, 'feature-panel')}
    ${panel('<h3>Orders</h3><div id="ol-box"></div>', 'feature-panel')}
    ${panel(`<h3>Yearly limit for new items</h3><p class="muted">New physical items: up to ${esc(cap.limitCount)} sales or ${usd(cap.limitCents)} in any 12 months, so sellers here stay small sellers under US marketplace law. Used items, digital goods and NFTs don’t count.</p><meter min="0" max="100" low="80" high="95" optimum="0" value="${esc(Math.min(100, cap.pct))}" class="s2-meter"></meter><p>${esc(cap.count)} sales · ${usd(cap.cents)} (${esc(cap.pct)}%)${cap.warn === 'near' ? ' · <b class="error">Almost at the limit</b>' : cap.warn ? ' · <b>Getting close</b>' : ''}</p>`, 'feature-panel')}
    ${panel(`<h3>Quick actions</h3><div class="s2-sharebtns"><button class="btn primary" type="button" id="sv-new">List an item</button>${me.store ? `<a class="btn subtle" href="#Stores/s/${esc(me.store.slug)}">View my store</a>` : '<a class="btn subtle" href="#Stores/sell/store">Open my store</a>'}<a class="btn subtle" href="#Stores/sell/promote">Promote</a></div>`, 'feature-panel')}`);
  orderList(el('ol-box'), orders, true, '<p class="muted">No orders yet. Share your store to get the first one.</p>');
  el('sv-new').onclick = () => listingEditor(null);
}
async function sellSetup() {
  const u = me.user, ws = await V.wallets().catch(() => []);
  setHTML(el('s2-body'), panel(`<h2>Set up selling</h2><p class="muted">Three steps, once.</p>
    <ol class="s2-setup"><li class="${u.totpOn ? 'done' : ''}"><b>Turn on the authenticator</b><p class="muted">Protects your sales and payout address.</p>${u.totpOn ? '<span class="s2-on">Done ✓</span>' : '<button class="btn primary" type="button" id="su-totp">Turn on</button><div id="su-totpbox"></div>'}</li>
    <li class="${u.payout ? 'done' : ''}"><b>Where you get paid</b><p class="muted">Buyers pay this NOID address directly. Changing it later takes 48 hours, so a stolen login can’t redirect your sales.</p>${u.payout ? `<span class="s2-on">${esc(u.payout.slice(0, 10))}…${esc(u.payout.slice(-6))} ✓</span>` : `<form id="su-pay" class="form-stack"><select id="su-paysel">${ws.map(w => `<option value="${esc(w.addresses[0].address)}">${esc(w.nickname)} · ${esc(w.addresses[0].address.slice(0, 8))}…</option>`).join('')}<option value="">Paste another address…</option></select><input id="su-payaddr" placeholder="o1…" ${ws.length ? 'hidden' : ''} spellcheck="false" autocomplete="off"/><input id="su-paycode" inputmode="numeric" maxlength="6" placeholder="Authenticator code"/><button class="btn primary" type="submit"${u.totpOn ? '' : ' disabled'}>Save</button></form>`}</li>
    <li class="${u.shipFrom ? 'done' : ''}"><b>Where you ship from</b><p class="muted">Shown on your items. Choose your country even if you only sell digital goods.</p><form id="su-from" class="s2-inline"><select id="su-country">${COUNTRIES.map(([c, n]) => `<option value="${c}"${u.shipFrom === c ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><button class="btn subtle" type="submit">Save</button></form></li></ol>
    <p class="error" id="su-err" role="alert"></p><p class="muted small">By selling you agree to the <a href="#Stores/terms">store terms</a>: you ship what you sell, describe it honestly, handle your own taxes, and only sell items you have the right to sell. You sell directly to buyers: you alone are responsible for your items, shipping, returns, refunds and the laws that apply to you. Parano1d World isn\u2019t a party to your sales and never holds payments.</p>`, 'feature-panel'));
  const err = m => { el('su-err').textContent = m; };
  if (el('su-totp')) el('su-totp').onclick = () => totpSetup(el('su-totpbox'), () => sellView('overview'));
  if (el('su-paysel')) el('su-paysel').onchange = () => { el('su-payaddr').hidden = Boolean(el('su-paysel').value); };
  if (el('su-pay')) el('su-pay').onsubmit = async e => { e.preventDefault(); const a = normalizeAddress(el('su-paysel').value || el('su-payaddr').value); if (!isPublicAddress(a)) return err('Enter a valid public o1… address.'); try { me = await api('payout', { address: a, code: el('su-paycode').value.trim() }); sellView('overview'); } catch (x) { err(x.message); } };
  el('su-from').onsubmit = async e => { e.preventDefault(); try { me = await api('profile', { displayName: u.displayName, anonymous: u.anonymous, shipFrom: el('su-country').value, taxOn: u.taxOn, taxBp: u.taxBp, taxRegion: u.taxRegion }); sellView('overview'); } catch (x) { err(x.message); } };
}
async function sellListings(b) {
  const j = await api('seller/listings');
  setHTML(b, panel(`<div class="s2-row"><h3>Your items</h3><button class="btn primary" type="button" id="sl-new">List an item</button></div>${j.listings.length ? `<ul class="s2-mylist">${j.listings.map(l => `<li><a href="#Stores/l/${esc(l.id)}" class="s2-mythumb">${l.images[0] ? `<img src="${img(l.images[0])}" alt="" width="56" height="56"/>` : ''}</a><div><b><span translate="no">${esc(l.title)}</span></b><small class="muted">${l.kind === 'nft' ? 'NFT' : usd(l.priceCents)}${l.sale ? ` · on sale ${usd(l.sale.cents)}` : ''} · ${esc(l.status)} · ${l.qty === null ? 'unlimited' : esc(l.qty) + ' left'} · ${esc(l.views)} views · ${esc(l.sold)} sold${l.inStore ? '' : ' · single listing'}</small></div><button class="btn subtle mini" type="button" data-edit="${esc(l.id)}">Edit</button></li>`).join('')}</ul>` : '<p class="muted">No items yet.</p>'}`, 'feature-panel'));
  el('sl-new').onclick = () => listingEditor(null);
  document.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => listingEditor(j.listings.find(l => l.id === x.dataset.edit)));
}
export async function shrinkPicture(file, max = 1200) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error('Choose a JPEG, PNG or WebP picture.');
  const bmp = await createImageBitmap(file); const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.75, 0.6, 0.45]) { const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', q)); if (blob && blob.size < 380_000) return new Uint8Array(await blob.arrayBuffer()); }
  throw new Error('That picture is too detailed. Try a smaller one.');
}
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
async function uploadPicture(file) { const bytes = await shrinkPicture(file); return (await api('img/upload', { data: b64u(bytes) })).id; }
const toLocal = ms => ms ? new Date(ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
const catOptions = cur => { const g = groupOf(cur), sub = subOf(cur), legacy = cur && !String(cur).includes(' › ') && !CATS.some(x => x.name === cur);
  return `<option value="">Choose a category</option>${legacy ? `<option value="${esc(cur)}" selected>${esc(cur)} (old category)</option>` : ''}${CATS.map(G => `<optgroup label="${esc(G.name)}">${G.subs.map(s => `<option value="${esc(G.name + ' › ' + s)}"${g === G.name && sub === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</optgroup>`).join('')}`; };
function listingEditor(l) {
  let pics = l ? [...l.images] : [], step = 1;
  modal(`<div class="eyebrow">${l ? 'EDIT ITEM' : 'NEW ITEM'}</div><h2>${l ? esc(l.title) : 'List an item'}</h2>
    <ol class="mk-steps" id="le-steps"><li data-s="1">Photos</li><li data-s="2">Details &amp; price</li><li data-s="3">Shipping</li></ol>
    <div class="mk-editor"><form id="le-form" class="form-stack" novalidate>
    <div data-step="1"><label class="input-label" for="le-kind">WHAT ARE YOU SELLING?</label><select id="le-kind"><option value="physical">A physical item (you ship it)</option><option value="digital">Digital (download link or code)</option><option value="nft">An NFT (listed on the NFT marketplace)</option></select>
    <div data-k="physical digital"><label class="input-label">PICTURES (UP TO 6)</label><div class="s2-pics" id="le-pics"></div><label class="mk-drop" for="le-file">${svgIcon('Plus')}<span>Add pictures</span><input type="file" id="le-file" accept="image/jpeg,image/png,image/webp" multiple/></label><p class="muted small">The first picture is the cover. Pictures are resized on this device and their camera location data is removed before upload.</p></div>
    <div data-k="nft" class="s2-two"><div><label class="input-label" for="le-col">COLLECTION ID</label><input id="le-col" class="mono" maxlength="64" value="${esc(l?.nft?.collection || '')}"/></div><div><label class="input-label" for="le-ser">NFT NUMBER</label><input id="le-ser" inputmode="numeric" maxlength="20" value="${esc(l?.nft?.serial || '')}"/></div></div>
    <p data-k="nft" class="muted small">List the NFT for sale on the NFT marketplace first. Buyers then buy it there on-chain; the NFT and the payment move in one transaction.</p></div>
    <div data-step="2"><label class="input-label" for="le-title">TITLE</label><input id="le-title" maxlength="90" value="${esc(l?.title || '')}"/>
    <label class="input-label" for="le-cat">CATEGORY <small class="muted" id="le-catnote"></small></label><select id="le-cat">${catOptions(l?.category)}</select>
    <div data-k="physical"><div class="input-label">CONDITION</div><div class="s2-chips" role="radiogroup" aria-label="Condition">${[['new', 'New'], ['like', 'Like new'], ['used', 'Used']].map(([v, t]) => `<button type="button" role="radio" class="s2-chip${(l?.cond || 'new') === v ? ' on' : ''}" aria-checked="${(l?.cond || 'new') === v}" data-cond="${v}">${t}</button>`).join('')}</div><input type="hidden" id="le-cond" value="${esc(l?.cond || 'new')}"/></div>
    <div data-k="physical digital" class="s2-two"><div><label class="input-label" for="le-price">PRICE (USD)</label><input id="le-price" inputmode="decimal" value="${l?.priceCents ? (l.priceCents / 100).toFixed(2) : ''}" placeholder="25.00"/><small class="muted" id="le-noid"></small></div><div><label class="input-label" for="le-qty">HOW MANY</label><input id="le-qty" inputmode="numeric" value="${l && l.qty !== null ? esc(l.qty) : ''}" placeholder="1"/></div></div>
    <p data-k="physical digital" class="muted small">Buyers pay the NOID amount at the live price. You keep all of it: the market takes no fee.</p>
    <label class="input-label" for="le-desc">DESCRIPTION</label><textarea id="le-desc" rows="4" maxlength="5000">${esc(l?.description || '')}</textarea>
    ${l ? `<fieldset data-k="physical digital" class="s2-sale"><legend class="input-label">SALE PRICE (OPTIONAL)</legend><div class="s2-two"><div><input id="le-spct" inputmode="numeric" placeholder="% off" value="${esc(l.salePlan?.pct || '')}"/></div><div><input id="le-scents" inputmode="decimal" placeholder="or sale price $" value="${l.salePlan?.cents ? (l.salePlan.cents / 100).toFixed(2) : ''}"/></div></div><div class="s2-two"><div><label class="muted small" for="le-sstart">Starts</label><input id="le-sstart" type="datetime-local" value="${toLocal(l.salePlan?.start)}"/></div><div><label class="muted small" for="le-send">Ends</label><input id="le-send" type="datetime-local" value="${toLocal(l.salePlan?.end)}"/></div></div><p class="muted small">The old price shown must be the real price: a price raised in the last 14 days can’t go on sale.</p></fieldset>` : ''}</div>
    <div data-step="3"><div data-k="physical" class="s2-two"><div><label class="input-label" for="le-ship">SHIPPING (USD)</label><input id="le-ship" inputmode="decimal" value="${l ? (l.shipCents / 100).toFixed(2) : '0.00'}"/></div><div><label class="input-label" for="le-hd">SHIPS WITHIN</label><select id="le-hd">${[1, 2, 3, 4, 5, 7, 10].map(d => `<option value="${d}"${(l?.handlingDays || 3) === d ? ' selected' : ''}>${d} business day${d === 1 ? '' : 's'}</option>`).join('')}</select></div></div>
    <div data-k="physical"><label class="input-label" for="le-to">SHIPS TO</label><select id="le-to"><option value="US">United States only</option><option value="WORLD"${l?.shipsTo === 'WORLD' ? ' selected' : ''}>Most countries</option></select></div>
    <div data-k="physical"><div class="input-label">RETURNS FOR THIS ITEM</div>${returnsFields('le-ret', l?.returnsOwn ? l.returns : null, true)}</div>
    <div data-k="digital"><label class="input-label" for="le-dig">WHAT THE BUYER RECEIVES</label><textarea id="le-dig" rows="2" maxlength="2000" placeholder="${l ? 'Leave empty to keep it unchanged' : 'A download link or a code'}"></textarea><p class="muted small">Shown only to the buyer, after their payment is in a block. Stored encrypted.</p></div>
    <label class="s2-check"><input type="checkbox" id="le-store"${!l || l.inStore ? ' checked' : ''}/> Show in my store (untick for a single listing)</label>
    <label class="s2-check"><input type="checkbox" id="le-active"${!l || l.status === 'active' ? ' checked' : ''}/> For sale now</label>
    <p class="muted small">Not allowed: ${esc(NOT_ALLOWED)} <a href="#Stores/terms" target="_blank">Full list</a></p></div>
    <p class="error" id="le-err" role="alert"></p>
    <div class="mk-stepbtns"><button class="btn subtle" type="button" id="le-back">Back</button><span class="muted small" id="le-draft"></span><button class="btn primary" type="button" id="le-next">Next</button><button class="btn primary" type="submit" id="le-go">${l ? 'Save' : 'List it'}</button></div></form>
    <aside class="mk-preview" aria-label="What buyers will see"><div class="card-label">BUYERS WILL SEE</div><div id="le-prev"></div></aside></div>`, { label: 'List an item', wide: true });
  const show = n => { step = n; document.querySelectorAll('[data-step]').forEach(x => { x.hidden = Number(x.dataset.step) !== n; }); document.querySelectorAll('#le-steps [data-s]').forEach(x => { x.classList.toggle('on', Number(x.dataset.s) === n); x.classList.toggle('done', Number(x.dataset.s) < n); });
    el('le-back').hidden = n === 1; el('le-next').hidden = n === 3; el('le-go').hidden = n !== 3; el('le-err').textContent = ''; preview(); };
  const preview = () => { const k = el('le-kind').value, c = (() => { try { return cents(el('le-price').value); } catch { return null; } })();
    if (el('le-noid')) el('le-noid').textContent = c ? noidText(c) : '';
    setHTML(el('le-prev'), `<div class="s2-card mk-card"><div class="s2-pic">${pics[0] ? `<img src="${img(pics[0])}" alt=""/>` : '<span class="s2-noimg" aria-hidden="true">◫</span>'}</div><div class="s2-meta"><span class="s2-title">${esc(el('le-title').value || 'Your item')}</span><span class="s2-price">${k === 'nft' ? '<b class="mk-noid">NFT</b>' : c ? priceStack(c) : '<b class="mk-noid">Set a price</b>'}</span><small class="s2-by">${k === 'physical' ? esc({ new: 'New', like: 'Like new', used: 'Used' }[el('le-cond').value]) + ' · ' : ''}${esc(me?.store?.name || me?.user?.displayName || 'Your store')}</small></div></div>`); };
  const check = n => { const k = el('le-kind').value;
    if (n === 1 && k !== 'nft' && !pics.length) return 'Add at least one picture.';
    if (n === 2) { if (el('le-title').value.trim().length < 3) return 'Give the item a title.'; if (!el('le-cat').value) return 'Choose a category.'; if (k !== 'nft') { try { if (!cents(el('le-price').value)) return 'Set a price.'; } catch (x) { return x.message; } } }
    return ''; };
  el('le-next').onclick = () => { const m = check(step); if (m) { el('le-err').textContent = m; return; } show(step + 1); };
  el('le-back').onclick = () => show(Math.max(1, step - 1));
  document.querySelectorAll('#le-form [data-cond]').forEach(b => b.onclick = () => { el('le-cond').value = b.dataset.cond; document.querySelectorAll('#le-form [data-cond]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); preview(); });
  el('le-title').oninput = () => { if (!l && !el('le-cat').dataset.touched) { const s = suggestCategory(el('le-title').value); if (s) { el('le-cat').value = s; el('le-catnote').textContent = '· suggested from your title'; } } preview(); };
  el('le-cat').onchange = () => { el('le-cat').dataset.touched = '1'; el('le-catnote').textContent = ''; };
  el('le-price').oninput = preview;
  if (l) el('le-kind').value = l.kind;
  const sync = () => { const k = el('le-kind').value; document.querySelectorAll('[data-k]').forEach(n => { n.hidden = !n.dataset.k.split(' ').includes(k); }); };
  const drawPics = () => setHTML(el('le-pics'), pics.map((p, i) => `<span class="s2-pic1"><img src="${img(p)}" alt="" width="72" height="72"/><button type="button" data-rm="${i}" aria-label="Remove picture">×</button></span>`).join(''));
  el('le-pics').onclick = e => { const i = e.target.closest?.('[data-rm]')?.dataset.rm; if (i !== undefined) { pics.splice(Number(i), 1); drawPics(); } };
  el('le-kind').onchange = () => { sync(); preview(); }; sync(); drawPics();
  el('le-file').onchange = async () => { const err = el('le-err'); err.textContent = ''; for (const f of [...el('le-file').files].slice(0, 6 - pics.length)) { try { err.textContent = 'Uploading…'; pics.push(await uploadPicture(f)); drawPics(); preview(); err.textContent = ''; } catch (x) { err.textContent = x.message; } } el('le-file').value = ''; };
  const cents = v => { const s = String(v || '').replace(/[$,\s]/g, ''); if (!s) return null; if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) throw new Error('Enter dollar amounts like 25 or 25.00.'); return Math.round(Number(s) * 100); };
  show(l ? 2 : 1);
  el('le-form').onsubmit = async e => { e.preventDefault(); const err = el('le-err'); err.textContent = ''; if (step !== 3) { el('le-next').click(); return; } for (const n of [1, 2]) { const m = check(n); if (m) { show(n); el('le-err').textContent = m; return; } } const b = el('le-go'); b.disabled = true;
    try { const k = el('le-kind').value;
      const body = { id: l?.id, kind: k, title: el('le-title').value, description: el('le-desc').value, category: el('le-cat').value, images: pics, inStore: el('le-store').checked, status: el('le-active').checked ? 'active' : 'paused' };
      if (k !== 'nft') { body.priceCents = cents(el('le-price').value); body.qty = el('le-qty').value.trim() === '' ? (k === 'physical' ? 1 : null) : Number(el('le-qty').value); }
      if (k === 'physical') { body.handlingDays = Number(el('le-hd').value) || 3; body.cond = el('le-cond').value; body.shipCents = cents(el('le-ship').value) || 0; body.shipsTo = el('le-to').value; }
      if (k === 'digital') body.digital = el('le-dig').value;
      if (k === 'nft') { body.nftCollection = el('le-col').value.trim().toLowerCase(); body.nftSerial = el('le-ser').value.trim(); }
      if (l && el('le-spct')) { body.salePct = Number(el('le-spct').value) || null; body.saleCents = cents(el('le-scents').value); body.saleStart = el('le-sstart').value ? new Date(el('le-sstart').value).getTime() : null; body.saleEnd = el('le-send').value ? new Date(el('le-send').value).getTime() : null; }
      const r = await api('listing/save', body); if (k === 'physical') await api('returns/policy', { listingId: r.id, policy: returnsRead('le-ret') }); closeModal(); location.hash = '#Stores/l/' + r.id;
    } catch (x) { err.textContent = x.message; } finally { b.disabled = false; } };
}
async function sellStore(b) {
  const s = me.store || { slug: '', name: '', tagline: '', about: '', policies: '', links: [], logo: null, banner: null, sale: null };
  let logo = s.logo, banner = s.banner;
  setHTML(b, panel(`<h3>${me.store ? 'Your store' : 'Open your store'}</h3><form id="ss-form" class="form-stack" novalidate>
    <label class="input-label" for="ss-name">STORE NAME</label><input id="ss-name" maxlength="60" value="${esc(s.name)}"/>
    <label class="input-label" for="ss-slug">STORE LINK</label><div class="s2-slug"><span class="muted">${esc(location.host)}/s/</span><input id="ss-slug" maxlength="32" value="${esc(s.slug)}" spellcheck="false" autocapitalize="off"/></div>
    <label class="input-label" for="ss-tag">TAGLINE</label><input id="ss-tag" maxlength="120" value="${esc(s.tagline)}"/>
    <div class="s2-two"><div><label class="input-label">LOGO</label><div class="s2-pics" id="ss-logo">${logo ? `<img src="${img(logo)}" alt="" width="72" height="72"/>` : ''}</div><input type="file" id="ss-logof" accept="image/jpeg,image/png,image/webp"/></div><div><label class="input-label">BANNER (WIDE)</label><div class="s2-pics" id="ss-banner">${banner ? `<img src="${img(banner)}" alt="" width="144" height="48"/>` : ''}</div><input type="file" id="ss-bannerf" accept="image/jpeg,image/png,image/webp"/></div></div>
    <label class="input-label" for="ss-about">ABOUT</label><textarea id="ss-about" rows="4" maxlength="4000">${esc(s.about)}</textarea>
    <label class="input-label" for="ss-pol">POLICIES (SHIPPING, RETURNS)</label><textarea id="ss-pol" rows="4" maxlength="4000">${esc(s.policies)}</textarea>
    <label class="input-label">LINKS (WEBSITE, X, INSTAGRAM…)</label><div id="ss-links">${[0, 1, 2, 3].map(i => `<div class="s2-two"><input data-ll="${i}" placeholder="Label" maxlength="40" value="${esc(s.links[i]?.label || '')}"/><input data-lu="${i}" placeholder="https://…" maxlength="300" value="${esc(s.links[i]?.url || '')}"/></div>`).join('')}</div>
    <fieldset class="s2-sale"><legend class="input-label">STORE-WIDE SALE (OPTIONAL)</legend><div class="s2-two"><input id="ss-spct" inputmode="numeric" placeholder="% off everything" value="${esc(s.sale?.pct || '')}"/><input id="ss-send" type="datetime-local" value="${toLocal(s.sale?.end)}" aria-label="Sale ends"/></div></fieldset>
    <p class="error" id="ss-err" role="alert"></p><button class="btn primary full" type="submit">${me.store ? 'Save store' : 'Open store'}</button></form>`, 'feature-panel')
    + (me.store ? panel(`<h3>Post an update</h3><form id="ss-upd" class="form-stack"><textarea id="ss-updt" rows="2" maxlength="1000" placeholder="New drop on Friday…"></textarea><button class="btn subtle" type="submit">Post</button><p class="muted small" id="ss-updout" role="status"></p></form>`, 'feature-panel') : ''));
  const up = async (input, set, boxId, w, h) => { try { el('ss-err').textContent = 'Uploading…'; const id = await uploadPicture(input.files[0]); set(id); setHTML(el(boxId), `<img src="${img(id)}" alt="" width="${w}" height="${h}"/>`); el('ss-err').textContent = ''; } catch (x) { el('ss-err').textContent = x.message; } };
  el('ss-logof').onchange = () => up(el('ss-logof'), v => { logo = v; }, 'ss-logo', 72, 72);
  el('ss-bannerf').onchange = () => up(el('ss-bannerf'), v => { banner = v; }, 'ss-banner', 144, 48);
  el('ss-form').onsubmit = async e => { e.preventDefault(); try {
    const links = [0, 1, 2, 3].map(i => ({ label: document.querySelector(`[data-ll="${i}"]`).value, url: document.querySelector(`[data-lu="${i}"]`).value.trim() })).filter(x => x.url);
    me = await api('store/save', { name: el('ss-name').value, slug: el('ss-slug').value, tagline: el('ss-tag').value, about: el('ss-about').value, policies: el('ss-pol').value, links, logo, banner, salePct: Number(el('ss-spct').value) || null, saleEnd: el('ss-send').value ? new Date(el('ss-send').value).getTime() : null });
    location.hash = '#Stores/s/' + me.store.slug; } catch (x) { el('ss-err').textContent = x.message; } };
  if (el('ss-upd')) el('ss-upd').onsubmit = async e => { e.preventDefault(); try { await api('store/update', { text: el('ss-updt').value }); el('ss-updt').value = ''; el('ss-updout').textContent = 'Posted.'; } catch (x) { el('ss-updout').textContent = x.message; } };
}
async function sellOrders(b) {
  const j = await api('seller/orders');
  setHTML(b, panel('<h3>Orders</h3><div id="ol-box"></div>', 'feature-panel'));
  orderList(el('ol-box'), j.orders, true, '<p class="muted">No orders yet. Share your store to get the first one.</p>');
}
async function sellPromote(b) {
  const [c, l, st] = await Promise.all([api('coupon/list'), api('seller/listings'), api('seller/stats')]);
  setHTML(b, panel(`<h3>Coupon codes</h3><form id="cp-form" class="s2-coupon"><input id="cp-code" maxlength="24" placeholder="CODE" spellcheck="false" autocapitalize="characters"/><input id="cp-pct" inputmode="numeric" placeholder="% off"/><input id="cp-cents" inputmode="decimal" placeholder="or $ off"/><input id="cp-max" inputmode="numeric" placeholder="Max uses"/><input id="cp-ends" type="datetime-local" aria-label="Ends"/><button class="btn primary" type="submit">Add</button></form><p class="error" id="cp-err" role="alert"></p>
    ${c.coupons.length ? `<ul class="s2-mylist">${c.coupons.map(x => `<li><div><b class="mono">${esc(x.label)}</b><small class="muted">${x.pct ? esc(x.pct) + '% off' : usd(x.cents) + ' off'} · used ${esc(x.uses)}${x.max_uses ? ' of ' + esc(x.max_uses) : ''}${x.ends ? ' · ends ' + esc(new Date(x.ends).toLocaleDateString()) : ''}${x.active ? '' : ' · off'}</small></div>${x.active ? `<button class="btn subtle mini" type="button" data-off="${esc(x.id)}">Turn off</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">No coupons yet.</p>'}`, 'feature-panel')
    + panel(`<h3>Share links and pictures</h3><p class="muted">Each link shows a preview card with the picture and price. Add a tag (like <code>xpost</code>) to count clicks from one post.</p><div class="s2-two"><select id="pm-what">${me.store ? `<option value="/s/${esc(me.store.slug)}">My store</option>` : ''}${l.listings.filter(x => x.status === 'active').map(x => `<option value="/l/${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select><input id="pm-tag" maxlength="24" placeholder="tag (optional)" spellcheck="false"/></div><div class="s2-sharelink"><code id="pm-link"></code><button class="btn subtle" type="button" id="pm-copy">Copy</button><button class="btn primary" type="button" id="pm-share">Share…</button></div>
      <h4>Clicks in the last 30 days</h4>${st.clicks.length ? `<ul class="s2-clicks">${st.clicks.map(x => `<li><code>${esc(x.tag)}</code><b>${esc(x.n)}</b></li>`).join('')}</ul>` : '<p class="muted">No clicks yet.</p>'}
      <p class="muted small">Sales: set a sale price on an item (Items › Edit) or a store-wide sale (Store). Was-prices must be real prices, and sales end on their own.</p>`, 'feature-panel'));
  const link = () => shareBase() + el('pm-what').value + (/^[a-z0-9-]{1,24}$/i.test(el('pm-tag').value.trim()) ? '?c=' + el('pm-tag').value.trim().toLowerCase() : '');
  const upd = () => { if (el('pm-what').value) el('pm-link').textContent = link(); }; el('pm-what').onchange = upd; el('pm-tag').oninput = upd; upd();
  el('pm-copy').onclick = () => copyText(link()).catch(() => {});
  el('pm-share').onclick = () => { const v = el('pm-what').value; if (!v) return; const lst = l.listings.find(x => '/l/' + x.id === v); shareSheet({ title: lst ? lst.title : me.store.name, path: v, text: lst ? `${lst.title} · paid in NOID` : `${me.store.name} on Parano1d World`, listing: lst || null }); };
  el('cp-form').onsubmit = async e => { e.preventDefault(); try { const cc = el('cp-cents').value.replace(/[$\s]/g, ''); await api('coupon/save', { code: el('cp-code').value, pct: Number(el('cp-pct').value) || null, cents: cc ? Math.round(Number(cc) * 100) : null, maxUses: Number(el('cp-max').value) || null, ends: el('cp-ends').value ? new Date(el('cp-ends').value).getTime() : null }); sellPromote(b); } catch (x) { el('cp-err').textContent = x.message; } };
  document.querySelectorAll('[data-off]').forEach(x => x.onclick = async () => { await api('coupon/off', { id: x.dataset.off }).catch(() => {}); sellPromote(b); });
}
async function sellSettings(b) {
  const u = me.user;
  setHTML(b, panel(`<h3>Payout address</h3><p class="mono small">${esc(u.payout)}</p>${u.payoutPending ? `<p class="s2-warn">Changing to <span class="mono">${esc(u.payoutPending.slice(0, 12))}…</span> on ${esc(new Date(u.payoutDue).toLocaleString())}. <button class="btn subtle mini" type="button" id="se-cancel">Cancel the change</button></p><p class="muted small">If you didn’t ask for this, cancel it now and change your password.</p>` : ''}
    <form id="se-pay" class="form-stack"><input id="se-addr" placeholder="New o1… address" spellcheck="false" autocomplete="off"/><input id="se-code" inputmode="numeric" maxlength="6" placeholder="Authenticator code"/><button class="btn subtle" type="submit">Change (takes 48 hours)</button></form>`, 'feature-panel')
    + panel(`<h3>Payment</h3><p class="muted">Buyers pay in NOID, straight to your payout address above. The market takes no fee and never holds your money.</p>`, 'feature-panel')
    + (u.escrowAvailable ? panel(`<h3>Protected payment <span class="s2-new">Test</span></h3><p class="muted">Let buyers lock their NOID on the chain instead of paying you directly. You are paid when the buyer releases it, which they are asked to do once the carrier confirms delivery. If it isn\u2019t released by the deadline (about ${esc(ESCROW_DAYS)} days after the ship-by date; 7 days for digital items), you can only send it back to the buyer. Nobody can pay themselves, and Parano1d World can\u2019t move it for either of you.</p>
      <label class="s2-check"><input type="checkbox" id="se-escon"${u.escrowOffer ? ' checked' : ''}/> Offer protected payment on my physical and digital items</label>
      <label class="s2-check"><input type="checkbox" id="se-escauto"${u.escrowAuto !== false ? ' checked' : ''}/> Accept protected orders automatically</label><p class="muted small">Leave this on only if every item is in hand and ready to ship. Turn it off to confirm each protected order yourself within 24 hours before the buyer pays: a paid lockbox can\u2019t be cancelled early.</p>
      <label class="s2-check small" id="se-escackrow"${u.escrowOffer ? ' hidden' : ''}><input type="checkbox" id="se-escack"/> I understand I\u2019m paid only when the buyer releases, and that after the deadline the money can only go back to the buyer</label><button class="btn subtle" type="button" id="se-escsave">Save</button> <span class="muted small" id="se-escout" role="status"></span>`, 'feature-panel') : '')
    + panel(`<h3>Returns policy</h3><p class="muted">Applies to every item unless an item sets its own. It is copied onto each order when it is placed, so later changes don\u2019t affect past orders. Refunds come from your wallet after the carrier confirms the return arrived.</p><form id="se-ret" class="form-stack">${returnsFields('se-retv', u.returns, false)}<button class="btn subtle" type="submit">Save returns policy</button><p class="muted small" id="se-retout" role="status"></p></form>`, 'feature-panel')
    + panel(`<h3>Sales tax</h3><p class="muted">You are responsible for your own sales tax. If you collect it, it is added for buyers in your own state and shown on their receipt. Ask a tax professional what applies to you.</p><form id="se-tax" class="form-stack"><label class="s2-check"><input type="checkbox" id="se-taxon"${u.taxOn ? ' checked' : ''}/> Collect sales tax</label><div class="s2-two"><select id="se-taxst"><option value="">State</option>${US.map(s => `<option${u.taxRegion === s ? ' selected' : ''}>${s}</option>`).join('')}</select><input id="se-taxrate" inputmode="decimal" placeholder="Rate %" value="${u.taxBp ? (u.taxBp / 100).toFixed(2) : ''}"/></div>
      <label class="input-label" for="se-from">SHIPS FROM</label><select id="se-from">${COUNTRIES.map(([c, n]) => `<option value="${c}"${u.shipFrom === c ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><button class="btn subtle" type="submit">Save</button></form>`, 'feature-panel')
    + panel(`<h3>Records</h3><p class="muted">A spreadsheet of your paid orders for the year, for your taxes.</p><button class="btn subtle" type="button" id="se-csv">Download ${new Date().getFullYear()} sales (CSV)</button>`, 'feature-panel')
    + `<p class="error" id="se-err" role="alert"></p>`);
  const err = m => { el('se-err').textContent = m; };
  if (el('se-cancel')) el('se-cancel').onclick = async () => { me = await api('payout-cancel'); sellSettings(b); };
  el('se-pay').onsubmit = async e => { e.preventDefault(); const a = normalizeAddress(el('se-addr').value); if (!isPublicAddress(a)) return err('Enter a valid public o1… address.'); try { me = await api('payout', { address: a, code: el('se-code').value.trim() }); sellSettings(b); } catch (x) { err(x.message); } };
  if (el('se-escsave')) { el('se-escon').onchange = () => { el('se-escackrow').hidden = !el('se-escon').checked || u.escrowOffer; };
    el('se-escsave').onclick = async () => { try { me = await api('escrow/offer', { on: el('se-escon').checked, auto: el('se-escauto').checked, ack: !!el('se-escack')?.checked }); el('se-escout').textContent = 'Saved.'; } catch (x) { err(x.message); } }; }
  el('se-ret').onsubmit = async e => { e.preventDefault(); try { me = await api('returns/policy', { policy: returnsRead('se-retv') }); el('se-retout').textContent = 'Saved.'; } catch (x) { err(x.message); } };
  el('se-tax').onsubmit = async e => { e.preventDefault(); try { const on = el('se-taxon').checked; me = await api('profile', { displayName: u.displayName, anonymous: u.anonymous, shipFrom: el('se-from').value, taxOn: on, taxBp: on ? Math.round(Number(el('se-taxrate').value) * 100) : 0, taxRegion: el('se-taxst').value }); err('Saved.'); } catch (x) { err(x.message); } };
  el('se-csv').onclick = async () => { try { const r = await api('seller/export', { year: new Date().getFullYear() }); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv' })); a.download = `parano1d-world-sales-${r.year}.csv`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); } catch (x) { err(x.message); } };
}

function termsView() {
  setHTML(el('s2-body'), panel(`<h2>Store terms</h2><p class="muted small">Version 3 · 27 November 2026</p><div class="s2-prose">
    <h3>A peer-to-peer marketplace</h3><p>Stores and listings belong to independent sellers, and every sale is directly between the buyer and the seller. Parano1d World provides software: the pages, order messages, and checks of public blockchain and carrier data. It is not the seller, not a party to any sale, not an escrow agent, payment processor, money transmitter, broker or custodian, and it charges no fee. Parano1d World never holds money, goods, wallet keys or recovery phrases, and it cannot send, release, refund, reverse, freeze or recover any payment.</p>
    <h3>Your responsibility</h3><p>Sellers alone are responsible for their listings, items, descriptions, shipping, returns, refunds, taxes and following the laws that apply to them. Buyers are responsible for checking a seller, the item and the payment before paying. Ratings, delivery status and payment checks are information to help you decide; they are not a guarantee by Parano1d World of any seller, buyer, item or outcome.</p>
    <h3>Accounts</h3><p>You must be 18 or older. One account per person or business; several accounts used to get around the limits below are removed. Keep your password and recovery codes safe: they are the only way back into your account.</p>
    <h3>Payments</h3><p>Prices are in US dollars and paid in NOID at the live rate, held for 10 minutes. NOID is the only currency the market accepts. An order is paid when our node sees the exact amount in a block. Payments on a blockchain are final: refunds are made by the seller as a new payment.</p>
    <h3>Sellers must</h3><ul><li>Own what they sell and have the right to sell it, including the pictures and artwork.</li><li>Describe items honestly, show real “was” prices, and run real sales and countdowns.</li><li>Ship what was paid for, with tracking where possible, or refund.</li><li>Collect and pay any sales tax and income tax that applies to them.</li><li>Never post fake reviews or pay for reviews.</li></ul>
    <h3>Protected payment (test)</h3><p>Where a seller offers it, a buyer can pay NOID into an on-chain lockbox created for that order instead of paying the seller directly. Its rules are fixed in the chain when the order is placed and nobody can change them: until the deadline shown on the order only the buyer can move the money, and only to the seller; from the deadline on only the seller can move it, and only back to the buyer. Neither side can ever pay themselves. Parano1d World holds no key to any lockbox and cannot move the money for either side, settle a disagreement with it, or get it back if a wallet is lost. If neither side acts, the money stays locked. A release or refund can’t be undone. A seller can choose to confirm each protected order within 24 hours before the buyer pays; otherwise the seller accepts it automatically and must have the item in hand. Buyers are asked to release once the carrier confirms delivery, with reminders on the site (there is no email or text); a buyer who has received an order and neither releases nor reports a problem within 7 days can’t place new protected orders, and a seller who neither delivers nor refunds after the deadline is paused. Protected payment is a test feature and isn’t available on the live site.</p>
    <h3>Shipping and delivery</h3><p>Packages ship with their own tracking number. Where carrier tracking is connected, delivery is confirmed by the carrier, not by the seller. After delivery the buyer has 2 days to say everything is OK or to report an issue; after that the order is complete.</p>
    <h3>Returns and exchanges</h3><p>Each seller sets a returns policy for their store, and may set a different one per item: no returns, or returns within 7, 14 or 30 days of delivery, with or without exchanges, and who pays return shipping. The policy shown when you order is the one that applies to that order. Returns are sent with tracking; the seller refunds from their own wallet, or ships the replacement, once the return arrives. An item that never arrives or isn\u2019t as described can always be reported, whatever the returns policy.</p>
    
    <h3>Limits</h3><p>New physical items: at most 195 sales or $4,900 per seller in any 12 months. Used items, digital goods and NFTs are not limited.</p>
    <h3>Not allowed</h3><p>Weapons and parts, ammunition, explosives; drugs, drug paraphernalia, prescription medicine; alcohol and tobacco; counterfeits and replicas; stolen goods; adult content; recalled, hazardous or illegal items; live animals; human remains; personal data; financial products, securities, or tokens or NFTs sold as investments promising returns; gift cards of other brands; services that break the law; hate or violence.</p>
    <h3>Reports and takedowns</h3><p>Anyone can report a listing or store. Items that break these terms are removed, and sellers can be suspended. Copyright owners can send a takedown notice through the Support page.</p>
    <h3>Reviews and ratings</h3><p>Only the buyer of a paid order can review it, once per order. Star ratings are averages of those reviews; a review from a protected payment is marked. Sellers can reply but can’t edit or remove reviews. Reviews must be honest and about the order; reviews that are paid for, swapped, or written by the seller are removed and the account suspended.</p>
    <h3>Disputes and liability</h3><p>Disagreements are between the buyer and the seller: use the order messages, the problem report and the returns process. Parano1d World may pause or remove sellers, listings and accounts that break these terms, but it does not decide who is owed money and cannot move it. The service is provided as is, without warranties. To the fullest extent the law allows, Parano1d World is not liable for any loss arising from a sale, an item, a shipment, a payment, a lockbox, a wallet, a blockchain, a carrier or another user, and its total liability is limited to the fees you paid it, which are none. Nothing here limits rights that the law says can’t be limited.</p>
    <h3>Receipts</h3><p>Each paid order has a receipt showing the amounts and the blockchain transactions for the payment and any release or refund. It records what our node and the carrier reported; it is not a tax invoice from Parano1d World, which is not the seller.</p>
    <h3>Privacy</h3><p>Shipping addresses are encrypted, shown only to the seller of that order, and deleted 90 days after delivery. Link clicks are counted as totals only.</p></div>`, 'feature-panel'));
}
