import { remember as rememberConn, restore as restoreConn, watchReturn } from '../core/wallet-conn.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { watchPrice } from '../core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { refreshHoldings, cachedHoldings, tokensOf } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { fillAssetMedia, assetMeta } from '../core/assetmeta.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { serverLookupsOn } from '../core/privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { hasConsent, requestConsent } from './consent.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listing, impersonates } from '../core/asset-listing.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { safeLabel } from '../core/token-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { MARKET_DISCLOSURE } from '../core/noidium.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { usesSiteWallet, siteWallet, NO_SITE_WALLET } from './dex.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const H = { range: '1d', hist: null, usd: null, p: null, markets: [], names: new Map(), wallet: null, timer: null, bag: null, bagErr: '', circ: null, ctx: null, hover: null };
const RANGES = [['1d', '1D'], ['1w', '1W'], ['1m', '1M'], ['3m', '3M']];
const SORTS = [['az', 'Name A–Z'], ['up', '24h: high to low'], ['down', '24h: low to high']];
const tokSort = () => { try { const v = localStorage.getItem('p1w_dh_tsort'); return SORTS.some(s => s[0] === v) ? v : 'az'; } catch { return 'az'; } };
const chartKind = () => { try { return localStorage.getItem('p1w_dh_chart') === 'line' ? 'line' : 'candles'; } catch { return 'candles'; } };
const alive = () => Boolean(el('dh-root'));
const n2 = (v, d = 2) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const money = v => !Number.isFinite(v) ? '—' : v >= 1e9 ? '$' + n2(v / 1e9) + 'B' : v >= 1e6 ? '$' + n2(v / 1e6) + 'M' : v >= 1e4 ? '$' + n2(v / 1e3, 1) + 'K' : v >= 1 ? '$' + n2(v) : v > 0 ? '$' + v.toPrecision(3) : '$0.00';
const usdPx = v => !Number.isFinite(v) ? '—' : '$' + (v >= 1 ? n2(v, 2) : v >= 0.01 ? n2(v, 4) : v.toPrecision(4));
const noid = v => !Number.isFinite(v) ? '—' : (v >= 1e6 ? n2(v / 1e6) + 'M' : v >= 1e4 ? n2(v / 1e3, 1) + 'K' : n2(v, v >= 100 ? 0 : 2)) + ' NOID';
const tokPx = v => !Number.isFinite(v) ? '—' : v >= 1 ? n2(v, 4) : v >= 0.001 ? n2(v, 6) : v.toPrecision(4);
const pct = v => !Number.isFinite(v) ? '' : (v > 0 ? '+' : '') + n2(v, 2) + '%';
const hue = id => (parseInt(String(id || '0').slice(0, 6), 16) || 0) % 360;
const nameOf = m => H.names.get(m.assetId) || m.label || 'Token ' + m.assetId.slice(0, 6);
const coin = (id, meta, label, cls = '') => `<span class="sw-coin tk dx-c ${cls}" data-h="${hue(id)}" aria-hidden="true"${meta && !/^0+$/.test(meta) ? ` data-meta="${esc(meta)}"` : ''}>${esc(safeLabel(label).slice(0, 2).toUpperCase())}</span>`;
const NOID_COIN = (cls = '') => `<img class="dh-noid ${cls}" src="/brand/noid-coin-128.png" alt="" width="40" height="40"/>`;

export function renderHome() {
  return `<div class="pw9 dh" id="dh-root">
  <div class="pw9-head"><div><div class="pw9-eyebrow">Exchange · on the Parano1d network</div><h1>Markets.</h1></div>
   <div class="pw9-connwrap"><button type="button" class="pw9-conn" id="dh-conn">${IS_DESKTOP_APP ? 'Desktop Wallet' : 'Connect wallet'}</button></div></div>

  <div class="dh-top">
   <section class="dh-hero" aria-label="NOID price in US dollars">
    <div class="dh-glow" aria-hidden="true"></div>
    <div class="dh-hrow">
     <div class="dh-pair">${NOID_COIN()}<div><div class="dh-pairname">NOID <span>/ USD</span></div><div class="dh-sub"><i class="dh-live" aria-hidden="true"></i><span id="dh-upd">Live price</span></div></div></div>
     <div class="dh-ctl"><div class="dh-tf dh-kind" role="radiogroup" aria-label="Chart type">${[['candles', 'Candles', 'M7 4v16M7 8h-2v8h2M17 3v18M17 7h-2v6h2'], ['line', 'Line', 'M3 17l5-6 4 3 8-9']].map(([k, t, d]) => `<button type="button" role="radio" data-k="${k}" class="${chartKind() === k ? 'on' : ''}" aria-checked="${chartKind() === k}" title="${t}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${t}</span></button>`).join('')}</div>
     <div class="dh-tf" role="tablist" aria-label="Time range">${RANGES.map(([k, t]) => `<button type="button" role="tab" data-r="${k}" class="${k === H.range ? 'on' : ''}" aria-selected="${k === H.range}">${t}</button>`).join('')}</div></div>
    </div>
    <div class="dh-pxrow" aria-live="polite"><b class="dh-px" id="dh-px">—</b><span class="dh-chg" id="dh-chg" data-dir="flat"></span><span class="dh-rchg" id="dh-rchg"></span></div>
    <p class="dh-since" id="dh-since" hidden></p>
    <div class="dh-chart" id="dh-chart"><canvas id="dh-cv" aria-label="NOID price in US dollars over time, with volume"></canvas><div class="dh-tip" id="dh-tip" hidden></div><p class="dh-empty" id="dh-empty" hidden></p></div>
    <dl class="dh-stats">
     <div><dt>24h volume</dt><dd id="dh-vol">—</dd></div>
     <div><dt id="dh-hi-l">24h high</dt><dd id="dh-hi">—</dd></div>
     <div><dt id="dh-lo-l">24h low</dt><dd id="dh-lo">—</dd></div>
     <div><dt>Market cap</dt><dd id="dh-cap">—</dd></div>
     <div class="dh-hide-s"><dt>Circulating</dt><dd id="dh-circ">—</dd></div>
    </dl>
    <a class="dh-more" href="#Swap/noidusdt">NOID/USDT order book, trades and daily volume <span aria-hidden="true">→</span></a>
    <p class="dh-note">For reference only: NOID trades against tokens here, never against dollars. <span id="dh-volk"></span></p>
   </section>

   <section class="dh-bag" id="dh-bag" aria-label="Your portfolio" aria-live="polite"></section>
  </div>

  <div class="dh-sect"><h2>Markets</h2><a class="dh-all" href="#Swap" id="dh-all-link">All tokens ↓</a></div>
  <div class="dh-cards" id="dh-cards" role="list"></div>

  <section class="pw9-card dh-table" id="dh-tokens"><div class="dh-sect dh-sect-in"><h2>All tokens</h2><span class="pw9-muted" id="dh-live-n">Loading…</span></div>
   <p class="pw9-muted dh-lede">Tap a token for its chart, depth and swap. Your own wallet checks and signs every swap.</p>
   <input id="dh-q" class="mk-search" placeholder="Search a name, ticker or asset ID" autocomplete="off" spellcheck="false" aria-label="Search tokens"/>
   <div class="pf-tabs dh-sort" role="group" aria-label="Order">${SORTS.map(([k, l]) => `<button type="button" data-ts="${k}" aria-pressed="false">${l}</button>`).join('')}</div>
   <p class="mk-hidden muted" id="dh-hidden"></p>
   <div class="dx-tblwrap"><table class="pw9-list"><thead><tr><th>Token</th><th>Price</th><th><button type="button" class="dh-th-s" id="dh-th-24" aria-label="Order by 24h change">24h <span id="dh-th-a" aria-hidden="true"></span></button></th><th class="hide-m">Volume</th><th class="hide-m">Liquidity</th><th class="hide-m">Market cap</th><th></th></tr></thead><tbody id="dh-rows"></tbody></table></div></section>
  <p class="market-disclosure">${MARKET_DISCLOSURE}</p>
 </div>`;
}

function cssVar(name, fb) { try { return getComputedStyle(el('dh-root')).getPropertyValue(name).trim() || fb; } catch { return fb; } }
function draw() {
  const cv = el('dh-cv'), box = el('dh-chart'); if (!cv || !box) return;
  const c = H.hist?.candles || [], w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const empty = el('dh-empty');
  if (c.length < 2) { empty.hidden = false; empty.textContent = H.hist ? 'No price history for this range yet. It fills in as our node collects it.' : 'Loading the price history…'; return; }
  empty.hidden = true;
  const up = (H.hist.candles.at(-1).c >= H.hist.candles[0].o), col = up ? cssVar('--up', '#19b36b') : cssVar('--dn', '#e5484d');
  const padR = 58, padT = 14, volH = Math.round(h * 0.2), mainB = h - volH - 22, pw = w - padR;
  const lo = Math.min(...c.map(b => b.l)), hi = Math.max(...c.map(b => b.h)), span = (hi - lo) || hi * 0.01 || 1, y = v => padT + (hi + span * 0.08 - v) / (span * 1.16) * (mainB - padT);
  const x = i => (i + 0.5) / c.length * pw;
  g.font = '11px ' + (getComputedStyle(cv).fontFamily || 'system-ui'); g.fillStyle = cssVar('--pw9m', '#7f9c8a'); g.strokeStyle = cssVar('--pw9l', 'rgba(127,156,138,.25)'); g.lineWidth = 1; g.globalAlpha = 0.55;
  for (let k = 0; k <= 3; k++) { const v = lo + span * k / 3, yy = Math.round(y(v)) + 0.5; g.beginPath(); g.setLineDash([2, 4]); g.moveTo(0, yy); g.lineTo(pw, yy); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.9; g.fillText(usdPx(v), pw + 8, yy + 4); g.globalAlpha = 0.55; }
  g.globalAlpha = 1;
  const vols = c.map(b => b.v ?? 0), vmax = Math.max(1, ...vols), bw = Math.max(1.5, pw / c.length * 0.62);
  c.forEach((b, i) => { if (!b.v) return; const bh = Math.max(1, b.v / vmax * (volH - 4)); g.fillStyle = b.c >= b.o ? cssVar('--up', '#19b36b') : cssVar('--dn', '#e5484d'); g.globalAlpha = H.hover === i ? 0.95 : 0.38; g.fillRect(x(i) - bw / 2, h - 18 - bh, bw, bh); });
  g.globalAlpha = 1;
  if (chartKind() === 'line') {
    const grad = g.createLinearGradient(0, padT, 0, mainB); grad.addColorStop(0, col + '55'); grad.addColorStop(1, col + '00');
    g.beginPath(); c.forEach((b, i) => { const X = x(i), Y = y(b.c); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.lineTo(x(c.length - 1), mainB); g.lineTo(x(0), mainB); g.closePath(); g.fillStyle = grad; g.fill();
    g.beginPath(); c.forEach((b, i) => { const X = x(i), Y = y(b.c); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.strokeStyle = col; g.lineWidth = 2.2; g.lineJoin = 'round'; g.shadowColor = col; g.shadowBlur = 10; g.stroke(); g.shadowBlur = 0;
  } else {
    const upC = cssVar('--up', '#19b36b'), dnC = cssVar('--dn', '#e5484d'), cw = Math.max(2, Math.min(14, pw / c.length * 0.68));
    c.forEach((b, i) => { const X = Math.round(x(i)) + 0.5, upb = b.c >= b.o, k = upb ? upC : dnC;
      g.strokeStyle = k; g.fillStyle = k; g.globalAlpha = H.hover == null || H.hover === i ? 1 : 0.85; g.lineWidth = 1;
      g.beginPath(); g.moveTo(X, y(b.h)); g.lineTo(X, y(b.l)); g.stroke();
      const top = y(Math.max(b.o, b.c)), bot = y(Math.min(b.o, b.c)), hh = Math.max(1.5, bot - top);
      g.fillRect(X - cw / 2, top, cw, hh); });
    g.globalAlpha = 1;
  }
  const lx = x(c.length - 1), ly = y(c.at(-1).c); if (chartKind() === 'line') { g.fillStyle = col; g.beginPath(); g.arc(lx, ly, 4, 0, 7); g.fill(); g.globalAlpha = .25; g.beginPath(); g.arc(lx, ly, 9, 0, 7); g.fill(); g.globalAlpha = 1; }
  else { g.strokeStyle = col; g.globalAlpha = .5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(lx, ly + .5); g.lineTo(pw, ly + .5); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  g.fillStyle = col; g.fillRect(pw + 2, ly - 9, padR - 4, 18); g.fillStyle = '#04140b'; g.font = 'bold 11px ' + (getComputedStyle(cv).fontFamily || 'system-ui'); g.fillText(usdPx(c.at(-1).c), pw + 6, ly + 4);
  g.fillStyle = cssVar('--pw9m', '#7f9c8a'); g.font = '10.5px ' + (getComputedStyle(cv).fontFamily || 'system-ui');
  const fmt = t => H.range === '1d' ? new Date(t).toLocaleTimeString([], { hour: 'numeric' }) : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
  for (const i of [0, Math.floor(c.length / 3), Math.floor(c.length * 2 / 3)]) g.fillText(fmt(c[i].t), Math.min(pw - 40, Math.max(0, x(i) - 16)), h - 3);
  if (H.hover != null && c[H.hover]) { const X = x(H.hover); g.strokeStyle = cssVar('--pw9m', '#7f9c8a'); g.globalAlpha = .6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X, padT); g.lineTo(X, h - 18); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = col; g.beginPath(); g.arc(X, y(c[H.hover].c), 4.5, 0, 7); g.fill(); }
  H.geo = { pw, n: c.length };
}
function tip(i) {
  const t = el('dh-tip'), c = H.hist?.candles || []; if (!t) return;
  if (i == null || !c[i]) { t.hidden = true; return; }
  const b = c[i], when = new Date(b.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  setHTML(t, `<b>${esc(usdPx(b.c))}</b><span>${esc(when)}</span><span>Open ${esc(usdPx(b.o))} · Close ${esc(usdPx(b.c))}</span><span>High ${esc(usdPx(b.h))} · Low ${esc(usdPx(b.l))}</span>${b.v ? `<span>${H.hist.volumeKind === 'traded' ? 'Volume' : '24h volume'} ${esc(money(b.v))}</span>` : ''}`);
  t.hidden = false; const box = el('dh-chart'), X = (i + 0.5) / c.length * (H.geo?.pw || box.clientWidth);
  t.style.left = Math.max(6, Math.min(box.clientWidth - t.offsetWidth - 6, X - t.offsetWidth / 2)) + 'px';
}
function wireChart() {
  const cv = el('dh-cv'); if (!cv) return;
  const at = e => { const r = cv.getBoundingClientRect(), n = H.hist?.candles?.length || 0; if (!n || !H.geo) return null; const i = Math.floor((e.clientX - r.left) / H.geo.pw * n); return i >= 0 && i < n ? i : null; };
  cv.addEventListener('pointermove', e => { const i = at(e); if (i !== H.hover) { H.hover = i; draw(); tip(i); } });
  cv.addEventListener('pointerdown', e => { const i = at(e); H.hover = i; draw(); tip(i); });
  for (const ev of ['pointerleave', 'pointercancel']) cv.addEventListener(ev, () => { H.hover = null; draw(); tip(null); });
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (alive()) draw(); }, 120); });
}
const once = () => { if (H.ready) { paintHero(); draw(); } };
async function loadHist() {
  const range = H.range;
  try { const r = await apiGet('/api/explorer/usd?range=' + range, { timeoutMs: 12000 }); if (!alive() || range !== H.range) return; H.hist = r.data || r; }
  catch { if (!alive() || range !== H.range) return; H.hist = H.hist && H.hist.range === range ? H.hist : { candles: [], range }; }
  once();
}
function paintHero() {
  const c = H.hist?.candles || [], R = { '1d': '24h', '1w': '7d', '1m': '30d', '3m': '90d' }[H.range];
  const px = H.usd ?? (c.length ? c.at(-1).c : null);
  const pxEl = el('dh-px'); if (pxEl) { const was = pxEl.dataset.v ? Number(pxEl.dataset.v) : null; pxEl.textContent = usdPx(px); if (was && px && px !== was) { pxEl.classList.remove('dh-up', 'dh-dn'); void pxEl.offsetWidth; pxEl.classList.add(px > was ? 'dh-up' : 'dh-dn'); } if (px) pxEl.dataset.v = String(px); }
  const ch = H.p?.change24h, chip = el('dh-chg'); if (chip) { chip.textContent = Number.isFinite(ch) ? pct(ch) + ' 24h' : ''; chip.dataset.dir = !Number.isFinite(ch) ? 'flat' : ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat'; }
  const rc = el('dh-rchg'); if (rc) { const first = c[0]?.o, rr = first && px ? (px / first - 1) * 100 : null; rc.textContent = H.range !== '1d' && Number.isFinite(rr) && H.hist?.complete !== false ? pct(rr) + ' ' + R : ''; rc.dataset.dir = rr > 0 ? 'up' : rr < 0 ? 'down' : 'flat'; }
  const set = (id, v) => { const n = el(id); if (n) n.textContent = v; };
  const short = c.length > 0 && H.hist && H.hist.complete === false && H.hist.firstAt, sinceTxt = short ? 'Since ' + new Date(H.hist.firstAt).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const sn = el('dh-since'); if (sn) { sn.hidden = !short; sn.textContent = short ? sinceTxt + ' (not a full ' + R + ' yet)' : ''; }
  set('dh-vol', money(H.p?.volume24h)); set('dh-hi-l', short ? 'High since start' : R + ' high'); set('dh-lo-l', short ? 'Low since start' : R + ' low');
  set('dh-hi', c.length ? usdPx(H.hist.high) : '—'); set('dh-lo', c.length ? usdPx(H.hist.low) : '—');
  set('dh-cap', H.circ && px ? money(H.circ * px) : '—'); set('dh-circ', H.circ ? noid(H.circ).replace(' NOID', '') : '—');
  set('dh-volk', H.hist?.volumeKind === 'traded' ? 'Volume bars: dollars traded on the exchange in each bar.' : H.hist?.volumeKind === 'rolling24h' ? 'Volume bars: the 24-hour volume at each point.' : '');
}

const bagAddress = () => H.wallet || (IS_DESKTOP_APP ? H.ctx?.state?.address : H.ctx?.state?.address) || null;
async function loadBag(ask = false) {
  const a = bagAddress(); H.bagErr = '';
  if (!a) { H.bag = null; return paintBag(); }
  if (!H.wallet && !IS_DESKTOP_APP && !serverLookupsOn() && !hasConsent()) { if (!ask) { H.bag = { address: a, ask: true }; return paintBag(); } if (!(await requestConsent({ balance: true }))) return paintBag(); }
  const cached = cachedHoldings(a); if (cached && !H.bag) { H.bag = { address: a, holdings: cached, noid: H.bag?.noid ?? null, saved: true }; paintBag(); }
  try {
    const [n, h] = await Promise.all([apiGet('/api/explorer/address?id=' + encodeURIComponent(a)).then(r => r.data || r), refreshHoldings(a).catch(e => { H.bagErr = e.message; return cached; })]);
    if (!alive() || a !== bagAddress()) return;
    H.bag = { address: a, noid: /^\d+$/.test(String(n.balanceMicro ?? '')) ? Number(n.balanceMicro) / 1e6 : null, holdings: h };
  } catch (e) { H.bagErr = e.message; }
  paintBag();
}
function bagRows() {
  const B = H.bag; if (!B) return [];
  const mk = new Map(H.markets.map(m => [m.assetId, m]));
  const rows = [];
  if (B.noid != null) rows.push({ id: 'noid', name: 'NOID', amount: B.noid, valueNoid: B.noid, px: 1, noid: true });
  for (const t of tokensOf(B.holdings || {})) {
    const m = mk.get(t.assetId), amt = Number(t.units) / 1e6, p = m?.price ?? null;
    rows.push({ id: t.assetId, meta: t.metadataHash || m?.metadataHash, name: m ? nameOf(m) : 'Token ' + t.assetId.slice(0, 6), amount: amt, valueNoid: p != null ? amt * p : null, px: p, ch: m?.change24h });
  }
  return rows.sort((a, b) => (b.valueNoid ?? -1) - (a.valueNoid ?? -1));
}
function paintBag() {
  const box = el('dh-bag'); if (!box) return;
  const head = (right = '') => `<div class="dh-baghead"><h2>Your portfolio</h2>${right}</div>`;
  if (!bagAddress()) {
    setHTML(box, `${head()}<div class="dh-bagempty"><div class="dh-bagart" aria-hidden="true"><span></span><span></span><span></span>${NOID_COIN('dh-bagcoin')}</div>
      <b>See everything you hold</b><p class="pw9-muted">Connect a wallet to see your total in dollars and NOID, and every token in it. Only public balances are read; keys never leave your wallet.</p>
      ${IS_DESKTOP_APP || (H.bagErr && usesSiteWallet()) ? '<a class="pw9-primary dh-cta" href="#Wallet">Open your wallet</a>' : '<button type="button" class="pw9-primary dh-cta" id="dh-bagconn">Connect wallet</button>'}${H.bagErr ? `<p class="pw9-note">${esc(H.bagErr)}</p>` : ''}</div>`);
    el('dh-bagconn')?.addEventListener('click', connect); return;
  }
  if (H.bag?.ask) { setHTML(box, `${head()}<div class="dh-bagempty"><b>Private level is on</b><p class="pw9-muted">Showing your portfolio sends this wallet's public address to our node for its balance and tokens.</p><button type="button" class="pw9-primary dh-cta" id="dh-bagask">Show my portfolio</button></div>`);
    el('dh-bagask').onclick = () => loadBag(true); return; }
  const rows = bagRows(), usd = H.usd, totNoid = rows.reduce((s, r) => s + (r.valueNoid || 0), 0), unpriced = rows.filter(r => r.valueNoid == null).length;
  const pctOf = r => totNoid > 0 && r.valueNoid ? r.valueNoid / totNoid * 100 : 0;
  const seg = rows.filter(r => pctOf(r) >= 0.5).map(r => `<i data-w="${pctOf(r).toFixed(2)}" data-h="${r.noid ? 140 : hue(r.id)}" class="${r.noid ? 'dh-segnoid' : ''}" title="${esc(r.name)} ${pctOf(r).toFixed(1)}%"></i>`).join('');
  const addr = bagAddress();
  setHTML(box, `${head(`<span class="dh-addr mono" title="${esc(addr)}">${esc(addr.slice(0, 6) + '…' + addr.slice(-4))}</span>`)}
   <div class="dh-total"><small>Total value</small><b id="dh-tot">${rows.length ? (usd ? esc(money(totNoid * usd)) : esc(noid(totNoid))) : '—'}</b><span class="pw9-muted">${rows.length && usd ? '≈ ' + esc(noid(totNoid)) : ''}${H.bag?.saved ? ' · saved' : ''}</span></div>
   <div class="dh-alloc" aria-hidden="true">${seg}</div>
   <ul class="dh-assets">${rows.length ? rows.map(r => `<li${r.noid ? '' : ` data-href="#Swap/${esc(r.id)}" tabindex="0" role="link"`}>${r.noid ? NOID_COIN('dh-ac') : coin(r.id, r.meta, r.name, 'dh-ac')}
     <span class="dh-an"><b>${esc(safeLabel(r.name))}</b><small>${esc(r.noid ? n2(r.amount, 2) + ' NOID' : (r.amount >= 1 ? n2(r.amount, 2) : r.amount.toPrecision(3)) + (r.px != null ? ' · ' + tokPx(r.px) + ' NOID' : ''))}</small></span>
     <span class="dh-av"><b>${r.valueNoid == null ? '—' : usd ? esc(money(r.valueNoid * usd)) : esc(noid(r.valueNoid))}</b><small>${r.valueNoid != null ? pctOf(r).toFixed(1) + '%' : 'no pool price'}</small></span></li>`).join('') : '<li class="dh-none">Nothing here yet.</li>'}</ul>
   ${unpriced ? `<p class="pw9-note">${unpriced} token${unpriced === 1 ? ' has' : 's have'} no pool price yet, so ${unpriced === 1 ? 'it isn’t' : 'they aren’t'} counted in the total.</p>` : ''}
   ${H.bagErr ? `<p class="pw9-note">${esc(H.bagErr)}</p>` : ''}
   <div class="dh-bagbtns"><a class="pw9-chip" href="#Receive">Receive</a><a class="pw9-chip" href="#Assets">All assets</a>${(t => t ? `<a class="pw9-chip on" href="#Swap/${esc(t.id)}">Swap</a>` : '')(rows.find(r => !r.noid && r.px != null) || H.markets[0] && { id: H.markets[0].assetId })}</div>`);
  box.querySelectorAll('[data-h]').forEach(e => e.style.setProperty('--h', e.dataset.h));
  box.querySelectorAll('[data-w]').forEach(e => e.style.setProperty('--w', e.dataset.w + '%'));
  box.querySelectorAll('li[data-href]').forEach(li => { const go = () => { location.hash = li.dataset.href; }; li.onclick = go; li.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  fillAssetMedia(box, alive);
}
const provider = () => (window.parano1d && window.parano1d.isParano1dWorld ? window.parano1d : window.Parano1dConnect || null);
async function connect() {
  if (IS_DESKTOP_APP) return;
  if (usesSiteWallet()) { const a = await siteWallet(H.ctx); if (!a) { H.bagErr = NO_SITE_WALLET; return paintBag(); } H.wallet = a; paintConn(); return loadBag(); }
  const p = provider(); if (!p) { H.bagErr = 'Install the Parano1d World extension, or open the Desktop Wallet.'; return paintBag(); }
  try { const a = await p.request({ method: 'p1w_requestAccounts' }); if (Array.isArray(a) && a[0]) { H.wallet = a[0]; paintConn(); loadBag(); } } catch (e) { if (e?.code !== 4001) { H.bagErr = e.message; paintBag(); } }
}
function paintConn() {
  const b = el('dh-conn'); if (!b) return;
  if (IS_DESKTOP_APP) { const a = H.ctx?.state?.address; b.textContent = a ? '● ' + a.slice(0, 4) + '…' + a.slice(-4) : 'Desktop Wallet'; b.classList.toggle('on', !!a); b.disabled = true; return; }
  if (H.wallet && !IS_DESKTOP_APP) rememberConn(H.wallet, usesSiteWallet() ? 'site' : 'link');
  b.classList.toggle('on', !!H.wallet); b.textContent = H.wallet ? '● Connected · ' + H.wallet.slice(0, 4) + '…' + H.wallet.slice(-4) : 'Connect wallet';
}

function paintMarkets() {
  const L = H.listed, fakes = H.markets.filter(m => impersonates(nameOf(m), m.assetId, L)), ok = H.markets.filter(m => !fakes.includes(m))
    .sort((a, b) => safeLabel(nameOf(a)).localeCompare(safeLabel(nameOf(b)), 'en', { sensitivity: 'base' }) || String(a.assetId).localeCompare(String(b.assetId)));
  const usd = H.usd, spark = pts => { if (!pts || pts.length < 2) return ''; const lo = Math.min(...pts), hi = Math.max(...pts), s = hi - lo || 1; return `<svg viewBox="0 0 100 32" preserveAspectRatio="none" class="dh-spark ${pts.at(-1) >= pts[0] ? 'up' : 'down'}" aria-hidden="true"><polyline points="${pts.map((p, i) => `${(i / (pts.length - 1) * 100).toFixed(1)},${(29 - (p - lo) / s * 26).toFixed(1)}`).join(' ')}"/></svg>`; };
  setHTML(el('dh-cards'), ok.slice(0, 24).map(m => `<a class="dh-card" role="listitem" data-h="${hue(m.assetId)}" href="#Swap/${esc(m.assetId)}">${coin(m.assetId, m.metadataHash, nameOf(m))}
    <span class="dh-cn"><b>${esc(safeLabel(nameOf(m)))}</b><small>${esc(tokPx(m.price))} NOID${usd && Number.isFinite(m.price) ? ' · ' + esc(usdPx(m.price * usd)) : ''}</small></span>
    <span class="dh-cc" data-dir="${(m.change24h ?? 0) > 0 ? 'up' : (m.change24h ?? 0) < 0 ? 'down' : 'flat'}">${Number.isFinite(m.change24h) ? esc(pct(m.change24h * 100)) : '—'}</span>${spark(m.spark)}<span class="dh-trade">Trade →</span></a>`).join('') || '<p class="pw9-muted">No native markets yet.</p>');
  const ts = tokSort(), ch = m => (Number.isFinite(m.change24h) ? m.change24h : null);
  const sorted = ts === 'az' ? ok : [...ok].sort((a, b) => { const x = ch(a), y = ch(b); if (x === null || y === null) return (x === null) - (y === null); return ts === 'up' ? y - x : x - y; });
  document.querySelectorAll('[data-ts]').forEach(b => { b.classList.toggle('on', b.dataset.ts === ts); b.setAttribute('aria-pressed', String(b.dataset.ts === ts)); });
  if (el('dh-th-a')) el('dh-th-a').textContent = ts === 'up' ? '↓' : ts === 'down' ? '↑' : '';
  const q = (el('dh-q')?.value || '').toLowerCase().trim(), list = sorted.filter(m => !q || nameOf(m).toLowerCase().includes(q) || m.assetId.startsWith(q)).slice(0, 200);
  const hid = el('dh-hidden'); if (hid) hid.textContent = fakes.length ? `${fakes.length} look-alike token${fakes.length === 1 ? '' : 's'} hidden: ${fakes.length === 1 ? 'its name copies' : 'their names copy'} NOID or a token listed by parano1d.org.` : '';
  const money2 = v => usd && Number.isFinite(v) ? money(v * usd) : noid(v);
  setHTML(el('dh-rows'), list.length ? list.map(m => `<tr data-href="#Swap/${esc(m.assetId)}" tabindex="0" role="link"><td><span class="dh-tok">${coin(m.assetId, m.metadataHash, nameOf(m))}<b>${esc(safeLabel(nameOf(m)))}</b></span></td>
    <td>${esc(tokPx(m.price))}<small class="pw9-muted"> NOID</small></td><td class="${(m.change24h ?? 0) >= 0 ? 'up' : 'down'}">${Number.isFinite(m.change24h) ? esc(pct(m.change24h * 100)) : '—'}</td>
    <td class="hide-m">${esc(money2(m.volume24hNoid))}</td><td class="hide-m">${esc(money2(m.liquidityNoid))}</td><td class="hide-m">${esc(money2(m.marketCapNoid))}</td><td><span class="dh-trade">Trade</span></td></tr>`).join('') : `<tr><td colspan="7" class="pw9-muted">${H.markets.length ? 'No token matches that search.' : 'No native markets yet.'}</td></tr>`);
  el('dh-rows').querySelectorAll('tr[data-href]').forEach(tr => { const go = () => { location.hash = tr.dataset.href; }; tr.onclick = go; tr.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  el('dh-root').querySelectorAll('[data-h]').forEach(e => e.style.setProperty('--h', e.dataset.h));
  fillAssetMedia(el('dh-root'), alive);
}
async function loadMarkets() {
  try { const r = await apiGet('/api/explorer/markets?limit=500&sort=liquidity'); const d = r.data || r; H.markets = d.markets || []; H.listed = await listing().catch(() => null);
    if (!alive()) return; H.liveLine = `${H.markets.length} tokens · block ${(d.status && d.status.height) ?? d.height ?? '—'}`;
    const todo = H.markets.filter(x => x.metadataHash && !/^0+$/.test(x.metadataHash) && !H.names.has(x.assetId)).slice(0, 120);
    let late = false, shown = false;
    const names = Promise.all(todo.map(m => assetMeta(m.metadataHash).then(md => { if (md?.name) { H.names.set(m.assetId, md.name); if (shown) late = true; } }, () => {})));
    await Promise.race([names, new Promise(r => setTimeout(r, 1500))]);
    if (!alive()) return; shown = true; if (H.ready) { el('dh-live-n').textContent = H.liveLine; paintMarkets(); if (H.bag) paintBag(); }
    await names; if (late && H.ready && alive() && document.activeElement?.id !== 'dh-q') paintMarkets();
  } catch (e) { if (alive()) el('dh-live-n').textContent = 'Prices need our node right now (' + e.message + ').'; }
}

export function attachHome(ctx) {
  clearInterval(H.timer); H.ctx = ctx; H.hover = null; H.bag = null;
  const root = el('dh-root'); if (!root) return;
  root.querySelectorAll('.dh-tf [data-r]').forEach(b => b.onclick = () => { H.range = b.dataset.r; root.querySelectorAll('.dh-tf [data-r]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); loadHist(); });
  root.querySelectorAll('.dh-kind [data-k]').forEach(b => b.onclick = () => { try { localStorage.setItem('p1w_dh_chart', b.dataset.k); } catch {} root.querySelectorAll('.dh-kind [data-k]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); draw(); });
  el('dh-all-link').onclick = e => { e.preventDefault(); el('dh-tokens')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  el('dh-q').oninput = paintMarkets; el('dh-conn').onclick = connect;
  const setSort = v => { try { localStorage.setItem('p1w_dh_tsort', v); } catch {} paintMarkets(); };
  root.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => setSort(b.dataset.ts));
  el('dh-th-24').onclick = () => setSort({ az: 'up', up: 'down', down: 'az' }[tokSort()]);
  H.ready = false; H.hist = null; H.markets = []; H.p = null; H.liveLine = '';
  wireChart(); paintConn();
  let gotPrice; const priced = new Promise(r => { gotPrice = r; });
  const stop = watchPrice(p => { if (!alive()) return stop?.(); if (p && p.via === 'saved') return; gotPrice(); H.p = p ? { change24h: p.change24h, volume24h: p.volume24h } : null; H.usd = p ? Number(p.usd) : H.usd;
    H.upd = p ? 'Live · updated ' + new Date(p.updated).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'No fresh price'; if (!H.ready) return;
    el('dh-upd').textContent = H.upd; paintHero(); if (H.bag) paintBag(); if (H.markets.length) paintMarkets(); });
  const net = apiGet('/api/explorer/network').then(r => { const c = Number((r.data || r).circulatingMicro); if (c > 0 && alive()) { H.circ = c / 1e6; if (H.ready) paintHero(); } }, () => {});
  { const useConn = w => { if (!alive()) return false; if (!H.wallet) { H.wallet = w.addr; paintConn(); loadBag(); } };
    if (!IS_DESKTOP_APP) { restoreConn(ctx).then(w => { if (w) useConn(w); }, () => {}); watchReturn(ctx, useConn, () => !alive() || !!H.wallet, now => { if (!alive()) return false; if (!now && H.wallet) { H.wallet = null; paintConn(); } }); } }
  if (usesSiteWallet()) siteWallet(ctx).then(a => { if (a && alive() && !H.wallet) { H.wallet = a; paintConn(); loadBag(); } }, () => {});
  else if (!IS_DESKTOP_APP) {
    if (window.parano1d?.isParano1dWorld) window.parano1d.request({ method: 'p1w_accounts' }).then(a => { if (Array.isArray(a) && a[0] && alive()) { H.wallet = a[0]; paintConn(); loadBag(); } }, () => {});
    else if (window.Parano1dConnect?.wallet?.()) window.Parano1dConnect.reconnect?.().then(a => { if (Array.isArray(a) && a[0] && alive()) { H.wallet = a[0]; paintConn(); loadBag(); } }, () => {});
  }
  const first = Promise.allSettled([loadHist(), loadMarkets(), net, priced]); loadBag();
  Promise.race([first, new Promise(r => setTimeout(r, 4000))]).then(() => { if (!alive() || H.ready) return; H.ready = true;
    if (H.upd) el('dh-upd').textContent = H.upd; if (H.liveLine) el('dh-live-n').textContent = H.liveLine; paintHero(); draw(); paintMarkets(); paintBag(); });
  let n = 0; H.timer = setInterval(() => { if (!alive()) return clearInterval(H.timer); if (document.hidden) return; loadHist(); if (++n % 3 === 0) loadMarkets(); }, 20000);
}
