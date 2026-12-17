import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as S from '../core/address-safety.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { confirmWithPin } from './vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { reviewDigest, approvalOk } from '../core/payment-approval.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
export { reviewDigest, approvalOk };

export async function lookalikeGate(to) {
  const similar = await S.check(to); if (!similar) return true;
  return new Promise(resolve => {
    let done = false; const finish = v => { if (!done) { done = true; resolve(v); } };
    modal(`<div class="eyebrow warn-eyebrow">⚠ LOOKALIKE ADDRESS</div><h2>Check this address</h2>
      <p class="muted">The address you're sending to starts and ends like one you already know, but the middle is different. Scammers create addresses like this so a payment goes to them instead. Nothing has been approved.</p>
      <div class="input-label">ADDRESS YOU KNOW</div><div class="address-display" id="la-known">${S.highlight(similar)}</div>
      <div class="input-label">ADDRESS YOU'RE SENDING TO</div><div class="address-display" id="la-new">${S.highlight(to)}</div>
      <p class="muted">Only continue if you confirmed this exact address with the person directly (in person, by call, or in an encrypted chat with them).</p>
      <label class="input-label" for="la-type">TYPE ITS LAST 5 CHARACTERS</label><input id="la-type" maxlength="5" autocomplete="off" spellcheck="false" class="mono"/>
      <div class="gl-actions"><button class="btn subtle" type="button" id="la-cancel">Don't send</button><button class="btn primary" type="button" id="la-go" disabled>I confirmed it with them. Continue</button></div>
      <p class="fine-label">YOU'LL STILL REVIEW THE PAYMENT BEFORE ANYTHING IS APPROVED</p>`, { label: 'Check this address', onClose: () => finish(false) });
    el('la-cancel').focus();
    el('la-type').oninput = () => { el('la-go').disabled = el('la-type').value.trim().toLowerCase() !== to.slice(-S.TAIL).toLowerCase(); };
    el('la-cancel').onclick = () => { closeModal(); finish(false); };
    el('la-go').onclick = () => { if (el('la-go').disabled) return; S.confirmLookalike(to); finish(true); closeModal(); };
  });
}

export function confirmAddressAmount({ title = 'Confirm payment', to, amount, unit = 'NOID', fee = null, total = null, extra = [], ack = null }) {
  return new Promise(resolve => {
    let done = false; const finish = v => { if (!done) { done = true; resolve(v); } };
    const rows = [['Network fee', fee ?? 'Set by your wallet when it signs'], ...extra];
    modal(`<div class="txs"><div class="txs-head"><span class="txs-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg></span><div class="txs-title"><div class="eyebrow">STEP 1 OF 2 · CHECK THE DETAILS</div><h2>${esc(title)}</h2></div><ol class="txs-steps" aria-hidden="true"><li class="on"></li><li></li></ol></div>
      <div class="txs-hero"><img class="txs-coin" src="/brand/noid-coin-128.png" alt="" width="34" height="34"/><div class="pr-amount" id="pr-amount">${esc(amount)} <small>${esc(unit)}</small></div></div>
      <div class="txs-card"><div class="input-label">TO</div><div class="address-display" id="pr-to">${S.highlight(to)}</div>
      <dl class="vx-review txs-dl">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}<dt class="txs-total">Total</dt><dd class="txs-total">${esc(total ?? (fee ? '' : amount + ' ' + unit + ' + fee'))}</dd></dl></div>
      <p class="muted txs-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.5 6v5.6c0 4.6-3.1 8-7.5 9.4-4.4-1.4-7.5-4.8-7.5-9.4V6z"/></svg>Compare the highlighted start and end with the address the recipient gave you.</p>
      ${ack ? `<label class="check-row pr-ack"><input type="checkbox" id="pr-ack"/> <span>${esc(ack)}</span></label>` : ''}
      <div class="txs-actions"><button class="btn primary" type="button" id="pr-ok"${ack ? ' disabled' : ''}>Address and amount are correct</button><button class="btn subtle" type="button" id="pr-cancel">Cancel</button></div></div>`, { label: title, onClose: () => finish(false) });
    el('pr-cancel').onclick = () => { closeModal(); finish(false); };
    if (ack) el('pr-ack').onchange = () => { el('pr-ok').disabled = !el('pr-ack').checked; };
    el('pr-ok').onclick = () => { if (el('pr-ok').disabled) return; finish(true); };
  });
}

export async function reviewPayment({ title = 'Confirm payment', to, amount, unit = 'NOID', fee = null, total = null, extra = [], action = 'Approve', ack = null }) {
  const digest = await reviewDigest({ to, amount, unit, fee, total });
  if (!digest) return null;
  const details = Object.freeze({ to, amount, unit, digest, source: 'page' });
  if (!(await lookalikeGate(to))) return null;
  if (!(await confirmAddressAmount({ title, to, amount, unit, fee, total, extra, ack }))) return null;
  const ok = await confirmWithPin({ title: 'Enter your PIN', action, rows: [['To', to], ['Amount', `${amount} ${unit}`], ...extra] });
  return ok ? details : null;
}
