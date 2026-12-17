import { esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { seriesChart } from '../core/chart.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listing, listingFact } from '../core/asset-listing.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const S_LISTED = { v: null }; listing().then(L => { S_LISTED.v = L; }, () => {});

const n6 = v => (v == null || !Number.isFinite(v) ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }));
export const price = v => (v == null || !Number.isFinite(v) ? '—' : v >= 1 ? v.toLocaleString(undefined, { maximumFractionDigits: 4 }) : v.toLocaleString(undefined, { maximumSignificantDigits: 5 }));
export const pct = v => (v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${(v * 100).toFixed(2)}%`);
export const tname = m => (m?.label ? m.label : m ? 'Token ' + m.assetId.slice(0, 6) : 'Token');
const dir = v => (v == null ? '' : v >= 0 ? 'up' : 'down');
const coin = m => `<span class="xp-coin" aria-hidden="true"${m?.metadataHash ? ` data-meta="${esc(m.metadataHash)}"` : ''}>${esc(tname(m).slice(0, 2).toUpperCase())}</span>`;
const nm = m => `<b${m?.metadataHash ? ` data-name="${esc(m.metadataHash)}"` : ''}>${esc(tname(m))}</b>`;
export const stage = m => m.stage === 'pool' ? '<span class="xp-stagechip pool">Pool</span>' : `<span class="xp-stagechip curve">Curve ${Math.round((m.curveProgress ?? 0) * 100)}%</span>`;
const tlink = (m, inner) => `<a class="xp-link" href="#Explorer/token/${esc(m.assetId)}">${inner}</a>`;

export function sparkline(points, { w = 120, h = 32 } = {}) {
  if (!points || points.length < 2) return '<span class="muted">—</span>';
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const d = points.map((p, i) => `${(i / (points.length - 1) * w).toFixed(1)},${(h - 3 - (p - min) / span * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="xp-spark ${points.at(-1) >= points[0] ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${d}"/></svg>`;
}

export function candleChart(candles, { w = 760, h = 260, label = 'Price' } = {}) {
  const c = (candles || []).filter(k => [k.open, k.high, k.low, k.close].every(Number.isFinite));
  if (c.length < 2) return '<p class="muted">Not enough price history yet. The chart fills as new blocks arrive.</p>';
  const lo = Math.min(...c.map(k => k.low)), hi = Math.max(...c.map(k => k.high)), pad = (hi - lo) * 0.08 || hi * 0.02 || 1e-9;
  const min = lo - pad, max = hi + pad, plotW = w - 70, bw = plotW / c.length, Y = v => (8 + (max - v) / (max - min) * (h - 30)).toFixed(1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => min + (max - min) * (1 - f));
  const last = c.at(-1).close;
  return `<svg class="xp-candles" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}: ${c.length} candles, last ${price(last)} NOID, range ${price(lo)} to ${price(hi)}">
   ${ticks.map(t => `<line class="grid" x1="0" x2="${plotW}" y1="${Y(t)}" y2="${Y(t)}"/><text class="axis" x="${plotW + 6}" y="${Number(Y(t)) + 4}">${price(t)}</text>`).join('')}
   ${c.filter(k => (k.n ?? 2) <= 1).length > c.length * 0.6 ? (() => { const pts = c.map((k, i) => `${(i * bw + bw / 2).toFixed(1)},${Y(k.close)}`); const up = c.at(-1).close >= c[0].close;
      return `<g class="${up ? 'up' : 'down'} lineMode"><polygon points="${pts[0].split(',')[0]},${h - 22} ${pts.join(' ')} ${pts.at(-1).split(',')[0]},${h - 22}"/><polyline points="${pts.join(' ')}"/></g>`; })() :
   c.map((k, i) => { const x = i * bw + bw / 2, up = k.close >= k.open, top = Y(Math.max(k.open, k.close)), bot = Y(Math.min(k.open, k.close)); const bh = Math.max(1, bot - top);
     return `<g class="${up ? 'up' : 'down'}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(k.high)}" y2="${Y(k.low)}"/><rect x="${(x - Math.max(1, bw * 0.32)).toFixed(1)}" y="${top}" width="${Math.max(2, bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}"/></g>`; }).join('')}
   <line class="last" x1="0" x2="${plotW}" y1="${Y(last)}" y2="${Y(last)}"/>
   <text class="axis" x="2" y="${h - 4}">${new Date(c[0].time * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</text><text class="axis end" x="${plotW}" y="${h - 4}">${new Date(c.at(-1).time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</text></svg>`;
}

const row = m => `<tr><td>${tlink(m, `${coin(m)}${nm(m)}`)}</td><td>${stage(m)}</td><td class="r mono">${price(m.price)}</td>
  <td class="r ${dir(m.change1h)}">${pct(m.change1h)}</td><td class="r ${dir(m.change24h)}">${pct(m.change24h)}</td><td class="r">${n6(m.marketCapNoid)}</td><td class="r">${n6(m.liquidityNoid)}</td><td class="xp-sparkcell">${sparkline(m.spark)}</td></tr>`;
const head = (sortable = false, sort = '') => `<thead><tr><th>Token</th><th>Stage</th><th class="r">Price (NOID)</th><th class="r">1h</th>
  ${['change', 'cap', 'liquidity'].map((k, i) => { const t = ['24h', 'Market cap', 'Liquidity'][i]; return sortable ? `<th class="r"><button class="xp-sort${sort === k ? ' on' : ''}" data-sort="${k}" aria-pressed="${sort === k}">${t}${sort === k ? ' ↓' : ''}</button></th>` : `<th class="r">${t}</th>`; }).join('')}<th>7-day</th></tr></thead>`;

export function tokensPanel(d) {
  const list = (d?.markets || []).slice(0, 8);
  if (!list.length) return '<p class="muted">No native markets yet.</p>';
  return `<div class="xp-tablewrap"><table class="xp-table xp-tokens">${head()}<tbody>${list.map(row).join('')}</tbody></table></div>`;
}

export function tokensPage(d, { sort = 'liquidity', stageF = 'all', q = '' } = {}) {
  const list = d?.markets || [], curve = list.filter(m => m.stage === 'curve').length;
  const liq = list.reduce((s, m) => s + (m.liquidityNoid || 0), 0);
  return `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › Tokens</nav>
  <div class="xp-stats xp-stats-4"><article class="xp-stat"><span>NATIVE TOKENS</span><strong>${list.length.toLocaleString()}</strong><small>Live</small></article>
   <article class="xp-stat"><span>ON THE LAUNCH CURVE</span><strong>${curve.toLocaleString()}</strong><small>${(list.length - curve).toLocaleString()} graduated to pools</small></article>
   <article class="xp-stat"><span>TOTAL LIQUIDITY</span><strong>${n6(liq)}</strong><small>NOID in curves and pools</small></article>
   <article class="xp-stat"><span>LAST UPDATE</span><strong>#${(d?.status?.height ?? 0).toLocaleString()}</strong><small>Latest priced block</small></article></div>
  <section class="xp-panel"><div class="xp-panel-head"><h2>All tokens</h2>${provenanceBadge('node-verified')}</div>
   <div class="xp-filters"><label class="visually-hidden" for="xp-tq">Filter tokens</label><input id="xp-tq" value="${esc(q)}" placeholder="Filter by name or asset ID" autocomplete="off" spellcheck="false"/>
    <div class="xp-seg" role="group" aria-label="Stage">${[['all', 'All'], ['curve', 'Launch curve'], ['pool', 'Pool']].map(([k, t]) => `<button class="xp-segbtn${stageF === k ? ' on' : ''}" data-stage="${k}" aria-pressed="${stageF === k}">${t}</button>`).join('')}</div></div>
   ${list.length ? `<div class="xp-tablewrap"><table class="xp-table xp-tokens">${head(true, sort)}<tbody>${list.map(row).join('')}</tbody></table></div>` : '<p class="muted">No token matches.</p>'}
   <p class="muted">Prices are the launch curve's marginal price while a token is on the curve, then the pool's reserves after it graduates. Each record is checked against its on-chain root; anything that does not verify is left out. Names and icons are each token's official metadata.</p></section>`;
}

export function tokenPage(d, interval) {
  const m = d.summary, st = d.state || {}, curve = st.stage === 'curve';
  const sold = curve && st.soldUnits && st.saleUnits ? Number(st.soldUnits) / Number(st.saleUnits) : null;
  const supply = st.supplyUnits ? Number(st.supplyUnits) / 1e6 : null;
  return `<nav class="xp-crumbs" aria-label="Breadcrumb"><a href="#Explorer">Explorer</a> › <a href="#Explorer/tokens">Tokens</a> › <span${m.metadataHash ? ` data-name="${esc(m.metadataHash)}"` : ''}>${esc(tname(m))}</span></nav>
  <section class="xp-panel xp-detail"><div class="xp-detail-head xp-tokhead">${coin(m)}<div><h2><span${m.metadataHash ? ` data-name="${esc(m.metadataHash)}"` : ''}>${esc(tname(m))}</span> ${stage(m)}</h2><p class="mono xp-break">${esc(m.assetId)}</p></div></div>
   ${m.assetId === 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8' ? '<a class="sk-link" href="#Staking"><b>Stake ONE</b><span>Lock for 7, 30 or 90 days and earn NOID from the O1 Network Fund</span><i aria-hidden="true">→</i></a>' : ''}
   <div class="xp-tokprice"><strong>${price(m.price)}</strong><span><img class="noid-ico" src="/brand/noid-coin-128.png" alt="" width="16" height="16"/>NOID</span><em class="${dir(m.change24h)}">${pct(m.change24h)} · 24h</em><em class="${dir(m.change1h)}">${pct(m.change1h)} · 1h</em></div>
   <div class="xp-panel-head xp-chart-head"><h3 class="xp-sub">Price <small>candle size</small></h3>${provenanceBadge('node-verified')}</div>
   ${seriesChart({ price: true, key: 'price', label: tname(m) + ' price', unit: ' NOID', candles: (d.candles || []).map(k => ({ ...k, time: k.time })), mode: 'candles', caption: 'last price', ranges: [['1m', '1 m'], ['5m', '5 m'], ['15m', '15 m'], ['1h', '1 h'], ['4h', '4 h']], range: interval, empty: 'Not enough price history yet. The chart fills as new blocks arrive.' })}
   <div class="xp-stats xp-stats-4"><article class="xp-stat"><span>MARKET CAP</span><strong>${n6(m.marketCapNoid)}</strong><small>NOID at the current price</small></article>
    <article class="xp-stat"><span>LIQUIDITY</span><strong>${n6(m.liquidityNoid)}</strong><small>NOID ${curve ? 'held by the curve' : 'in the pool'}</small></article>
    <article class="xp-stat"><span>SINCE LAUNCH</span><strong>${m.fromLaunch == null ? '—' : m.fromLaunch.toFixed(2) + '×'}</strong><small>Launch price ${price(st.launchPrice)} NOID</small></article>
    <article class="xp-stat"><span>SUPPLY</span><strong>${n6(supply)}</strong><small>Fixed at launch</small></article></div></section>
  <div class="xp-grid2">
   <section class="xp-panel"><div class="xp-panel-head"><h2>${curve ? 'Launch curve' : 'Permanent pool'}</h2></div>
    ${curve ? `<div class="xp-curve"><div class="xp-curve-top"><span>Launch sale</span><b>${sold == null ? '—' : Math.round(sold * 100) + '% sold'}</b></div>
      <svg class="xp-covbar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label="Launch sale ${sold == null ? 'unknown' : Math.round(sold * 100) + '% sold'}"><rect class="bg" width="100" height="8" rx="4"/><rect class="exp" width="${Math.max(0.8, (sold ?? 0) * 100).toFixed(2)}" height="8" rx="4"/></svg>
      <dl class="xp-kv"><dt>Sold</dt><dd>${st.soldUnits ? n6(Number(st.soldUnits) / 1e6) : '—'} of ${st.saleUnits ? n6(Number(st.saleUnits) / 1e6) : '—'}</dd><dt>NOID in the curve</dt><dd>${st.liquidityMicro ? n6(Number(st.liquidityMicro) / 1e6) : '—'}</dd><dt>Price at graduation</dt><dd>${price(9 / 900)} NOID</dd><dt>Round</dt><dd>${st.ready ? 'Open' : 'Settling'}</dd></dl>
      <p class="muted">60% of the supply sells on the curve; the price rises in a straight line to 3× the launch price. When it sells out, the token moves to a permanent 0.3% pool with the curve's NOID and the other 40% of the supply.</p></div>`
    : `<dl class="xp-kv"><dt>NOID reserve</dt><dd>${st.poolNoidMicro ? n6(Number(st.poolNoidMicro) / 1e6) : '—'}</dd><dt>Token reserve</dt><dd>${st.poolUnits ? n6(Number(st.poolUnits) / 1e6) : '—'}</dd><dt>Fee</dt><dd>0.3% of the input</dd><dt>Round</dt><dd>${st.ready ? 'Open' : 'Settling'}</dd></dl>
      <p class="muted">Constant-product pool: the price is the ratio of the reserves, and liquidity here is permanent.</p>`}</section>
   <section class="xp-panel"><div class="xp-panel-head"><h2>Token</h2></div>
    <dl class="xp-kv"><dt>Asset ID</dt><dd class="mono xp-break">${esc(m.assetId)}</dd><dt>Issuer key</dt><dd class="mono">${st.issuer ? `${esc(st.issuer.slice(0, 12))}…${esc(st.issuer.slice(-6))}` : '—'}</dd>
     <dt>Created</dt><dd>${m.firstSeen?.height ? 'Seen at block #' + Number(m.firstSeen.height).toLocaleString() : '—'}</dd><dt>Price points</dt><dd>${(m.points ?? 0).toLocaleString()}</dd></dl>
    ${(f => f ? `<p class="mk-fact">${esc(f)}</p>` : '')(listingFact(S_LISTED.v, m.assetId, st.issuer))}<p class="muted">The name and icon are the token's official metadata; anyone can launch a token with any name, so always check the asset ID.</p></section>
  </div>`;
}

export function holdingsPanel(h) {
  const assets = h?.assets;
  if (!assets) return '<p class="muted">Holdings unavailable right now.</p>';
  const tokens = assets.filter(a => a.type === 'token'), nfts = assets.filter(a => a.type === 'nft');
  if (!tokens.length && !nfts.length) return '<p class="muted">No native tokens or NFTs held.</p>';
  const value = tokens.reduce((s, t) => s + (t.valueNoid || 0), 0);
  return `${tokens.length ? `<div class="xp-tablewrap"><table class="xp-table"><thead><tr><th>Token</th><th class="r">Amount</th><th class="r">Price (NOID)</th><th class="r">Value (NOID)</th></tr></thead><tbody>
    ${tokens.map(t => `<tr><td><a class="xp-link" href="#Explorer/token/${esc(t.assetId)}">${coin({ ...t, label: null })}<span class="mono"${t.metadataHash ? ` data-name="${esc(t.metadataHash)}"` : ''}>${esc(t.assetId.slice(0, 10))}…</span></a>${t.reserved ? ' <span class="xp-tag">reserved</span>' : ''}</td><td class="r mono">${n6(Number(t.units) / 1e6)}</td><td class="r mono">${price(t.priceNoid)}</td><td class="r mono">${n6(t.valueNoid)}</td></tr>`).join('')}
    </tbody></table></div><p class="muted">Token value ≈ ${n6(value)} NOID at verified market prices.</p>` : ''}
   ${nfts.length ? `<h3 class="xp-sub">NFTs · ${nfts.length}</h3><ul class="xp-nfts">${nfts.slice(0, 24).map(x => `<li><a class="xp-link" href="#Collections/${esc(x.collectionId)}"><b>#${esc(String(x.serial))}</b><small${x.metadataHash ? ` data-name="${esc(x.metadataHash)}"` : ''} class="mono">${esc(String(x.collectionId).slice(0, 10))}…</small><small>${x.floorMicro ? 'Collection floor ' + n6(Number(x.floorMicro) / 1e6) + ' NOID' : 'No floor yet'}</small></a></li>`).join('')}</ul>` : ''}
   ${h.unreadable ? `<p class="muted">${h.unreadable} record(s) did not verify and are not shown.</p>` : ''}`;
}
