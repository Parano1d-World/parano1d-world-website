import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { officialBadge } from '../core/official.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { amountEntry } from '../core/amount-entry.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, panel, esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP, MARKET_SIGNING } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { parseNoidAmount, formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { cachedHoldings, refreshHoldings, collectionsOf, listedOf } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { art, nameSpan, paint, shortId, fmtUnits } from './asset-views.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { groupsNow } from './nft-collections.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const MARKET_ACTIONS = Object.freeze(['buy_nft', 'list_nft', 'cancel_listing']);
const DAY_BLOCKS = 2880;
export const DURATIONS = Object.freeze([['1 day', DAY_BLOCKS], ['7 days', 7 * DAY_BLOCKS], ['30 days', 30 * DAY_BLOCKS], ['No end', null]]);
const MAX_HEIGHT = 2 ** 53 - 1;
const noid = m => fmtUnits(m) + ' NOID';
export function marketRequest(action, { collectionId, serial, askMicro, expiryHeight }) {
  if (!/^[a-f0-9]{64}$/.test(collectionId || '') || !/^\d{1,30}$/.test(String(serial))) throw new Error('Unknown NFT.');
  if (action === 'buy_nft') { if (!/^\d{1,30}$/.test(String(askMicro)) || BigInt(askMicro) <= 0n) throw new Error('No price.'); return { action, collection_id: collectionId, serial: String(serial), maximum_ask_micronoid: String(askMicro) }; }
  if (action === 'list_nft') { if (!/^\d{1,30}$/.test(String(askMicro)) || BigInt(askMicro) < 1000n) throw new Error('Set a price of at least 0.001 NOID.');
    return { action, collection_id: collectionId, serial: String(serial), ask_micronoid: String(askMicro), expiry_height: expiryHeight == null ? MAX_HEIGHT : Number(expiryHeight) }; }
  if (action === 'cancel_listing') return { action, collection_id: collectionId, serial: String(serial) };
  throw new Error('Unknown action.');
}
export function sortListings(list, by) {
  const k = { price: (a, b) => cmp(a.askMicro, b.askMicro), 'price-desc': (a, b) => cmp(b.askMicro, a.askMicro), serial: (a, b) => cmp(a.serial, b.serial), ending: (a, b) => cmp(a.expiryHeight || '0', b.expiryHeight || '0') }[by] || ((a, b) => cmp(a.askMicro, b.askMicro));
  return [...list].sort(k);
}
const cmp = (a, b) => { try { const d = BigInt(a) - BigInt(b); return d < 0n ? -1 : d > 0n ? 1 : 0; } catch { return 0; } };

let providerP = null;
function extension() {
  if (IS_DESKTOP_APP || typeof window === 'undefined') return Promise.resolve(null);
  return providerP ||= new Promise(res => { let got = null;
    const on = e => { const d = e.detail; if (d?.info?.rdns === 'com.parano1dworld.wallet' && typeof d.provider?.request === 'function') got = d.provider; };
    window.addEventListener('parano1d:announceProvider', on); window.dispatchEvent(new Event('parano1d:requestProvider'));
    setTimeout(() => { window.removeEventListener('parano1d:announceProvider', on); res(got); }, 400); });
}

let state = { tab: 'browse', sort: 'price', q: '', group: 'trend' }, seq = 0;
const NGROUPS = [['trend', 'Name A–Z'], ['floor', 'Lowest floor'], ['new', 'Date created'], ['official', 'Official']];
export const market = {
  title: 'NFT marketplace',
  render: () => `${heading('NFTS / MARKETPLACE', 'Buy and sell Parano1d NFTs.', 'Wallet to wallet on the Parano1d chain. Your NFT stays in your wallet while it is listed; the buyer pays you directly. Parano1d World never holds NFTs or NOID.')}
    <div class="sh-bar mk2-tabs" role="tablist"><a class="btn ${'browse'}" href="#Market" role="tab" id="mk2-t-browse">Browse</a><a class="btn" href="#Market/mine" role="tab" id="mk2-t-mine">My NFTs</a><a class="btn subtle" href="#Collections">All collections</a></div>
    <div id="mk2-body">${panel('<p class="muted">Loading the marketplace…</p>', 'feature-panel')}</div>
    <p class="fine-label mk2-fine">Prices and listings are read from our node and root-checked. Every purchase or listing is checked by your wallet before you sign. NFTs can lose value; only buy what you're happy to own.</p>`,
  async attach(ctx) {
    const my = ++seq, [a, b] = ctx.params || [];
    const tab = a === 'mine' ? 'mine' : a === 'c' && /^[a-f0-9]{64}$/.test(b || '') ? 'coll' : 'browse';
    for (const [id, on] of [['mk2-t-browse', tab !== 'mine'], ['mk2-t-mine', tab === 'mine']]) { const n = el(id); if (n) { n.className = 'btn ' + (on ? 'primary' : 'subtle'); n.setAttribute('aria-selected', String(on)); } }
    try { if (tab === 'mine') await mine(my); else if (tab === 'coll') await collection(my, b); else await browse(my); }
    catch (e) { if (my === seq && el('mk2-body')) setHTML(el('mk2-body'), panel(`<p class="muted">The marketplace can't load right now: <span translate="no">${esc(e.message)}</span></p>`, 'feature-panel')); }
  },
};

async function browse(my) {
  const r = await groupsNow(); if (my !== seq || !el('mk2-body')) return;
  const ql = state.q.toLowerCase();
  const floorCmp = (x, y) => cmp(x.floorMicro ?? '1' + '0'.repeat(30), y.floorMicro ?? '1' + '0'.repeat(30));
  const SORT = { trend: (x, y) => String(x.name || '').localeCompare(String(y.name || ''), 'en', { sensitivity: 'base' }) || String(x.id).localeCompare(String(y.id)), new: (x, y) => y.created - x.created, floor: (x, y) => (y.listed > 0) - (x.listed > 0) || floorCmp(x, y), official: (x, y) => y.listed - x.listed };
  const list = r.groups.filter(g => (state.group !== 'official' || g.official) && (!ql || (g.name || '').toLowerCase().includes(ql) || g.creator.startsWith(ql) || g.id.startsWith(ql))).sort(SORT[state.group] || SORT.trend);
  const live = r.groups.reduce((s, g) => s + g.listed, 0);
  setHTML(el('mk2-body'), `<div class="xp-stats xp-stats-4"><article class="xp-stat"><span>LIVE LISTINGS</span><strong>${live.toLocaleString()}</strong><small>Right now</small></article>
    <article class="xp-stat"><span>COLLECTIONS</span><strong>${r.groups.length.toLocaleString()}</strong><small>On the chain</small></article>
    <article class="xp-stat"><span>WITH ITEMS FOR SALE</span><strong>${r.groups.filter(g => g.listed > 0).length}</strong><small>Collections</small></article>
    <article class="xp-stat"><span>FEES</span><strong>0</strong><small>Parano1d World takes nothing</small></article></div>
    <section class="xp-panel"><div class="xp-filters"><label class="visually-hidden" for="mk2-q">Search collections</label><input id="mk2-q" value="${esc(state.q)}" placeholder="Search a collection, creator or ID" autocomplete="off" spellcheck="false"/></div>
    <div class="pw9-tkg mk2-groups" role="tablist" aria-label="Collection groups">${NGROUPS.map(([k, t]) => `<button type="button" role="tab" data-ng="${k}" class="${state.group === k ? 'on' : ''}" aria-selected="${state.group === k}">${t}</button>`).join('')}</div>
    ${list.length ? `<ul class="nft-grid">${list.map(g => `<li><a class="nft-card" href="#Market/c/${esc(g.id)}">${art(g.metadataHash, (g.name || g.id).slice(0, 2).toUpperCase(), { catalogue: true })}
      <div class="nft-meta"><b class="nft-name">${esc(g.name || 'Collection ' + shortId(g.id))}${g.official ? officialBadge() : ''}</b><span>${g.listed ? `${g.listed} for sale` : 'Nothing for sale'}</span><span class="nft-floor">${g.floorMicro === null ? 'No floor' : 'From ' + noid(g.floorMicro)}</span></div></a></li>`).join('')}</ul>`
      : '<p class="muted">No collections match.</p>'}</section>`);
  document.querySelectorAll('[data-ng]').forEach(b => b.onclick = () => { state.group = b.dataset.ng; browse(my); });
  const q = el('mk2-q'); if (q) q.oninput = e => { state.q = e.target.value.trim().slice(0, 64); const pos = e.target.selectionStart; browse(my).then(() => { const n = el('mk2-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
  paint(el('mk2-body'), () => my === seq);
}

async function myWallets() { try { return (await V.wallets()).map(w => ({ id: w.id, name: w.nickname, address: w.addresses[0].address })); } catch { return []; } }

async function collection(my, id) {
  const r = await groupsNow(); const g = r.groups.find(x => x.members.some(m => m.collectionId === id)); if (!g) throw new Error('That collection has no items yet.');
  const parts = await Promise.all(g.members.map(m => apiGet('/api/explorer/collection?id=' + m.collectionId).catch(() => null)));
  if (my !== seq || !el('mk2-body')) return;
  const listings = sortListings(parts.flatMap(p => p?.collection?.listings || p?.listings || []).filter(x => /^\d{1,30}$/.test(String(x.askMicro))), state.sort);
  const mineSet = new Set((await myWallets()).map(w => w.address));
  setHTML(el('mk2-body'), `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Market">Marketplace</a> › <span>${esc(g.name || 'Collection ' + shortId(g.id))}</span></nav>
    <section class="xp-panel nft-detail"><div class="nft-detail-head">${art(g.metadataHash, (g.name || g.id).slice(0, 2).toUpperCase(), { catalogue: true })}<div><h2>${esc(g.name || 'Collection ' + shortId(g.id))}${g.official ? officialBadge() : ''}</h2>
      <div class="xp-stats nft-detail-stats"><article class="xp-stat"><span>FLOOR</span><strong>${g.floorMicro === null ? '—' : fmtUnits(g.floorMicro)}</strong><small>NOID</small></article><article class="xp-stat"><span>FOR SALE</span><strong>${listings.length}</strong><small>of ${g.issued.toLocaleString()} items</small></article></div></div></div></section>
    <section class="xp-panel"><div class="xp-panel-head"><h2>For sale</h2><div class="xp-seg" role="group" aria-label="Sort">${[['price', 'Lowest price'], ['price-desc', 'Highest price'], ['serial', 'Number'], ['ending', 'Ending soon']].map(([k, t]) => `<button class="xp-segbtn${state.sort === k ? ' on' : ''}" data-sort="${k}" aria-pressed="${state.sort === k}">${t}</button>`).join('')}</div></div>
    ${listings.length ? `<ul class="mk2-grid">${listings.map((x, i) => `<li class="mk2-card">${art(x.metadataHash || g.metadataHash, '#' + String(x.serial).slice(-3), { catalogue: true })}
      <div class="mk2-meta"><b>#${esc(x.serial)}</b><span class="mk2-price">${esc(noid(x.askMicro))}</span><small class="muted">Seller ${esc(x.seller.slice(0, 8))}…${esc(x.seller.slice(-4))}${x.expiryHeight && x.expiryHeight !== '0' && Number(x.expiryHeight) < MAX_HEIGHT ? ` · ends at block ${esc(x.expiryHeight)}` : ''}</small></div>
      ${mineSet.has(x.seller) ? '<span class="mk2-own">Your listing</span>' : `<button class="btn primary mk2-buy" type="button" data-i="${i}">Buy</button>`}</li>`).join('')}</ul>` : '<p class="muted">Nothing from this collection is for sale right now.</p>'}</section>`);
  el('mk2-body').querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { state.sort = b.dataset.sort; collection(my, id); });
  el('mk2-body').querySelectorAll('[data-i]').forEach(b => b.onclick = () => buy(listings[Number(b.dataset.i)], g));
  paint(el('mk2-body'), () => my === seq);
}

async function pickWallet(title, need) {
  const ws = await myWallets(); if (!ws.length) { modal(`<h2>Add a wallet first</h2><p class="muted">Create or restore a wallet on this device to ${esc(need)}.</p><div class="txs-actions"><a class="btn primary" href="#Wallet">Go to Wallet</a></div>`, { label: title }); return null; }
  if (ws.length === 1) return ws[0];
  return new Promise(res => { modal(`<h2><span translate="no">${esc(title)}</span></h2><p class="muted">Which wallet?</p><div class="mk2-wallets">${ws.map((w, i) => `<button class="btn subtle" type="button" data-w="${i}"><span translate="no">${esc(w.name)}</span> · ${esc(w.address.slice(0, 8))}…${esc(w.address.slice(-4))}</button>`).join('')}</div>`, { label: title, onClose: () => res(null) });
    document.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const w = ws[Number(b.dataset.w)]; closeModal(); res(w); }); });
}

function buy(x, g) { return act('buy_nft', { collectionId: x.collectionId, serial: x.serial, askMicro: x.askMicro, seller: x.seller, name: g.name || 'Collection ' + shortId(g.id) }); }

async function act(action, d) {
  const verb = { buy_nft: 'buy this NFT', list_nft: 'list this NFT', cancel_listing: 'cancel this listing' }[action];
  const w = d.wallet || await pickWallet({ buy_nft: 'Buy NFT', list_nft: 'List for sale', cancel_listing: 'Cancel listing' }[action], verb); if (!w) return;
  if (action === 'buy_nft' && w.address === d.seller) { modal('<h2>That is your own listing</h2><p class="muted">Cancel it under My NFTs instead.</p>', { label: 'Buy NFT' }); return; }
  let request; try { request = marketRequest(action, d); } catch (e) { modal(`<h2>Can't continue</h2><p class="muted"><span translate="no">${esc(e.message)}</span></p>`, { label: 'Marketplace' }); return; }
  const ext = await extension();
  if (ext) {
    try { await ext.request({ method: 'connect' }); const r = await ext.request({ method: 'nativeRequest', params: { request } });
      modal(`<div class="txs"><div class="txs-done"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="m15 27 7 7 15-16"/></svg></div><h2>Sent to the network</h2><p class="muted mono">${esc(String(r?.txid || r || '').slice(0, 64))}</p></div>`, { label: 'Marketplace' });
    } catch (e) { modal(`<h2>Not sent</h2><p class="muted">${esc(e?.message || 'The wallet did not approve it.')} Nothing was signed.</p>`, { label: 'Marketplace' }); }
    return;
  }
  if (!IS_DESKTOP_APP && !MARKET_SIGNING) { modal('<h2>Use the extension or the Desktop Wallet</h2><p class="muted">Approving NFT trades on this page is switched off. Install the Parano1d World extension or the Desktop Wallet to buy and list.</p>', { label: 'Marketplace' }); return; }
  const { planNative, authorizeAndSubmit } = await import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  const { reviewPayment, reviewDigest, approvalOk } = await import('./payment-review.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  modal('<div class="txs"><h2>Checking the exact terms…</h2><p class="muted">Our node prepares the transaction; your wallet checks it before anything is shown for signing.</p></div>', { label: 'Marketplace' });
  let plan; try { plan = await planNative(w.address, request, { market: true }); } catch (e) { closeModal(); modal(`<h2>Can't ${esc(verb)}</h2><p class="muted"><span translate="no">${esc(e.message)}</span></p>`, { label: 'Marketplace' }); return; }
  closeModal();
  const fee = formatMicro(plan.fee) + ' NOID';
  const view = action === 'buy_nft' ? { title: 'Buy NFT', to: d.seller, amount: fmtUnits(d.askMicro), unit: 'NOID', total: fmtUnits((BigInt(d.askMicro) + BigInt(plan.fee)).toString()) + ' NOID', extra: [['NFT', `${d.name} #${d.serial}`], ['Paid to', 'the seller, through the chain’s listing contract']], action: 'Sign & buy' }
    : action === 'list_nft' ? { title: 'List NFT for sale', to: w.address, amount: fmtUnits(d.askMicro), unit: 'NOID asking price', total: fee + ' network fee', extra: [['NFT', `${d.name} #${d.serial}`], ['Ends', d.durationLabel || 'No end'], ['Stays in', 'your wallet until someone buys it']], action: 'Sign & list' }
      : { title: 'Cancel listing', to: w.address, amount: `#${d.serial}`, unit: 'NFT', total: fee + ' network fee', extra: [['NFT', `${d.name} #${d.serial}`]], action: 'Sign & cancel' };
  const ok = await reviewPayment({ ...view, fee, extra: [...view.extra, ['From', `${w.name} · ${w.address.slice(0, 6)}…${w.address.slice(-4)}`]] });
  if (!approvalOk(ok, { to: view.to, amount: view.amount, digest: await reviewDigest({ to: view.to, amount: view.amount, unit: view.unit, fee, total: view.total }) })) return;
  const r = await authorizeAndSubmit({ walletId: w.id, owner: w.address, to: view.to, units: action === 'buy_nft' ? d.askMicro : '0', noidOut: action === 'buy_nft' ? d.askMicro : 0, plan, kind: 'nft', label: `${view.title} · ${d.name} #${d.serial}` });
  if (r?.ok) setTimeout(() => { refreshHoldings(w.address).catch(() => {}); }, 4000);
}

async function mine(my) {
  const ws = await myWallets(); if (my !== seq || !el('mk2-body')) return;
  if (!ws.length) { setHTML(el('mk2-body'), panel('<h2>No wallet on this device</h2><p class="muted">Create or restore a wallet to list your NFTs.</p><a class="btn primary" href="#Wallet">Go to Wallet</a>', 'feature-panel')); return; }
  const views = await Promise.all(ws.map(async w => { let v = cachedHoldings(w.address); try { v = await refreshHoldings(w.address); } catch {} return { w, v }; }));
  if (my !== seq || !el('mk2-body')) return;
  const status = await apiGet('/api/explorer/status').catch(() => null), height = Number(status?.chain?.height || status?.height || 0);
  const rows = views.map(({ w, v }) => {
    const owned = collectionsOf(v).flatMap(c => c.items.map(x => ({ ...x, cname: c.metadataHash }))).filter(x => !x.reserved), listed = listedOf(v);
    return `<section class="xp-panel"><div class="xp-panel-head"><h2><span translate="no">${esc(w.name)}</span></h2><span class="muted mono">${esc(w.address.slice(0, 8))}…${esc(w.address.slice(-4))}</span></div>
      ${listed.length ? `<div class="card-label">LISTED FOR SALE</div><ul class="mk2-grid">${listed.map((x, i) => `<li class="mk2-card">${art(x.metadataHash, '#' + String(x.serial).slice(-3))}<div class="mk2-meta"><b>#${esc(x.serial)}</b><span class="mk2-price">${esc(noid(x.askMicro))}</span>${nameSpan(x.collectionMetadataHash, 'Collection ' + shortId(x.collectionId), 'muted small')}</div>
        <button class="btn subtle" type="button" data-cancel="${esc(w.address)}|${i}">Cancel listing</button></li>`).join('')}</ul>` : ''}
      <div class="card-label">IN YOUR WALLET</div>${owned.length ? `<ul class="mk2-grid">${owned.map((x, i) => `<li class="mk2-card">${art(x.metadataHash, '#' + String(x.serial).slice(-3))}<div class="mk2-meta"><b>#${esc(x.serial)}</b>${nameSpan(x.collectionMetadataHash || x.cname, 'Collection ' + shortId(x.collectionId), 'muted small')}${x.floorMicro ? `<small class="muted">Floor ${esc(noid(x.floorMicro))}</small>` : ''}</div>
        <button class="btn primary" type="button" data-list="${esc(w.address)}|${i}">List for sale</button></li>`).join('')}</ul>` : '<p class="muted">No NFTs in this wallet.</p>'}</section>`; }).join('');
  setHTML(el('mk2-body'), rows);
  const find = s => { const [a, i] = s.split('|'); const e = views.find(x => x.w.address === a); return { w: e.w, v: e.v, i: Number(i) }; };
  el('mk2-body').querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => { const { w, v, i } = find(b.dataset.cancel), x = listedOf(v)[i]; act('cancel_listing', { wallet: w, collectionId: x.collectionId, serial: x.serial, name: 'Collection ' + shortId(x.collectionId) }); });
  el('mk2-body').querySelectorAll('[data-list]').forEach(b => b.onclick = () => { const { w, v, i } = find(b.dataset.list); const x = collectionsOf(v).flatMap(c => c.items).filter(y => !y.reserved)[i]; listForm(w, x, height); });
  paint(el('mk2-body'), () => my === seq);
}

function listForm(w, x, height) {
  modal(`<div class="eyebrow">LIST FOR SALE</div><h2>NFT #${esc(x.serial)}</h2><form id="mk2-lf" class="form-stack" novalidate>
    ${amountEntry({ id: 'mk2-price', label: 'Asking price', placeholder: '10' })}${x.floorMicro ? `<p class="muted small">Collection floor: ${esc(noid(x.floorMicro))}</p>` : ''}
    <label class="input-label" for="mk2-dur">LISTING ENDS</label><select id="mk2-dur">${DURATIONS.map(([t], i) => `<option value="${i}"${i === 2 ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <p class="muted small">Your NFT stays in your wallet while it is listed. Whoever buys it pays you directly, and it moves to them in the same transaction. You can cancel any time before that.</p>
    <p class="error" id="mk2-lerr" role="alert"></p><button class="btn primary" type="submit">Review</button></form>`, { label: 'List for sale' });
  { const sub = el('mk2-price-sub'); el('mk2-price').oninput = async () => { const v = Number(el('mk2-price').value.replace(/,/g, '')); const P = await import('../core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); const p = P.lastPrice() || await P.getPrice().catch(() => null); if (el('mk2-price-sub')) sub.textContent = p && v > 0 ? `≈ $${(v * Number(p.usd)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''; }; }
  el('mk2-lf').onsubmit = e => {
    e.preventDefault(); let ask; try { ask = String(parseNoidAmount(el('mk2-price').value)); } catch (z) { el('mk2-lerr').textContent = z.message; return; }
    const [label, blocks] = DURATIONS[Number(el('mk2-dur').value)] || DURATIONS[3];
    if (blocks && !(height > 0)) { el('mk2-lerr').textContent = 'The current block height is not known right now; choose "No end" or try again in a minute.'; return; }
    closeModal(); act('list_nft', { wallet: w, collectionId: x.collectionId, serial: x.serial, askMicro: ask, expiryHeight: blocks ? height + blocks : null, durationLabel: label, name: 'Collection ' + shortId(x.collectionId) });
  };
}
