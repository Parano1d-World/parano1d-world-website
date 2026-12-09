import * as Sealed from '../core/sealed.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { peerAvatarHTML } from '../core/avatar.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { heading, panel, esc, el, ext, split, sideCard, checkList } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { KEYS, load } from '../core/store.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isPublicAddress as okAddr } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, closeModal, gatedButton, unavailable } from '../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as V from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { reviewPayment, lookalikeGate, reviewDigest, approvalOk } from './payment-review.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { planNoid, maxNoid, planCombine, authorizeAndSubmit, reconcile, pendingHtml, bindPending } from './wallet-send.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { qrSvg } from './receive.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as Dup from '../core/duplicate-send.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { readContacts } from './contacts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isPublicAddress, normalizeAddress, parseNoidAmount, formatMicro, looksLikeSecret } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';

const PAID = 'p1w_paid_v1';
const paidBefore = a => { try { return (JSON.parse(Sealed.get(PAID) || '[]') || []).includes(a); } catch { return false; } };
const rememberPaid = a => { try { let l = JSON.parse(Sealed.get(PAID) || '[]'); if (Array.isArray(l)) { l = [a, ...l.filter(x => x !== a)]; Sealed.set(PAID, JSON.stringify(l.slice(0, 500))); } } catch {} };
function againCheck(to, amount) {
  return new Promise(resolve => {
    let done = false; const finish = v => { if (!done) { done = true; closeModal(); resolve(v); } };
    modal(`<div class="eyebrow">CHECK</div><h2>Send this payment again?</h2><p class="muted">You sent <b>${esc(amount)} NOID</b> to this address a few minutes ago.</p><div class="address-display">${highlight(to)}</div>
     <div class="gl-actions"><button class="btn subtle" id="dup-no">Don't send</button><button class="btn primary" id="dup-go">Send again</button></div>`, { label: 'Send this payment again?', onClose: () => finish(false) });
    el('dup-no').onclick = () => finish(false); el('dup-go').onclick = () => finish(true);
  });
}
function extraCheck({ to, amount, large, first, pct }) {
  if (!isPublicAddress(to || '') || !/^\d/.test(String(amount || ''))) return Promise.resolve(false);
  return new Promise(resolve => {
    let done = false; const finish = v => { if (!done) { done = true; closeModal(); resolve(v); } };
    modal(`<div class="eyebrow">EXTRA CHECK</div><h2>${first ? (large && pct != null ? 'New address, large amount' : 'First payment to this address') : pct == null ? 'Check the amount' : 'Large payment'}</h2>
     ${first ? '<p class="muted">You have not paid this address from here before, and it is not in your contacts. Scammers swap addresses in copied text: check every character with the person you are paying.</p>' : ''}
     ${large ? (pct == null ? '<p class="muted">This wallet\'s balance couldn\'t be checked, so this payment\'s size couldn\'t be compared with it. Check the amount carefully.</p>' : `<p class="muted">This is about <b>${pct}%</b> of this wallet's available balance.</p>`) : ''}
     <div class="address-display">${highlight(to)}</div><h3>${esc(amount)} NOID</h3>
     <label class="check-row"><input type="checkbox" id="xc-ok"/> I checked the whole address${large ? ' and the amount' : ''}</label>
     <div class="gl-actions"><button class="btn subtle" id="xc-no">Cancel</button><button class="btn primary" id="xc-go" disabled>Continue</button></div>`, { label: 'Extra payment check', onClose: () => finish(false) });
    el('xc-ok').onchange = () => { el('xc-go').disabled = !el('xc-ok').checked; };
    el('xc-no').onclick = () => finish(false); el('xc-go').onclick = () => finish(true);
  });
}
const hueOf = a => parseInt((a || '').replace(/[^0-9a-f]/g, '').slice(0, 6) || '8c', 16) % 360;
const avatar = (name, address, chat) => chat ? `<span class="sp-av av-host" aria-hidden="true">${peerAvatarHTML(chat, name || '', 40)}</span>` : `<span class="sp-av" style-hue="${hueOf(address)}" aria-hidden="true">${(name || '').replace(/[^\p{L}\p{N}]/gu, '') ? esc(name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase()) : svgIcon('Wallet') }${chat ? '<i class="sp-chat" title="Chat contact"></i>' : ''}</span>`;
function peopleStrip() {
  const contacts = readContacts().sort((a, b) => (b.favorite === true) - (a.favorite === true) || a.name.localeCompare(b.name));
  const nameOf = a => contacts.find(c => c.address === a)?.name || null;
  let recent = []; try { recent = (JSON.parse(Sealed.get(PAID) || '[]') || []).filter(x => okAddr(x)).slice(0, 10); } catch {}
  const btn = (address, name, chat) => `<li><button type="button" class="sp-person" data-pick="${esc(address)}" aria-label="Send to ${esc(name || 'address')}, ${esc(address)}">${avatar(name || address.slice(2, 4), address, chat)}<span class="sp-name">${esc(name || address.slice(0, 6) + '…' + address.slice(-4))}</span></button></li>`;
  const recentHtml = recent.length ? `<div class="sp-head"><b>Recent recipients</b></div><ul class="sp-strip">${recent.map(a => btn(a, nameOf(a), contacts.find(c => c.address === a)?.chatId)).join('')}</ul>` : '';
  return `<div class="sp-people">${recentHtml}<div class="sp-head"><b>Contacts</b><a class="mini" href="#Contacts">All contacts</a></div>
   ${contacts.length ? `<ul class="sp-strip">${contacts.slice(0, 30).map(c => btn(c.address, c.name, c.chatId)).join('')}</ul>` : '<p class="muted small">Your contacts appear here. Add them on the Contacts page or from a chat invitation.</p>'}</div>`;
}
function sendSide() {
  const raw = load(KEYS.contacts, []), list = (Array.isArray(raw) ? raw : []).filter(c => c && typeof c.name === 'string' && okAddr(c.address)).sort((a, b) => (b.favorite === true) - (a.favorite === true)).slice(0, 6);
  const people = list.length ? `<div class="side-list">${list.flatMap(c => [{ address: c.address, label: '' }, ...(Array.isArray(c.extra) ? c.extra.filter(x => x && okAddr(x.address)).slice(0, 8) : [])].map(x => `<button type="button" class="side-row" data-pick="${esc(x.address)}"><b>${c.favorite === true ? '★ ' : ''}${esc(c.name.slice(0, 40))}${x.label ? ' · ' + esc(String(x.label).slice(0, 30)) : ''}</b><small class="mono">${esc(x.address.slice(0, 8))}…${esc(x.address.slice(-6))}</small></button>`)).join('')}</div>` : '<p class="muted">No saved contacts yet.</p>';
  return sideCard('ADDRESS BOOK', 'Send to a contact', `${people}<button class="mini" type="button" data-go="Contacts">Manage contacts →</button>`)
    + sideCard('BEFORE YOU CONFIRM', 'Check three things', checkList(['The first and last characters of the address match', 'The amount, in NOID, not USD', 'The live fee, shown in your wallet']))
    + sideCard('SAFETY', '', '<p class="muted">Nobody legitimate will ever ask for your master key. A payment never needs it.</p>');
}
export function payLink(to, units) { return `paramo1d://pay?to=${encodeURIComponent(to)}&amount=${encodeURIComponent(formatMicro(units).replace(/,/g, ''))}`; }
function payElsewhere({ to, units, retry }) {
  const link = payLink(to, units), amount = formatMicro(units);
  modal(`<div class="pe">
    <div class="eyebrow pe-eyebrow"><span class="pe-dot" aria-hidden="true"></span>OUR NODES ARE RESTARTING</div>
    <h2>Send it from your phone</h2>
    <p class="muted">Scan with the Parano1d app. It fills in the recipient and amount, checks the chain itself through peers, and asks for your Face ID or code. Nothing is sent until you approve it there.</p>
    <div class="pe-card">
      <div class="qr-box pe-qr" id="pe-qr"></div>
      <div class="pe-sum"><span class="pe-k">AMOUNT</span><b class="pe-amt">${esc(amount)} <small>NOID</small></b><span class="pe-k">TO</span><div class="address-display mono pe-to">${highlight(to)}</div><span class="pe-k">NETWORK FEE</span><span class="muted">Shown in the app before you approve</span></div>
    </div>
    <p class="pe-status muted" id="pe-status" role="status">Checking our nodes every 15 seconds…</p>
    <div class="txs-actions pe-actions">
      <button class="btn primary" id="pe-retry" type="button" disabled>Try again here</button>
      <button class="btn subtle" id="pe-copy" type="button">Copy payment link</button>
      ${IS_DESKTOP_APP ? '' : '<a class="btn subtle" href="/desktop-wallet">Get the Desktop Wallet</a>'}
    </div>
    <p class="pe-foot muted">${IS_DESKTOP_APP ? 'Turn on Settings \u2192 \u201cVerify on this device\u201d and this app sends payments through its own node, even when ours are down.' : 'The Desktop Wallet runs its own node, so it can send even when ours are down.'}</p>
  </div>`, { label: 'Send from your phone' });
  try { setHTML(el('pe-qr'), qrSvg(link)); } catch { setHTML(el('pe-qr'), '<p class="qr-fallback">QR unavailable. Copy the payment link.</p>'); }
  el('pe-copy').onclick = async () => { try { await copyText(link); el('pe-status').textContent = 'Payment link copied. Open it on the phone with the Parano1d app.'; } catch { el('pe-status').textContent = 'Copy blocked by this browser.'; } };
  el('pe-retry').onclick = () => { closeModal(); retry(); };
  const check = async () => { if (!el('pe-status')) return clearInterval(t); try { const st = await apiGet('/api/explorer/status'); if (st?.ok && st.gateway !== 'offline' && !st.backup) { el('pe-status').textContent = 'Our node is back. You can send it here now.'; el('pe-status').dataset.state = 'ok'; el('pe-retry').disabled = false; clearInterval(t); } } catch {} };
  const t = setInterval(check, 15000); check();
}

export default {
  title: 'Send',
  render: () => `${heading('WALLET / SEND', `<span class="send-title"><span class="send-ic" aria-hidden="true" data-wi="send">${svgIcon('Send')}</span>Send NOID.</span>`, 'Sent from your wallet on this device: built with our node, signed here with your PIN (your key never leaves this browser), then submitted to the network.')}
  ${split(panel(`<div class="card-label">SEND FROM THIS DEVICE</div><form id="send-form" class="form-stack" novalidate>
  ${peopleStrip()}
  <label class="input-label" for="send-to">RECIPIENT PUBLIC ADDRESS</label><textarea id="send-to" rows="2" required placeholder="o1…" spellcheck="false" autocomplete="off"></textarea><div class="send-paste"><button type="button" class="mini" id="send-paste">Paste address</button><span class="help" id="send-paste-msg" aria-live="polite"></span></div>
  <div id="send-from-wrap"${listAccounts().length ? '' : ' hidden'}><label class="input-label" for="send-from">FROM</label><select id="send-from">${listAccounts().map(a => `<option value="${esc(a.address)}">${esc(a.nickname)} · ${esc(a.address.slice(0, 6))}…${esc(a.address.slice(-4))}</option>`).join('')}</select></div>
  <div class="send-amount-head"><label class="input-label" for="send-amount">AMOUNT · NOID</label><span class="send-avail" id="send-avail" aria-live="polite">Available: checking…</span></div>
  <div class="send-amount-row"><input id="send-amount" type="text" inputmode="decimal" placeholder="0.000000" required autocomplete="off"/><button class="btn subtle" type="button" id="send-max" disabled>Max</button></div>
  <label class="input-label" for="send-note">LOCAL NOTE (OPTIONAL)</label><input id="send-note" type="text" maxlength="140" placeholder="For your own reference"/>
  <p class="error" id="send-error" role="alert"></p><button class="btn primary" type="submit">Review payment</button></form>
  <div id="send-pending"></div>
  <div class="send-combine"><button class="mini" type="button" id="send-combine">Combine coins…</button><small class="muted">Many small payments in one wallet make later payments cost more. Combine them into one coin in the same wallet, for one network fee.</small><p class="error" id="send-combine-error" role="alert"></p></div>
  <p class="muted">Available balance is live and refreshes every 15 seconds. Max leaves room for the network fee; the exact fee is shown before you approve. Watch-only addresses get an unsigned draft to finish in their own wallet.</p>${ext('https://web.parano1d.org/', 'Open the official web wallet')}`, 'feature-panel'), sendSide(), 'Send help')}`,
  async attach(ctx) {
    document.querySelectorAll('[style-hue]').forEach(n => n.style.setProperty('--h', n.getAttribute('style-hue')));
    const pickOn = a => document.querySelectorAll('.sp-person').forEach(b => b.classList.toggle('on', b.dataset.pick === a));
    document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { el('send-to').value = b.dataset.pick; pickOn(b.dataset.pick); el('send-amount').focus(); });
    el('send-to').addEventListener('input', () => pickOn(el('send-to').value.trim().toLowerCase()));
    if (ctx.prefill?.to) el('send-to').value = ctx.prefill.to;
    if (ctx.query) { try { const q = new URLSearchParams(ctx.query); const to = q.get('to') || '', amt = q.get('amount') || '';
      if (/^o1[a-z0-9]{20,140}$/.test(to)) el('send-to').value = to; if (/^\d{1,14}(\.\d{1,6})?$/.test(amt)) el('send-amount').value = amt; } catch {} }
    try { const sel = el('send-from'), ws = await V.wallets();
      for (const w of [...ws].reverse()) { const a = w.addresses[0].address; if (![...sel.options].some(o => o.value === a)) { const o = document.createElement('option'); o.value = a; o.textContent = `${w.nickname} · ${a.slice(0, 6)}…${a.slice(-4)}`; sel.prepend(o); } }
      if (sel.options.length) { el('send-from-wrap').hidden = false; const main = ws.find(w => w.role === 'main') || ws[0]; if (main && !ctx.query) sel.value = main.addresses[0].address; }
    } catch {}
    let avail = null, fee = 9000n, seq = 0, exactMax = null;
    const from = el('send-from'), show = el('send-avail'), maxBtn = el('send-max');
    async function refresh() {
      if (!from || !from.value) { if (show) show.textContent = ''; return; } const my = ++seq, a = from.value;
      try {
        const [r, st] = await Promise.all([apiGet('/api/explorer/address?id=' + encodeURIComponent(a), { timeoutMs: 9000 }), apiGet('/api/explorer/status', { timeoutMs: 9000 }).catch(() => null)]);
        if (my !== seq || !el('send-avail')) return;
        const f = st?.mempool?.feeFloorMicro; if (Number.isSafeInteger(f) && f > 0) fee = BigInt(Math.max(f, 9000));
        avail = /^\d{1,20}$/.test(r.balanceMicro || '') ? BigInt(r.balanceMicro) : null;
        show.textContent = avail === null ? 'Available: not reported' : `Available: ${formatMicro(avail).replace(/\.?0+$/, '') || '0'} NOID · ${r.balanceProvenance === 'node-verified' ? 'node-verified' : 'backup node'} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
        maxBtn.disabled = avail === null || avail <= fee;
      } catch (x) { if (my === seq && el('send-avail')) { show.textContent = 'Available: our node is unreachable right now'; maxBtn.disabled = true; avail = null; } }
    }
    if (from) {
      from.onchange = () => { show.textContent = 'Available: checking…'; maxBtn.disabled = true; refresh(); };
      maxBtn.onclick = async () => {
        const a = from.value; maxBtn.disabled = true; const was = maxBtn.textContent; maxBtn.textContent = '…';
        try {
          const own = (await V.wallets()).some(w => (w.addresses || []).some(x => x.address === a));
          if (own) {
            const m = await maxNoid(a);
            if (m.units <= 0n) { show.textContent += ' · Not enough to cover the network fee'; return; }
            el('send-amount').value = formatMicro(m.units); exactMax = { units: m.units, fee: m.fee };
            show.textContent = `Max ${formatMicro(m.units).replace(/\.?0+$/, '')} NOID = available ${formatMicro(m.have).replace(/\.?0+$/, '')} − ${formatMicro(m.fee).replace(/\.?0+$/, '')} NOID network fee (exact, ${m.inputs} coin${m.inputs === 1 ? '' : 's'})`;
          } else if (avail !== null && avail > fee) { el('send-amount').value = formatMicro(avail - fee); show.textContent += ` · Max = available − ≈${formatMicro(fee).replace(/\.?0+$/, '')} NOID fee (your wallet shows the exact fee)`; }
        } catch (x) { show.textContent += ' · ' + x.message; }
        finally { maxBtn.textContent = was; maxBtn.disabled = false; }
      };
      refresh(); const t = setInterval(() => { if (!el('send-avail') || ctx.current() !== 'Send') return clearInterval(t); if (document.visibilityState === 'visible') refresh(); }, 15000);
    }
    async function drawPending() { const box = el('send-pending'); if (!box) return; const l = await reconcile().catch(() => []); if (!el('send-pending')) return; setHTML(box, pendingHtml(l)); bindPending(box, drawPending); }
    drawPending(); const pt = setInterval(() => { if (!el('send-pending') || ctx.current() !== 'Send') return clearInterval(pt); if (document.visibilityState === 'visible') drawPending(); }, 20000);
    if (el('send-combine')) el('send-combine').onclick = async () => {
      const err = el('send-combine-error'), btn = el('send-combine'); err.textContent = '';
      const owner = normalizeAddress(el('send-from')?.value || ''), w = (await V.wallets()).find(x => x.addresses?.[0]?.address === owner);
      if (!w) { err.textContent = 'Choose one of the wallets on this device in From.'; return; }
      if (!V.state().unlocked) return unavailable(err, 'Your wallet is locked.', 'Unlock wallet', () => ctx.navigate('Wallet'));
      btn.disabled = true; const was = btn.textContent; btn.textContent = 'Preparing…';
      let plan; try { plan = await planCombine(owner); } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = was; return; }
      btn.disabled = false; btn.textContent = was;
      const amount = formatMicro(plan.units), rFee = formatMicro(plan.fee) + ' NOID', rTotal = formatMicro(plan.total) + ' NOID';
      const ok = await reviewPayment({ title: 'Combine coins', to: owner, amount, fee: rFee, total: rTotal, action: 'Combine', extra: [
        ['Nothing leaves your wallet', `${plan.coins} coins become one coin of ${amount.replace(/\.?0+$/, '')} NOID in this same wallet. Only the network fee is paid.`],
        ['Wallet', `${w.nickname} · ${owner.slice(0, 6)}…${owner.slice(-4)}`], ...(plan.of > plan.coins ? [['Coins', `The ${plan.coins} smallest of ${plan.of}. Run it again to combine more.`]] : [])] });
      if (!approvalOk(ok, { to: owner, amount, digest: await reviewDigest({ to: owner, amount, fee: rFee, total: rTotal }) })) return;
      await authorizeAndSubmit({ walletId: w.id, owner, to: owner, units: plan.units, plan, kind: 'combine', label: 'Combined coins', noidOut: 0, home: true });
      refresh(); drawPending();
    };
    { const q = new URLSearchParams(ctx.query || ''); if (q.get('combine') === '1' && el('send-combine')) { const f = q.get('from') || '', sel = el('send-from');
      if (sel && [...sel.options].some(o => o.value === f)) { sel.value = f; sel.dispatchEvent(new Event('change')); }
      el('send-combine').scrollIntoView({ block: 'center' }); if (V.state().unlocked) el('send-combine').click(); else el('send-combine-error').textContent = 'Unlock your wallet, then press Combine coins.'; } }
    if (el('send-paste')) el('send-paste').onclick = async () => {
      const msg = el('send-paste-msg'); msg.textContent = '';
      try { const t = (await navigator.clipboard.readText()).trim();
        if (looksLikeSecret(t)) { msg.textContent = 'The clipboard holds something that looks like a secret key. Nothing was pasted.'; return; }
        if (!isPublicAddress(t)) { msg.textContent = 'The clipboard does not contain a valid Parano1d address.'; return; }
        el('send-to').value = normalizeAddress(t); msg.textContent = 'Pasted. Check the first and last characters.';
      } catch { msg.textContent = 'This browser did not allow reading the clipboard. Paste into the box instead.'; }
    };
    el('send-form').onsubmit = async e => {
      e.preventDefault();
      const err = el('send-error'); err.textContent = '';
      const toRaw = el('send-to').value, note = el('send-note').value.trim();
      if (looksLikeSecret(toRaw) || looksLikeSecret(note)) { el('send-to').value = ''; el('send-note').value = ''; err.textContent = 'That looks like a secret key. It was cleared. Never enter secrets here.'; return; }
      if (!isPublicAddress(toRaw)) { err.textContent = 'Enter a valid public o1… recipient address.'; return; }
      let units; try { units = parseNoidAmount(el('send-amount').value); } catch (x) { err.textContent = x.message; return; }
      const to = normalizeAddress(toRaw), amount = formatMicro(units);
      const fromSel = el('send-from')?.value || '';
      if (fromSel && normalizeAddress(fromSel) === to) { err.textContent = 'That is the wallet you are sending from. Choose a different recipient.'; return; }
      const who = (() => { try { const cs = load(KEYS.contacts, []) || []; for (const c of cs) { if (c?.address === to) return c.name; const x = (c?.extra || []).find(y => y?.address === to); if (x) return `${c.name} · ${x.label}`; } } catch {} return null; })();
      const whoRow = who ? [['Recipient', String(who).slice(0, 72)]] : [['Recipient', 'Not in your contacts: check the whole address']];
      const isOwn = (await V.wallets()).some(w => (w.addresses || []).some(x => x.address === (el('send-from')?.value || '')));
      if (!isOwn && avail !== null && BigInt(units) + fee > avail) { err.textContent = `That is more than this wallet has available (${formatMicro(avail)} NOID, and the fee is about ${formatMicro(fee)} NOID). Use Max.`; return; }
      if ((await V.wallets()).length) {
        if (!V.state().unlocked) return unavailable(err, 'Your wallet is locked.', 'Unlock wallet', () => ctx.navigate('Wallet'));
        const sizeUnknown = avail === null || avail <= 0n, large = sizeUnknown || BigInt(units) * 4n > avail, own = (await V.wallets()).some(w => (w.addresses || []).some(x => x.address === to)), first = !who && !own && !paidBefore(to) && !listAccounts().some(a => a.address === to);
        if (!(await lookalikeGate(to))) return;
        if ((large || first) && !(await extraCheck({ to, amount, large, first, pct: avail && avail > 0n ? Number(BigInt(units) * 100n / avail) : null }))) return;
        const owner = normalizeAddress(fromSel || ''), w = (await V.wallets()).find(x => x.addresses?.[0]?.address === owner);
        if (w) {
          const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Preparing…';
          let plan; try { plan = await planNoid(owner, to, BigInt(units), { allowMax: true }); } catch (x) { if (x.nodeDown) payElsewhere({ to, units: BigInt(units), retry: () => e.target.requestSubmit() }); else err.textContent = x.message; return; } finally { btn.disabled = false; btn.textContent = 'Review payment'; }
          const rFee = formatMicro(plan.fee) + ' NOID', rTotal = formatMicro(plan.total) + ' NOID';
          const sendUnits = plan.units ?? BigInt(units), sendAmount = formatMicro(sendUnits);
          const isMax = Boolean(plan.maxAdjusted) || (exactMax && BigInt(exactMax.units) === sendUnits);
          if (Dup.shouldAsk(to, sendUnits.toString(), { max: isMax }) && !(await againCheck(to, sendAmount))) return;
          const maxRow = plan.maxAdjusted ? [['Sending Max', `You entered ${formatMicro(plan.maxAdjusted.asked).replace(/\.?0+$/, '')} NOID; with the fee that is more than this wallet can spend, so this sends everything spendable minus the fee. Nothing is signed until you approve.`]] : [];
          const ok = await reviewPayment({ title: 'Send NOID', to, amount: sendAmount, fee: rFee, total: rTotal, extra: [['From', `${w.nickname} · ${owner.slice(0, 6)}…${owner.slice(-4)}`], ...maxRow, ...whoRow, ...(note ? [['Note', note]] : [])], action: 'Sign & send' });
          if (!approvalOk(ok, { to, amount: sendAmount, digest: await reviewDigest({ to, amount: sendAmount, fee: rFee, total: rTotal }) })) return;
          rememberPaid(to);
          const giftFund = new URLSearchParams(ctx.query || '').get('gift') === '1';
          const r = await authorizeAndSubmit({ walletId: w.id, owner, to, units: sendUnits, plan, note, home: !giftFund });
          if (r && r.signed) Dup.record(to, sendUnits.toString());
          if (r.ok) { el('send-amount').value = ''; el('send-note').value = ''; refresh(); }
          drawPending(); return;
        }
        const ok = await reviewPayment({ title: 'Confirm payment', to, amount, extra: [...whoRow, ...(note ? [['Note', note]] : [])], action: 'Confirm' });
        if (!approvalOk(ok, { to, amount, digest: await reviewDigest({ to, amount }) })) return;
        rememberPaid(to);
      } else if (!(await lookalikeGate(to))) return;
      modal(`<div class="eyebrow">UNSIGNED · NOT A TRANSFER</div><h2>Review payment draft</h2><p class="muted">Copy this into your wallet and check the address, amount and live fee there.</p><div class="address-display">${highlight(to)}</div><h2>${esc(amount)} NOID</h2>${note ? `<p class="muted">Note: ${esc(note)}</p>` : ''}<p class="error">This website did not sign or send anything.</p><button class="btn primary full" id="copy-payment">Copy draft details</button><p class="muted" id="copy-payment-status" role="status"></p>`, { label: 'Review payment draft' });
      el('copy-payment').onclick = async () => { try { await copyText(`Parano1d payment draft (UNSIGNED, NOT SENT)\nRecipient: ${to}\nAmount: ${amount} NOID${note ? '\nNote: ' + note : ''}`); el('copy-payment-status').textContent = 'Copied.'; } catch { el('copy-payment-status').textContent = 'Copy blocked by your browser.'; } };
    };
  },
};
