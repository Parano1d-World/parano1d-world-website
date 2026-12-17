import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isOfficial, officialBadge } from '../core/official.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia, assetMeta } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fmtUnits } from './asset-views.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const noid = m => fmtUnits(m);
const short = h => (h ? `${h.slice(0, 8)}…${h.slice(-4)}` : '—');
const hue = h => parseInt(h.slice(0, 6), 16) % 360;
const tile = (hash, label) => `<div class="nft-art"${hash ? ` data-meta="${esc(hash)}"` : ''} style-hue="${hue(hash)}"><span class="nft-glyph" aria-hidden="true">${esc(label)}</span></div>`;
let sort = 'floor', q = '', seq = 0;

function shell(inner) {
  return `<div class="xp nft-page"><header class="xp-hero nft-hero"><div class="eyebrow">Parano1d World · NFT collections</div><h1>All NFT collections</h1>
   <p class="muted">Every Parano1d NFT collection on the chain with its floor price (the lowest live listing), checked by our node. Your own NFTs are in <a href="#NFTs">NFT gallery</a>. Buying and selling happens on Noidium.</p></header><div id="nft-body">${inner}</div></div>`;
}

const OPEN = '18446744073709551615';
export const baseName = n => String(n || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/^the\s+/, '').replace(/[#№]\s*\d+\s*$/, '').replace(/[\s\-_.:·]*\d+\s*$/, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/s$/, '');
export function groupCollections(list, names) {
  const groups = new Map();
  for (const c of list) {
    if (!(Number(c.issuedItems) > 0)) continue;
    const nm = names.get(c.metadataHash) || null, key = c.creator + '|' + (nm ? baseName(nm) || c.collectionId : c.collectionId);
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ ...c, name: nm });
  }
  return [...groups.values()].map(ms => {
    ms.sort((a, b) => Number(b.issuedItems) - Number(a.issuedItems) || (/#\s*\d/.test(a.name || '') - /#\s*\d/.test(b.name || '')));
    const lead = ms.find(m => m.name && !/#\s*\d+\s*$/.test(m.name)) || ms[0];
    const floors = ms.filter(m => m.floorMicro !== null).map(m => BigInt(m.floorMicro));
    const open = ms.some(m => m.maximumItems === OPEN);
    return { official: isOfficial({ creator: lead.creator }), id: lead.collectionId, metadataHash: lead.metadataHash, name: lead.name ? (ms.length > 1 ? lead.name.replace(/\s*[#№]\s*\d+\s*$/, '') : lead.name) : null, creator: lead.creator,
      issued: ms.reduce((s, m) => s + Number(m.issuedItems), 0), max: open ? null : ms.reduce((s, m) => s + Number(m.maximumItems || 0), 0), open,
      floorMicro: floors.length ? floors.reduce((a, b) => (b < a ? b : a)).toString() : null, listed: ms.reduce((s, m) => s + (m.listed || 0), 0), members: ms, created: Math.max(...ms.map(m => Number(m.createdOrder) || 0)) };
  });
}
const qty = g => `${g.issued.toLocaleString()} ${g.issued === 1 ? 'item' : 'items'}${g.open ? ' · open edition' : g.max && g.max !== g.issued ? ` of ${g.max.toLocaleString()}` : ''}`;
let cache = null;
export async function groupsNow() {
  const d = cache && Date.now() - cache.at < 60_000 ? cache.d : await apiGet(`/api/explorer/nfts?sort=floor`);
  const names = new Map();
  const hashes = [...new Set((d.collections || []).map(c => c.metadataHash))];
  for (let i = 0; i < hashes.length; i += 12) await Promise.all(hashes.slice(i, i + 12).map(async h => { const m = await assetMeta(h); if (m?.name) names.set(h, m.name); }));
  cache = { at: Date.now(), d };
  return { d, groups: groupCollections(d.collections || [], names) };
}

function grid({ d, groups }) {
  const st = d.status || {}, ql = q.toLowerCase();
  let list = groups.filter(g => !ql || (g.name || '').toLowerCase().includes(ql) || g.members.some(m => m.collectionId.startsWith(ql)) || g.creator.startsWith(ql));
  const key = { floor: g => (g.floorMicro === null ? Infinity : Number(g.floorMicro)), items: g => -g.issued, new: g => -g.created }[sort];
  list = list.sort((a, b) => key(a) - key(b));
  const floors = groups.filter(g => g.floorMicro !== null).map(g => BigInt(g.floorMicro)), low = floors.length ? floors.reduce((a, b) => (b < a ? b : a)).toString() : null;
  return `<div class="xp-stats xp-stats-4"><article class="xp-stat"><span>COLLECTIONS</span><strong>${groups.length.toLocaleString()}</strong><small>Live</small></article>
   <article class="xp-stat"><span>LOWEST FLOOR</span><strong>${low === null ? '—' : noid(low)}</strong><small>NOID, any collection</small></article>
   <article class="xp-stat"><span>ITEMS MINTED</span><strong>${groups.reduce((s, g) => s + g.issued, 0).toLocaleString()}</strong><small>Across all collections</small></article>
   <article class="xp-stat"><span>LIVE LISTINGS</span><strong>${groups.reduce((s, g) => s + g.listed, 0).toLocaleString()}</strong><small>Set the floors</small></article></div>
  <section class="xp-panel"><div class="xp-panel-head"><h2>Collections</h2>${provenanceBadge('node-verified')}</div>
   <div class="xp-filters"><label class="visually-hidden" for="nft-q">Filter collections</label><input id="nft-q" value="${esc(q)}" placeholder="Filter by name, collection or creator" autocomplete="off" spellcheck="false"/>
    <div class="xp-seg" role="group" aria-label="Sort">${[['floor', 'Lowest floor'], ['items', 'Most items'], ['new', 'Newest']].map(([k, t]) => `<button class="xp-segbtn${sort === k ? ' on' : ''}" data-sort="${k}" aria-pressed="${sort === k}">${t}</button>`).join('')}</div></div>
   ${list.length ? `<ul class="nft-grid">${list.map(g => `<li><a class="nft-card" href="#Collections/${esc(g.id)}">${tile(g.metadataHash, (g.name || g.id).slice(0, 2).toUpperCase())}
     <div class="nft-meta"><b class="nft-name">${esc(g.name || 'Collection ' + short(g.id))}${g.official ? officialBadge() : ''}</b>
     <span>${qty(g)}${g.members.length > 1 ? ` · ${g.members.length} series` : ''}</span>
     <span class="nft-floor">${g.floorMicro === null ? 'No floor yet' : 'Floor ' + noid(g.floorMicro) + ' NOID'}</span></div></a></li>`).join('')}</ul>`
    : `<p class="muted">${st.lastPoll ? 'No collections match.' : 'The NFT catalogue is loading. It fills within a minute.'}</p>`}</section>`;
}

function detail(g) {
  return `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Collections">All NFT collections</a> › <span>${esc(g.name || 'Collection ' + short(g.id))}</span></nav>
  <section class="xp-panel nft-detail"><div class="nft-detail-head">${tile(g.metadataHash, (g.name || g.id).slice(0, 2).toUpperCase())}
   <div><h2>${esc(g.name || 'Collection ' + short(g.id))}${g.official ? officialBadge() : ''}</h2>${provenanceBadge('node-verified')}
   <div class="xp-stats nft-detail-stats"><article class="xp-stat"><span>FLOOR</span><strong>${g.floorMicro === null ? '—' : noid(g.floorMicro)}</strong><small>${g.floorMicro === null ? 'No live listing' : 'NOID, lowest live ask'}</small></article>
    <article class="xp-stat"><span>ITEMS</span><strong>${g.issued.toLocaleString()}</strong><small>${g.open ? 'Open edition' : g.max ? 'of ' + g.max.toLocaleString() + ' max' : 'Minted'}</small></article></div>
   <dl class="xp-kv"><dt>Creator key</dt><dd class="mono">${esc(short(g.creator))}</dd><dt>Live listings</dt><dd>${g.listed}</dd></dl></div></div></section>
  ${g.members.length > 1 ? `<section class="xp-panel"><div class="xp-panel-head"><h2>Series in this collection</h2></div><ul class="nft-grid">${g.members.map(m => `<li><div class="nft-card">${tile(m.metadataHash, '#')}<div class="nft-meta"><b>${esc(m.name || 'Series ' + short(m.collectionId))}</b>
    <span>${Number(m.issuedItems).toLocaleString()} ${m.maximumItems === OPEN ? '· open edition' : 'of ' + Number(m.maximumItems).toLocaleString()}</span><span class="nft-floor">${m.floorMicro === null ? 'No floor yet' : 'Floor ' + noid(m.floorMicro) + ' NOID'}</span></div></div></li>`).join('')}</ul></section>` : ''}`;
}

async function load(ctx) {
  const my = ++seq, [id] = ctx.params || [], body = el('nft-body');
  try {
    const r = await groupsNow(); if (my !== seq) return;
    if (id) { const g = r.groups.find(x => x.members.some(m => m.collectionId === id)); if (!g) throw new Error('That collection has no items yet'); setHTML(body, detail(g)); }
    else {
      const render = (focus = null) => {
        setHTML(body, grid(r));
        const inp = el('nft-q'); inp.oninput = e => { q = e.target.value.trim().slice(0, 64); render(e.target.selectionStart); };
        if (focus !== null) { inp.focus(); inp.setSelectionRange(focus, focus); }
        body.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { sort = b.dataset.sort; render(); });
        paint();
      };
      render();
    }
    paint();
    function paint() { body.querySelectorAll('[style-hue]').forEach(n => n.style.setProperty('--h', n.getAttribute('style-hue'))); fillAssetMedia(body, () => my === seq); }
  } catch (e) { if (my === seq) setHTML(body, `<section class="xp-panel"><p class="muted">NFT data is unavailable right now: ${esc(e.message)}</p></section>`); }
}

export default {
  title: 'NFT collections',
  render: () => shell('<section class="xp-panel"><p class="muted">Loading collections…</p></section>'),
  attach(ctx) { load(ctx); },
};
