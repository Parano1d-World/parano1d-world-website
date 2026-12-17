import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, panel, esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { qrSvg } from './receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { payLinkFor } from './charge.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { THEMES, themeOf, themeArt, ribbon, themePicker, bindPicker, USD_AMOUNTS, isEmail, cleanPhone, openEmail, openText, shareSheet } from './gift-themes.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const CART = 'parano1d_world_cart_v1', ORDERS = 'parano1d_world_orders_v1';
const usd = c => '$' + (Number(c) / 100).toFixed(2);
const plain = micro => formatMicro(BigInt(micro)).replace(/,/g, '').replace(/\.?0+$/, '');
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const cartCount = () => load(CART, []).reduce((s, l) => s + (Number(l.qty) || 0), 0);
export function addLine(cart, line) {
  const out = cart.map(l => ({ ...l })); const same = out.find(l => l.product === line.product && l.variant === line.variant && (l.emblem ?? null) === (line.emblem ?? null));
  if (same) same.qty = Math.min(10, same.qty + line.qty); else if (out.length < 10) out.push({ ...line, qty: Math.min(10, Math.max(1, line.qty)) });
  return out;
}
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null); if (!r.ok || !j?.ok) throw new Error(String(j?.error || `HTTP ${r.status}`).slice(0, 240)); return j;
}
export const creditBalance = code => post('/api/store/credit-balance', { code });
export const picOf = (pid, e) => e && e.photo ? `/api/store/mockup?id=${encodeURIComponent(pid + '--' + e.key)}` : `/merch/previews/${encodeURIComponent(e ? e.preview : '')}.png`;
export const orderLink = (id, token) => `#Order?id=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`;

const COUNTRIES = [['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['AU', 'Australia'], ['NZ', 'New Zealand'], ['IE', 'Ireland'], ['DE', 'Germany'], ['FR', 'France'], ['NL', 'Netherlands'], ['BE', 'Belgium'], ['ES', 'Spain'], ['PT', 'Portugal'], ['IT', 'Italy'], ['AT', 'Austria'], ['CH', 'Switzerland'], ['SE', 'Sweden'], ['NO', 'Norway'], ['DK', 'Denmark'], ['FI', 'Finland'], ['PL', 'Poland'], ['JP', 'Japan'], ['SG', 'Singapore'], ['MX', 'Mexico'], ['BR', 'Brazil']];
const US = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const KIND = { tee: 'Tee', hoodie: 'Hoodie', cap: 'Cap' };

let products = [];
export const shop = {
  title: 'Shop',
  render: () => `${heading('WORLD / SHOP', 'Parano1d merch, paid in NOID.', 'Printed when you order and shipped to your door. You pay the shop’s address straight from your own wallet.')}
    <div class="sh-bar"><button class="btn subtle" id="sh-cart-btn" type="button">Cart <span class="sh-count" id="sh-count">0</span></button><a class="btn subtle" href="#Shop/gift">Merch gift cards</a><a class="btn subtle" href="#Shop/orders">My orders</a></div>
    <div id="sh-body">${panel('<p class="muted">Loading the shop…</p>', 'feature-panel')}</div>`,
  async attach(ctx) {
    const view = (ctx.params || [])[0] || null;
    const n = el('sh-count'); if (n) n.textContent = String(cartCount());
    el('sh-cart-btn') && (el('sh-cart-btn').onclick = () => cartView());
    if (view === 'gift') return giftView();
    if (view === 'orders') return ordersView();
    if (view === 'cart') return cartView();
    let j; try { j = await apiGet('/api/store/catalog'); } catch (x) { return closed(x.message); }
    products = j.products || []; if (!el('sh-body')) return;
    if (!products.length) return closed('The first drop is being printed. Check back soon.');
    setHTML(el('sh-body'), `<div class="sh-grid">${products.map(p => `<article class="sh-item"><button class="sh-pic" type="button" data-p="${esc(p.id)}" aria-label="${esc(p.title)}"><img src="${esc(picOf(p.id, (p.emblems || [])[0] || { preview: p.design }))}" alt="" width="300" height="300" loading="lazy"/></button>
      <div class="sh-meta"><span class="sh-kind">${esc(KIND[p.kind] || p.kind)}</span><h3>${esc(p.title)}</h3><b class="sh-price">${usd(p.priceCents)}</b></div><button class="btn primary sh-add" type="button" data-p="${esc(p.id)}">Choose size</button></article>`).join('')}</div>
      ${panel(`<div class="card-label">HOW BUYING WORKS</div><ul class="cg-rules"><li><b>Printed for you.</b> Each item is made after you order, then shipped with tracking.</li><li><b>Pay in NOID.</b> The dollar price is converted at the current NOID price and held for 10 minutes.</li><li><b>Paid when it’s in a block.</b> Our node confirms your payment; the order starts after 6 confirmations.</li><li><b>Merch gift cards</b> work here only and never expire.</li></ul><p class="muted small">Independent community merch by Parano1d World.</p>`, 'feature-panel')}`);
    document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => productView(b.dataset.p));
  },
};

function closed(msg) { const b = el('sh-body'); if (b) setHTML(b, panel(`<div class="sh-closed"><img src="/merch/previews/shield-wordmark.png" alt="" width="220" height="220"/><h2>${esc(/opens soon|being printed/i.test(msg) ? msg : 'The shop is taking a short break.')}</h2><p class="muted">${esc(/opens soon|being printed/i.test(msg) ? 'Caps, tees and hoodies, paid in NOID.' : msg)}</p></div>`, 'feature-panel')); }

function productView(id) {
  const p = products.find(x => x.id === id), b = el('sh-body'); if (!p || !b) return;
  const colors = [...new Set(p.variants.map(v => v.color))], sizes = c => p.variants.filter(v => v.color === c);
  const emblems = p.emblems && p.emblems.length ? p.emblems : [{ key: null, label: '', preview: p.design }]; let emblem = emblems[0];
  setHTML(b, panel(`<div class="sh-product"><img id="sh-pic" src="${esc(picOf(p.id, emblem))}" alt="${esc(p.title)}" width="420" height="420"/><div>
    <div class="eyebrow">${esc(KIND[p.kind] || p.kind)}</div><h2>${esc(p.title)}</h2><p class="sh-price big">${usd(p.priceCents)}</p><p class="muted">${esc(p.blurb || '')}</p>
    ${colors.length > 1 ? `<label class="input-label" for="sh-color">COLOUR</label><select id="sh-color">${colors.map(c => `<option>${esc(c)}</option>`).join('')}</select>` : `<p class="muted small">Colour: ${esc(colors[0] || '')}</p>`}
    ${emblems.length > 1 ? `<div class="input-label">EMBLEM</div><div class="sh-emblems" role="radiogroup" aria-label="Emblem">${emblems.map((e, i) => `<button type="button" role="radio" class="sh-emblem${i ? '' : ' on'}" aria-checked="${i ? 'false' : 'true'}" data-e="${i}"><img src="${esc(picOf(p.id, e))}" alt="" width="56" height="56" loading="lazy"/><span>${esc(e.label)}</span></button>`).join('')}</div>` : ''}
    <div class="input-label">${p.kind === 'case' ? 'PHONE MODEL' : 'SIZE'}</div><div class="sh-sizes" id="sh-sizes" role="radiogroup" aria-label="${p.kind === 'case' ? 'Phone model' : 'Size'}"></div>
    <label class="input-label" for="sh-qty">QUANTITY</label><input id="sh-qty" type="number" min="1" max="10" value="1" inputmode="numeric"/>
    <p class="error" id="sh-error" role="alert"></p>
    <div class="txs-actions"><button class="btn primary" id="sh-add" type="button">Add to cart</button><a class="btn subtle" href="#Shop">Back to the shop</a></div></div></div>`, 'feature-panel'));
  let variant = null;
  const draw = () => { const c = el('sh-color')?.value || colors[0]; const list = sizes(c); variant = null;
    setHTML(el('sh-sizes'), list.map(v => `<button type="button" role="radio" aria-checked="false" class="sh-size" data-v="${v.id}">${esc(v.size)}</button>`).join(''));
    el('sh-sizes').querySelectorAll('[data-v]').forEach(x => x.onclick = () => { variant = list.find(v => v.id === Number(x.dataset.v)); el('sh-sizes').querySelectorAll('[data-v]').forEach(y => { y.classList.toggle('on', y === x); y.setAttribute('aria-checked', String(y === x)); }); });
    if (list.length === 1) el('sh-sizes').querySelector('[data-v]').click(); };
  if (el('sh-color')) el('sh-color').onchange = draw; draw();
  b.querySelectorAll('[data-e]').forEach(x => x.onclick = () => { emblem = emblems[Number(x.dataset.e)]; el('sh-pic').src = picOf(p.id, emblem);
    b.querySelectorAll('[data-e]').forEach(y => { y.classList.toggle('on', y === x); y.setAttribute('aria-checked', String(y === x)); }); });
  el('sh-add').onclick = () => {
    const qty = Number(el('sh-qty').value); if (!variant) { el('sh-error').textContent = p.kind === 'case' ? 'Choose your phone model.' : 'Choose a size.'; return; }
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) { el('sh-error').textContent = 'Choose 1 to 10.'; return; }
    save(CART, addLine(load(CART, []), { product: p.id, variant: variant.id, emblem: emblem.key, emblemLabel: emblem.label, qty, title: p.title, size: variant.size, color: variant.color, priceCents: p.priceCents, design: emblem.preview }));
    el('sh-count').textContent = String(cartCount()); cartView();
  };
}

async function cartView() {
  const b = el('sh-body'); if (!b) return; const cart = load(CART, []);
  if (!cart.length) { setHTML(b, panel('<h2>Your cart is empty</h2><a class="btn primary" href="#Shop">Browse the shop</a>', 'feature-panel')); return; }
  const sub = cart.reduce((s, l) => s + l.priceCents * l.qty, 0);
  setHTML(b, `<div class="gc-grid">${panel(`<div class="card-label">CART</div><ul class="sh-lines">${cart.map((l, i) => `<li><img src="/merch/previews/${esc(l.design)}.png" alt="" width="64" height="64"/><div><b>${esc(l.title)}</b><div class="muted small">${l.emblemLabel ? esc(l.emblemLabel) + ' · ' : ''}${esc(l.size)} · ${esc(l.color)} · ${l.qty} × ${usd(l.priceCents)}</div></div><button class="btn mini" type="button" data-rm="${i}" aria-label="Remove ${esc(l.title)}">Remove</button></li>`).join('')}</ul><p class="sh-sum">Items <b>${usd(sub)}</b></p>`, 'feature-panel')}
    ${panel(`<form id="sh-form" class="form-stack" novalidate><div class="card-label">SHIP TO</div>
      <label class="input-label" for="sh-name">FULL NAME</label><input id="sh-name" autocomplete="name" maxlength="80"/>
      <label class="input-label" for="sh-a1">STREET ADDRESS</label><input id="sh-a1" autocomplete="address-line1" maxlength="120"/><input id="sh-a2" autocomplete="address-line2" maxlength="120" placeholder="Apartment, suite (optional)" aria-label="Address line 2"/>
      <div class="sh-row"><div><label class="input-label" for="sh-city">CITY</label><input id="sh-city" autocomplete="address-level2" maxlength="60"/></div><div><label class="input-label" for="sh-zip">ZIP / POSTCODE</label><input id="sh-zip" autocomplete="postal-code" maxlength="12"/></div></div>
      <div class="sh-row"><div><label class="input-label" for="sh-country">COUNTRY</label><select id="sh-country" autocomplete="country">${COUNTRIES.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select></div><div id="sh-state-box"></div></div>
      <label class="input-label" for="sh-email">EMAIL (OPTIONAL, FOR THE CARRIER’S TRACKING)</label><input id="sh-email" type="email" autocomplete="email" maxlength="120"/>
      <button class="btn subtle" id="sh-rates" type="button">Get shipping options</button><div id="sh-ship"></div>
      <label class="input-label" for="sh-credit">MERCH GIFT CARD CODE (OPTIONAL)</label><input id="sh-credit" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="NOID-XXXX-XXXX-XXXX-XXXX"/>
      <p class="error" id="sh-error" role="alert"></p><button class="btn primary" type="submit" id="sh-place" disabled>Place order and pay in NOID</button>
      <p class="muted small">Your address goes only to our shop computer and the printer, is stored encrypted, and is deleted 90 days after delivery.</p></form>`, 'feature-panel')}</div>`);
  b.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { const c = load(CART, []); c.splice(Number(x.dataset.rm), 1); save(CART, c); el('sh-count').textContent = String(cartCount()); cartView(); });
  const stateBox = () => { const c = el('sh-country').value; setHTML(el('sh-state-box'), c === 'US' ? `<label class="input-label" for="sh-state">STATE</label><select id="sh-state" autocomplete="address-level1">${US.map(s => `<option>${s}</option>`).join('')}</select>` : ['CA', 'AU'].includes(c) ? `<label class="input-label" for="sh-state">STATE / PROVINCE CODE</label><input id="sh-state" maxlength="3" autocomplete="address-level1" placeholder="${c === 'CA' ? 'ON' : 'NSW'}"/>` : ''); el('sh-place').disabled = true; setHTML(el('sh-ship'), ''); };
  el('sh-country').onchange = stateBox; stateBox();
  const recipient = () => ({ name: el('sh-name').value, address1: el('sh-a1').value, address2: el('sh-a2').value, city: el('sh-city').value, zip: el('sh-zip').value, country_code: el('sh-country').value, state_code: el('sh-state')?.value || '', email: el('sh-email').value });
  const items = () => load(CART, []).map(l => ({ product: l.product, variant: l.variant, qty: l.qty, ...(l.emblem ? { emblem: l.emblem } : {}) }));
  el('sh-rates').onclick = async () => {
    const err = el('sh-error'); err.textContent = ''; el('sh-rates').disabled = true;
    try { const j = await post('/api/store/quote', { items: items(), recipient: recipient() }); if (!el('sh-ship')) return;
      if (!j.shipping.length) { err.textContent = 'No shipping to that address yet.'; return; }
      setHTML(el('sh-ship'), `<div class="sh-rates" role="radiogroup" aria-label="Shipping">${j.shipping.map((r, i) => `<label class="sh-rate"><input type="radio" name="sh-rate" value="${esc(r.id)}" ${i ? '' : 'checked'}/><span><b>${esc(r.name)}</b>${r.minDays ? `<small>${r.minDays}–${r.maxDays} days</small>` : ''}</span><b>${usd(r.cents)}</b></label>`).join('')}</div>`);
      el('sh-place').disabled = false;
    } catch (x) { err.textContent = x.message; } finally { if (el('sh-rates')) el('sh-rates').disabled = false; }
  };
  el('sh-form').onsubmit = async e => {
    e.preventDefault(); const err = el('sh-error'); err.textContent = ''; const btn = el('sh-place'); btn.disabled = true; btn.textContent = 'Placing the order…';
    try {
      const rate = document.querySelector('input[name=sh-rate]:checked')?.value; if (!rate) throw new Error('Choose a shipping option.');
      const j = await post('/api/store/new-order', { items: items(), recipient: recipient(), shippingId: rate, creditCode: el('sh-credit').value.trim() || undefined });
      remember(j.order); save(CART, []); location.hash = orderLink(j.order.id, j.order.token);
    } catch (x) { err.textContent = x.message; if (el('sh-place')) { btn.disabled = false; btn.textContent = 'Place order and pay in NOID'; } }
  };
}

function remember(o, extra = {}) { const l = load(ORDERS, []).filter(x => x.id !== o.id); l.unshift({ ...extra, id: o.id, token: o.token, kind: o.kind, at: Date.now(), title: o.kind === 'credit' ? 'Merch gift card ' + usd(o.subtotalCents) : o.items.map(i => i.title).join(', ').slice(0, 80) }); save(ORDERS, l.slice(0, 40)); }

function ordersView() {
  const b = el('sh-body'); if (!b) return; const l = load(ORDERS, []);
  setHTML(b, panel(l.length ? `<div class="card-label">ORDERS FROM THIS DEVICE</div><ul class="gc-list">${l.map(o => `<li><div><b>${esc(o.title)}</b><div class="muted small">${esc(o.id)} · ${new Date(o.at).toLocaleDateString()}</div></div><a class="btn mini" href="${esc(orderLink(o.id, o.token))}">Open</a></li>`).join('')}</ul><p class="muted small">Order links are saved only on this device. Copy a link from the order page to open it elsewhere.</p>` : '<h2>No orders on this device yet</h2><a class="btn primary" href="#Shop">Browse the shop</a>', 'feature-panel'));
}

function giftView() {
  const b = el('sh-body'); if (!b) return;
  setHTML(b, `<div class="gc-grid">${panel(`<form id="sg-form" class="form-stack" novalidate><div class="eyebrow">MERCH GIFT CARD · STORE CREDIT</div><h2>Give Parano1d merch.</h2>
    <p class="muted">A dollar credit for the Parano1d merch shop (caps, tees, hoodies). It never expires and has no fees. It can’t be turned into NOID or cash, except where the law requires a cash refund of a small balance. Want to give NOID coins instead? <a href="#Gift">Make a NOID gift card</a>.</p>
    <div class="input-label">AMOUNT</div><div class="gc-amounts sg-amts" role="radiogroup" aria-label="Amount">${USD_AMOUNTS.map(a => `<button type="button" role="radio" class="btn subtle mini${a === 25 ? ' on' : ''}" aria-checked="${a === 25}" data-a="${a}">$${a}</button>`).join('')}</div>
    <label class="input-label" for="sg-custom">OR ANOTHER AMOUNT ($5–$500)</label><input id="sg-custom" inputmode="numeric" placeholder="40"/>
    ${themePicker('christmas')}
    <label class="input-label" for="sg-to">FOR (OPTIONAL)</label><input id="sg-to" maxlength="30" autocomplete="off" placeholder="Their name"/>
    <label class="input-label" for="sg-from">FROM (OPTIONAL)</label><input id="sg-from" maxlength="30" autocomplete="off" placeholder="Your name"/>
    <label class="input-label" for="sg-msg">MESSAGE (OPTIONAL)</label><input id="sg-msg" maxlength="80" autocomplete="off" placeholder="Happy birthday!"/>
    <p class="muted small">Names and message stay on this device, for the printed or sent card. They aren’t sent to the shop.</p>
    <p class="error" id="sg-error" role="alert"></p><button class="btn primary" type="submit">Buy with NOID</button></form>`, 'feature-panel')}
    ${panel(`<form id="sb-form" class="form-stack" novalidate><div class="card-label">CHECK A MERCH GIFT CARD</div><label class="input-label" for="sb-code">MERCH GIFT CARD CODE</label><input id="sb-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="NOID-XXXX-XXXX-XXXX-XXXX"/><p id="sb-out" role="status" class="gc-big"></p><button class="btn subtle" type="submit">Check balance</button></form>
      <p class="muted small">To spend it, enter the code at checkout in the shop. Treat the code like cash.</p>
      <div class="card-label">WHICH GIFT CARD IS WHICH?</div><ul class="gc-howto small"><li><b>Merch gift card</b> (this page): dollar credit, only for Parano1d merch. Code starts with NOID-, entered at checkout.</li><li><b>NOID gift card</b> (<a href="#Gift">Gift cards</a>): real NOID coins on the network. The recipient claims them into their own wallet with a link or QR.</li></ul>`, 'feature-panel')}</div>`);
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  let amount = 25, design = 'christmas';
  b.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { amount = Number(x.dataset.a); el('sg-custom').value = ''; b.querySelectorAll('[data-a]').forEach(y => { y.classList.toggle('on', y === x); y.setAttribute('aria-checked', String(y === x)); }); });
  const preview = () => { const box = b.querySelector('[data-preview]'); if (!box) return; const c = el('sg-custom').value.trim().replace(/^\$/, ''), dollars = c ? Number(c) : amount;
    setHTML(box, creditFace(design, Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : 0, { to: clean(el('sg-to').value, 30), from: clean(el('sg-from').value, 30), message: clean(el('sg-msg').value, 80) }, 'preview')); };
  let msgOwn = false; const suggest = () => { if (!msgOwn) el('sg-msg').value = THEMES[design]?.msg || ''; };
  bindPicker(b, d => { design = d; suggest(); preview(); });
  ['sg-to', 'sg-from', 'sg-custom'].forEach(id => { el(id).addEventListener('input', preview); }); el('sg-msg').addEventListener('input', () => { msgOwn = true; preview(); });
  b.querySelectorAll('[data-a]').forEach(x => x.addEventListener('click', preview));
  el('sg-msg').placeholder = 'Your message'; suggest(); preview();
  el('sg-form').onsubmit = async e => {
    e.preventDefault(); const err = el('sg-error'); err.textContent = '';
    const c = el('sg-custom').value.trim().replace(/^\$/, ''), dollars = c ? Number(c) : amount;
    if (!Number.isInteger(dollars) || dollars < 5 || dollars > 500) { err.textContent = 'Choose a whole dollar amount from $5 to $500.'; return; }
    try { const j = await post('/api/store/new-order', { kind: 'credit', creditCents: dollars * 100, design }); remember(j.order, { card: { to: clean(el('sg-to').value, 30), from: clean(el('sg-from').value, 30), message: clean(el('sg-msg').value, 80) } }); location.hash = orderLink(j.order.id, j.order.token); }
    catch (x) { err.textContent = x.message; }
  };
  el('sb-form').onsubmit = async e => { e.preventDefault(); const out = el('sb-out'); out.textContent = 'Checking…';
    try { const j = await creditBalance(el('sb-code').value); out.textContent = `${usd(j.balanceCents)} left of ${usd(j.issuedCents)}`; } catch (x) { out.textContent = x.message; } };
}

let poll = null; const stopPoll = () => { if (poll) clearInterval(poll); poll = null; };
const STATUS = { awaiting: 'Waiting for your payment', expired: 'Payment time is over', paid: 'Paid ✓ · confirming', issued: 'Paid ✓ · your gift card is ready', production: 'Paid ✓ · being printed', partial: 'Part of your order has shipped', shipped: 'Shipped ✓', attention: 'Paid ✓ · a quick check by our team' };
export const order = {
  title: 'Your order',
  render: () => `${heading('WORLD / SHOP / ORDER', 'Your order.', '')}<div id="or-box">${panel('<p class="muted">Loading the order…</p>', 'feature-panel')}</div>`,
  async attach(ctx) {
    stopPoll(); const q = new URLSearchParams(ctx.query || ''), id = q.get('id') || '', t = q.get('t') || '';
    const draw = async () => {
      let o; try { o = (await post('/api/store/order-status', { id, token: t })).order; }
      catch (x) { if (!el('or-box')) return stopPoll(); if (!el('or-status')) setHTML(el('or-box'), panel(`<h2><span translate="no">${esc(x.message)}</span></h2><a class="btn subtle" href="#Shop/orders">My orders</a>`, 'feature-panel')); return; }
      const box = el('or-box'); if (!box) return stopPoll();
      if (['shipped', 'issued', 'expired'].includes(o.status)) stopPoll();
      const pay = o.status === 'awaiting' && o.micro;
      setHTML(box, panel(`<div class="txs"><div class="cg-status" data-state="${esc(o.status)}"><span class="cg-dot" aria-hidden="true"></span><b id="or-status">${esc(STATUS[o.status] || o.status)}</b><span class="muted" id="or-timer"></span></div>
        <p class="muted small">Order ${esc(o.id)}</p>
        ${pay ? `<div class="txs-hero"><img class="txs-coin" src="/brand/noid-coin-128.png" alt="" width="34" height="34"/><div class="pr-amount">${esc(formatMicro(BigInt(o.micro)))} <small>NOID</small></div></div>
          <p class="muted center">${usd(o.dueCents)} at $${esc(Number(o.priceUsd).toFixed(5))} · pay this exact amount</p><div class="qr-box cg-qr" id="or-qr"></div>
          <div class="txs-card"><div class="input-label">TO THE PARANO1D SHOP</div><div class="address-display">${highlight(o.payTo)}</div></div>
          <div class="txs-actions"><a class="btn primary" href="#Send?to=${encodeURIComponent(o.payTo)}&amount=${encodeURIComponent(plain(o.micro))}">Pay with my wallet here</a><button class="btn subtle" id="or-copy" type="button">Copy payment link</button></div>` : ''}
        ${o.status === 'expired' ? '<p class="muted">If you already paid the exact amount, it is still matched to this order for one hour after the timer ends. After that, contact support with the order number. Otherwise place the order again for a fresh price.</p>' : ''}
        ${o.code ? `<div class="sg-card">${giftFace(o)}</div><div class="txs-card"><div class="input-label">MERCH GIFT CARD CODE</div><div class="mono gc-code">${esc(o.code)}</div></div>
          <div class="gc-send"><div class="form-stack"><label class="input-label" for="or-email">THEIR EMAIL (OPTIONAL)</label><input id="or-email" type="email" inputmode="email" autocomplete="off" placeholder="name@example.com"/><label class="input-label" for="or-phone">THEIR MOBILE NUMBER (OPTIONAL)</label><input id="or-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="+1 555 123 4567"/>
            <label class="gc-ack small"><input type="checkbox" id="or-split" checked/> Send the code separately by text (safer)</label><p class="muted small">Used only to fill in your own email or Messages app. Not saved and not sent anywhere.</p></div>
          <div class="txs-actions"><button class="btn primary" id="or-email-go" type="button">Email the card</button><button class="btn subtle" id="or-text-go" type="button">Text the card</button><button class="btn subtle" id="or-share-go" type="button">Share…</button><button class="btn subtle" id="or-print" type="button">Print the card</button><button class="btn subtle" id="or-copy-code" type="button">Copy code</button></div>
          <div class="txs-actions" id="or-codesend" hidden><button class="btn subtle" id="or-code-text" type="button">Text the code</button></div></div>` : ''}
        ${o.kind === 'merch' ? `<ul class="sh-lines">${o.items.map(l => `<li><div><b>${esc(l.title)}</b><div class="muted small">${l.emblemLabel ? esc(l.emblemLabel) + ' · ' : ''}${esc(l.size || '')} ${l.color ? '· ' + esc(l.color) : ''} · ${l.qty} × ${usd(l.priceCents)}</div></div></li>`).join('')}</ul>
          <dl class="vx-review txs-dl"><dt>Items</dt><dd>${usd(o.subtotalCents)}</dd><dt>Shipping</dt><dd>${usd(o.shippingCents)}</dd>${o.creditCents ? `<dt>Gift card</dt><dd>−${usd(o.creditCents)}</dd>` : ''}<dt>Paid in NOID</dt><dd>${usd(o.dueCents)}</dd></dl>` : ''}
        ${o.tracking.length ? `<div class="card-label">TRACKING</div>${o.tracking.map(s => `<p>${esc(s.carrier)} ${esc(s.number)} ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Track parcel ↗</a>` : ''}</p>`).join('')}` : ''}
        ${o.note ? `<p class="muted"><span translate="no">${esc(o.note)}</span></p>` : ''}${o.paidTxid ? `<p class="muted small">Payment <a href="#Explorer/tx/${esc(o.paidTxid)}">${esc(o.paidTxid.slice(0, 14))}…</a> · ${Number(o.confirmations) || 0} confirmations</p>` : ''}
        <div class="txs-actions"><button class="btn subtle" id="or-link" type="button">Copy order link</button><a class="btn subtle" href="#Shop">Shop</a></div><p class="muted small" id="or-copied" role="status"></p></div>`, 'feature-panel'));
      if (pay) { try { setHTML(el('or-qr'), qrSvg(payLinkFor(o.payTo, BigInt(o.micro)))); } catch {} el('or-copy').onclick = () => copyText(payLinkFor(o.payTo, BigInt(o.micro))).then(() => { el('or-copied').textContent = 'Payment link copied.'; }, () => {}); tick(o); }
      el('or-link').onclick = () => copyText(`https://parano1dworld.com/${orderLink(id, t)}`).then(() => { el('or-copied').textContent = 'Order link copied. Anyone with it can see this order.'; }, () => {});
      if (o.code) { const say = t => { el('or-copied').textContent = t; }, split = () => el('or-split').checked;
        el('or-print').onclick = () => printCredit(o); el('or-copy-code').onclick = () => copyText(o.code).then(() => say('Code copied. Treat it like cash.'), () => {});
        const after = () => { if (split()) { el('or-codesend').hidden = false; say('Now send the code a different way: Text the code.'); } else say('Opened in your app. Whoever sees that message can use the code.'); };
        el('or-email-go').onclick = () => { const em = el('or-email').value.trim(); if (em && !isEmail(em)) { say('Check the email address.'); return; } const m = creditMessage(o, { codeLater: split() }); openEmail(em, m.subject, m.body); after(); };
        el('or-text-go').onclick = () => { const ph = el('or-phone').value.trim(); if (ph && !cleanPhone(ph)) { say('Check the mobile number.'); return; } const m = creditMessage(o, { text: true }); openText(ph, m.body); say('Opened in your Messages app.'); };
        el('or-share-go').onclick = async () => { const m = creditMessage(o, { text: true }); if (!(await shareSheet(m.subject, m.body))) { await copyText(m.body).catch(() => {}); say('This browser has no share menu, so the message was copied.'); } };
        el('or-code-text').onclick = () => openText(el('or-phone').value.trim(), `The code for your Parano1d merch gift card: ${o.code} (enter it at checkout at parano1dworld.com/#Shop)`); }
    };
    const tick = o => { const n = el('or-timer'); if (!n) return; const left = new Date(o.expiresAt) - Date.now(); n.textContent = left > 0 ? `· ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')} left` : ''; };
    await draw(); poll = setInterval(draw, 15000);
  },
};

const money = c => (c % 100 ? usd(c) : '$' + (c / 100).toLocaleString('en-US'));
const cardOf = id => (load(ORDERS, []).find(x => x.id === id) || {}).card || {};
function creditFace(design, cents, c, seed = '') {
  const d = themeOf(design);
  return `<div class="gc-card gc-${d}">${themeArt(d, String(seed).length + (c.to || '').length)}<div class="gc-shine" aria-hidden="true"></div><div class="gc-top"><img src="/brand/noid-coin-128.png" alt="" width="40" height="40"/><span class="gc-brand">PARANO1D<small>MERCH GIFT CARD</small></span></div>
    ${ribbon(d)}<div class="gc-amt">${cents ? money(cents) : '$—'} <small>CREDIT</small></div>${c.to ? `<div class="gc-to">For ${esc(c.to)}</div>` : ''}${c.message ? `<div class="gc-msg"><span translate="no">${esc(c.message)}</span></div>` : ''}${c.from ? `<div class="gc-from">From ${esc(c.from)}</div>` : ''}
    <div class="gc-foot"><span>Spend at parano1dworld.com/#Shop</span><span>Never expires</span></div></div>`;
}
function giftFace(o) { const l = o.items[0] || {}; return creditFace(l.design, l.priceCents, cardOf(o.id), o.id); }
function creditMessage(o, { text = false, codeLater = false } = {}) {
  const c = cardOf(o.id), amt = money((o.items[0] || {}).priceCents), who = c.from || 'Someone';
  const subject = `${who} sent you a ${amt} Parano1d merch gift card`;
  const code = codeLater ? `${c.from || 'The sender'} will send you the code separately.` : `Your code: ${o.code}`;
  if (text) return { subject, body: `${c.to ? 'Hi ' + c.to + '! ' : ''}${who} sent you a ${amt} Parano1d merch gift card.${c.message ? ` \u201c${c.message}\u201d` : ''}\n${code}\nSpend it at https://parano1dworld.com/#Shop (enter the code at checkout). Never expires. Treat the code like cash.` };
  return { subject, body: [c.to ? `Hi ${c.to},` : 'Hi,', '', ...(c.message ? [c.message, ''] : []), ...(c.from ? [`- ${c.from}`, ''] : []),
    `You've been given a ${amt} Parano1d merch gift card: credit for Parano1d caps, tees and hoodies.`, '', code, '', 'Spend it at https://parano1dworld.com/#Shop and enter the code at checkout. It never expires.',
    'Treat the code like cash and don\u2019t forward it. It works only in the Parano1d merch shop and can\u2019t be turned into cash or NOID, except where the law requires a cash refund of a small balance.'].join('\n') };
}
function printCredit(o) {
  let sheet = el('gc-sheet'); if (!sheet) { sheet = document.createElement('div'); sheet.id = 'gc-sheet'; sheet.className = 'gc-sheet'; document.body.append(sheet); }
  setHTML(sheet, `<div class="gc-fold"><div class="gc-half">${giftFace(o)}<p>Parano1d caps, tees and hoodies: parano1dworld.com/#Shop</p></div><div class="gc-cut" aria-hidden="true">fold here · code inside</div>
    <div class="gc-half gc-inside"><div class="gc-scratch-zone"><p class="mono gc-code">${esc(o.code)}</p></div><p>Merch gift card code. Enter it at checkout in the Parano1d shop (parano1dworld.com/#Shop). It never expires, works only for Parano1d merch and can\u2019t be turned into cash or NOID, except where the law requires a cash refund of a small balance. Treat it like cash.</p></div></div>`);
  sheet.hidden = false; document.body.classList.add('gc-printing');
  const done = () => { document.body.classList.remove('gc-printing'); sheet.hidden = true; setHTML(sheet, ''); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print();
}
