import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { cachedHoldings, refreshHoldings, collectionsOf, listedOf, inventoryLine, artworkOn } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { hasConsent, requestConsent } from './consent.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { art, nameSpan, gridChoice, nftList, paint, shortId, fmtFloor, forSaleSection, fmtUnits } from './asset-views.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const KEY = 'parano1d_gallery_layout_v1';
const prefs = () => { let p = {}; try { p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {  } return { grid: p.grid !== false, columns: [2, 3, 4, 5, 6].includes(p.columns) ? p.columns : 4 }; };
const savePrefs = p => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {  } };
let search = '', seq = 0;

function header(ctx, v, sel, coll) {
  const p = prefs();
  return `<div class="ga-head"><div>${sel ? `<a class="ga-back" href="#NFTs">‹ Collections</a>` : '<h2>Your collections</h2>'}<p class="fine-label" id="ga-inv">${esc(inventoryLine(v))}</p></div>
   <div class="ga-tools">${gridChoice(p, 'gav')}
   <button class="mini rf" id="ga-refresh"><span class="rf-ic" aria-hidden="true">↻</span> Refresh</button><a class="mini ga-all" href="#Collections">All collections ↗</a></div></div>
  <div class="ga-search"><span aria-hidden="true">⌕</span><label class="visually-hidden" for="ga-q">${sel ? 'NFT number' : 'Collection name or ID'}</label><input id="ga-q" value="${esc(search)}" placeholder="${sel ? 'NFT number' : 'Collection name or ID'}" autocomplete="off" spellcheck="false"/>${search ? '<button class="ga-icon" id="ga-clear" aria-label="Clear search">✕</button>' : ''}</div>
  ${sel && coll ? `<p class="muted ga-collid">Collection ID <span class="mono">${esc(shortId(coll.id))}</span>${fmtFloor(coll.floorMicro) ? ` · Floor <b class="ga-floorv">${esc(fmtFloor(coll.floorMicro))}</b>` : ' · No live listing (no floor)'}</p>` : ''}
  <p class="error" id="ga-err" role="alert"></p>`;
}
function collectionsHtml(v) {
  const p = prefs(), q = search.toLowerCase();
  const list = collectionsOf(v).filter(c => !q || c.id.startsWith(q) || (document.querySelector(`[data-name="${c.metadataHash}"]`)?.textContent || '').toLowerCase().includes(q));
  if (!list.length) return empty(v);
  return `<ul class="ga-colls ${p.grid ? `grid cols-${Math.min(p.columns, 4)}` : 'list'}">${list.map(c => `<li><a class="ga-ccard" href="#NFTs/${esc(c.id)}">
    <div class="ga-cover">${art(c.items[0]?.metadataHash || c.metadataHash, '✦')}</div><div class="ga-ctext">${nameSpan(c.metadataHash, 'Collection ' + shortId(c.id), 'ga-name')}
    <small>${c.items.length} owned</small>${fmtFloor(c.floorMicro) ? `<small class="ga-floorline">Floor <b>${esc(fmtFloor(c.floorMicro))}</b></small>` : '<small class="muted">No live listing</small>'}<small class="mono muted">${esc(shortId(c.id))}</small></div></a></li>`).join('')}</ul>${q ? '' : forSaleSection(listedOf(v), x => `#NFTs/${x.collectionId}/${x.serial}`)}`;
}
function itemsHtml(v, coll) {
  const items = coll.items.filter(x => !search || String(x.serial).includes(search));
  if (!items.length) return empty(v, true);
  return nftList(items, prefs(), x => `#NFTs/${x.collectionId}/${x.serial}`);
}
function empty(v, inColl = false) {
  return `<div class="ga-empty"><b>${!v ? 'Your NFTs have not loaded yet.' : search ? 'No matching NFTs.' : inColl ? 'You no longer hold NFTs in this collection.' : 'No NFTs at this address.'}</b>
   <p class="muted">${v ? 'NFTs you receive appear after our node verifies their ownership.' : 'Loading sends only your public address to our node.'}</p>
   <div class="row-actions"><button class="btn primary" id="ga-load">${v ? 'Refresh inventory' : 'Load my NFTs'}</button>${search || inColl ? '<a class="btn" href="#NFTs">Show all collections</a>' : ''}</div></div>`;
}
async function detailHtml(ctx, v, x) {
  const own = (await V.wallets().catch(() => [])).some(w => w.addresses?.[0]?.address === ctx.state.address);
  const fl = fmtFloor(x.floorMicro);
  return `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#NFTs">NFT gallery</a> › <a href="#NFTs/${esc(x.collectionId)}">${nameSpan(x.metadataHash, 'Collection ' + shortId(x.collectionId))}</a> › <span>NFT #${esc(x.serial)}</span></nav>
  <section class="ga-detail"><div class="ga-bigart"><button class="ga-artbtn" id="ga-full" aria-label="View artwork full screen">${art(x.metadataHash, '#' + String(x.serial).slice(-3), { big: true })}</button>
    ${artworkOn() ? '<button class="link" id="ga-full2">⤢ View full screen</button>' : ''}</div>
   <div class="ga-info"><h1>NFT #${esc(x.serial)}</h1><p class="muted">${nameSpan(x.metadataHash, 'Collection ' + shortId(x.collectionId))} · Serial #${esc(x.serial)}</p>
    ${x.reserved ? '<p class="ga-lock">🔒 Locked · used by a pending transfer. It unlocks when that transfer settles or fails.</p>' : ''}
    ${x.listed ? `<div class="ga-floorcard ga-listed"><span>LISTED FOR SALE</span><b>${esc(fmtUnits(x.askMicro))} NOID</b><small>Your ask on Noidium. While listed, it can't be sent from here.</small></div>` : ''}
    <div class="ga-floorcard"><span>COLLECTION FLOOR</span><b>${fl ? esc(fl) : '—'}</b><small>${fl ? 'Lowest live listing, verified by our node' : 'No live listing in this collection'}</small></div>
    ${own && !x.reserved && !x.listed ? `<button class="btn primary ga-send" id="ga-send">↗ Send this NFT</button>` : own ? '' : '<p class="fine-label">Watch-only address: sending needs this wallet on this device.</p>'}
    <dl class="ga-kv"><dt>Collection ID</dt><dd class="mono" title="${esc(x.collectionId)}">${esc(x.collectionId)}</dd><dt>Owner</dt><dd class="mono">${esc(ctx.state.address)}</dd>${x.metadataHash ? `<dt>Metadata hash</dt><dd class="mono">${esc(x.metadataHash)}</dd>` : ''}${x.root ? `<dt>Record root</dt><dd class="mono">${esc(x.root)}</dd>` : ''}</dl>
    <p class="fine-label">${esc(inventoryLine(v))}</p></div></section>`;
}
function fullScreen(root) {
  const img = root.querySelector('.ga-bigart img'); if (!img) return;
  modal(`<div class="ga-full"><img alt="NFT artwork, full size" src="${esc(img.src)}"/><div class="row-actions"><a class="btn" href="${esc(img.src)}" download="parano1d-nft.png">Save image</a><button type="button" class="btn" id="ga-pfp">Save as profile picture</button></div><p class="fine-label" id="ga-pfp-note">A 400 × 400 square from the middle of the art, ready for X's round crop. Made on this device; nothing is uploaded.</p></div>`, { label: 'NFT artwork' });
  const b = document.getElementById('ga-pfp'); if (b) b.onclick = () => profilePicture(img).catch(() => { const n = document.getElementById('ga-pfp-note'); if (n) n.textContent = 'This artwork could not be turned into a picture here. Use Save image instead.'; });
}
export function squareCrop(w, h) { const side = Math.min(w, h); return { sx: Math.floor((w - side) / 2), sy: Math.floor((h - side) / 2), side }; }
async function profilePicture(img) {
  if (!img.complete || !img.naturalWidth) await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
  const { sx, sy, side } = squareCrop(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 400;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, sx, sy, side, side, 0, 0, 400, 400);
  const blob = await new Promise(res => c.toBlob(res, 'image/png')); if (!blob) throw new Error('no picture');
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = 'parano1d-nft-profile-400.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}

async function draw(ctx) {
  const my = ++seq, body = el('ga-body'); if (!body) return;
  const [cid, serial] = ctx.params || [], addr = ctx.state.address;
  if (!addr) { setHTML(body, `<div class="ga-empty"><b>Choose a wallet or public address first.</b><div class="row-actions"><a class="btn primary" href="#Wallet">Open wallet</a></div></div>`); return; }
  const v = cachedHoldings(addr), colls = collectionsOf(v), coll = cid ? colls.find(c => c.id === cid) : null;
  if (cid && serial) {
    const x = coll?.items.find(i => String(i.serial) === serial);
    if (!x) setHTML(body, `${header(ctx, v, true, coll)}${empty(v, true)}`);
    else setHTML(body, await detailHtml(ctx, v, x));
    if (my !== seq) return;
    el('ga-full') && (el('ga-full').onclick = () => fullScreen(body)); el('ga-full2') && (el('ga-full2').onclick = () => fullScreen(body));
    el('ga-send') && (el('ga-send').onclick = async () => { const w = (await V.wallets()).find(z => z.addresses?.[0]?.address === addr); if (!w) return; const { assetSendSheet } = await import('./assets.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); assetSendSheet(ctx, w, { sendNft: x.collectionId, serial: String(x.serial) }); });
  } else {
    setHTML(body, header(ctx, v, Boolean(cid), coll) + `<div id="ga-list">${cid ? (coll ? itemsHtml(v, coll) : empty(v, true)) : collectionsHtml(v)}</div>`);
    bindTools(ctx, body);
  }
  paint(body, () => my === seq);
}
function bindTools(ctx, body) {
  const p = prefs(), set = ch => { savePrefs({ ...p, ...ch }); draw(ctx); };
  el('gav-grid').onclick = () => set({ grid: true }); el('gav-list').onclick = () => set({ grid: false });
  el('gav-cols').onchange = e => set({ columns: Number(e.target.value) });
  el('ga-refresh').onclick = () => load(ctx, true);
  el('ga-load') && (el('ga-load').onclick = () => load(ctx, true));
  el('ga-clear') && (el('ga-clear').onclick = () => { search = ''; draw(ctx); });
  const q = el('ga-q'); q.oninput = () => { search = q.value.trim().slice(0, 64); const pos = q.selectionStart; draw(ctx).then(() => { const n = el('ga-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); };
}
async function load(ctx, ask = false) {
  const addr = ctx.state.address; if (!addr) return draw(ctx);
  if (!hasConsent()) { if (!ask || !(await requestConsent())) return; }
  const b = el('ga-refresh'); if (b) { b.classList.add('spinning'); b.setAttribute('aria-busy', 'true'); }
  try { await refreshHoldings(addr); if (ctx.current() === 'NFTs' && ctx.state.address === addr) await draw(ctx); }
  catch (e) { const er = el('ga-err'); if (er) er.textContent = 'Could not refresh: ' + e.message + (cachedHoldings(addr) ? ' Showing the last saved inventory.' : ''); }
  finally { const n = el('ga-refresh'); if (n) { n.classList.remove('spinning'); n.removeAttribute('aria-busy'); } }
}

export default {
  title: 'NFT gallery',
  render: () => `<div class="ga-page"><header class="ga-hero"><div class="eyebrow">WALLET · NFT GALLERY</div><h1>NFT gallery</h1><p class="muted">The NFTs this wallet holds, verified by our node. Browsing every collection is on <a href="#Collections">All NFT collections</a>.</p></header><div id="ga-body"><p class="muted">Loading your NFTs…</p></div></div>`,
  async attach(ctx) { await draw(ctx); if (hasConsent()) load(ctx); },
  poll: ctx => { if (hasConsent() && !(ctx.params || [])[1]) load(ctx); },
};
