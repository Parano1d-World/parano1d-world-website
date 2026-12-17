import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { MARKET_DISCLOSURE, NOIDIUM_URL } from '../core/noidium.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia, assetMeta } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { artworkOn } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { watchPrice } from '../core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listing, listingFact, impersonates } from '../core/asset-listing.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { renderPair, attachPair } from './dex.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { renderHome, attachHome } from './dex-home.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { renderNoid, attachNoid } from './noid-market.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const isNoid = ctx => /^noid-?usdt$/i.test((ctx?.params || [])[0] || '');
import { dexOn } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const pairId = ctx => { const p = (ctx?.params || [])[0] || ''; return /^[a-f0-9]{64}$/.test(p) ? p : null; };

const S = { markets: [], timer: null, focus: null, listed: null };
const num = (v, d = 6) => (v == null || !Number.isFinite(v) ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d }));
const price = v => (v == null || !Number.isFinite(v) ? '—' : v >= 1 ? num(v, 4) : num(v, 8));
const pct = v => (v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : '') + (v * 100).toFixed(2) + '%');
const OFFICIAL = new Map();
const nameOf = m => (m ? OFFICIAL.get(m.assetId) || m.label || 'Token ' + m.assetId.slice(0, 6) : 'Token');

function spark(points) {
  if (!points || points.length < 2) return '';
  const min = Math.min(...points), max = Math.max(...points), w = 120, h = 32, span = max - min || 1;
  const d = points.map((p, i) => `${(i / (points.length - 1) * w).toFixed(1)},${(h - 3 - (p - min) / span * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="sw-spark ${points.at(-1) >= points[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${d}"/></svg>`;
}
const noidiumLogoLink = (cls = '') => `<a class="mk-noidium ${cls}" href="${NOIDIUM_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-noidium data-partner="noidium" aria-label="Noidium, opens a new tab"><img class="brand-mark on-dark" src="/brand/noidium-logo.png" alt="" width="130" height="20"/><img class="brand-mark on-light" src="/brand/noidium-logo-light.png" alt="" width="130" height="20"/><span class="nav-ext" aria-hidden="true">↗</span></a>`;

function row(m) {
  return `<tr id="mk-${esc(m.assetId.slice(0, 16))}" class="mk-row${S.focus === m.assetId ? ' mk-focus' : ''}" data-href="#Swap/${esc(m.assetId)}" tabindex="0" role="link" aria-label="Open the ${esc(nameOf(m))} market">
    <th scope="row"><span class="sw-coin tk" aria-hidden="true"${m.metadataHash && artworkOn() ? ` data-meta="${esc(m.metadataHash)}"` : ''}>${esc(nameOf(m).slice(0, 2).toUpperCase())}</span><span class="mk-name"><b>${esc(nameOf(m))}</b>${(f => f ? `<small class="mk-fact">${esc(f)}</small>` : '')(listingFact(S.listed, m.assetId, m.issuer))}<small class="mono">${esc(m.assetId.slice(0, 8))}…</small></span></th>
    <td class="num"><b>${price(m.price)}</b> <small>NOID</small></td>
    <td class="num ${(m.change24h ?? 0) >= 0 ? 'up' : 'down'}">${pct(m.change24h)}</td>
    <td class="mk-sparkcell">${spark(m.spark)}</td>
    <td class="num mk-hide-sm">${num(m.marketCapNoid, 2)}</td>
    <td class="num mk-hide-sm">${num(m.liquidityNoid, 2)}</td>
    <td><span class="sw-stage ${m.stage === 'pool' ? 'pool' : 'curve'}">${m.stage === 'pool' ? 'Pool' : `Launch ${Math.round((m.curveProgress ?? 0) * 100)}%`}</span></td></tr>`;
}

export default {
  title: 'Markets',
  render: ctx => isNoid(ctx) ? renderNoid() : pairId(ctx) ? renderPair(pairId(ctx)) : dexOn() ? renderHome() : `${dexOn() ? heading('MARKETS · SWAP WITH YOUR OWN WALLET', 'Markets.', 'Live prices of Parano1d native tokens from our own node. Tap a token for its chart, depth and swap; your own wallet checks and signs every swap.') : heading('MARKETS · PRICES ONLY', 'Token prices.', 'Live prices of Parano1d native tokens, read from our own node. Parano1d World does not trade, buy or sell. To trade, go to Noidium.')}
${dexOn() ? '' : `  <section class="panel mk-trade" aria-label="Trade on Noidium"><div><h3>Trading is on Noidium</h3><p class="muted">Noidium is an independent service. Parano1d World only shows prices; it never places orders or holds funds.</p></div>${noidiumLogoLink('btn subtle')}</section>`}
  <section class="panel mk-noidhero" id="mk-noid" aria-label="NOID price" aria-live="polite"><div class="mk-nh-top"><span class="section-kicker">NOID · US DOLLAR</span><span class="mk-nh-upd" id="mk-nh-upd"></span></div>
   <div class="mk-nh-row"><b class="mk-nh-price" id="mk-nh-price">—</b><span class="mk-nh-chg" id="mk-nh-chg" data-dir="flat"></span></div>
   <dl class="mk-nh-stats"><div><dt>24h volume</dt><dd id="mk-nh-vol">—</dd></div></dl></section>
  <section class="panel mk-panel"><div class="sw-head"><h2>Native tokens</h2><span id="mk-live" class="sw-live" aria-live="polite">Loading prices…</span></div>
   <label class="visually-hidden" for="mk-search">Search tokens</label><input id="mk-search" class="mk-search" placeholder="Search a token name or paste its asset ID" autocomplete="off" spellcheck="false"/>
   <p class="mk-hidden muted" id="mk-hidden" aria-live="polite"></p>
   <div class="mk-tablewrap xp-tablewrap"><table class="mk-table"><thead><tr><th scope="col">Token</th><th scope="col" class="num">Price</th><th scope="col" class="num">24h</th><th scope="col"><span class="visually-hidden">Trend</span></th><th scope="col" class="num mk-hide-sm">Market cap (NOID)</th><th scope="col" class="num mk-hide-sm">Liquidity (NOID)</th><th scope="col">Stage</th></tr></thead><tbody id="mk-rows"></tbody></table></div>
  </section>
  <p class="market-disclosure">${MARKET_DISCLOSURE}</p>`,

  attach(ctx) {
    clearInterval(S.timer);
    if (isNoid(ctx)) return attachNoid(ctx);
    if (pairId(ctx)) return attachPair(ctx, pairId(ctx));
    if (dexOn()) return attachHome(ctx);
    S.focus = null;
    const alive = () => Boolean(el('mk-rows'));
    const paint = () => {
      if (!alive()) return;
      const q = (el('mk-search').value || '').toLowerCase().trim();
      const fakes = S.markets.filter(m => impersonates(nameOf(m), m.assetId, S.listed));
      const list = S.markets.filter(m => !fakes.includes(m) && (!q || nameOf(m).toLowerCase().includes(q) || m.assetId.startsWith(q))).slice(0, 200);
      const hid = el('mk-hidden'); if (hid) hid.textContent = fakes.length ? `${fakes.length} look-alike token${fakes.length === 1 ? '' : 's'} hidden: ${fakes.length === 1 ? 'its name copies' : 'their names copy'} NOID or a token listed by parano1d.org.` : '';
      setHTML(el('mk-rows'), list.length ? list.map(row).join('') : `<tr><td colspan="7" class="muted">${S.markets.length ? 'No token matches that search.' : 'No native markets yet.'}</td></tr>`);
      if (S.focus) { document.querySelector('.mk-focus')?.scrollIntoView({ block: 'center' }); S.focus = null; }
      fillAssetMedia(el('mk-rows'), alive);
      el('mk-rows').querySelectorAll('tr[data-href]').forEach(tr => { const open = () => { location.hash = tr.dataset.href; }; tr.onclick = open; tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; });
    };
    const names = async () => { let changed = false;
      for (const m of S.markets.filter(x => x.metadataHash && !/^0+$/.test(x.metadataHash) && !OFFICIAL.has(x.assetId)).slice(0, 300)) { const md = await assetMeta(m.metadataHash); if (md?.name) { OFFICIAL.set(m.assetId, md.name); changed = true; } }
      if (changed && alive() && document.activeElement?.id !== 'mk-search') paint(); };
    const load = async () => {
      try {
        const r = await apiGet('/api/explorer/markets?limit=500&sort=liquidity'); const d = r.data || r;
        S.markets = d.markets || []; S.listed = await listing(); if (!alive()) return;
        el('mk-live').textContent = `${S.markets.length} tokens · block ${d.height ?? '—'} · from our node`; paint(); names();
      } catch (e) { if (alive()) el('mk-live').textContent = 'Prices need our node right now (' + e.message + ').'; }
    };
    const stopPrice = watchPrice(p => {
      if (!el('mk-noid')) return stopPrice?.();
      const v = p ? Number(p.usd) : null, c = p?.change24h, vol = p?.volume24h;
      el('mk-nh-price').textContent = v ? '$' + (v < 1 ? v.toFixed(4) : v.toFixed(2)) : '—';
      const ct = Number.isFinite(c) ? (c > 0 ? '+' : '') + c.toFixed(2) + '%' : '';
      const chip = el('mk-nh-chg'); chip.textContent = ct; chip.dataset.dir = !ct ? 'flat' : c > 0 ? 'up' : c < 0 ? 'down' : 'flat';
      chip.setAttribute('aria-label', ct ? '24 hour change ' + ct : ''); if (!ct) chip.textContent = '';
      el('mk-nh-vol').textContent = Number.isFinite(vol) ? vol.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }) : '—';
      el('mk-nh-upd').textContent = p ? (p.via === 'saved' ? 'Saved price' : 'Updated ' + new Date(p.updated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) : 'No fresh price';
    });
    el('mk-search').oninput = paint;
    load(); S.timer = setInterval(() => { if (!alive()) return clearInterval(S.timer); load(); }, 30000);
  },
};
