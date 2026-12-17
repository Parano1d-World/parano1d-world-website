import { copyText } from '../core/clipboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { amountEntry, noteBox, units } from '../core/amount-entry.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, panel, esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { getPrice, lastPrice } from '../core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, parseNoidAmount, formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { qrSvg } from './receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const QUOTE_MS = 10 * 60_000, SITE = 'https://parano1dworld.com';
const plain = micro => formatMicro(micro).replace(/,/g, '');
export const payLinkFor = (to, micro) => `paramo1d://pay?to=${encodeURIComponent(to)}&amount=${encodeURIComponent(plain(micro))}`;
export const checkoutLinkFor = (to, micro, label = '') => `${SITE}/#Checkout?to=${encodeURIComponent(to)}&amount=${micro}${label ? '&label=' + encodeURIComponent(label.slice(0, 60)) : ''}`;
export function uniqueAmount(baseMicro, rnd = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  const b = BigInt(baseMicro); const tail = BigInt(1 + (rnd() % 999));
  return (b / 1000n) * 1000n + tail;
}
export function usdToMicro(usd, priceUsd) {
  const u = Number(usd), p = Number(priceUsd); if (!(u > 0) || !(p > 0)) throw new Error('Enter an amount, and wait for a price.');
  return BigInt(Math.round((u / p) * 1e6));
}
export function findPayment(history, micro, seenBefore) {
  return (history || []).find(r => String(r.receivedMicro) === String(micro) && Number.isSafeInteger(r.height) && r.provenance === 'node-verified' && !seenBefore.has(r.txid)) || null;
}

export function secondPayment(history, micro, seenBefore, paidTxid) {
  return (history || []).find(r => r.txid !== paidTxid && String(r.receivedMicro) === String(micro) && Number.isSafeInteger(r.height) && r.provenance === 'node-verified' && !seenBefore.has(r.txid)) || null;
}

async function myAddresses(ctx) {
  const out = [];
  try { for (const w of await V.wallets()) out.push({ address: w.addresses[0].address, label: w.nickname }); } catch {}
  for (const a of listAccounts()) if (!out.some(x => x.address === a.address)) out.push({ address: a.address, label: a.nickname + ' · watch-only' });
  if (ctx.state.address && !out.some(x => x.address === ctx.state.address)) out.push({ address: ctx.state.address, label: 'Public wallet' });
  return out;
}

let watch = null; const stop = () => { if (watch) clearInterval(watch); watch = null; };

export const charge = {
  title: 'Get paid',
  render: () => `${heading('WALLET / GET PAID', 'Get paid in NOID.', 'Show a QR at the counter or send a checkout link. The buyer pays your address directly from their own wallet.')}
    <div class="cg-grid">${panel(`<div id="cg-form-box"><p class="muted">Loading your addresses…</p></div>`, 'feature-panel cg-form')}${panel(`<div id="cg-out"><div class="cg-empty"><div class="txs-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16v10H4z"/><path d="M8 12h8M12 9v6"/></svg></div><h3>No charge yet</h3><p class="muted">Enter an amount and create a charge. This side shows the QR, then <b>Paid ✓</b> once the payment is in a block.</p></div></div>`, 'feature-panel cg-panel')}</div>
    ${panel(`<div class="card-label">HOW IT WORKS</div><ul class="cg-rules"><li><b>No fees.</b> Parano1d World takes nothing; the buyer pays you directly.</li><li><b>Dollar prices are a guide.</b> The charge locks a NOID amount at the current price for 10 minutes. Price changes are your risk.</li><li><b>Paid means on-chain.</b> This screen says Paid only when the payment is in a block, never because a buyer shows you a "sent" screen.</li><li><b>No chargebacks.</b> A refund is a new payment from you, like cash.</li></ul>`, 'feature-panel')}`,
  async attach(ctx) {
    stop();
    const box = el('cg-form-box'); if (!box) return;
    const list = await myAddresses(ctx);
    if (!list.length) { setHTML(box, `<h2>Add a wallet first</h2><p class="muted">Create or import a wallet, or add a public o1… address, to receive payments.</p><a class="btn primary" href="#Wallet">Go to Wallet</a>`); return; }
    setHTML(box, `<form id="cg-form" class="form-stack" novalidate>
      <label class="input-label" for="cg-to">PAY TO</label><select id="cg-to">${list.map(x => `<option value="${esc(x.address)}">${esc(x.label)} · ${esc(x.address.slice(0, 8))}…${esc(x.address.slice(-5))}</option>`).join('')}</select>
      ${amountEntry({ id: 'cg-amount', label: 'Amount', placeholder: '0.00', unit: units('data-u', ['NOID', 'USD'], 'NOID'), subId: 'cg-conv' })}
      ${noteBox({ id: 'cg-label', label: 'Note (optional, shown to the buyer)', max: 60, placeholder: 'Coffee, order #1042…' })}
      <p class="error" id="cg-error" role="alert"></p>
      <button class="btn primary cg-go" type="submit">Create charge</button></form>`);
    if (!el('cg-form')) return;
    let unit = 'NOID';
    const conv = async () => { const v = el('cg-amount')?.value.trim(); const n = el('cg-conv'); if (!n) return; if (!v) { n.textContent = unit === 'USD' ? 'Converted to NOID at the current price when you create the charge.' : ''; return; }
      if (unit !== 'USD') { const p = lastPrice() || await getPrice().catch(() => null); const x = Number(v.replace(/,/g, '')); n.textContent = p && Number.isFinite(x) && x > 0 ? `≈ $${(x * Number(p.usd)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : ''; return; }
      const p = lastPrice() || await getPrice().catch(() => null); if (!p) { n.textContent = 'No price right now: charge in NOID instead.'; return; }
      try { n.textContent = `≈ ${formatMicro(usdToMicro(v, p.usd))} NOID at $${Number(p.usd).toFixed(5)}`; } catch { n.textContent = ''; } };
    box.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { unit = b.dataset.u; box.querySelectorAll('[data-u]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); conv(); });
    el('cg-amount').oninput = conv;
    el('cg-form').onsubmit = async e => {
      e.preventDefault(); const err = el('cg-error'); err.textContent = '';
      const to = normalizeAddress(el('cg-to').value), label = el('cg-label').value.trim().replace(/[\u0000-\u001f]/g, '').slice(0, 60);
      if (!isPublicAddress(to)) { err.textContent = 'Choose a valid receiving address.'; return; }
      let base, price = null;
      try {
        if (unit === 'USD') { price = lastPrice() || await getPrice(); if (!price) throw new Error('No price right now: charge in NOID instead.'); base = usdToMicro(el('cg-amount').value, price.usd); }
        else base = BigInt(parseNoidAmount(el('cg-amount').value));
      } catch (x) { err.textContent = x.message; return; }
      if (base < 1000n) { err.textContent = 'The amount is too small.'; return; }
      const micro = uniqueAmount(base), started = Date.now();
      let seen = new Set();
      try { const h = await apiGet('/api/explorer/address?id=' + to); seen = new Set((h.history || []).map(r => r.txid)); } catch {}
      show(ctx, { to, micro, label, price, usdText: unit === 'USD' ? el('cg-amount').value.trim() : null, started, seen });
    };
  },
};

function show(ctx, c) {
  stop();
  const pay = payLinkFor(c.to, c.micro), link = checkoutLinkFor(c.to, c.micro, c.label);
  const button = `<a href="${link}" target="_blank" rel="noopener"><img src="${SITE}/brand/pay-with-noid.svg" alt="Pay ${plain(c.micro)} NOID" width="220" height="48"></a>`;
  setHTML(el('cg-out'), `<div class="cg-charge" id="cg-charge" data-state="waiting">
    <div class="cg-status"><span class="cg-dot" aria-hidden="true"></span><b id="cg-state">Waiting for payment</b><span class="muted" id="cg-timer"></span></div>
    <div class="txs-hero"><img class="txs-coin" src="/brand/noid-coin-128.png" alt="" width="34" height="34"/><div class="pr-amount">${esc(formatMicro(c.micro))} <small>NOID</small></div></div>
    ${c.usdText ? `<p class="muted center">≈ $${esc(c.usdText)} at $${esc(Number(c.price.usd).toFixed(5))} · price locked for 10 minutes</p>` : ''}
    ${c.label ? `<p class="center cg-for">${esc(c.label)}</p>` : ''}
    <div class="qr-box cg-qr" id="cg-qr"></div>
    <p class="muted center small">Scan with the Parano1d app. The last digits identify this charge; the buyer pays this exact amount.</p>
    <div class="txs-card"><div class="input-label">TO</div><div class="address-display">${highlight(c.to)}</div></div>
    <div class="cg-paid" id="cg-paid" hidden></div><div class="cg-extra" id="cg-extra" role="alert" hidden></div>
    <div class="txs-actions"><button class="btn subtle" id="cg-copy-link" type="button">Copy checkout link</button><button class="btn subtle" id="cg-copy-btn" type="button">Copy website button</button><button class="btn subtle" id="cg-new" type="button">New charge</button></div>
    <p class="muted small" id="cg-copied" role="status"></p></div>`);
  try { setHTML(el('cg-qr'), qrSvg(pay)); } catch { setHTML(el('cg-qr'), '<p class="qr-fallback">QR unavailable. Copy the checkout link.</p>'); }
  el('cg-copy-link').onclick = async () => { try { await copyText(link); el('cg-copied').textContent = 'Checkout link copied.'; } catch { el('cg-copied').textContent = 'Copy blocked by this browser.'; } };
  el('cg-copy-btn').onclick = async () => { try { await copyText(button); el('cg-copied').textContent = 'Button HTML copied: paste it into your website.'; } catch { el('cg-copied').textContent = 'Copy blocked by this browser.'; } };
  el('cg-new').onclick = () => { stop(); charge.attach(ctx); setHTML(el('cg-out'), ''); };
  const tick = async () => {
    const root = el('cg-charge'); if (!root) return stop();
    const left = c.started + QUOTE_MS - Date.now();
    const timer = el('cg-timer'), state = el('cg-state'); if (!timer || !state) return stop();
    if (root.dataset.state === 'waiting') timer.textContent = left > 0 ? `· ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')} left` : '· expired';
    if (left <= -5 * 60_000 && root.dataset.state === 'waiting') { root.dataset.state = 'expired'; el('cg-state').textContent = 'Expired: no payment seen'; return stop(); }
    try {
      const h = await apiGet('/api/explorer/address?id=' + c.to);
      if (!el('cg-state') || !el('cg-timer') || !el('cg-paid')) return stop();
      if (h.gateway === 'offline' || h.backup) { el('cg-state').textContent = root.dataset.state === 'paid' ? el('cg-state').textContent : 'Waiting · our node is restarting, checking again shortly'; return; }
      const p = c.paid ? (h.history || []).find(r => r.txid === c.paid) || null : findPayment(h.history, c.micro, c.seen);
      if (p && !c.paid) c.paid = p.txid;
      const extra = c.paid ? secondPayment(h.history, c.micro, c.seen, c.paid) : null;
      if (extra && el('cg-extra')) { el('cg-extra').hidden = false; setHTML(el('cg-extra'), `<p class="s2-warn"><b>A second payment of this amount arrived.</b> It isn\u2019t matched to a sale; refund it if it isn\u2019t yours to keep.</p><p class="small"><a class="mono" href="#Explorer/tx/${esc(extra.txid)}">${esc(extra.txid.slice(0, 16))}…</a> · block ${Number(extra.height).toLocaleString()}</p>`); }
      if (p) {
        root.dataset.state = 'paid'; const conf = Number(p.confirmations) || 1;
        el('cg-state').textContent = conf >= 18 ? 'Paid ✓ · final' : `Paid ✓ · ${conf} of 18 confirmations`; el('cg-timer').textContent = '';
        const box = el('cg-paid'); box.hidden = false;
        setHTML(box, `<div class="txs-ok" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="m15 27 7.5 7.5L37.5 19"/></svg></div><p class="center"><b>${esc(formatMicro(c.micro))} NOID received</b> in block ${Number(p.height).toLocaleString()}.</p><p class="center"><a class="btn subtle" href="#Explorer/tx/${esc(p.txid)}">View transaction</a></p>`);
      }
    } catch {}
  };
  tick(); watch = setInterval(tick, 10_000);
}

export const checkout = {
  title: 'Checkout',
  render: () => `<div id="co-box" class="co-wrap"></div>`,
  attach(ctx) {
    const q = new URLSearchParams(ctx.query || ''), to = normalizeAddress(q.get('to') || ''), m = q.get('amount') || '', label = (q.get('label') || '').replace(/[\u0000-\u001f]/g, '').slice(0, 60);
    const box = el('co-box'); if (!box) return;
    if (!isPublicAddress(to) || !/^\d{4,18}$/.test(m)) { setHTML(box, panel(`<h2>This checkout link is not valid</h2><p class="muted">Ask the seller for a new link. Nothing was paid.</p>`, 'feature-panel')); return; }
    const micro = BigInt(m), pay = payLinkFor(to, micro);
    setHTML(box, panel(`<div class="txs"><div class="txs-head"><span class="txs-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg></span><div class="txs-title"><div class="eyebrow">CHECKOUT · PAY WITH NOID</div><h2>${label ? esc(label) : 'Payment request'}</h2></div></div>
      <div class="txs-hero"><img class="txs-coin" src="/brand/noid-coin-128.png" alt="" width="34" height="34"/><div class="pr-amount">${esc(formatMicro(micro))} <small>NOID</small></div></div>
      <div class="txs-card"><div class="input-label">TO THE SELLER'S ADDRESS</div><div class="address-display">${highlight(to)}</div></div>
      <div class="co-pay"><div class="qr-box co-qr" id="co-qr"></div><p class="muted small">On your phone: scan with the Parano1d app.</p></div>
      <div class="txs-actions"><a class="btn primary" href="#Send?to=${encodeURIComponent(to)}&amount=${encodeURIComponent(plain(micro))}">Pay with my wallet here</a><button class="btn subtle" id="co-copy" type="button">Copy payment link for the app</button></div>
      <p class="muted small" id="co-copied" role="status"></p>
      <p class="muted txs-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.5 6v5.6c0 4.6-3.1 8-7.5 9.4-4.4-1.4-7.5-4.8-7.5-9.4V6z"/></svg>You pay the seller directly; Parano1d World takes no fee and holds nothing. Payments are final once in a block: refunds come from the seller as a new payment. Pay the exact amount; the last digits identify this order.</p></div>`, 'feature-panel co-panel'));
    try { setHTML(el('co-qr'), qrSvg(pay)); } catch { el('co-qr').hidden = true; }
    el('co-copy').onclick = async () => { try { await copyText(pay); el('co-copied').textContent = 'Copied. Open it on the device with the Parano1d app.'; } catch { el('co-copied').textContent = 'Copy blocked by this browser.'; } };
  },
};
