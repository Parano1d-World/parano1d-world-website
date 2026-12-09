import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { WORLD_ICON } from '../core/router.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { watchPrice, lastPrice, sourceLine } from '../core/price.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as V from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { readAddress, maskAddr } from './shared.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { showReceive } from './receive.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { NOIDIUM_URL } from '../core/noidium.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { loadReceipts, dirOf, net, amt, PAGE_FIRST } from './activity.js?v=20261122b-v252-cacc9602f-0338806c3f';

const ACTIONS = [
  ['Send', 'Send', '↗', 'Send NOID'], ['Receive', 'Receive', '↙', 'Receive NOID'], ['Swap', 'Markets', '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3v4M6 15v6M12 2v6M12 14v4M18 6v3M18 17v4"/><rect x="4" y="7" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="6" rx="1" fill="currentColor"/><rect x="16" y="9" width="4" height="8" rx="1"/></svg>', 'Markets and prices'], ['Exchange', 'Exchange', '⇄', 'Exchange: trade on Noidium, approved in your Parano1d World extension'],
  ['Assets', 'Assets', '◇', 'Tokens and balances'], ['NFTs', 'NFT gallery', '✧', 'Your NFTs'], ['Activity', 'Activity', '◷', 'History'],
];
const MICRO = 1_000_000n;
const fmtNoid = micro => { const b = BigInt(micro), w = b / MICRO, f = (b % MICRO).toString().padStart(6, '0').replace(/0+$/, ''); return w.toLocaleString('en-US') + (f ? '.' + f : ''); };
const usdOf = (micro, p) => p ? (Number(BigInt(micro)) / 1e6) * Number(p.usd) : null;
const money = v => v === null ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 });

async function primary() {
  try { const ws = await V.wallets(); if (ws.length) return { address: ws[0].addresses[0].address, name: ws[0].nickname, kind: 'wallet' }; } catch {}
  const a = readAddress(); return a ? { address: a, name: 'Tracked address', kind: 'watch' } : null;
}

export function dashMarkup(id = 'wd') {
  return `<section class="wdash" id="${id}" aria-label="Wallet overview">
   <div class="wdash-top"><div class="wdash-bal"><span class="wdash-label" id="${id}-name">Total balance</span>
     <div class="wdash-amount"><b id="${id}-noid">—</b><span><img class="noid-ico" src="/brand/noid-coin-128.png" alt="" width="16" height="16"/>NOID</span></div>
     <div class="wdash-usd"><span id="${id}-usd">—</span><span class="wdash-src" id="${id}-src">Price unavailable</span></div>
     <div class="wdash-pend" id="${id}-pend" hidden></div></div>
    <div class="wdash-addr"><span class="wdash-label">Address</span><button class="mono wdash-copy" id="${id}-addr" type="button" disabled>No wallet yet</button><span class="wdash-prov" id="${id}-prov"></span></div></div>
   <nav class="wdash-actions" aria-label="Wallet actions">${ACTIONS.map(([go, label, sym, hint]) => go === 'Exchange'
      ? `<a class="wdash-act" href="${NOIDIUM_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-partner="noidium" aria-label="${hint}, opens Noidium in a new tab"><span class="wdash-ic" aria-hidden="true" data-wi="alliance">${sym}</span><span>${label}</span></a>`
      : `<button type="button" class="wdash-act" data-act="${go}" aria-label="${hint}"><span class="wdash-ic" aria-hidden="true" data-wi="${WORLD_ICON[go] || ''}">${sym}</span><span>${label}</span></button>`).join('')}</nav>
   <div class="wdash-recent" id="${id}-recent" hidden></div>
   <div class="wdash-once" id="${id}-once" role="note" hidden><p>This wallet lives in your browser. For larger amounts, use the phone app or the Desktop Wallet: they check the chain themselves.</p><button type="button" class="btn small" id="${id}-once-ok">Got it</button></div>
  </section>`;
}

const ONCE_KEY = 'p1w_web_wallet_note_v1';
const DIR_LABEL = { in: 'Received', out: 'Sent', reward: 'Mining reward', mixed: 'Payment' };
function recentHtml(address) {
  const mine = loadReceipts().filter(r => r.address === address).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  if (!mine.length) return '';
  const top = mine.slice(0, PAGE_FIRST), older = mine.length - top.length;
  return `<h3 class="wdash-recent-title">Recent activity</h3><ul class="wdash-txs">${top.map(r => { const d = dirOf(r), v = net(r);
    return `<li class="wdash-tx rc-${d}"><span class="wdash-tx-ic" aria-hidden="true">${d === 'in' || d === 'reward' ? '↙' : d === 'out' ? '↗' : '⇄'}</span><span class="wdash-tx-main"><b>${DIR_LABEL[d]}</b><small>${r.height === null ? 'Block not reported' : 'Block ' + r.height.toLocaleString()} · ${r.status === 'final' ? 'final' : r.status === 'confirming' ? 'confirming' : 'status unknown'}</small></span><b class="rc-amt ${v === null ? '' : v >= 0n ? 'up' : 'down'}">${esc(amt(v))}</b></li>`; }).join('')}</ul>
   ${older > 0 ? `<button type="button" class="btn tx-more" data-act="Activity">Show more · ${older.toLocaleString()} older</button>` : ''}`;
}

const SEEN = a => 'p1w_seen_bal_v1_' + a.slice(-12);
async function receivedAlert(who, m) {
  if (who.kind !== 'wallet') return;
  let prev = null; try { const v = localStorage.getItem(SEEN(who.address)); prev = /^\d+$/.test(v || '') ? BigInt(v) : null; localStorage.setItem(SEEN(who.address), m); } catch {}
  if (prev === null || BigInt(m) <= prev) return;
  const ws = await import('./wallet-send.js?v=20261122b-v252-cacc9602f-0338806c3f'), st = await import('../core/store.js?v=20261122b-v252-cacc9602f-0338806c3f'), hide = st.load(st.KEYS.mask, false) === true;
  import('../core/notify.js?v=20261122b-v252-cacc9602f-0338806c3f').then(n => n.notify('NOID received', hide ? `${who.name} · verified by our node` : `${who.name} · +${fmtNoid(BigInt(m) - prev)} NOID`, 'p1w-recv', 'recv-noid')).catch(() => {});
  ws.banner(hide ? `NOID received · ${who.name} · verified by our node` : `NOID received · ${who.name} · +${fmtNoid(BigInt(m) - prev)} NOID · new balance ${fmtNoid(m)} NOID · verified by our node`);
}

export function attachDash(ctx, id = 'wd') {
  const root = el(id); if (!root) return () => {};
  let who = null, micro = null, alive = true;
  let stop = () => {};
  const paint = () => {
    if (!alive || !el(id)) { alive = false; stop(); return; }
    const p = lastPrice();
    const after = micro !== null && who && who.kind === 'wallet' && pend.count && pend.spend > 0n;
    const shown = micro === null ? null : after ? (BigInt(micro) - pend.spend < 0n ? 0n : BigInt(micro) - pend.spend) : micro;
    el(`${id}-noid`).textContent = shown === null ? '—' : fmtNoid(shown);
    el(`${id}-usd`).textContent = shown === null ? '—' : money(usdOf(shown, p));
    const lab = el(`${id}-name`); if (lab && who) lab.textContent = after ? 'Verified NOID · after sending' : who.kind === 'wallet' ? `${who.name} · balance` : 'Tracked address · balance';
    el(`${id}-src`).textContent = p ? `${sourceLine(p)} · $${Number(p.usd).toFixed(4)}/NOID` : 'USD hidden: no fresh price';
    paintPending();
  };
  let pend = { count: 0, micro: 0n, spend: 0n }, conf = [];
  const paintPending = () => {
    const box = el(`${id}-pend`); if (!box) return;
    if (!who || who.kind !== 'wallet' || (!pend.count && !conf.length)) { box.hidden = true; box.textContent = ''; return; }
    const confRows = conf.map(c => `<a class="wdash-pend-row conf" href="#Send"><span>Confirming · ${c.conf} of 18</span><b>${esc(c.what)}</b></a>`).join('');
    if (!pend.count) { box.hidden = false; setHTML(box, confRows + '<small class="wdash-pend-note">Already in a block and counted in your balance. Final at 18 confirmations, about 9 minutes.</small>'); return; }
    const avail = micro === null ? null : BigInt(micro) - pend.micro;
    setHTML(box, `<div class="wdash-pend-row"><span>Available</span><b>${avail === null ? '—' : esc(fmtNoid(avail < 0n ? 0n : avail))} NOID</b></div>
      <a class="wdash-pend-row pend" href="#Send"><span>Pending · ${pend.count} transfer${pend.count === 1 ? '' : 's'} confirming</span><b>−${esc(fmtNoid(pend.micro))} NOID</b></a>
      ${confRows}<small class="wdash-pend-note">${pend.change ? 'Pending is every coin these transfers use: the amount, the network fee and your change. The change comes back when the transfer is in a block.' : 'Pending includes network fees and is released when each transfer confirms.'}</small>`);
    box.hidden = false;
  };
  root.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
    const go = b.dataset.act;
    if (go === 'Receive' && who) { showReceive(who.address); return; }
    location.hash = '#' + go;
  });
  (async () => {
    who = await primary(); if (!alive || !el(id)) return;
    const addrBtn = el(`${id}-addr`);
    if (!who) { root.classList.add('is-empty'); el(`${id}-name`).textContent = 'No wallet yet'; el(`${id}-noid`).textContent = 'Add a wallet to see your balance';
      setHTML(el(`${id}-prov`), '<a href="#Wallet">Create or restore a wallet</a> · or track a public address'); return; }
    el(`${id}-name`).textContent = who.kind === 'wallet' ? `${who.name} · balance` : 'Tracked address · balance';
    addrBtn.disabled = false; addrBtn.textContent = maskAddr(who.address); addrBtn.title = 'Copy address';
    const rec = el(`${id}-recent`), rh = recentHtml(who.address);
    if (rec && rh) { setHTML(rec, rh); rec.hidden = false; rec.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { location.hash = '#Activity'; }); }
    if (who.kind === 'wallet' && !IS_DESKTOP_APP && el(`${id}-once`)) { let seen = true; try { seen = localStorage.getItem(ONCE_KEY) === '1'; if (!seen) localStorage.setItem(ONCE_KEY, '1'); } catch {}
      if (!seen) { el(`${id}-once`).hidden = false; el(`${id}-once-ok`).onclick = () => { el(`${id}-once`)?.remove(); }; } }
    addrBtn.onclick = async () => { await copyText(who.address); addrBtn.textContent = 'Copied'; setTimeout(() => { if (el(`${id}-addr`)) addrBtn.textContent = maskAddr(who.address); }, 1400); };
    const { isParanoid } = await import('../core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f');
    const allowed = !isParanoid() && !(who.kind === 'wallet' && !V.state().unlocked);
    const estimate = () => { root.classList.add('is-estimate'); setHTML(el(`${id}-prov`), '<b class="wdash-est">ESTIMATE · VERIFYING</b> <span>From the public explorer while the balance is verified. Sending waits for the verified balance.</span>'); };
    const waiting = () => { micro = null; root.classList.remove('is-estimate'); setHTML(el(`${id}-prov`), '<b class="wdash-est">WAITING FOR VERIFICATION</b>'); };
    let verified = false;
    try {
      const d = await apiGet('/api/explorer/address?id=' + encodeURIComponent(who.address)), b = d.data || d;
      const m = typeof b.balanceMicro === 'string' && /^\d+$/.test(b.balanceMicro) ? b.balanceMicro : null;
      if (m !== null && b.balanceProvenance === 'node-verified') { micro = m; verified = true; root.classList.remove('is-estimate'); el(`${id}-prov`).textContent = 'Checked by our node'; receivedAlert(who, m); }
    } catch {  }
    if (!verified && el(`${id}-prov`)) {
      if (!allowed) waiting();
      else {
        try { const r = await apiGet('/api/address?address=' + encodeURIComponent(who.address)); const n = (await import('../data/chain-reader.js?v=20261122b-v252-cacc9602f-0338806c3f')).normalizeBalance(r.data); micro = n?.micro && /^\d+$/.test(n.micro) ? n.micro : null; }
        catch { micro = null; }
        if (!el(`${id}-prov`)) return;
        if (micro === null) waiting(); else estimate();
      }
    }
    try { const ws = await import('./wallet-send.js?v=20261122b-v252-cacc9602f-0338806c3f'); pend = ws.pendingFor(who.address); conf = ws.confirmingFor(who.address); paint();
      if (pend.count || conf.length) { await ws.reconcile(); if (alive && el(id)) { pend = ws.pendingFor(who.address); conf = ws.confirmingFor(who.address); } } } catch {}
    paint();
    const lv = await import('../core/local-verifier.js?v=20261122b-v252-cacc9602f-0338806c3f');
    if (verified && lv.verifierTrouble() && el(`${id}-prov`)) el(`${id}-prov`).textContent = lv.NOT_VERIFIED_HERE;
    if (verified && !lv.localVerifyOn() && el(`${id}-prov`)) {
      import('../core/crosscheck.js?v=20261122b-v252-cacc9602f-0338806c3f').then(async c => { const r = await c.crossCheck(who.address); const p = el(`${id}-prov`); if (!alive || !p || !r) return;
        p.textContent = (lv.verifierTrouble() ? lv.NOT_VERIFIED_HERE : 'Checked by our node') + ' · ' + c.crossCheckText(r); p.classList.toggle('xc-differs', !r.match); }).catch(() => {});
    }
    if (who.kind === 'wallet' && lv.localVerifyOn() && el(`${id}-prov`)) {
      const prev = el(`${id}-prov`).textContent; el(`${id}-prov`).textContent = prev + ' · verifying on this device…';
      try { const v = await lv.verifyBalanceLocally(who.address); if (!alive || !el(id)) return; micro = v.micro; root.classList.remove('is-estimate');
        el(`${id}-prov`).textContent = `✓ Verified on this device${v.height ? ' · block ' + Number(v.height).toLocaleString() : ''}`; paint(); }
      catch (e) { if (el(`${id}-prov`)) el(`${id}-prov`).textContent = prev + ' · on-device check failed: ' + e.message; }
    }
  })();
  stop = watchPrice(() => paint());
  return () => { alive = false; stop(); };
}
