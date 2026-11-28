import { copyText } from '../core/clipboard.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { esc, el, ext } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { apiGet } from '../core/api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { gameAccount, shortAddr } from '../core/accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { gameOriginFor, parseRequest, returnUrl } from '../core/game-link.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { formatMicro } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { logoCard } from './game-connect.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { qrSvg } from './receive.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ring } from './explorer.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { unlockForm, bindUnlock } from './vault-ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { reviewPayment, reviewDigest, approvalOk } from './payment-review.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { highlight } from '../core/address-safety.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const FINAL = 18;
const STATUS = {
  awaiting_payment: ['Waiting for your payment', 'Send the exact amount before the timer runs out.'],
  seen: ['Payment seen', 'It is in the network\'s waiting room. Confirmations start with the next block.'],
  confirming: ['Confirming', 'Coins are credited at 18 confirmations (about 9 minutes), when the payment is final.'],
  credited: ['Credited', 'Your purchase is in your game account.'],
  expired: ['Order expired', 'Nothing was charged. Anything sent to this address after it expired is refunded automatically to your linked game wallet.'],
  refund_pending: ['Refund on its way', 'This payment could not complete the order. It is being returned to your linked game wallet.'],
  refunded: ['Refunded', 'The payment was returned to your linked game wallet.'],
  cancelled: ['Order cancelled', 'Nothing was charged.'],
};
let timers = [];
const clear = () => { timers.forEach(clearInterval); timers = []; };
const noid = m => (m ? formatMicro(m) : '—');
const mmss = s => s <= 0 ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const errorCard = msg => logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Pay</div><h1 id="gl-title">Can't open this order</h1><p class="muted" role="alert">${esc(msg)}</p>`);

function view(o, game, req) {
  const [title, help] = STATUS[o.status] || ['Status unknown', ''];
  const open = o.status === 'awaiting_payment', done = ['credited', 'expired', 'refunded', 'cancelled'].includes(o.status);
  const gw = gameAccount();
  return logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Pay for order</div>
   <h1 id="gl-title">${esc(o.item)}</h1>
   <div class="gl-amount"><span>Send exactly</span><strong id="gp-amount">${esc(noid(o.amountMicro))} NOID</strong>${open ? '<button class="mini" id="gp-copy-amount">Copy amount</button>' : ''}</div>
   <div class="gl-status" data-status="${esc(o.status)}">${ring(Math.min(FINAL, o.confirmations ?? 0), 56)}<div><b id="gp-status">${title}</b><p class="muted">${help}</p></div>
    ${open ? `<div class="gl-timer"><span>Time left</span><strong id="gp-timer" data-expires="${o.expiresAt}">${mmss(o.expiresAt - Date.now() / 1000)}</strong></div>` : ''}</div>
   ${open || o.status === 'seen' ? `<div class="gl-payto"><div class="qr-box" id="gp-qr"></div><div><span class="input-label">TO THIS ONE-TIME ADDRESS (THIS ORDER ONLY)</span><div class="address-display" id="gp-payto">${highlight(o.payTo)}</div><button class="btn subtle" id="gp-copy-to">Copy address</button></div></div>
   <ol class="gl-steps"><li>Open your${gw ? ` <b>${esc(gw.nickname)}</b> (<span class="mono">${esc(shortAddr(gw.address))}</span>)` : ' Game wallet'} in the official Parano1d wallet.</li><li>Send exactly <b>${esc(noid(o.amountMicro))} NOID</b> to the address above.</li><li>Keep this page open or return to the game. You'll see confirmations count to 18.</li></ol>
   <div class="gl-actions">${ext('https://web.parano1d.org/', 'Open official wallet', 'btn primary aslink')}</div>
   <p class="help">Parano1d World never sends for you and never asks for your master key. Underpaid or late payments are refunded automatically to your linked game wallet.</p>` : ''}
   <p class="muted" id="gp-copied" role="status"></p>
   <div class="gl-actions"><button class="btn ${done ? 'primary' : 'subtle'}" id="gp-back">Back to the game</button></div>
   <p class="fine-label">ORDER ${esc(o.id.slice(0, 8))}… · STATUS FROM THE GAME SERVER, WHICH WATCHES ITS OWN NODE</p>`);
}

export default {
  title: 'Pay for order',
  render(ctx) {
    clear();
    const game = gameOriginFor(location); if (!game) return errorCard('This copy of the wallet is not linked to a game site.');
    const req = parseRequest(ctx.query); if (req.error) return errorCard(req.error);
    if (!req.order) return errorCard('This link has no order. Start the purchase again in the game.');
    return logoCard('<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Pay</div><h1 id="gl-title">Loading your order…</h1>');
  },
  async attach(ctx) {
    const game = gameOriginFor(location), req = parseRequest(ctx.query); if (!game || req.error || !req.order) return;
    const hasVault = (await V.wallets()).length > 0;
    if (hasVault && !V.state().unlocked) {
      setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Unlock to pay</div><h1 id="gl-title">Unlock your wallet</h1><p class="muted">Enter your device password to review this game order.</p>${unlockForm('gp-unlock')}`));
      bindUnlock('gp-unlock', () => this.attach(ctx)); return;
    }
    let last = null, approved = !hasVault;
    const back = () => location.replace(returnUrl(game, { kind: 'pay', state: req.state, order: req.order, status: last?.status }));
    const copy = async (text, msg) => { try { await copyText(text); el('gp-copied').textContent = msg; } catch { el('gp-copied').textContent = 'Your browser blocked copying. Select the text manually.'; } };
    const draw = async o => {
      if (last && last.status === o.status && last.confirmations === o.confirmations) return;
      if (!approved && o.status === 'awaiting_payment') {
        if (last) return; last = o;
        setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Approve payment</div><h1 id="gl-title">${esc(o.item)}</h1><div class="gl-amount"><span>Amount</span><strong>${esc(noid(o.amountMicro))} NOID</strong></div><p class="muted">Confirm with your PIN to see the one-time payment address for this order.</p><div class="gl-actions"><button class="btn primary" id="gp-approve">Approve with PIN</button><button class="btn subtle" id="gp-back">Back to the game</button></div>`));
        el('gp-back').onclick = back;
        el('gp-approve').onclick = async () => {
          const gw = gameAccount();
          const amt = noid(o.amountMicro);
          const ok = await reviewPayment({ title: 'Approve game payment', to: o.payTo, amount: amt, action: 'Approve', extra: [['Item', o.item], ['Pay from', gw ? `${gw.nickname} · ${shortAddr(gw.address)}` : 'Your Game wallet']] });
          if (approvalOk(ok, { to: o.payTo, amount: amt, digest: await reviewDigest({ to: o.payTo, amount: amt }) })) { approved = true; last = null; draw(o); }
        };
        return;
      }
      const first = !last; last = o;
      setHTML(el('page'), view(o, game, req));
      try { const q = el('gp-qr'); if (q) setHTML(q, qrSvg(o.payTo)); } catch {}
      el('gp-back').onclick = back;
      el('gp-copy-to') && (el('gp-copy-to').onclick = () => copy(o.payTo, 'Address copied.'));
      el('gp-copy-amount') && (el('gp-copy-amount').onclick = () => copy(formatMicro(o.amountMicro, { grouping: false }), 'Amount copied.'));
      if (first) el('gl-title')?.focus?.();
    };
    const load = async () => {
      if (ctx.current() !== 'GamePay') return clear();
      try { const r = await apiGet('/api/game/order?id=' + encodeURIComponent(req.order)); draw(r.order); }
      catch (e) { if (!last) setHTML(el('page'), errorCard(/not found/i.test(e.message) ? 'Order not found. It may belong to another player, or the link is wrong.' : e.message)); }
      if (last && ['credited', 'expired', 'refunded', 'cancelled'].includes(last.status)) clear();
    };
    load();
    timers.push(setInterval(load, 4000));
    timers.push(setInterval(() => { const t = el('gp-timer'); if (!t) return; const left = Number(t.dataset.expires) - Date.now() / 1000; t.textContent = mmss(left); if (left <= 0) load(); }, 1000));
  },
};
