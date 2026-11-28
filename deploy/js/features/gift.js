import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { heading, panel, esc, el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { apiGet } from '../core/api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { isPublicAddress, normalizeAddress, parseNoidAmount, formatMicro } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { qrSvg } from './receive.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { newMaster, masterToHex, hexToMaster, deriveAddress } from '../engine/noid-keys.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { getPrice, lastPrice } from '../core/price.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { THEMES, themeOf, themeArt, ribbon, themePicker, bindPicker, USD_AMOUNTS, isEmail, cleanPhone, openEmail, openText, shareSheet } from './gift-themes.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V2 from './giftcard-v2.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const SITE = 'https://parano1dworld.com', STORE = 'parano1d_world_gift_cards_v1', MAX_CARDS = 50;
export { DESIGNS } from './gift-themes.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
const plain = micro => formatMicro(micro).replace(/,/g, '').replace(/\.?0+$/, '');
const cardParams = c => ['d=' + themeOf(c.design), c.to ? 't=' + encodeURIComponent(c.to) : '', c.from ? 'f=' + encodeURIComponent(c.from) : '', c.message ? 'm=' + encodeURIComponent(c.message) : ''].filter(Boolean).join('&');
export const claimLinkFor = hex => `${SITE}/#Claim?k=${hex}`;
export const sealCard = async (hex, code, c = null) => (await V2.seal(hex, code)) + (c ? '&' + cardParams(c) : '');
export const balanceLinkFor = address => `${SITE}/#Claim?a=${address}`;
export function parseClaim(text) {
  const t = String(text ?? '').trim(); const m = /[#?&]k=([0-9a-fA-F\s-]{64,90})/.exec(t);
  const k = (m ? m[1] : t).replace(/[\s-]/g, '').toLowerCase();
  return /^[0-9a-f]{64}$/.test(k) ? k : null;
}
export const groupCode = hex => hex.match(/.{4}/g).join(' ');
export const KDF_ROUNDS = 600_000;
const b64u = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const hexBytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const bytesHex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
async function aesKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(password).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: KDF_ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptKey(hex, password) {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error('Bad key'); if (String(password).length < 10) throw new Error('Use a password of at least 10 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), raw = hexBytes(hex);
  try { const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(password, salt), raw)); return `p1wenc1.${b64u(salt)}.${b64u(iv)}.${b64u(ct)}`; }
  finally { raw.fill(0); }
}
export const isEncrypted = s => /^p1wenc1\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/.test(String(s ?? '').replace(/\s/g, ''));
export async function decryptKey(text, password) {
  const t = String(text).replace(/\s/g, ''); if (!isEncrypted(t)) throw new Error('That is not a protected paper-wallet key.');
  const [, salt, iv, ct] = t.split('.');
  let raw; try { raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await aesKey(password, unb64u(salt)), unb64u(ct))); }
  catch { throw new Error('Wrong password, or the key text has a typo.'); }
  try { if (raw.length !== 32) throw new Error('Bad key'); return bytesHex(raw); } finally { raw.fill(0); }
}

export function cardState(h, everFunded) {
  if (!h || h.gateway === 'offline' || h.backup || h.balanceMicro == null) return { s: 'unknown', text: 'Can’t check right now' };
  if (!['node-verified', 'public-endpoint'].includes(h.balanceProvenance)) return { s: 'unknown', text: 'Not verified by a node yet' };
  const b = BigInt(h.balanceMicro);
  if (b > 0n) return { s: 'funded', text: `${formatMicro(b)} NOID on the card`, micro: b };
  return everFunded ? { s: 'claimed', text: 'Claimed (empty)' } : { s: 'waiting', text: 'Waiting to be funded' };
}

function cards() { try { const l = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(l) ? l.filter(c => isPublicAddress(c.address)) : []; } catch { return []; } }
function saveCards(l) { try { localStorage.setItem(STORE, JSON.stringify(l.slice(0, MAX_CARDS))); } catch {} }
function patchCard(address, p) { saveCards(cards().map(c => c.address === address ? { ...c, ...p } : c)); }
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

function face(c, { side = 'front', amount = true } = {}) {
  const d = themeOf(c.design);
  return `<div class="gc-card gc-${d}" data-side="${side}">${themeArt(d, (c.address || '').length + (c.to || '').length)}<div class="gc-shine" aria-hidden="true"></div>
    <div class="gc-top"><img src="/brand/noid-coin-128.png" alt="" width="40" height="40"/><span class="gc-brand">PARANO1D<small>GIFT CARD</small></span></div>
    ${ribbon(d)}
    ${amount && c.micro ? `<div class="gc-amt">${esc(plain(BigInt(c.micro)))} <small>NOID</small></div>` : '<div class="gc-amt gc-amt-q">A NOID gift for you</div>'}
    ${c.to ? `<div class="gc-to">For ${esc(c.to)}</div>` : ''}${c.message ? `<div class="gc-msg">${esc(c.message)}</div>` : ''}${c.from ? `<div class="gc-from">From ${esc(c.from)}</div>` : ''}
    <div class="gc-foot"><span class="mono">${c.address ? `${esc(c.address.slice(0, 8))}…${esc(c.address.slice(-6))}` : ''}</span><span>parano1dworld.com</span></div></div>`;
}

function newCardForm() {
  return `<form id="gc-form" class="form-stack" novalidate>
    <div class="input-label">AMOUNT</div>
    <div class="gc-amounts" role="radiogroup" aria-label="Amount in dollars">${USD_AMOUNTS.map(a => `<button type="button" role="radio" class="btn subtle mini${a === 25 ? ' on' : ''}" aria-checked="${a === 25}" data-usd="${a}">$${a}</button>`).join('')}<button type="button" role="radio" class="btn subtle mini" aria-checked="false" data-usd="custom">Other</button></div>
    <div id="gc-custom-row" hidden><label class="input-label" for="gc-usd">OTHER AMOUNT IN DOLLARS</label><input id="gc-usd" inputmode="decimal" autocomplete="off" placeholder="40"/></div>
    <p class="muted small" id="gc-conv" role="status">Checking today\u2019s NOID price…</p>
    <details class="gc-exact"><summary>Enter an exact NOID amount instead</summary><label class="input-label" for="gc-amount">AMOUNT (NOID)</label><input id="gc-amount" inputmode="decimal" autocomplete="off" placeholder="250"/></details>
    ${themePicker('christmas')}
    <label class="input-label" for="gc-to">FOR (OPTIONAL)</label><input id="gc-to" maxlength="30" autocomplete="off" placeholder="Their name"/>
    <label class="input-label" for="gc-from">FROM (OPTIONAL)</label><input id="gc-from" maxlength="30" autocomplete="off" placeholder="Your name"/>
    <label class="input-label" for="gc-msg">MESSAGE (OPTIONAL)</label><input id="gc-msg" maxlength="80" autocomplete="off" placeholder="Happy birthday!"/>
    <p class="error" id="gc-error" role="alert"></p>
    <button class="btn primary" type="submit">Make the card</button></form>`;
}

let made = null;
const forget = () => { if (made) made.hex = null; made = null; };

export const gift = {
  title: 'Gift cards',
  render: () => `${heading('WALLET / GIFT CARDS', 'Give NOID as a gift card.', 'Email it, text it or print it. The card is its own small wallet of real NOID: you fund it, they claim it into their wallet.')}
    <div class="sh-bar gc-tabs" role="tablist"><a class="btn primary" href="#Gift" role="tab" aria-selected="true">Gift card</a><a class="btn subtle" href="#Paper" role="tab" aria-selected="false">Paper wallet · cold storage</a><a class="btn subtle" href="#Shop/gift">Merch gift card</a><a class="btn subtle" href="#Claim">Claim</a></div>
    <div class="gc-grid">${panel(`<div id="gc-make">${newCardForm()}</div>`, 'feature-panel')}
    ${panel(`<div class="card-label">HOW IT WORKS</div><ol class="gc-steps"><li><b>Make it.</b> Pick an amount and a theme. Your browser creates a new key just for this card. It is never sent to us.</li><li><b>Send or print it.</b> Email or text it from your own apps, locked with a gift word that you send a different way. Or print it with the claim QR inside the fold.</li><li><b>Fund it.</b> Send the NOID to the card from your wallet, with the usual review and PIN.</li><li><b>They claim it.</b> They open the link (and type the gift word); the balance is checked by our node and the full amount, minus the network fee, moves to their own wallet.</li></ol>
      <div class="card-label">WHICH GIFT CARD IS WHICH?</div><ul class="gc-howto small"><li><b>NOID gift card</b> (this page): real NOID coins on the network, claimed into the recipient\u2019s own wallet. Its dollar value moves with the NOID price.</li><li><b>Merch gift card</b> (<a href="#Shop/gift">Merch gift card</a>): dollar credit for Parano1d merch only. It can\u2019t be turned into NOID or cash, except where the law requires a cash refund of a small balance.</li></ul>
      <p class="muted small gc-warn"><b>Treat it like cash.</b> Whoever has the claim link (and the gift word, if locked) can take the NOID. Keep the backup code until it is claimed: with it you can take the NOID back. Parano1d World never holds the NOID or the key, can\u2019t recover a lost card, and takes no fee. A gift card is a gift between people, not a product sold by Parano1d World.</p>`, 'feature-panel')}</div>
    ${panel(`<div class="card-label">YOUR CARDS ON THIS DEVICE</div><div id="gc-list"><p class="muted">None yet.</p></div>`, 'feature-panel')}
    <div id="gc-sheet" class="gc-sheet" hidden></div>`,
  attach(ctx) {
    if (!el('gc-form')) return;
    if (made && made.hex) return showMade();
    bindForm(); drawList();
  },
};

export function noidForUsd(dollars, usdPerNoid) {
  const n = Number(dollars) / Number(usdPerNoid); if (!Number.isFinite(n) || n <= 0) return null;
  const step = n >= 10 ? 1_000_000n : 10_000n, raw = BigInt(Math.ceil(n * 1e6));
  return ((raw + step - 1n) / step) * step;
}
function bindForm() {
  const form = el('gc-form'); if (!form) return;
  let design = 'christmas', usd = 25, price = lastPrice();
  const preview = () => {
    const box = form.querySelector('[data-preview]'); if (!box) return;
    let micro = null; const exact = el('gc-amount').value.trim();
    if (exact) { try { micro = BigInt(parseNoidAmount(exact)); } catch {} } else if (price && usd) micro = noidForUsd(usd, price.usd);
    setHTML(box, face({ design, micro: micro ? String(micro) : null, to: clean(el('gc-to').value, 30), from: clean(el('gc-from').value, 30), message: clean(el('gc-msg').value, 80) || THEMES[design]?.msg || '' }, { amount: !!micro }));
  };
  const conv = () => {
    preview();
    const n = el('gc-conv'); if (!n) return; const exact = el('gc-amount').value.trim();
    if (exact) { n.textContent = price ? `≈ $${(Number(exact.replace(/,/g, '')) * Number(price.usd)).toFixed(2)} at today\u2019s price` : 'Exact NOID amount.'; return; }
    if (!price) { n.textContent = 'No NOID price right now: enter an exact NOID amount below.'; return; }
    const m = usd ? noidForUsd(usd, price.usd) : null;
    n.textContent = m ? `$${usd} ≈ ${plain(m)} NOID at today\u2019s price ($${Number(price.usd).toFixed(4)} per NOID). The card holds NOID, so its dollar value can change.` : 'Choose an amount.';
  };
  if (!price) getPrice().then(p => { price = p; conv(); }).catch(() => conv()); else conv();
  form.querySelectorAll('[data-usd]').forEach(b => b.onclick = () => {
    form.querySelectorAll('[data-usd]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
    const custom = b.dataset.usd === 'custom'; el('gc-custom-row').hidden = !custom; usd = custom ? (Number(el('gc-usd').value) || 0) : Number(b.dataset.usd);
    if (custom) el('gc-usd').focus(); conv();
  });
  el('gc-usd').oninput = () => { usd = Number(el('gc-usd').value.replace(/[$,\s]/g, '')) || 0; conv(); };
  el('gc-amount').oninput = conv;
  bindPicker(form, d => { design = d; const m = el('gc-msg'); if (m && THEMES[d]?.msg) m.placeholder = THEMES[d].msg; preview(); });
  ['gc-to', 'gc-from', 'gc-msg'].forEach(id => { el(id).oninput = preview; });
  if (THEMES[design]?.msg) el('gc-msg').placeholder = THEMES[design].msg;
  form.onsubmit = e => {
    e.preventDefault(); const err = el('gc-error'); err.textContent = '';
    let micro, usdCents = null;
    if (el('gc-amount').value.trim()) { try { micro = BigInt(parseNoidAmount(el('gc-amount').value)); } catch (x) { err.textContent = x.message; return; } }
    else {
      if (!(usd >= 1 && usd <= 10000)) { err.textContent = 'Choose an amount from $1 to $10,000.'; return; }
      if (!price) { err.textContent = 'There is no NOID price right now. Enter an exact NOID amount instead.'; return; }
      micro = noidForUsd(usd, price.usd); usdCents = Math.round(usd * 100);
    }
    if (micro < 10_000n) { err.textContent = 'A gift card needs at least 0.01 NOID (the claim pays a small network fee).'; return; }
    const m = newMaster(); let hex, address;
    try { hex = masterToHex(m); address = deriveAddress(m, 0); } finally { m.fill(0); }
    made = { address, micro: String(micro), usdCents, design, to: clean(el('gc-to').value, 30), from: clean(el('gc-from').value, 30), message: clean(el('gc-msg').value, 80), created: Date.now(), hex };
    saveCards([{ ...made, hex: undefined, everFunded: false }, ...cards().filter(c => c.address !== address)]);
    showMade();
  };
}

export function cardMessage(c, link, { text = false } = {}) {
  const amt = `${plain(BigInt(c.micro))} NOID${c.usdCents ? ` (about $${(c.usdCents / 100).toFixed(c.usdCents % 100 ? 2 : 0)} when sent)` : ''}`;
  const who = c.from || 'Someone';
  const subject = `${who} sent you a Parano1d gift card`;
  const lockLine = `It's locked with a claim code. ${c.from || 'The sender'} will send you the code separately (it looks like ABCD-EFGH-JKMN).`;
  if (text) return { subject, body: `${c.to ? 'Hi ' + c.to + '! ' : ''}${c.message ? c.message + ' ' : ''}${c.from ? '- ' + c.from + ' ' : ''}\nA Parano1d gift card for you: ${amt}. Claim it here: ${link}\n${lockLine}` };
  return { subject, body: [c.to ? `Hi ${c.to},` : 'Hi,', '', ...(c.message ? [c.message, ''] : []), ...(c.from ? [`- ${c.from}`, ''] : []),
    `You've been given a Parano1d gift card: ${amt}.`, '', 'To claim it, open this link and choose your Parano1d wallet:', link, '', lockLine, '',
    'No wallet yet? The page shows how to make a free one first. If it says the card is waiting to be funded, check back a little later.',
    'Parano1d World never asks for your recovery phrase or keys.'].join('\n') };
}

function showMade() {
  const box = el('gc-make'); if (!box || !made) return;
  const c = made;
  setHTML(box, `<div class="gc-made"><div class="eyebrow">STEP 1 OF 3 · SAVE THE BACKUP CODE</div>
    ${face(c)}
    <div class="txs-card gc-backup"><div class="input-label">BACKUP CLAIM CODE · SHOWN ONLY NOW</div><div class="mono gc-code" id="gc-code">${esc(groupCode(c.hex))}</div>
      <p class="muted small">Write this down or print the backup slip. Until the card is claimed, this code takes the NOID back. It is not saved on this device.</p>
      <label class="gc-ack"><input type="checkbox" id="gc-ack"/> I saved the backup code</label></div>
    <div class="eyebrow">STEP 2 OF 3 · SEND OR PRINT</div>
    <div class="gc-send">
      <div class="gc-lock"><div class="input-label">CLAIM CODE · SEND IT SEPARATELY</div><div class="gc-word mono" id="gc-word"></div>
        <div class="txs-actions"><button class="btn subtle mini" id="gc-newword" type="button">New code</button></div>
        <p class="muted small">The card link is locked: it only opens with this code. Send the code a <b>different way</b> from the link (for example, the card by email and the code by text, or tell them in person). Someone who sees only one of the two can’t claim the card.</p></div>
      <div class="form-stack"><label class="input-label" for="gc-email">THEIR EMAIL (OPTIONAL)</label><input id="gc-email" type="email" inputmode="email" autocomplete="off" placeholder="name@example.com"/>
        <label class="input-label" for="gc-phone">THEIR MOBILE NUMBER (OPTIONAL)</label><input id="gc-phone" type="tel" inputmode="tel" autocomplete="off" placeholder="+1 555 123 4567"/>
        <p class="muted small">Used only to fill in your own email or Messages app. Not saved and not sent to Parano1d World.</p></div>
      <div class="txs-actions"><button class="btn primary" id="gc-email-go" type="button" disabled>Email the card</button><button class="btn subtle" id="gc-text-go" type="button" disabled>Text the card</button><button class="btn subtle" id="gc-share-go" type="button" disabled>Share…</button><button class="btn subtle" id="gc-print" type="button" disabled>Print card</button></div>
      <div class="txs-actions" id="gc-wordsend" hidden><button class="btn subtle" id="gc-word-text" type="button">Text the claim code</button><button class="btn subtle" id="gc-word-copy" type="button">Copy the claim code</button></div>
      <details><summary class="small">More: backup slip, copy links</summary><div class="txs-actions"><button class="btn subtle" id="gc-backup-print" type="button">Print backup slip</button><button class="btn subtle" id="gc-copy-claim" type="button" disabled>Copy card link</button><button class="btn subtle" id="gc-copy-card" type="button">Copy card link (balance only)</button></div></details>
      <p class="muted small" id="gc-copied" role="status"></p></div>
    <div class="eyebrow">STEP 3 OF 3 · FUND THE CARD</div>
    <div class="txs-card"><div class="input-label">CARD ADDRESS</div><div class="address-display">${highlight(c.address)}</div></div>
    <div class="txs-actions"><a class="btn primary" id="gc-fund" href="#Send?to=${encodeURIComponent(c.address)}&amount=${encodeURIComponent(plain(BigInt(c.micro)))}" aria-disabled="true">Fund ${esc(plain(BigInt(c.micro)))} NOID</a></div>
    <p class="muted small">Send or print first: this page forgets the card’s key when you leave to fund it. Your backup code still works.</p>
    <button class="btn subtle" id="gc-another" type="button">Make another card</button></div>`);
  const ack = el('gc-ack'), fund = el('gc-fund'), say = t => { const n = el('gc-copied'); if (n) n.textContent = t; };
  let code = V2.newCode(), sealed = { code: null, link: null };
  const drawWord = () => { el('gc-word').textContent = code; };
  const gate = () => { const on = ack.checked; ['gc-print', 'gc-copy-claim', 'gc-email-go', 'gc-text-go', 'gc-share-go'].forEach(id => { el(id).disabled = !on; }); fund.setAttribute('aria-disabled', String(!on)); };
  const link = async () => {
    if (!c.hex) throw new Error('This page no longer has the card\u2019s key. Use your backup code on the Claim page.');
    if (sealed.code !== code) { say('Locking the card (a few seconds)…'); sealed = { code, link: await sealCard(c.hex, code, c) }; }
    return sealed.link;
  };
  const after = () => { el('gc-wordsend').hidden = false; say('Now send the claim code a different way: Text the claim code, or tell them in person.'); };
  const busy = async (btn, f) => { const t = btn.textContent; btn.disabled = true; try { await f(); } catch (x) { say(x.message); } finally { btn.disabled = false; btn.textContent = t; } };
  el('gc-newword').onclick = () => { code = V2.newCode(); drawWord(); el('gc-wordsend').hidden = true; say('New claim code. Send the card again: an earlier link won\u2019t open with this code.'); };
  el('gc-email-go').onclick = () => busy(el('gc-email-go'), async () => { const em = el('gc-email').value.trim(); if (em && !isEmail(em)) throw new Error('Check the email address.'); const m = cardMessage(c, await link()); openEmail(em, m.subject, m.body); after(); });
  el('gc-text-go').onclick = () => busy(el('gc-text-go'), async () => { const ph = el('gc-phone').value.trim(); if (ph && !cleanPhone(ph)) throw new Error('Check the mobile number (digits, with the country code if outside the US).'); const m = cardMessage(c, await link(), { text: true }); openText(ph, m.body); after(); });
  el('gc-share-go').onclick = () => busy(el('gc-share-go'), async () => { const m = cardMessage(c, await link(), { text: true }); if (await shareSheet(m.subject, m.body)) after(); else { await copyText(m.body); say('This browser has no share menu, so the message was copied. Paste it into any app.'); el('gc-wordsend').hidden = false; } });
  el('gc-word-text').onclick = () => { const ph = el('gc-phone').value.trim(); openText(ph, `The claim code for your Parano1d gift card${c.from ? ' from ' + c.from : ''}: ${code}`); };
  el('gc-word-copy').onclick = () => copyText(code).then(() => say('Claim code copied. Send it a different way from the card.'), () => say('Copy blocked by this browser.'));
  ack.onchange = gate; gate(); drawWord();
  fund.onclick = e => { if (!ack.checked) { e.preventDefault(); say('Tick “I saved the backup code” first.'); } else forget(); };
  el('gc-print').onclick = () => busy(el('gc-print'), async () => printSheet(c, 'card', { link: await link(), code }));
  el('gc-backup-print').onclick = () => printSheet(c, 'backup');
  el('gc-copy-claim').onclick = () => busy(el('gc-copy-claim'), async () => { await copyText(await link()); el('gc-wordsend').hidden = false; say('Card link copied. Send the claim code separately.'); });
  el('gc-copy-card').onclick = async () => { try { await copyText(balanceLinkFor(c.address)); say('Card link copied. It only shows the balance.'); } catch { say('Copy blocked by this browser.'); } };
  el('gc-another').onclick = () => { forget(); setHTML(el('gc-make'), newCardForm()); bindForm(); drawList(); };
  drawList();
}

function printSheet(c, kind, { link = null, code = null } = {}) {
  const sheet = el('gc-sheet'); if (!sheet || !c.hex) return;
  const claim = kind === 'backup' ? claimLinkFor(c.hex) : link; if (!claim) return;
  let qr = '', bal = ''; try { qr = qrSvg(claim); bal = qrSvg(balanceLinkFor(c.address)); } catch {}
  setHTML(sheet, kind === 'backup'
    ? `<div class="gc-slip"><h2>Gift card backup · keep private</h2><p>Card ${esc(plain(BigInt(c.micro)))} NOID · ${esc(c.address)}</p><div class="gc-qr">${qr}</div><p class="mono gc-code">${esc(groupCode(c.hex))}</p><p>Until the card is claimed, open parano1dworld.com/#Claim and enter this code to take the NOID back. Anyone with this code can take it.</p></div>`
    : `<div class="gc-fold"><div class="gc-half">${face(c)}<div class="gc-check"><div class="gc-qr gc-qr-s">${bal}</div><p>Scan to check the balance</p></div></div>
       <div class="gc-cut" aria-hidden="true">fold here · claim QR inside</div>
       <div class="gc-half gc-inside"><div class="gc-qr">${qr}</div><div class="gc-scratch-zone"><div class="small">CLAIM CODE (under the scratch-off)</div><p class="mono gc-code">${esc(code || '')}</p></div>
       <p><b>To claim:</b> scan the QR with your phone camera or the Parano1d app, then type the claim code. The NOID moves into your own wallet.</p>
       <p class="small">Treat this like cash: anyone with the QR and the code can claim it. Put a scratch-off sticker over the code. If it was opened before it reached you, claim it right away.</p></div></div>`);
  sheet.hidden = false; document.body.classList.add('gc-printing');
  const done = () => { document.body.classList.remove('gc-printing'); sheet.hidden = true; setHTML(sheet, ''); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print(); setTimeout(() => { if (!matchMedia('print').matches) done(); }, 60_000);
}

async function drawList() {
  const box = el('gc-list'); if (!box) return;
  const l = cards(); if (!l.length) { setHTML(box, '<p class="muted">None yet.</p>'); return; }
  setHTML(box, `<ul class="gc-list">${l.map(c => `<li><span class="gc-chip gc-${themeOf(c.design)}" aria-hidden="true"></span><div><b>${esc(plain(BigInt(c.micro)))} NOID</b>${c.to ? ` · for ${esc(c.to)}` : ''}<div class="muted small mono">${esc(c.address.slice(0, 10))}…${esc(c.address.slice(-6))}</div></div><span class="gc-state" data-a="${esc(c.address)}">Checking…</span><a class="btn mini" href="#Claim?a=${esc(c.address)}">Open</a></li>`).join('')}</ul>`);
  for (const c of l) {
    let h = null; try { h = await apiGet('/api/explorer/address?id=' + c.address); } catch {}
    const st = cardState(h, c.everFunded);
    if (st.s === 'funded' && !c.everFunded) patchCard(c.address, { everFunded: true });
    const n = document.querySelector(`.gc-state[data-a="${c.address}"]`); if (!n) return;
    n.textContent = st.text; n.dataset.s = st.s;
  }
}

let claimKey = null;
let claimCard = null;
let claimLocked = null;
let claimV1 = false;
const tries = { n: 0, until: 0 };
export const claim = {
  title: 'Claim',
  render: () => `${heading('WALLET / CLAIM', 'Claim a gift card or paper wallet.', 'Scan the claim QR, or type the code from inside the card. The NOID moves into your own wallet.')}
    <div id="cl-box">${panel('<p class="muted">Loading…</p>', 'feature-panel')}</div>`,
  async attach(ctx) {
    const q = new URLSearchParams(ctx.query || ''); const k = parseClaim(q.get('k') || '') || (q.get('a') ? null : claimKey);
    if (q.get('k') || q.get('c')) {
      claimCard = q.get('d') ? { design: themeOf(q.get('d')), to: clean(q.get('t'), 30), from: clean(q.get('f'), 30), message: clean(q.get('m'), 80) } : null;
      try { history.replaceState(null, '', location.pathname + location.search + '#Claim'); } catch {} }
    if (q.get('c')) { const v = V2.parseLink('#Claim?' + (ctx.query || '')); claimLocked = v && v.version === 2 ? v.blob : 'bad'; }
    if (q.get('k')) claimV1 = true;
    const box = el('cl-box'); if (!box) return;
    if (k) { claimKey = k; return review(box, k); }
    if (claimLocked) return unlock(box);
    const a = normalizeAddress(q.get('a') || '');
    if (isPublicAddress(a)) return balanceOnly(box, a);
    setHTML(box, panel(`<form id="cl-form" class="form-stack" novalidate><label class="input-label" for="cl-code">CODE FROM THE GIFT CARD OR PAPER WALLET</label>
      <textarea id="cl-code" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="a1b2 c3d4 … or p1wenc1.…"></textarea>
      <div id="cl-pw-box" hidden><label class="input-label" for="cl-pw">PAPER WALLET PASSWORD</label><input id="cl-pw" type="password" autocomplete="off"/></div>
      <p class="error" id="cl-error" role="alert"></p><button class="btn primary" type="submit" id="cl-check">Check it</button></form>
      <p class="muted small">Only enter a gift card's or paper wallet's code here, never your everyday wallet's key. Everything is checked in this browser; the code is not sent anywhere.</p>`, 'feature-panel'));
    const code = el('cl-code'), pwBox = el('cl-pw-box');
    code.oninput = () => { pwBox.hidden = !isEncrypted(code.value); };
    el('cl-form').onsubmit = async e => {
      e.preventDefault(); const err = el('cl-error'); err.textContent = '';
      const v2 = V2.parseLink(code.value.trim()); if (v2 && v2.version === 2) { code.value = ''; claimLocked = v2.blob; return unlock(el('cl-box')); }
      let c = parseClaim(code.value);
      if (!c && isEncrypted(code.value)) {
        const btn = el('cl-check'); btn.disabled = true; btn.textContent = 'Unlocking (a few seconds)…';
        try { c = await decryptKey(code.value, el('cl-pw').value); } catch (x) { err.textContent = x.message; return; } finally { if (el('cl-check')) { btn.disabled = false; btn.textContent = 'Check it'; } }
      }
      if (!c) { err.textContent = 'That is not a 64-character code. Check each group of 4.'; return; }
      code.value = ''; if (el('cl-pw')) el('cl-pw').value = ''; claimKey = c; review(el('cl-box'), c);
    };
  },
};

function unlock(box) {
  if (!(claimLocked instanceof Uint8Array)) { claimLocked = null; setHTML(box, panel('<h2>This gift card link is incomplete</h2><p class="muted">Open the whole link from the message again.</p>', 'feature-panel')); return; }
  setHTML(box, panel(`${claimCard ? face(claimCard, { amount: false }) : ''}<form id="cl-unlock" class="form-stack" novalidate><div class="eyebrow">LOCKED GIFT CARD</div><h2>Enter the claim code</h2>
    <p class="muted">${claimCard?.from ? esc(claimCard.from) : 'The sender'} sent you the claim code separately, for example by text. It looks like <span class="mono">ABCD-EFGH-JKMN</span>.</p>
    <label class="input-label" for="cl-word">CLAIM CODE</label><input id="cl-word" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="XXXX-XXXX-XXXX"/>
    <p class="error" id="cl-error" role="alert"></p><button class="btn primary" type="submit" id="cl-open">Open the card</button></form>
    <p class="muted small">The code is checked in this browser only. A wrong code can’t open the card, and nothing is sent to Parano1d World. ${claimCard?.message ? 'The message on the card was written by the sender, not by Parano1d World.' : ''}</p>`, 'feature-panel'));
  el('cl-unlock').onsubmit = async e => {
    e.preventDefault(); const err = el('cl-error'), btn = el('cl-open'); err.textContent = '';
    const wait = Math.ceil((tries.until - Date.now()) / 1000); if (wait > 0) { err.textContent = `Too many wrong codes. Try again in ${wait} seconds.`; return; }
    if (!V2.normalizeCode(el('cl-word').value)) { err.textContent = 'A claim code has 12 letters and digits, like ABCD-EFGH-JKMN.'; return; }
    btn.disabled = true; btn.textContent = 'Opening (a few seconds)…';
    try { const kk = await V2.open(claimLocked, el('cl-word').value); claimLocked = null; tries.n = 0; claimKey = kk; review(el('cl-box'), kk); }
    catch { tries.n++; if (tries.n >= 5) { tries.n = 0; tries.until = Date.now() + 60_000; } if (el('cl-error')) err.textContent = tries.until > Date.now() ? 'That code doesn’t match this card. Too many wrong codes: wait 60 seconds.' : 'That code doesn’t match this card. Check it, or ask the sender.'; }
    finally { if (el('cl-open')) { btn.disabled = false; btn.textContent = 'Open the card'; } }
  };
}

async function balanceOnly(box, a) {
  setHTML(box, panel(`<div class="eyebrow">GIFT CARD BALANCE</div><div class="txs-card"><div class="input-label">CARD ADDRESS</div><div class="address-display">${highlight(a)}</div></div><p class="gc-big" id="cl-bal">Checking with our node…</p><p class="muted small">This link shows the balance only. To claim, use the claim QR or code inside the card.</p>`, 'feature-panel'));
  let h = null; try { h = await apiGet('/api/explorer/address?id=' + a); } catch {}
  const n = el('cl-bal'); if (n) n.textContent = cardState(h, true).text;
}

async function review(box, k) {
  let address; try { const m = hexToMaster(k); try { address = deriveAddress(m, 0); } finally { m.fill(0); } } catch { setHTML(box, panel('<h2>This claim code is not valid</h2>', 'feature-panel')); return; }
  setHTML(box, panel(`${claimCard ? face({ ...claimCard, address }, { amount: false }) : ''}<div class="txs"><div class="txs-head"><span class="txs-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3-6-3-6-.5S12 7 12 7s6-2.5 6-.5S14 4 12 7"/></svg></span><div class="txs-title"><div class="eyebrow">GIFT CARD</div><h2 id="cl-amt">Checking with our node…</h2></div></div>
    <div class="txs-card"><div class="input-label">CARD ADDRESS</div><div class="address-display">${highlight(address)}</div></div>
    ${claimV1 ? '<p class="gc-net">This card link contains its key. Claim it now: anyone who saw the link could take it first.</p>' : ''}<div id="cl-to-box" class="form-stack"></div><p class="error" id="cl-error" role="alert"></p>
    <div class="txs-actions"><button class="btn primary" id="cl-go" type="button" disabled>Claim into my wallet</button><button class="btn subtle" id="cl-other" type="button">Use a different code</button></div>
    <p class="muted txs-hint">The card's key stays in this tab only, and is cleared when you leave the page. Parano1d World takes no fee; the network fee comes out of the card.</p></div>`, 'feature-panel'));
  el('cl-other').onclick = () => { claimKey = null; claimCard = null; claimLocked = null; claimV1 = false; claim.attach({ query: '' }); };
  let h = null; try { h = await apiGet('/api/explorer/address?id=' + address); } catch {}
  if (!el('cl-amt')) return;
  const st = cardState(h, true); el('cl-amt').textContent = st.s === 'funded' ? `${formatMicro(st.micro)} NOID to claim` : st.text;
  if (st.s !== 'funded') { if (st.s === 'unknown') el('cl-error').textContent = 'Our node isn’t answering, so the balance can’t be checked. Try again in a minute; nothing was moved.'; return; }
  const mine = []; try { for (const w of await V.wallets()) if (w.addresses[0].address !== address) mine.push({ address: w.addresses[0].address, label: w.nickname }); } catch {}
  setHTML(el('cl-to-box'), `<label class="input-label" for="cl-to">CLAIM INTO</label>${mine.length ? `<select id="cl-to">${mine.map(x => `<option value="${esc(x.address)}">${esc(x.label)} · ${esc(x.address.slice(0, 8))}…${esc(x.address.slice(-5))}</option>`).join('')}<option value="">Another address…</option></select>` : ''}
    <input id="cl-addr" ${mine.length ? 'hidden' : ''} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="o1… your wallet address"/>${mine.length ? '' : '<p class="muted small">No wallet here yet? <a href="#Wallet">Create one</a> first, or paste the address of your Parano1d app wallet.</p>'}`);
  const sel = el('cl-to'); if (sel) sel.onchange = () => { el('cl-addr').hidden = sel.value !== ''; };
  const go = el('cl-go'); go.disabled = false;
  go.onclick = async () => {
    const to = normalizeAddress(sel && sel.value ? sel.value : el('cl-addr').value); el('cl-error').textContent = '';
    if (!isPublicAddress(to)) { el('cl-error').textContent = 'Choose or paste a valid o1… address.'; return; }
    if (to === address) { el('cl-error').textContent = 'That is the card itself. Choose your own wallet.'; return; }
    if (!claimKey) { el('cl-error').textContent = 'Open the claim link again.'; return; }
    go.disabled = true;
    try { const { sweepWithKey } = await import('./wallet-send.js?v=20261122b-v252-cd9f3263c-4c2e42335e'); const r = await sweepWithKey({ masterHex: claimKey, owner: address, to }); if (r && r.ok) claimKey = null; }
    catch (x) { el('cl-error') && (el('cl-error').textContent = x.message); }
    finally { if (el('cl-go')) el('cl-go').disabled = false; }
  };
}

let paperKey = null; const forgetPaper = () => { paperKey = null; };
window.addEventListener?.('hashchange', () => { if (!/^#Claim\b/.test(location.hash)) { claimKey = null; claimLocked = null; claimV1 = false; } if (!/^#(Gift|Paper)\b/.test(location.hash)) { forget(); forgetPaper(); const sh = document.getElementById('gc-sheet'); if (sh) { sh.hidden = true; sh.replaceChildren(); } } });
export const paper = {
  title: 'Paper wallet',
  render: () => `${heading('WALLET / PAPER WALLET', 'A paper wallet for the safe.', 'A NOID wallet that exists only on paper. Load it any time; nothing about it is kept on this device or sent to us.')}
    <div class="sh-bar gc-tabs" role="tablist"><a class="btn subtle" href="#Gift" role="tab" aria-selected="false">Gift card</a><a class="btn primary" href="#Paper" role="tab" aria-selected="true">Paper wallet · cold storage</a><a class="btn subtle" href="#Shop/gift">Merch gift card</a><a class="btn subtle" href="#Claim">Claim</a></div>
    <div class="gc-grid">${panel(`<div id="pw-make"></div>`, 'feature-panel')}
    ${panel(`<div class="card-label">FOR A TRUE COLD WALLET</div><ol class="gc-steps"><li><b>Go offline first.</b> Open this page, then switch on airplane mode or unplug the network before you press Make. The page works offline.</li><li><b>Use a password.</b> If someone finds the paper, they still need the password. Keep the password somewhere else (not in the safe).</li><li><b>Print on a printer you trust</b>, directly connected if you can, or write the code by hand. Then close this tab.</li><li><b>Check the printout</b> with the box below before you load any NOID.</li><li><b>Load it</b> by sending NOID to the address. Check the balance any time with the address QR.</li><li><b>Spend it</b> on the Claim page (code, plus password if set): everything moves into your everyday wallet. After that, treat the paper as used and make a new one.</li></ol>`, 'feature-panel')}</div>
    <div id="gc-sheet" class="gc-sheet" hidden></div>`,
  attach() { if (paperKey) return showPaper(); drawPaperForm(); },
};
function netNote() { const n = el('pw-net'); if (!n) return; const on = navigator.onLine; n.dataset.on = String(on); n.textContent = on ? 'This device is online. For a true cold wallet, switch on airplane mode now; the page keeps working.' : 'Offline ✓ Good: nothing can leave this device while you make the wallet.'; }
window.addEventListener?.('online', netNote); window.addEventListener?.('offline', netNote);
function drawPaperForm() {
  const box = el('pw-make'); if (!box) return;
  setHTML(box, `<p class="gc-net" id="pw-net" role="status"></p><form id="pw-form" class="form-stack" novalidate>
    <label class="input-label" for="pw-label">LABEL (OPTIONAL, PRINTED ON THE PUBLIC SIDE)</label><input id="pw-label" maxlength="30" autocomplete="off" placeholder="Safe · 2026"/>
    <label class="gc-ack"><input type="checkbox" id="pw-protect" checked/> Protect with a password (recommended)</label>
    <div id="pw-pass"><label class="input-label" for="pw-p1">PASSWORD (10+ CHARACTERS)</label><input id="pw-p1" type="password" autocomplete="new-password"/>
      <label class="input-label" for="pw-p2">TYPE IT AGAIN</label><input id="pw-p2" type="password" autocomplete="new-password"/>
      <p class="muted small">There is no reset: without this password the paper wallet can\u2019t be opened, by you or anyone.</p></div>
    <p class="error" id="pw-error" role="alert"></p><button class="btn primary" type="submit" id="pw-go">Make the paper wallet</button></form>`);
  netNote();
  el('pw-protect').onchange = () => { el('pw-pass').hidden = !el('pw-protect').checked; };
  el('pw-form').onsubmit = async e => {
    e.preventDefault(); const err = el('pw-error'); err.textContent = '';
    const protect = el('pw-protect').checked, p1 = el('pw-p1').value, p2 = el('pw-p2').value;
    if (protect && p1.length < 10) { err.textContent = 'Use a password of at least 10 characters.'; return; }
    if (protect && p1 !== p2) { err.textContent = 'The two passwords don\u2019t match.'; return; }
    const go = el('pw-go'); go.disabled = true; go.textContent = protect ? 'Locking with your password (a few seconds)…' : 'Making…';
    const m = newMaster(); let hex, address; try { hex = masterToHex(m); address = deriveAddress(m, 0); } finally { m.fill(0); }
    try {
      const secret = protect ? await encryptKey(hex, p1) : hex;
      if (protect && await decryptKey(secret, p1) !== hex) throw new Error('Self-check failed. Nothing was made; try again.');
      paperKey = { address, secret, protect, label: clean(el('pw-label').value, 30) };
    } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = 'Make the paper wallet'; return; }
    finally { hex = null; el('pw-p1') && (el('pw-p1').value = ''); el('pw-p2') && (el('pw-p2').value = ''); }
    showPaper();
  };
}
function showPaper() {
  const box = el('pw-make'), w = paperKey; if (!box || !w) return;
  let aq = '', kq = ''; try { aq = qrSvg(w.address); kq = qrSvg(w.secret); } catch {}
  setHTML(box, `<div class="gc-made"><div class="eyebrow">YOUR PAPER WALLET · SHOWN ONLY NOW</div>
    <div class="pw-cols"><div class="pw-side"><div class="input-label">PUBLIC · LOAD AND CHECK</div><div class="pw-qr">${aq}</div><div class="address-display">${highlight(w.address)}</div></div>
    <div class="pw-side pw-private"><div class="input-label">PRIVATE · ${w.protect ? 'PASSWORD-PROTECTED KEY' : 'KEY (ANYONE WITH IT CAN SPEND)'}</div><div class="pw-qr">${kq}</div><div class="mono gc-code">${esc(w.protect ? w.secret : groupCode(w.secret))}</div></div></div>
    <div class="txs-actions"><button class="btn primary" id="pw-print" type="button">Print</button><button class="btn subtle" id="pw-done" type="button">Done · erase from this page</button></div>
    <div class="txs-card"><div class="input-label">CHECK THE PRINTOUT</div><p class="muted small">Type the key from the paper${w.protect ? ' and your password' : ''}. It must open this wallet before you load any NOID.</p>
      <textarea id="pw-test" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>${w.protect ? '<input id="pw-test-p" type="password" autocomplete="off" placeholder="Password"/>' : ''}
      <button class="btn subtle" id="pw-test-go" type="button">Check</button><p id="pw-test-out" role="status" class="gc-big"></p></div></div>`);
  el('pw-print').onclick = () => printPaper(w);
  el('pw-done').onclick = () => { forgetPaper(); drawPaperForm(); };
  el('pw-test-go').onclick = async () => {
    const out = el('pw-test-out'); out.textContent = 'Checking…';
    try { const t = el('pw-test').value; let hex = parseClaim(t); if (!hex && isEncrypted(t)) hex = await decryptKey(t, el('pw-test-p')?.value || '');
      if (!hex) throw new Error('That is not a 64-character key or a protected key.');
      const m = hexToMaster(hex); let a; try { a = deriveAddress(m, 0); } finally { m.fill(0); }
      out.textContent = a === w.address ? '✓ Matches this paper wallet. Safe to load.' : '✗ Does not match. Check the paper for a typo before loading anything.';
    } catch (x) { out.textContent = x.message; }
  };
}
function printPaper(w) {
  const sheet = el('gc-sheet'); if (!sheet) return;
  let aq = '', kq = ''; try { aq = qrSvg(w.address); kq = qrSvg(w.secret); } catch {}
  setHTML(sheet, `<div class="gc-fold pw-print"><div class="gc-half"><div class="pw-brand"><img src="/brand/noid-coin-128.png" alt="" width="44" height="44"/><b>PARANO1D PAPER WALLET</b>${w.label ? `<span>${esc(w.label)}</span>` : ''}</div>
      <div class="gc-qr">${aq}</div><p class="mono small">${esc(w.address)}</p><p><b>PUBLIC: load and check.</b> Send NOID to this address any time. Check the balance at parano1dworld.com/#Claim?a=… or any NOID explorer.</p></div>
    <div class="gc-cut" aria-hidden="true">fold here · keep the private half hidden</div>
    <div class="gc-half gc-inside"><div class="gc-scratch-zone"><div class="gc-qr">${kq}</div><p class="mono gc-code">${esc(w.protect ? w.secret : groupCode(w.secret))}</p></div>
      <p><b>PRIVATE${w.protect ? ' · PASSWORD-PROTECTED' : ''}.</b> ${w.protect ? 'You need this code and your password to spend. ' : 'Anyone with this code can spend everything. '}${w.protect ? 'To spend: open parano1dworld.com/#Claim, enter this code and your password, and move the NOID into your wallet.' : 'To spend: restore this key in a Parano1d wallet (Restore with master key), or open parano1dworld.com/#Claim and enter it.'}</p></div></div>`);
  sheet.hidden = false; document.body.classList.add('gc-printing');
  const done = () => { document.body.classList.remove('gc-printing'); sheet.hidden = true; setHTML(sheet, ''); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print();
}
