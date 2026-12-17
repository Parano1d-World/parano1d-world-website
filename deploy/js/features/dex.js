import * as Sealed from '../core/sealed.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP, dexOn } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fullQuote, toMicro, fmtMicro, QuoteError } from '../core/market-math.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia, assetMeta } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { refreshHoldings, tokensOf } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listing, listingFact, impersonates } from '../core/asset-listing.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { safeLabel, safeName } from '../core/token-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isOfficial, officialBadge } from '../core/official.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { NOIDIUM_URL } from '../core/noidium.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { remember as rememberConn, forget as forgetConn, restore as restoreConn, watchReturn, paused as connPaused } from '../core/wallet-conn.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const SLIP_HTML = `<div class="pw9-chips dx-prot" role="group" aria-label="Price protection"><span class="pw9-muted">Price protection</span><button type="button" class="pw9-chip" data-bps="50">0.5%</button><button type="button" class="pw9-chip on" data-bps="100">1%</button><button type="button" class="pw9-chip" data-bps="300">3%</button><button type="button" class="pw9-chip dx-slip-custom" data-bps="custom">Custom</button><label class="dx-slip-box" hidden><input class="dx-slip-in" type="text" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="0.1 to 15" aria-label="Custom price protection in percent, 0.1 to 15"/><span aria-hidden="true">%</span></label></div>
    <p class="dx-slip-warn" role="status" hidden></p>`;
const S = { id: null, d: null, side: 'buy', bps: 100, amount: '', chart: null, timer: null, tf: '15m', region: null, wallet: null, busy: false, name: '' };
const num = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
const px = v => (v == null || !Number.isFinite(v) ? '—' : v >= 1 ? num(v, 4) : v >= 0.001 ? num(v, 6) : v.toPrecision(4));
const pct = v => (v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : '') + (v * 100).toFixed(2) + '%');
const metaOf = d => ({ stage: d.state.stage, ready: d.state.ready, poolNoidMicro: d.state.poolNoidMicro, poolUnits: d.state.poolUnits, supplyUnits: d.state.supplyUnits, soldUnits: d.state.soldUnits, liquidityMicro: d.state.liquidityMicro });
const alive = () => Boolean(el('dx-root')) && el('dx-root').dataset.id === S.id;
const logosOn = () => true;
const tk = () => S.name || 'TOKEN';
const un = u => (u === 'NOID' ? 'NOID' : safeLabel(u));

const MODES = ['simple', 'pro', 'tokens'], TITLE = { simple: 'Swap.', pro: 'Spot.', tokens: 'Tokens.' };
const modeNow = () => { try { const m = localStorage.getItem('p1w_dex_mode'); return MODES.includes(m) ? m : 'pro'; } catch { return 'pro'; } };
const usd = v => (S.usd && Number.isFinite(v) ? '$' + (v * S.usd >= 1 ? num(v * S.usd, 2) : (v * S.usd).toPrecision(3)) : '');
const unitNow = () => { try { return localStorage.getItem('p1w_dex_unit') === 'noid' ? 'noid' : 'usd'; } catch { return 'usd'; } };
const big = v => { const a = Math.abs(v); return a >= 1e9 ? num(v / 1e9, 2) + 'B' : a >= 1e6 ? num(v / 1e6, 2) + 'M' : a >= 1e4 ? num(v / 1e3, 1) + 'K' : num(v, a >= 100 ? 0 : 2); };
const amtU = v => { if (v == null || !Number.isFinite(Number(v))) return '—'; const n = Number(v); return unitNow() === 'usd' && S.usd ? '$' + big(n * S.usd) : big(n) + ' NOID'; };
function flipUnit() { try { localStorage.setItem('p1w_dex_unit', unitNow() === 'usd' ? 'noid' : 'usd'); } catch {} if (S.d) paintHead(S.d); if (LIST.markets.length) paintTokens(LIST); }

export function renderPair(id) {
  const m = modeNow();
  return `<div class="pw9 dx dx-m-${m}" id="dx-root" data-id="${esc(id)}">
   <div class="pw9-head"><div><a class="pw9-eyebrow dx-home" href="#Swap" title="Markets: NOID / USD and your portfolio">← Markets · NOID / USD</a><h1 id="dx-title">${TITLE[m]}</h1></div><div class="pw9-connwrap"><button type="button" class="pw9-conn" id="dx-conn" aria-haspopup="true" aria-expanded="false">Connect wallet</button><div class="pw9-connmenu" id="dx-connmenu" hidden></div></div></div>
   <div class="pw9-seg dx-seg" role="tablist" aria-label="View">${MODES.map(x => `<button type="button" role="tab" data-mode="${x}" class="${x === m ? 'on' : ''}" aria-selected="${x === m}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('')}</div>
   <div class="pw9-tkbar"><div class="pw9-tkg" role="tablist" aria-label="Order the price strip by">${TVIEWS.map(([k, t]) => `<button type="button" role="tab" data-tv="${k}">${t}</button>`).join('')}</div><div class="pw9-ticker" aria-label="Token prices"><div class="pw9-tk-in" id="dx-ticker"></div></div></div>
   ${id === 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8' ? '<a class="sk-link" href="#Staking"><b>Stake ONE</b><span>Lock for 7, 30 or 90 days and earn NOID from the O1 Network Fund</span><i aria-hidden="true">→</i></a>' : ''}
   <div class="pw9-card dx-list" id="dx-list" hidden><input id="dx-q" class="mk-search" placeholder="Search a name, ticker or asset ID" autocomplete="off" spellcheck="false" aria-label="Search tokens"/><div id="dx-rows" role="listbox" aria-label="Tokens"></div><p class="mk-hidden muted" id="dx-hidden"></p></div>

   <div class="pw9-simple dx-v-simple"><div class="pw9-card">
    <div class="pw9-field"><label for="dx-s-amt"><span id="dx-s-pay-l">You pay</span><span id="dx-s-pay-b">Balance —</span></label>
     <div class="pw9-amt"><input id="dx-s-amt" class="dx-big" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00"/><span class="pw9-tok" id="dx-s-pay-t"></span></div>
     <div class="pw9-chips"><button type="button" class="pw9-chip" data-pct="25">25%</button><button type="button" class="pw9-chip" data-pct="50">50%</button><button type="button" class="pw9-chip" data-pct="100">Max</button><span class="pw9-muted dx-usd" id="dx-s-usd"></span></div></div>
    <button type="button" class="pw9-flip" id="dx-flip" aria-label="Swap direction">⇅</button>
    <div class="pw9-field"><label><span>You receive</span><span id="dx-s-get-b">Balance —</span></label>
     <div class="pw9-amt"><b id="dx-s-get">0</b><button type="button" class="pw9-tok dx-tokbtn" id="dx-s-get-t" aria-haspopup="listbox"></button></div></div>
    ${SLIP_HTML}
    <div class="pw9-rows"><div><span>Rate</span><b id="dx-s-rate">—</b></div><div><span>Price impact</span><b id="dx-s-pi">—</b></div><div><span>Minimum received</span><b id="dx-s-min">—</b></div><div><span>Market fee (to the chain)</span><b id="dx-s-fee">—</b></div><div><span>Network fee</span><b id="dx-s-nf">—</b></div><div><span>Expires</span><b id="dx-s-exp">—</b></div></div>
    <p class="dx-err" id="dx-s-err" role="alert"></p>
    <button class="pw9-primary dx-gobtn" id="dx-s-go" type="button"><i></i><span>Review swap</span></button>
    <button class="dx-cancel" id="dx-s-cancel" type="button" data-dx-cancel hidden>Cancel</button><p class="pw9-note" id="dx-s-note"></p></div>
   <div class="pw9-card"><div class="pw9-tokhead"><span class="sw-coin tk dx-logo dx-logo-l" aria-hidden="true">··</span><div><h2><span class="dx-tkn">—</span> <span class="dx-mk dx-mark" hidden></span> <span class="pw9-muted dx-pairn"></span></h2><span class="pw9-badge ok dx-blk">From block —</span></div>
     <div class="dx-tokpx"><div class="pw9-price dx-px">—</div><div><span class="dx-ch">—</span> <span class="pw9-muted">24h · <span class="dx-usdpx"></span></span></div></div></div>
    <canvas class="pw9-cv" id="dx-area" aria-label="Price over the last day"></canvas>
    <div class="pw9-stats"><div class="pw9-stat"><small>24h volume</small><button type="button" class="dx-ut dx-vol" data-flip title="Tap for US dollars or NOID">—</button></div><div class="pw9-stat"><small>Market cap</small><button type="button" class="dx-ut dx-cap" data-flip title="Tap for US dollars or NOID">—</button></div><div class="pw9-stat"><small>Liquidity</small><button type="button" class="dx-ut dx-liq" data-flip title="Tap for US dollars or NOID">—</button></div><div class="pw9-stat"><small>Stage</small><b class="dx-stg">—</b></div></div>
    <p class="pw9-note"><span class="dx-fact"></span> Anyone can create a token.</p></div></div>

   <div class="dx-v-pro"><div class="pw9-card pw9-pair" id="dx-pair"><span class="sw-coin tk dx-logo" id="dx-logo" aria-hidden="true">··</span><div class="dx-name"><button type="button" class="dx-pick" id="dx-pick" aria-haspopup="listbox" aria-expanded="false"><b id="dx-n">Loading…</b><span aria-hidden="true">▾</span></button> <span class="pw9-sym dx-sym" hidden></span><div class="pw9-muted dx-sub"><span class="dx-mk dx-mark" hidden></span> <span class="pw9-badge ok dx-blk">From block —</span></div><small class="pw9-muted mk-fact" id="dx-fact"></small></div>
    <div class="dx-pxbox"><div class="pw9-price" id="dx-px">—</div><div class="pw9-muted dx-usdpx"></div></div>
    <div class="pw9-kv"><small>24h change</small><b id="dx-ch">—</b></div><div class="pw9-kv"><small>24h high</small><b id="dx-hi">—</b></div><div class="pw9-kv"><small>24h low</small><b id="dx-lo">—</b></div>
    <div class="pw9-kv"><small>24h volume</small><button type="button" class="dx-ut" id="dx-vol" data-flip title="Tap for US dollars or NOID">—</button></div><div class="pw9-kv hide-m"><small>Liquidity</small><button type="button" class="dx-ut" id="dx-liq" data-flip title="Tap for US dollars or NOID">—</button></div><div class="pw9-kv hide-m"><small>Market cap</small><button type="button" class="dx-ut" id="dx-cap" data-flip title="Tap for US dollars or NOID">—</button></div><span id="dx-stage" hidden></span></div>
   <div class="pw9-pro"><div class="pw9-card dx-chartcard"><div id="dx-chart"></div><p class="pw9-note" id="dx-src"></p></div>
    <div class="pw9-card" id="dx-form" aria-label="Swap"><span class="pw9-grab" aria-hidden="true"></span><button class="pw9-x" id="dx-x" type="button" aria-label="Close">✕</button>
     <div class="pw9-bs"><button class="buy on" type="button" data-side="buy">Buy</button><button class="sell" type="button" data-side="sell">Sell</button></div>
     <div class="pw9-tabs" role="tablist"><button type="button" class="on" data-ot="market" role="tab" aria-selected="true">Market</button><button type="button" data-ot="limit" role="tab" aria-selected="false">Limit</button></div>
     <div class="pw9-in"><small>Price</small><b>Market · <span id="dx-fp">—</span></b></div>
     <label class="pw9-in" for="dx-amt"><small id="dx-amt-l">Amount</small><span class="dx-amtwrap"><input id="dx-amt" class="dx-amt" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00"/> <span class="pw9-muted" id="dx-amt-u">NOID</span></span></label>
     <div class="pw9-slider" id="dx-sl"><i id="dx-sl-f"></i><s class="t0"></s><s class="t1"></s><s class="t2"></s><s class="t3"></s><s class="t4"></s><u id="dx-sl-k"></u><input type="range" id="dx-range" min="0" max="100" step="1" value="0" aria-label="Share of what's available"/></div>
     ${SLIP_HTML}
     <div class="pw9-rows"><div><span>You receive about</span><b id="dx-out">—</b></div><div><span>Est. fill price</span><b id="dx-avg">—</b></div><div><span>Price impact</span><b id="dx-pi">—</b></div><div><span>Minimum received (<span id="dx-bps">1%</span>)</span><b id="dx-min">—</b></div><div><span>Fees (chain + network)</span><b id="dx-fee">—</b></div></div>
     <p class="dx-err" id="dx-err" role="alert"></p>
     <button class="pw9-primary dx-gobtn" id="dx-go" type="button"><i></i><span>Review buy</span></button>
     <button class="dx-cancel" id="dx-cancel" type="button" data-dx-cancel hidden>Cancel</button><p class="pw9-note" id="dx-note"></p></div></div>
   <div class="pw9-mtabs" role="tablist"><button type="button" class="on" data-m="book">Book</button><button type="button" data-m="trades">Trades</button><button type="button" data-m="orders">Orders</button></div>
   <div class="pw9-under dx-under" data-show="book"><div class="pw9-card pw9-m-book"><h3>Depth · from the on-chain market</h3><div class="pw9-lad" id="dx-lad"></div></div>
    <div class="pw9-card pw9-m-trades"><h3>Trades · net per block</h3><div class="pw9-tape" id="dx-tape"></div><p class="pw9-note" id="dx-tape-n">Each row is one block: the NOID that went into this market (buying) or out of it (selling), from the records our node verified. Single trades aren't reported by the node, and opposite trades in the same block offset each other.</p></div>
    <div class="pw9-card pw9-m-orders"><h3>Your swaps</h3><div class="pw9-note" id="dx-orders">Swaps you sign from this wallet show here and in Activity. A swap fills within about 15 minutes or expires; only the network fee is spent if it expires.</div></div></div>
   <div class="pw9-scrim" id="dx-scrim" hidden></div><div class="pw9-bar" id="dx-bar"><div class="pw9-bar-px"><small id="dx-bar-n">TOKEN / NOID</small><b id="dx-bar-p">—</b></div><button class="b" type="button" data-side="buy">Buy</button><button class="s" type="button" data-side="sell">Sell</button><button class="pw9-barconn" type="button" id="dx-barconn" hidden>Connect wallet</button></div></div>

   <div class="pw9-card dx-v-tokens"><div class="pw9-filters"><input id="dx-tq" class="mk-search" placeholder="Search a name, ticker or asset ID" autocomplete="off" spellcheck="false" aria-label="Search tokens"/>${[['name', 'Name A–Z'], ['price', 'Price'], ['chg', '24h change: high to low'], ['chga', '24h change: low to high'], ['vol', '24h volume'], ['liq', 'Liquidity'], ['new', 'Date created']].map(([k, t], i) => `<button type="button" class="pw9-chip${i ? '' : ' on'}" data-sort="${k}">${t}</button>`).join('')}</div>
    <div class="dx-tblwrap"><table class="pw9-list"><thead><tr><th>Token</th><th>Price (NOID)</th><th>24h</th><th class="hide-m"><button type="button" class="dx-ut" data-flip>24h volume</button></th><th class="hide-m"><button type="button" class="dx-ut" data-flip>Market cap</button></th><th class="hide-m"><button type="button" class="dx-ut" data-flip>Liquidity</button></th><th class="hide-m">Stage</th><th></th></tr></thead><tbody id="dx-tok"></tbody></table></div>
    <p class="pw9-note" id="dx-tok-n"></p></div>
  </div>`;
}

async function load() {
  const id = S.id; const r = await apiGet(`/api/explorer/market?id=${id}&interval=${S.tf}`, { timeoutMs: 12000 }); const d = r.data || r;
  if (!d?.summary || !d.state) throw new Error('This market is not reported by our node right now.');
  return d;
}
function candlesOf(d) { return (d.candles || []).filter(c => [c.open, c.high, c.low, c.close].every(Number.isFinite)).map(c => ({ t: c.time * 1000, o: c.open, h: c.high, l: c.low, c: c.close, v: Number.isFinite(c.volume) ? c.volume : null })); }
const hasVol = d => (d.candles || []).some(c => Number.isFinite(c.volume));
const all = (sel, f) => document.querySelectorAll('#dx-root ' + sel).forEach(f);
function paintHead(d) {
  const s = d.summary, day = (d.candles || []).filter(c => c.time * 1000 >= Date.now() - 86_400_000), h = Number(d.status?.height ?? 0);
  const sn = safeName(tk()), plainName = sn.text || 'Unnamed', name = safeLabel(tk()), hi = day.length ? Math.max(...day.map(c => c.high)) : null, lo = day.length ? Math.min(...day.map(c => c.low)) : null;
  el('dx-n').textContent = plainName + ' / NOID'; el('dx-bar-n').textContent = plainName + ' / NOID';
  el('dx-px').textContent = px(s.price); el('dx-bar-p').textContent = px(s.price); el('dx-fp').textContent = px(s.price);
  all('.dx-tkn', e => { e.textContent = plainName; }); all('.dx-mk', e => { setHTML(e, S.official ? officialBadge() + '<span>Official</span>' : esc(sn.marks.join(' · '))); e.classList.toggle('dx-ofc', !!S.official); e.hidden = !S.official && !sn.marks.length; }); all('.dx-sym', e => { e.textContent = S.symbol || ''; e.hidden = !S.symbol; }); all('.dx-pairn', e => { e.textContent = plainName + ' / NOID'; }); all('.dx-px', e => { e.textContent = px(s.price); });
  all('.dx-blk', e => { e.textContent = 'From block ' + h.toLocaleString('en-US'); }); all('.dx-usdpx', e => { e.textContent = usd(s.price); });
  const chc = (s.change24h ?? 0) >= 0 ? 'pw9-up' : 'pw9-dn';
  const ch = el('dx-ch'); ch.textContent = pct(s.change24h); ch.className = chc; all('.dx-ch', e => { e.textContent = pct(s.change24h); e.className = 'dx-ch ' + chc; });
  el('dx-hi').textContent = px(hi); el('dx-lo').textContent = px(lo); 
  const liq = amtU(s.liquidityNoid), cap = amtU(s.marketCapNoid);
  el('dx-liq').textContent = liq; el('dx-cap').textContent = cap; all('.dx-liq', e => { e.textContent = liq; }); all('.dx-cap', e => { e.textContent = cap; });
  const stage = s.stage === 'pool' ? 'Permanent pool · 0.3% fee' : `Launch curve · ${Math.round((s.curveProgress ?? 0) * 100)}% sold`;
  el('dx-stage').textContent = stage; all('.dx-stg', e => { e.textContent = s.stage === 'pool' ? 'Pool' : `Curve · ${Math.round((s.curveProgress ?? 0) * 100)}%`; });
  el('dx-src').textContent = hasVol(d) ? `Prices and volume from our node's verified market records · block ${h.toLocaleString('en-US')}. Volume is the NOID that moved in or out of this market's reserve each block; trades in opposite directions in the same block offset each other.`
    : `Prices from our node's verified market records · block ${h.toLocaleString('en-US')}. Volume isn't reported by the node yet, so none is shown.`;
  const v24 = Number.isFinite(s.volume24hNoid) ? amtU(s.volume24hNoid) : '—'; el('dx-vol').textContent = v24; all('.dx-vol', e => { e.textContent = v24; });
  drawArea(d);
}
function drawArea(d) {
  const cv = el('dx-area'); if (!cv || !cv.offsetWidth) return; const cs = (d.candles || []).map(c => c.close).filter(Number.isFinite); const dpr = window.devicePixelRatio || 1, w = cv.offsetWidth, hh = 200;
  cv.width = w * dpr; cv.height = hh * dpr; cv.style.height = hh + 'px'; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, hh); if (cs.length < 2) return;
  const acc = getComputedStyle(cv).getPropertyValue('--pw9a').trim() || '#3ddc84', hi = Math.max(...cs), lo = Math.min(...cs), y = v => 10 + (1 - (v - lo) / ((hi - lo) || 1)) * (hh - 22);
  g.beginPath(); cs.forEach((v, i) => { const x = i / (cs.length - 1) * w; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); }); g.strokeStyle = acc; g.lineWidth = 2; g.stroke();
  g.lineTo(w, hh); g.lineTo(0, hh); g.closePath(); g.globalAlpha = 0.16; g.fillStyle = acc; g.fill(); g.globalAlpha = 1;
}
function tape(d) {
  const t = el('dx-tape'); if (!t) return; const f = Array.isArray(d.flows) ? d.flows.slice(0, 24) : [];
  setHTML(t, f.length ? '<div class="r hd"><span>Price (NOID)</span><span>NOID</span><span>Block</span></div>' + f.map(x => `<div class="r"><span class="${x.side === 'buy' ? 'pw9-up' : 'pw9-dn'}">${px(x.price)}</span><span>${num(x.noid, 2)}</span><span class="pw9-muted">${Number(x.height).toLocaleString('en-US')}</span></div>`).join('')
    : '<p class="pw9-muted">No buying or selling seen by our node yet.</p>');
}
function ladder(d) {
  const meta = metaOf(d), liq = d.summary.liquidityNoid || 0, p = d.summary.price, rows = [];
  const sizes = [0.002, 0.01, 0.03, 0.08, 0.2].map(f => Math.max(1, Math.round(liq * f))).filter((v, i, a) => a.indexOf(v) === i);
  const q = (side, amt) => { try { return fullQuote(meta, { side, amount: amt.toFixed(6), mode: 'in', slippageBps: 100 }); } catch { return null; } };
  let h = '<div class="r hd"><span>Price (NOID)</span><span>Size (NOID)</span><span>Impact</span></div>';
  for (const s of sizes.slice().reverse()) { const b = q('buy', s); if (b) rows.push(['a', b.executionPrice, s, b.priceImpact]); }
  for (const [k, ep, s, im] of rows) h += `<div class="r ${k}"><i data-w="${Math.min(100, s / sizes.at(-1) * 100).toFixed(1)}"></i><span class="pw9-dn">${px(ep)}</span><span>${num(s, 0)}</span><span class="pw9-muted">${(im * 100).toFixed(2)}%</span></div>`;
  h += `<div class="pw9-mid"><b class="pw9-up">${px(p)}</b><span class="pw9-muted">${usd(p) || 'spot'}</span></div>`;
  for (const s of sizes) { const units = p ? s / p : 0, sq = units > 0 ? q('sell', units) : null; if (sq) h += `<div class="r b"><i data-w="${Math.min(100, s / sizes.at(-1) * 100).toFixed(1)}"></i><span class="pw9-up">${px(sq.executionPrice)}</span><span>${num(s, 0)}</span><span class="pw9-muted">${(sq.priceImpact * 100).toFixed(2)}%</span></div>`; }
  setHTML(el('dx-lad'), h); el('dx-lad').querySelectorAll('i[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
}
async function loadBalances() {
  const a = IS_DESKTOP_APP ? S.ctx?.state?.address : S.wallet; if (!a) { S.bal = null; return paintAll(); }
  try {
    const [n, h] = await Promise.all([apiGet('/api/explorer/address?id=' + encodeURIComponent(a)).then(r => r.data || r), refreshHoldings(a).catch(() => null)]);
    const t = h ? tokensOf(h).find(x => x.assetId === S.id) : null;
    if (a !== (IS_DESKTOP_APP ? S.ctx?.state?.address : S.wallet) || t && t.assetId !== S.id) return;
    S.bal = { noid: /^\d+$/.test(String(n.balanceMicro ?? '')) ? BigInt(n.balanceMicro) : null, tok: h ? BigInt(t?.units || 0) : null };
  } catch { S.bal = null; }
  if (alive()) paintAll();
}
const balText = (micro, unit) => (micro == null ? 'Balance —' : `Balance ${num(Number(fmtMicro(micro)), unit === 'NOID' ? 2 : 0)} ${un(unit)}`);
const IMPACT_WARN = 0.05, IMPACT_BLOCK = 0.15;
function quoteNow() {
  S.q = null; const errs = ['dx-err', 'dx-s-err'].map(el); errs.forEach(e => { if (e) e.textContent = ''; });
  if (!S.d || !S.amount) return null;
  try {
    const q = fullQuote(metaOf(S.d), { side: S.side, amount: S.amount, mode: 'in', slippageBps: effBps() ?? S.bps });
    let m = '';
    if (Number(q.refund) > 0) m = `Only part of this fills; ${q.refund.replace(/\.?0+$/, '')} ${S.side === 'buy' ? 'NOID' : safeLabel(tk())} would come back.`;
    if ((q.priceImpact ?? 0) > IMPACT_BLOCK) m = `This swap would move the price ${(q.priceImpact * 100).toFixed(1)}%. Swaps that move it more than 15% are refused to protect you. Try a smaller amount.`;
    else if ((q.priceImpact ?? 0) > IMPACT_WARN) m = `Heads up: this swap moves the price ${(q.priceImpact * 100).toFixed(1)}%. A smaller amount gets a better price.`;
    const have = S.bal ? (S.side === 'buy' ? S.bal.noid : S.bal.tok) : null; if (have != null && BigInt(q.payMicro) > have) m = `That's more than this wallet has (${balText(have, S.side === 'buy' ? 'NOID' : tk()).replace('Balance ', '')}).`;
    errs.forEach(e => { if (e) e.textContent = m; }); S.q = q; return q;
  } catch (e) { const m = e instanceof QuoteError ? e.message : 'This amount can\'t be priced right now.'; errs.forEach(x => { if (x) x.textContent = m; }); return null; }
}
function paintAll() {
  if (!el('dx-root')) return; const q = S.q, buy = S.side === 'buy', T = safeLabel(tk()), payU = buy ? 'NOID' : tk(), getU = buy ? tk() : 'NOID', set = (id, t) => { const e = el(id); if (e) e.textContent = t; };
  const dp = u => (u === 'NOID' ? 2 : 0), amt = (v, u) => num(Number(v), dp(u)) + ' ' + un(u);
  set('dx-amt-u', un(payU)); set('dx-bps', (effBps() ?? S.bps) / 100 + '%');
  set('dx-out', q ? amt(q.receive, getU) : '—'); set('dx-min', q ? amt(q.minimumReceived, getU) : '—');
  set('dx-avg', q && q.executionPrice ? px(q.executionPrice) + ' NOID' : '—');
  const pi = el('dx-pi'); pi.textContent = q?.priceImpact == null ? '—' : (q.priceImpact * 100).toFixed(2) + '%'; pi.className = q ? ((q.priceImpact ?? 0) > 0.03 ? 'pw9-dn' : 'pw9-up') : '';
  const chainFee = q ? Number(q.poolFee) : 0, feeNoid = q && (q.feeAsset === 'NOID' || (buy && q.feeAsset !== 'TOKEN'));
  set('dx-fee', !q ? '—' : S.fee == null ? (chainFee ? q.poolFee.replace(/\.?0+$/, '') + ' ' + un(feeNoid ? 'NOID' : tk()) : 'none') + ' + network'
    : feeNoid || !chainFee ? 'about ' + num(chainFee + S.fee, 4).replace(/\.?0+$/, '') + ' NOID' : `${q.poolFee.replace(/\.?0+$/, '')} ${un(tk())} + about ${num(S.fee, 4).replace(/\.?0+$/, '')} NOID`);
  const have = S.bal ? (buy ? S.bal.noid : S.bal.tok) : null, pctNow = have && S.amount ? Math.min(100, Number(toMicroSafe(S.amount) * 10000n / (have || 1n)) / 100) : 0;
  el('dx-sl-f').style.width = pctNow + '%'; el('dx-sl-k').style.left = pctNow + '%'; el('dx-range').value = String(Math.round(pctNow)); el('dx-range').disabled = !have;
  const tail = 'Fills at the market within about 15 minutes or expires; only the network fee is spent if it expires.';
  if (!S.blockNote && !(S.sentUntil > Date.now())) set('dx-note', S.bal ? `Available ${balText(buy ? S.bal.noid : S.bal.tok, payU).replace('Balance ', '')} · ${balText(buy ? S.bal.tok : S.bal.noid, getU).replace('Balance ', '')}. ${tail}` : tail);
  set('dx-s-pay-l', buy ? 'You pay' : 'You sell'); set('dx-s-pay-b', balText(have, payU)); set('dx-s-get-b', balText(S.bal ? (buy ? S.bal.tok : S.bal.noid) : null, getU));
  const noidChip = `<img class="noid-ico" src="/brand/noid-coin-128.png" alt="" width="26" height="26"/>NOID`, tokMeta = S.meta && logosOn() ? ` data-meta="${esc(S.meta)}"` : '';
  const tokChip = `<span class="sw-coin tk dx-logo"${tokMeta} aria-hidden="true">${esc(T.slice(0, 2).toUpperCase())}</span>${esc(T)}`;
  [['dx-s-pay-t', buy ? noidChip : tokChip], ['dx-s-get-t', buy ? tokChip + ' ▾' : noidChip]].forEach(([i, h]) => {
    const n = el(i); if (n.dataset.chip === h) return; n.dataset.chip = h; setHTML(n, h);
    n.querySelectorAll('.dx-logo').forEach(e => { e.classList.add('dx-c'); e.style.setProperty('--h', hue(S.id)); });
    if (tokMeta) fillAssetMedia(n, () => n.dataset.chip === h);
  });
  el('dx-s-get-t').disabled = !buy; set('dx-s-get', q ? num(Number(q.receive), dp(getU)) : '0');
  const noidVal = q ? Number(buy ? q.pay : q.receive) : null; set('dx-s-usd', noidVal && S.usd ? '≈ ' + usd(noidVal) : '');
  set('dx-s-rate', S.d ? `1 ${T} = ${px(q?.executionPrice || S.d.summary.price)} NOID` : '—');
  const spi = el('dx-s-pi'); spi.textContent = pi.textContent; spi.className = pi.className; set('dx-s-min', el('dx-min').textContent);
  set('dx-s-nf', S.fee == null ? 'shown by your wallet' : 'about ' + num(S.fee, 4).replace(/\.?0+$/, '') + ' NOID');
  set('dx-s-fee', q ? (Number(q.poolFee) ? q.poolFee.replace(/\.?0+$/, '') + ' ' + un(buy ? 'NOID' : tk()) : 'none') : '—');
  const hgt = Number(S.d?.status?.height); set('dx-s-exp', Number.isSafeInteger(hgt) && hgt > 0 ? `block ${(hgt + 30).toLocaleString('en-US')} · about 15 min` : '—');
  if (!S.blockNote && !(S.sentUntil > Date.now())) set('dx-s-note', `Quoted from our node's verified market State · block ${Number.isSafeInteger(hgt) ? hgt.toLocaleString('en-US') : '—'}. Parano1d World never holds your funds and takes no fee.`);
  if (el('dx-s-amt') !== document.activeElement) el('dx-s-amt').value = S.amount; if (el('dx-amt') !== document.activeElement) el('dx-amt').value = S.amount;
  paintButton();
}
const toMicroSafe = v => { try { return BigInt(toMicro(v)); } catch { return 0n; } };
function setAmount(v, from) {
  v = String(v).replace(/,/g, '').trim(); S.amount = /^\d{1,12}(\.\d{1,6})?$/.test(v) && Number(v) > 0 ? v : '';
  quoteNow(); if (v && !S.amount) ['dx-err', 'dx-s-err'].forEach(i => { el(i).textContent = 'Enter an amount with up to 6 decimals.'; });
  if (from !== 'pro') el('dx-amt').value = v; if (from !== 'simple') el('dx-s-amt').value = v; paintAll();
}
function setShare(p) { const have = S.bal ? (S.side === 'buy' ? S.bal.noid : S.bal.tok) : null; if (!have) return; const m = have * BigInt(Math.round(p * 100)) / 10000n; setAmount(m ? fmtMicro(m).replace(/\.?0+$/, '') : '', ''); }
function setSide(side) {
  if (side !== S.side) { S.side = side; S.amount = ''; }
  const f = el('dx-form'); f.classList.toggle('is-sell', side === 'sell');
  f.querySelectorAll('.pw9-bs button').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  el('dx-amt-l').textContent = side === 'buy' ? 'Amount' : 'You sell'; el('dx-go').classList.toggle('sell', side === 'sell');
  quoteNow(); paintAll();
}
function paintButton() {
  paintConn();
  const off = !dexOn() ? 'Trading opens here soon. Until then, trade on Noidium.' : S.region && !S.region.trade ? S.region.message : '';
  S.blockNote = Boolean(off);
  for (const [gid, nid, simple] of [['dx-go', 'dx-note', false], ['dx-s-go', 'dx-s-note', true]]) {
    const go = el(gid), lab = go.querySelector('span'), note = el(nid);
    if (off) { go.disabled = true; lab.textContent = S.region && !S.region.trade ? 'Not available here' : 'Opening soon'; note.textContent = off; if (!dexOn()) { const a = document.createElement('a'); a.href = NOIDIUM_URL; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = ' Open Noidium'; a.dataset.noidium = ''; note.append(a); } continue; }
    if (S.limit && !simple) { go.disabled = true; lab.textContent = 'Limit orders not available'; continue; }
    if (!IS_DESKTOP_APP && !S.wallet) { go.disabled = false; lab.textContent = 'Connect wallet'; continue; }
    if (S.via === 'site') { go.disabled = true; lab.textContent = phoneBrowser() ? 'Swaps: in the app, soon' : 'Swaps: in your extension or app'; if (note) note.textContent = phoneBrowser() ? PHONE_SWAP_SOON : SITE_SWAP; continue; }
    if (S.q && (S.q.priceImpact ?? 0) > IMPACT_BLOCK) { go.disabled = true; lab.textContent = 'Price impact over 15%'; continue; }
    go.disabled = S.busy || !S.q; lab.textContent = S.busy ? (onPhone() ? 'Approve on your phone…' : 'Waiting for your wallet…') : simple ? 'Swap' : S.side === 'buy' ? 'Review buy' : 'Review sell';
  }
  ['dx-cancel', 'dx-s-cancel'].map(el).forEach(c => { if (c) c.hidden = !S.busy || IS_DESKTOP_APP; });
}
const provider = () => (window.parano1d && window.parano1d.isParano1dWorld ? window.parano1d : window.Parano1dConnect || null);
const phoneBrowser = () => { try { return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820; } catch { return false; } };
export const usesSiteWallet = () => !IS_DESKTOP_APP && phoneBrowser() && !(window.parano1d && window.parano1d.isParano1dWorld) && !(window.Parano1dConnect?.phoneReady?.());
export const PHONE_SWAP_SOON = 'On a phone, swaps are approved in the Parano1d app. Linking the App Store app to websites is coming soon. On a computer, use the Chrome extension.';
export const SITE_SWAP = 'Swaps are approved in a wallet that holds your key: the Chrome extension, the Desktop Wallet or the Parano1d app. Tap your wallet at the top, then Change wallet, to pick one.';
const extInstalled = () => !!(window.parano1d && window.parano1d.isParano1dWorld);
const pickedOther = () => { try { const v = window.Parano1dConnect?.wallet?.(); return v && v !== 'web' ? v : null; } catch { return null; } };
async function siteFirst(ctx) { if (IS_DESKTOP_APP || extInstalled() || pickedOther()) return null; return siteWallet(ctx); }
export async function siteWallet(ctx) {
  const V = await import('../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); if (!(await V.exists())) return null;
  const a = ctx?.state?.address; return a && (await V.wallets()).some(w => w.addresses?.[0]?.address === a) ? a : null;
}
export const NO_SITE_WALLET = 'Create or import your wallet on this site first (Wallet in the menu), then come back. On a computer you can also use the Chrome extension or the Desktop Wallet.';
async function connectVia() {
  const p = provider(); if (!p) throw new Error('Install the Parano1d World extension or open the Desktop Wallet to trade here.');
  const acc = await p.request({ method: 'p1w_requestAccounts' }); if (!Array.isArray(acc) || !acc[0]) throw new Error('No wallet was connected.');
  S.wallet = acc[0]; S.via = null; paintConn();
}
async function connect() {
  { const a = await siteFirst(S.ctx); if (a) { S.wallet = a; S.via = 'site'; paintConn(); return; } }
  if (usesSiteWallet()) throw new Error(NO_SITE_WALLET);
  const p = provider(); if (!p) throw new Error('Install the Parano1d World extension or open the Desktop Wallet to trade here.');
  const acc = await p.request({ method: 'p1w_requestAccounts' }); if (!Array.isArray(acc) || !acc[0]) throw new Error('No wallet was connected.');
  S.wallet = acc[0]; paintConn();
}
const SHORT_NAME = { site: 'Web wallet', ext: 'Extension', web: 'Web wallet', desktop: 'Desktop', ios: 'iPhone', android: 'Android' };
const connVia = () => { if (S.via === 'site') return 'site'; try { return window.Parano1dConnect?.wallet?.() || (window.parano1d?.isParano1dWorld ? 'ext' : null); } catch { return null; } };
const WALLET_NAME = { site: 'Web wallet (this site)', ext: 'Chrome extension', web: 'Web wallet', desktop: 'Desktop Wallet', ios: 'iPhone app', android: 'Android app' };
const shortA = a => a.slice(0, 4) + '…' + a.slice(-4);
function paintConn() {
  const b = el('dx-conn'), bar = el('dx-barconn'), root = el('dx-root'); if (!b) return;
  if (IS_DESKTOP_APP) { const a = S.ctx?.state?.address; b.textContent = a ? '● ' + shortA(a) : 'Desktop Wallet'; b.classList.toggle('on', !!a); b.disabled = true; if (bar) bar.hidden = true; return; }
  const on = !!S.wallet; if (on) rememberConn(S.wallet, S.via === 'site' ? 'site' : 'link');
  const pz = on && S.via !== 'site' && connPaused();
  b.classList.toggle('on', on); b.classList.toggle('paused', !!pz); b.textContent = pz ? '● Wallet locked · open the app' : on ? '● Connected · ' + (SHORT_NAME[connVia()] || shortA(S.wallet)) : 'Connect wallet'; b.setAttribute('aria-label', on ? 'Connected wallet ' + S.wallet + '. Open wallet menu' : 'Connect wallet');
  if (bar) bar.hidden = on; root?.classList.toggle('dx-noconn', !on);
}
async function connMenu() {
  const b = el('dx-conn'), m = el('dx-connmenu'); if (!b || !m || IS_DESKTOP_APP) return;
  if (!S.wallet) { try { await connect(); loadBalances(); } catch (e) { ['dx-err', 'dx-s-err'].forEach(i => { const x = el(i); if (x) x.textContent = e.message; }); } paintButton(); return; }
  const open = m.hidden; m.hidden = !open; b.setAttribute('aria-expanded', String(open)); if (!open) return;
  const via = connVia();
  setHTML(m, `<p><small>Connected with</small><b>${esc(WALLET_NAME[via] || 'Your wallet')}</b><span class="mono">${esc(shortA(S.wallet))}</span></p>${window.Parano1dConnect && !(via === 'site' && usesSiteWallet()) ? '<button type="button" data-cm="switch">Change wallet</button>' : ''}<button type="button" data-cm="off" class="bad">Disconnect</button>`);
  m.querySelectorAll('[data-cm]').forEach(x => x.onclick = async () => {
    m.hidden = true; b.setAttribute('aria-expanded', 'false');
    if (S.via !== 'site') { try { await provider()?.request({ method: 'p1w_disconnect' }); } catch {} }
    S.wallet = null; S.via = null; S.bal = null; forgetConn(); paintConn(); paintButton(); paintAll();
    if (x.dataset.cm === 'switch') { try { const v = await window.Parano1dConnect.choose(); if (v) { await connectVia(); loadBalances(); } } catch (e) { const er = el('dx-err'); if (er) er.textContent = e.message; } paintButton(); }
  });
}
function request() {
  const q = S.q; if (!q) return null;
  const h = Number(S.d?.status?.height); if (!Number.isSafeInteger(h) || h <= 0) return null;
  const bps = effBps(); if (bps === null || q.slippageBps !== bps) return null;
  if (onPhone()) return { action: 'trade', asset_id: S.id, buy: S.side === 'buy', gross_input: String(q.payMicro), slippage_bps: bps };
  return { action: 'trade', asset_id: S.id, buy: S.side === 'buy', gross_input: q.payMicro, minimum_output: q.minimumMicro, slippage_bps: bps, valid_until: h + 30 };
}
function onPhone() { if (IS_DESKTOP_APP || (window.parano1d && window.parano1d.isParano1dWorld)) return false; try { return ['ios', 'android'].includes(window.Parano1dConnect?.wallet?.()); } catch { return false; } }
const SLIP_KEY = 'p1w_dex_protect_v1', SLIP_MIN = 10, SLIP_MAX = 1500, SLIP_WARN = 500, PHONE_BPS = [300, 100, 50];
export const parseSlip = t => { const m = /^\s*(\d{1,2})(?:\.(\d{1,2}))?\s*%?\s*$/.exec(String(t ?? '')); if (!m) return { error: 'Enter a number from 0.1 to 15, such as 2 or 7.5.' };
  const bps = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2)); if (bps > SLIP_MAX) return { error: 'The most you can set is 15%.' }; if (bps < SLIP_MIN) return { error: 'The least you can set is 0.1%.' }; return { bps }; };
const savedSlip = () => { try { const v = Number(localStorage.getItem(SLIP_KEY)); return Number.isInteger(v) && v >= SLIP_MIN && v <= SLIP_MAX ? v : null; } catch { return null; } };
const effBps = () => onPhone() && !PHONE_BPS.includes(S.bps) ? (PHONE_BPS.find(v => v <= S.bps) ?? null) : S.bps;
function paintSlip(err = '') {
  const root = el('dx-root'); if (!root) return; const custom = ![50, 100, 300].includes(S.bps) || S.slipOpen, eff = effBps();
  root.querySelectorAll('.dx-prot button').forEach(x => { const on = x.dataset.bps === 'custom' ? custom : !custom && Number(x.dataset.bps) === S.bps; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  root.querySelectorAll('.dx-slip-box').forEach(x => { x.hidden = !custom; });
  const line = err || (eff === null ? 'Your phone app takes 0.5% or more. Choose 0.5%, 1% or 3% to trade from your phone.'
    : eff !== S.bps ? `Your phone app takes 0.5%, 1% or 3% for now, so this swap uses ${eff / 100}% (tighter than your ${S.bps / 100}%).`
    : S.bps > SLIP_WARN ? `You could get up to ${S.bps / 100}% less than quoted. Bots look for this gap.` : '');
  root.querySelectorAll('.dx-slip-warn').forEach(w => { w.hidden = !line; w.textContent = line; w.dataset.kind = err ? 'error' : eff !== S.bps ? 'info' : 'warn'; });
}
function setSlip(bps, keepOpen = false) { S.bps = bps; S.slipOpen = keepOpen; try { localStorage.setItem(SLIP_KEY, String(bps)); } catch {} paintSlip(); quoteNow(); paintAll(); }
async function go(ctx) {
  const errs = ['dx-err', 'dx-s-err'].map(el), say = t => errs.forEach(e => { e.textContent = t; }); say('');
  if (!IS_DESKTOP_APP && !S.wallet) { try { await connect(); loadBalances(); } catch (e) { say(e.message); } paintButton(); return; }
  const q = quoteNow(), req = request(); if (q && !req && effBps() === null) { say('Your phone app takes price protection of 0.5% or more. Choose 0.5%, 1% or 3%.'); return; } if (!q || !req) return;
  if ((q.priceImpact ?? 0) > IMPACT_BLOCK) return;
  S.sentUntil = 0; S.busy = true; const ticket = S.ticket = (S.ticket || 0) + 1; paintButton();
  if (onPhone()) ['dx-note', 'dx-s-note'].map(el).forEach(n => { if (n) n.textContent = 'Approve on your phone. Large trades take one extra step there: your key passphrase, or typing the amount. Check the 6-digit code matches.'; });
  try {
    if (S.via === 'site') throw new Error(phoneBrowser() ? PHONE_SWAP_SOON : SITE_SWAP);
    if (IS_DESKTOP_APP) await desktopSwap(ctx, req, q);
    else {
      const ask = provider().request({ method: 'p1w_nativeRequest', params: [{ request: req }] });
      let stopped = false; ask.then(r => { const t = r?.txid || r?.result?.txid; if (stopped && /^[0-9a-f]{64}$/.test(t || '')) sent(t); }, () => {});
      const r = await Promise.race([ask, new Promise((_, no) => { S.stop = why => { stopped = true; no(Object.assign(new Error(why), { code: 'stop' })); }; setTimeout(() => S.ticket === ticket && S.stop?.('timeout'), 15 * 60e3); })]);
      sent(r?.txid || r?.result?.txid); }
  } catch (e) {
    if (e?.code === 'stop' || (e?.code === 4001 && /Cancelled on this site/.test(e?.message || ''))) {
      say(e?.message === 'timeout' ? 'No answer from your wallet in 15 minutes, so this request ended here. If your wallet approves it later, the result shows here.' : 'Cancelled here. If your wallet already approved it, the result shows here.');
    } else say(e?.code === 4001 ? 'You rejected it in your wallet. Nothing was signed.' : e?.code === 4200 && onPhone() ? 'Trade approvals are off for this site in your wallet. Turn on "Trade approvals from this site" in the app\'s Website sessions, then try again. Nothing was signed.' : (e?.message || 'The swap did not go through.')); }
  finally { if (S.ticket === ticket) { S.stop = null; S.busy = false; paintButton(); } }
}
function cancelWait() { if (!S.busy) return; try { window.Parano1dConnect?.stopWaiting?.(); } catch {} S.stop?.('cancel'); }
window.addEventListener('parano1d:late', e => { const d = e.detail || {}; const t = d.result?.txid || d.result?.result?.txid; if (d.method === 'p1w_nativeRequest' && /^[0-9a-f]{64}$/.test(t || '') && el('dx-go')) { ['dx-err', 'dx-s-err'].map(el).forEach(x => { if (x) x.textContent = ''; }); sent(t); } });
const MINE = 'p1w_dex_mine_v1';
function mine(id) { try { return (JSON.parse(Sealed.get(MINE) || '[]') || []).filter(x => x && x.id === id && Number.isFinite(x.p) && Number.isFinite(x.t)); } catch { return []; } }
function remember(q) {
  try { const all = JSON.parse(Sealed.get(MINE) || '[]') || [], noid = Number(q.side === 'buy' ? q.pay : q.receive), tok = Number(q.side === 'buy' ? q.receive : q.pay);
    if (!(noid > 0 && tok > 0)) return; all.push({ id: S.id, side: q.side, noid, tok, p: noid / tok, t: Date.now() }); Sealed.set(MINE, JSON.stringify(all.slice(-200))); } catch {  }
}
function paintOrders() {
  const box = el('dx-orders'); if (!box) return; const me = mine(S.id).slice(-8).reverse(); if (!me.length) return;
  setHTML(box, '<div class="pw9-tape">' + me.map(x => `<div class="r"><span class="${x.side === 'buy' ? 'pw9-up' : 'pw9-dn'}">${x.side === 'buy' ? 'Buy' : 'Sell'} · ${px(x.p)}</span><span>${num(x.noid, 2)} NOID</span><span class="pw9-muted">${new Date(x.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></div>`).join('') + '</div><p class="pw9-note">Sent from this device; see Activity for whether each one filled.</p>');
}
function paintMine() {
  paintOrders(); if (!S.chart) return; const D = S.chart.state.data || [], me = mine(S.id); if (!D.length || !me.length) return S.chart.setMarks([], null);
  const at = t => { let k = 0; for (let i = 0; i < D.length; i++) if (D[i].t <= t) k = i; return k; };
  const fmtN = v => num(v, 0);
  const marks = me.filter(x => x.t >= D[0].t).map(x => ({ i: at(x.t), side: x.side, label: `${x.side === 'buy' ? 'Buy' : 'Sell'} ${fmtN(x.side === 'buy' ? x.noid : x.tok, x.side === 'buy' ? 'NOID' : 'T')}` }));
  const buys = me.filter(x => x.side === 'buy'), tok = buys.reduce((a, x) => a + x.tok, 0), avg = tok ? buys.reduce((a, x) => a + x.noid, 0) / tok : null;
  S.chart.setMarks(marks, avg ? { p: avg, label: 'Your average buy' } : null);
}
function sent(txid) {
  S.sentUntil = Date.now() + 120e3;
  if (S.q) { remember(S.q); paintMine(); }
  loadBalances(); const n = el(modeNow() === 'simple' ? 'dx-s-note' : 'dx-note'); n.textContent = ''; el('dx-orders').textContent = 'Swap sent. It fills within about 15 minutes or expires; see Activity for its status.'; const b = document.createElement('b'); b.textContent = 'Sent to the network. '; n.append(b);
  import('../core/share-x.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => { const w = document.createElement('span'); w.className = 'dx-share'; setHTML(w, m.xShare(`I just swapped ${safeLabel(tk())} on the Parano1d World DEX. On-chain, from my own wallet. #NOID`, '#Swap/' + S.id, 'Share', 'sm')); n.append(w); }).catch(() => {});
  if (/^[0-9a-f]{64}$/.test(txid || '')) import('../core/watch-alerts.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(w => w.watchTx(txid, { title: 'Trade confirmed', body: `Your swap of ${safeLabel(tk())} is in a block.`, kind: 'trade-done' })).catch(() => {});
  if (/^[0-9a-f]{64}$/.test(txid || '')) { const a = document.createElement('a'); a.href = '#Explorer/tx/' + txid + '?check'; a.textContent = 'Follow and check it in this browser'; n.append(a); }
}
async function desktopSwap(ctx, req, q) {
  const V = await import('../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { planNative, authorizeAndSubmit } = await import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { reviewPayment } = await import('./payment-review.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { approvalOk, reviewDigest } = await import('../core/payment-approval.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  const owner = ctx.state.address, w = (await V.wallets()).find(x => x.addresses?.[0]?.address === owner);
  if (!w) throw new Error('Open the wallet you want to trade with first (its key must be in this app).');
  const plan = await planNative(owner, req);
  const pay = `${q.pay.replace(/\.?0+$/, '')} ${q.side === 'buy' ? 'NOID' : safeLabel(tk())}`, recv = `${q.minimumReceived.replace(/\.?0+$/, '')} ${q.side === 'buy' ? safeLabel(tk()) : 'NOID'}`;
  const fee = fmtMicro(BigInt(plan.fee)).replace(/\.?0+$/, '') + ' NOID', unit = q.side === 'buy' ? 'NOID' : safeLabel(tk()), amount = q.pay.replace(/\.?0+$/, '');
  const extra = [['You receive at least', recv], ['Expected', `${q.receive.replace(/\.?0+$/, '')} ${q.side === 'buy' ? safeLabel(tk()) : 'NOID'}`], ['Price protection', `${(effBps() ?? S.bps) / 100}% · fills at or above the minimum, or not at all`],
    ['Price impact', q.priceImpact == null ? '—' : (q.priceImpact * 100).toFixed(2) + '%'], ['Pool', `${safeLabel(tk())} / NOID · asset ${S.id.slice(0, 6)}…${S.id.slice(-4)}`], ['Expires', `at block ${req.valid_until.toLocaleString('en-US')} (about 15 minutes)`], ['From', `${w.nickname} · ${owner.slice(0, 6)}…${owner.slice(-4)}`]];
  const ok = await reviewPayment({ title: q.side === 'buy' ? 'Swap: buy' : 'Swap: sell', to: owner, amount, unit, fee, total: fee, extra, action: 'Sign swap' });
  if (!approvalOk(ok, { to: owner, amount, digest: await reviewDigest({ to: owner, amount, unit, fee, total: fee }) })) throw Object.assign(new Error('Not approved. Nothing was signed.'), { code: 4001 });
  const r = await authorizeAndSubmit({ walletId: w.id, owner, to: owner, units: q.side === 'buy' ? q.payMicro : '0', plan, kind: 'token', label: `Swap · ${pay} → ${recv}`, noidOut: q.side === 'buy' ? q.payMicro : '0', home: false });
  if (!r.ok && !r.signed) throw new Error(r.error || 'The swap did not go through.');
  sent(plan.review?.txid);
}

let LIST = { at: 0, markets: [], listed: null };
async function markets(then) {
  if (Date.now() - LIST.at < 30000 && LIST.markets.length) { if (LIST.named) return LIST; }
  const r = await apiGet('/api/explorer/markets?limit=500&sort=liquidity'); const d = r.data || r, L = await listing().catch(() => null), raw = (d.markets || []).slice(0, 300);
  const build = metas => { const all = raw.map(m => { const md = metas?.get(m.assetId); return { ...m, name: md?.name || m.label || 'Token ' + m.assetId.slice(0, 6), symbol: md?.symbol || '', official: isOfficial(m) }; });
    return { at: Date.now(), markets: all.filter(m => !impersonates(m.name, m.assetId, L)), hidden: all.filter(m => impersonates(m.name, m.assetId, L)).length, listed: L, named: Boolean(metas) }; };
  const metaP = Promise.all(raw.map(async m => [m.assetId, m.metadataHash && !/^0+$/.test(m.metadataHash) ? await assetMeta(m.metadataHash).catch(() => null) : null])).then(x => new Map(x));
  if (!then) { LIST = build(await metaP); return LIST; }
  LIST = build(null); metaP.then(metas => { LIST = build(metas); then(LIST); }, () => {}); return LIST;
}
export async function defaultPair() { const l = await markets(); return l.markets[0]?.assetId || null; }
const hue = id => (parseInt(String(id || '0').slice(0, 6), 16) || 0) % 360;
const hues = r => { r?.querySelectorAll('[data-h]').forEach(e => e.style.setProperty('--h', e.dataset.h)); };
function coin(m, cls = '') { return `<span class="sw-coin tk dx-c ${cls}" data-h="${hue(m.assetId)}" aria-hidden="true"${m.metadataHash && !/^0+$/.test(m.metadataHash) && logosOn() ? ` data-meta="${esc(m.metadataHash)}"` : ''}>${esc(safeLabel(m.name).slice(0, 2).toUpperCase())}</span>`; }
const nameHtml = m => `${esc(safeLabel(m.name))}${m.official ? officialBadge() : ''}${m.symbol ? ` <span class="pw9-sym">${esc(m.symbol)}</span>` : ''}`;
const byName = (a, b) => safeLabel(a.name).localeCompare(safeLabel(b.name), 'en', { sensitivity: 'base' }) || String(a.assetId).localeCompare(String(b.assetId));
const TVIEWS = [['name', 'Name A–Z'], ['vol', '24h volume'], ['chgd', '24h change: high to low'], ['chga', '24h change: low to high'], ['new', 'Date created']];
const TVSORT = { name: byName, vol: (a, b) => (b.volume24hNoid ?? -1) - (a.volume24hNoid ?? -1) || byName(a, b), chgd: (a, b) => (b.change24h ?? -9) - (a.change24h ?? -9) || byName(a, b),
  chga: (a, b) => (a.change24h ?? 9) - (b.change24h ?? 9) || byName(a, b), new: (a, b) => Number(b.createdOrder ?? 0) - Number(a.createdOrder ?? 0) || byName(a, b) };
const tvNow = () => { try { const v = localStorage.getItem('p1w_dex_view'); return TVSORT[v] ? v : 'name'; } catch { return 'name'; } };
function paintTicker(l) {
  const t = el('dx-ticker'); if (!t) return; const v = tvNow();
  document.querySelectorAll('[data-tv]').forEach(b => { const on = b.dataset.tv === v; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.onclick = () => { try { localStorage.setItem('p1w_dex_view', b.dataset.tv); } catch {} paintTicker(l); }; });
  const list = l.markets.filter(m => m.price != null).sort(TVSORT[v]).slice(0, 40);
  if (!list.length) { setHTML(t, '<span class="pw9-muted pw9-tk-empty">No tokens yet.</span>'); t.classList.add('still'); return; }
  const one = list.map(m => `<a href="#Swap/${esc(m.assetId)}">${coin(m, 'pw9-ico')}<b>${esc(safeLabel(m.name))}${m.official ? officialBadge() : ''}</b><em>${px(m.price)}</em><i class="${(m.change24h ?? 0) >= 0 ? 'pw9-up' : 'pw9-dn'}">${pct(m.change24h)}</i></a>`).join('');
  setHTML(t, `${one}<span class="pw9-tk-copy" aria-hidden="true">${one.replace(/<a /g, '<a tabindex="-1" ')}</span>`);
  t.classList.toggle('still', list.length < 3); t.dataset.n = String(list.length); hues(t); fillAssetMedia(t, alive);
}
function paintList(l) {
  const q = (el('dx-q')?.value || '').trim().toLowerCase(), rows = l.markets.filter(m => !q || m.name.toLowerCase().includes(q) || (m.symbol || '').toLowerCase().includes(q) || m.assetId.startsWith(q)).slice(0, 120);
  setHTML(el('dx-rows'), rows.map(m => `<a class="dx-row${m.assetId === S.id ? ' on' : ''}" role="option" aria-selected="${m.assetId === S.id}" href="#Swap/${esc(m.assetId)}">${coin(m)}<span><b>${nameHtml(m)}</b><small>${esc(listingFact(l.listed, m.assetId, m.issuer) || (m.stage === 'pool' ? 'Permanent pool' : 'Launch curve'))}</small></span><em>${px(m.price)}</em><i class="${(m.change24h ?? 0) >= 0 ? 'pw9-up' : 'pw9-dn'}">${pct(m.change24h)}</i><small class="hide-m">${m.liquidityNoid == null ? '—' : num(m.liquidityNoid, 0) + ' NOID'}</small></a>`).join('') || '<p class="muted">No token matches that search.</p>');
  el('dx-hidden').textContent = hiddenText(l); hues(el('dx-rows')); fillAssetMedia(el('dx-rows'), alive);
}
const hiddenText = l => (l.hidden ? `${l.hidden} look-alike token${l.hidden === 1 ? '' : 's'} hidden: ${l.hidden === 1 ? 'its name copies' : 'their names copy'} NOID or a token listed by parano1d.org.` : '');
function paintTokens(l) {
  const body = el('dx-tok'); if (!body) return; const q = (el('dx-tq')?.value || '').trim().toLowerCase();
  const by = { name: byName, price: (a, b) => (b.price ?? -1) - (a.price ?? -1), chg: (a, b) => (b.change24h ?? -9) - (a.change24h ?? -9), chga: (a, b) => (a.change24h ?? 9) - (b.change24h ?? 9), liq: (a, b) => (b.liquidityNoid ?? -1) - (a.liquidityNoid ?? -1), vol: (a, b) => (b.volume24hNoid ?? -1) - (a.volume24hNoid ?? -1), up: (a, b) => (b.change24h ?? -9) - (a.change24h ?? -9), dn: (a, b) => (a.change24h ?? 9) - (b.change24h ?? 9), new: (a, b) => Number(b.createdOrder ?? 0) - Number(a.createdOrder ?? 0) }[S.sort] || (() => 0);
  const rows = l.markets.filter(m => !q || m.name.toLowerCase().includes(q) || (m.symbol || '').toLowerCase().includes(q) || m.assetId.startsWith(q)).sort(by).slice(0, 200);
  setHTML(body, rows.map(m => `<tr><td><div class="nm">${coin(m)}<div><b>${nameHtml(m)}</b><small>${esc(listingFact(l.listed, m.assetId, m.issuer) || m.assetId.slice(0, 6) + '…' + m.assetId.slice(-4))}</small></div></div></td><td><b>${px(m.price)}</b><div class="pw9-muted dx-small">${usd(m.price)}</div></td><td class="${(m.change24h ?? 0) >= 0 ? 'pw9-up' : 'pw9-dn'}">${pct(m.change24h)}</td><td class="hide-m">${Number.isFinite(m.volume24hNoid) ? amtU(m.volume24hNoid) : '—'}</td><td class="hide-m">${amtU(m.marketCapNoid)}</td><td class="hide-m">${amtU(m.liquidityNoid)}</td><td class="hide-m"><span class="pw9-badge${m.stage === 'pool' ? ' ok' : ''}">${m.stage === 'pool' ? 'Pool' : 'Curve'}</span></td><td><a class="pw9-chip on" href="#Swap/${esc(m.assetId)}" data-trade>Trade</a></td></tr>`).join('') || '<tr><td colspan="8" class="muted">No token matches that search.</td></tr>');
  el('dx-tok-n').textContent = `${rows.length} of ${l.markets.length} tokens · every price read from our node · anyone can create a token, and tokens can lose all value. ${hiddenText(l)}`;
  hues(body); fillAssetMedia(body, alive);
}
function closeSheet() { el('dx-form')?.classList.remove('sheet-open'); const s = el('dx-scrim'); if (s) s.hidden = true; document.body.classList.remove('pw9-sheet'); }
let docWired = false;
function setMode(m) {
  const root = el('dx-root'); if (!root || !MODES.includes(m)) return; try { localStorage.setItem('p1w_dex_mode', m); } catch {} closeSheet();
  MODES.forEach(x => root.classList.toggle('dx-m-' + x, x === m)); el('dx-title').textContent = TITLE[m]; el('dx-list').hidden = true;
  root.querySelectorAll('.dx-seg [data-mode]').forEach(x => { x.classList.toggle('on', x.dataset.mode === m); x.setAttribute('aria-selected', String(x.dataset.mode === m)); });
  if (m === 'pro') S.chart?.draw(); if (m === 'simple' && S.d) drawArea(S.d); if (m === 'tokens') paintTokens(LIST);
}
export function attachPair(ctx, id) {
  clearInterval(S.timer); Object.assign(S, { fee: null, id, ctx, d: null, q: null, amount: '', wallet: null, via: null, busy: false, name: '', meta: '', bal: null, limit: false, sort: 'name' });
  const root = el('dx-root'); if (!root) return;
  fetch('/api/region', { redirect: 'error', cache: 'no-store' }).then(r => r.json()).then(j => { S.region = j && typeof j.trade === 'boolean' ? j : null; if (alive()) paintAll(); }, () => {});
  fetch('/api/explorer/price', { redirect: 'error', cache: 'no-store', credentials: 'omit' }).then(r => r.json()).then(r => { const u = Number(r?.usd); if (u > 0 && alive()) { S.usd = u; if (S.d) { paintHead(S.d); ladder(S.d); } paintAll(); } }, () => {});
  apiGet('/api/explorer/fee').then(r => { const f = Number((r.data || r).feeMicro); if (Number.isSafeInteger(f) && alive()) { S.fee = f / 1e6; paintAll(); } }, () => {});
  root.querySelectorAll('.pw9-bs button').forEach(b => b.onclick = () => setSide(b.dataset.side));
  root.querySelectorAll('.dx-seg [data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  root.querySelectorAll('.pw9-tabs [data-ot]').forEach(b => b.onclick = () => { S.limit = b.dataset.ot === 'limit'; root.querySelectorAll('.pw9-tabs [data-ot]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
    el('dx-err').textContent = S.limit ? "Limit orders aren't part of the Parano1d market yet. A market swap fills at or above your minimum within about 15 minutes, or not at all." : ''; paintAll(); });
  root.querySelectorAll('.pw9-mtabs [data-m]').forEach(b => b.onclick = () => { root.querySelectorAll('.pw9-mtabs button').forEach(x => x.classList.toggle('on', x === b)); root.querySelector('.pw9-under').dataset.show = b.dataset.m; });
  const pick = () => { const L = el('dx-list'), open = L.hidden; L.hidden = !open; el('dx-pick').setAttribute('aria-expanded', String(open)); if (open) { el('dx-q').value = ''; paintList(LIST); el('dx-q').focus(); } };
  el('dx-pick').onclick = pick; el('dx-s-get-t').onclick = pick;
  el('dx-q').oninput = () => paintList(LIST); el('dx-tq').oninput = () => paintTokens(LIST);
  el('dx-tok').onclick = e => { if (e.target.closest('[data-trade]')) { try { localStorage.setItem('p1w_dex_mode', 'pro'); } catch {} } };
  root.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { S.sort = b.dataset.sort; root.querySelectorAll('[data-sort]').forEach(x => x.classList.toggle('on', x === b)); paintTokens(LIST); });
  { const show = l => { if (alive()) { paintTicker(l); paintTokens(l); if (!el('dx-list').hidden) paintList(l); } }; markets(show).then(show, () => {}); }
  { const saved = savedSlip(); if (saved !== null) S.bps = saved; S.slipOpen = false; const inputs = [...root.querySelectorAll('.dx-slip-in')];
    const show = except => inputs.forEach(i => { if (i !== except) i.value = [50, 100, 300].includes(S.bps) ? '' : String(S.bps / 100); }); show(null);
    inputs.forEach(inp => { inp.oninput = () => { if (inp.value.trim() === '') return paintSlip(); const r = parseSlip(inp.value); if (r.error) return paintSlip(r.error); setSlip(r.bps, true); show(inp); }; });
    root.querySelectorAll('.dx-prot button').forEach(b => b.onclick = () => {
      if (b.dataset.bps === 'custom') { S.slipOpen = true; paintSlip(); b.parentElement.querySelector('.dx-slip-in')?.focus(); return; }
      inputs.forEach(i => { i.value = ''; }); setSlip(Number(b.dataset.bps)); });
    paintSlip(); }
  el('dx-amt').oninput = e => setAmount(e.target.value, 'pro'); el('dx-s-amt').oninput = e => setAmount(e.target.value, 'simple');
  root.querySelectorAll('[data-pct]').forEach(b => b.onclick = () => setShare(Number(b.dataset.pct)));
  el('dx-range').oninput = e => setShare(Number(e.target.value));
  el('dx-flip').onclick = () => setSide(S.side === 'buy' ? 'sell' : 'buy');
  siteFirst(ctx).then(a => { if (a && alive() && !S.wallet) { S.wallet = a; S.via = 'site'; paintConn(); loadBalances(); paintButton(); } }, () => {});
  if (!IS_DESKTOP_APP && !S.wallet && window.parano1d?.isParano1dWorld) window.parano1d.request({ method: 'p1w_accounts' }).then(a => { if (Array.isArray(a) && a[0] && alive()) { S.wallet = a[0]; loadBalances(); paintButton(); } }, () => {});
  const useConn = w => { if (!alive()) return false; if (!S.wallet) { S.wallet = w.addr; S.via = w.via === 'site' ? 'site' : null; paintConn(); loadBalances(); paintButton(); } };
  if (!IS_DESKTOP_APP) { restoreConn(ctx).then(w => { if (w) useConn(w); }, () => {}); watchReturn(ctx, useConn, () => !alive() || !!S.wallet, now => { if (!alive()) return false; if (!now && S.wallet && S.via !== 'site') { S.wallet = null; S.via = null; paintButton(); } paintConn(); }); }
  el('dx-conn').onclick = () => connMenu(); el('dx-barconn').onclick = () => connMenu(); paintConn();
  closeSheet();
  if (!docWired) { docWired = true; document.addEventListener('keydown', e => { if (e.key === 'Escape' && el('dx-form')?.classList.contains('sheet-open')) closeSheet(); });
  document.addEventListener('pointerdown', e => { const m = el('dx-connmenu'); if (m && !m.hidden && !e.target.closest('.pw9-connwrap')) { m.hidden = true; el('dx-conn')?.setAttribute('aria-expanded', 'false'); } }); }
  root.addEventListener('click', e => { if (e.target.closest?.('[data-flip]')) flipUnit(); if (e.target.closest?.('[data-dx-cancel]')) cancelWait(); });
  el('dx-go').onclick = () => go(ctx); el('dx-s-go').onclick = () => go(ctx);
  const sheet = side => { setSide(side); el('dx-form').classList.add('sheet-open'); el('dx-scrim').hidden = false; el('dx-amt').focus({ preventScroll: true }); };
  root.querySelectorAll('#dx-bar [data-side]').forEach(b => b.onclick = () => sheet(b.dataset.side));
  el('dx-x').onclick = closeSheet; el('dx-scrim').onclick = closeSheet;
  const first = async () => {
    try {
      const d = await load(); if (!alive() || S.id !== id) return; S.d = d;
      const L = await listing().catch(() => null), meta = d.summary.metadataHash, md = meta && !/^0+$/.test(meta) ? await assetMeta(meta).catch(() => null) : null;
      S.meta = meta && !/^0+$/.test(meta) ? meta : ''; S.name = md?.name || d.summary.label || 'Token ' + id.slice(0, 6); S.official = isOfficial({ assetId: id, issuer: d.state.issuer }); S.symbol = md?.symbol || '';
      const fake = impersonates(S.name, id, L), fact = fake ? 'Hidden from Markets: its name ' + fake + '.' : listingFact(L, id, d.state.issuer);
      el('dx-fact').textContent = fact; all('.dx-fact', e => { e.textContent = fact ? fact + '.' : ''; });
      all('.dx-logo', e => { if (!e.closest('.pw9-tok')) e.textContent = safeLabel(S.name).slice(0, 2).toUpperCase(); e.classList.add('dx-c'); e.style.setProperty('--h', hue(id)); });
      if (meta && !/^0+$/.test(meta) && logosOn()) { all('.dx-logo', e => { if (!e.closest('.pw9-tok')) e.dataset.meta = meta; }); fillAssetMedia(root, alive); }
      paintHead(d); ladder(d); tape(d); setSide(S.side); loadBalances(); setMode(modeNow());
      const { create } = await import('../core/chart-pro.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
      S.chart = create(el('dx-chart'), { data: candlesOf(d), pair: safeLabel(S.name) + ' / NOID', tf: S.tf, height: window.innerWidth < 900 ? 380 : 520, bars: window.innerWidth < 900 ? 48 : 110,
        indicators: hasVol(d) ? [['sma', { n: 7 }], ['sma', { n: 25 }], ['vol']] : [['sma', { n: 7 }], ['sma', { n: 25 }]],
        onReady: () => paintMine(),
        onTimeframe: tf => { const t = { '1D': '1d', '1W': '1w' }[tf] || tf; if (!['1m', '5m', '15m', '1h', '4h', '1d', '1w'].includes(t)) return; S.tf = t; refresh(true); } }); paintMine();
    } catch (e) { if (alive()) { el('dx-n').textContent = 'Market not available'; ['dx-err', 'dx-s-err'].forEach(i => { el(i).textContent = e.message; }); } }
  };
  let busy = false, seq = 0, applied = 0, lastAt = Date.now();
  const hot = () => { const d = S.d; if (!d) return false; if (d.state?.stage === 'curve') return true; const f = d.flows || [], t = f.length ? Math.max(...f.map(x => Number(x.time) || 0)) : 0; return t * 1000 > Date.now() - 600_000; };
  const refresh = async (full = false) => {
    if (!alive()) { clearInterval(S.timer); document.removeEventListener('visibilitychange', onVis); return; }
    if (!full && (busy || document.visibilityState === 'hidden')) return;
    busy = true; const my = ++seq; lastAt = Date.now();
    try { const d = await load(); if (!alive() || S.id !== id || my < applied) return; applied = my; S.d = d; paintHead(d); ladder(d); tape(d); quoteNow(); paintAll();
      if (S.chart) { S.chart.state.data = candlesOf(d); if (full) { S.chart.state.e = S.chart.state.data.length + 4; S.chart.state.s = Math.max(0, S.chart.state.e - 110); } else S.chart.follow(); paintMine(); S.chart.draw(); } } catch {}
    finally { if (my === seq) busy = false; }
  };
  const onVis = () => { if (document.visibilityState === 'visible') refresh(false); };
  document.addEventListener('visibilitychange', onVis);
  first(); S.timer = setInterval(() => { if (Date.now() - lastAt >= (hot() ? 2000 : 5000) - 50) refresh(false); }, 1000);
}
