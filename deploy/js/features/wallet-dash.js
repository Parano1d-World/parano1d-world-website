import { esc, el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { apiGet } from '../core/api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { WORLD_ICON } from '../core/router.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { watchPrice, lastPrice, sourceLine } from '../core/price.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { readAddress, maskAddr } from './shared.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { showReceive } from './receive.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { NOIDIUM_URL } from '../core/noidium.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { loadReceipts, dirOf, net, amt, PAGE_FIRST } from './activity.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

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
     <div class="wdash-usd"><span id="${id}-usd">—</span><span class="wdash-src" id="${id}-src">Price unavailable</span></div></div>
    <div class="wdash-addr"><span class="wdash-label">Address</span><button class="mono wdash-copy" id="${id}-addr" type="button" disabled>No wallet yet</button><span class="wdash-prov" id="${id}-prov"></span></div></div>
   <nav class="wdash-actions" aria-label="Wallet actions">${ACTIONS.map(([go, label, sym, hint]) => go === 'Exchange'
      ? `<a class="wdash-act" href="${NOIDIUM_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-partner="noidium" aria-label="${hint}, opens Noidium in a new tab"><span class="wdash-ic" aria-hidden="true" data-wi="alliance">${sym}</span><span>${label}</span></a>`
      : `<button type="button" class="wdash-act" data-act="${go}" aria-label="${hint}"><span class="wdash-ic" aria-hidden="true" data-wi="${WORLD_ICON[go] || ''}">${sym}</span><span>${label}</span></button>`).join('')}</nav>
   <div class="wdash-recent" id="${id}-recent" hidden></div>
  </section>`;
}

const DIR_LABEL = { in: 'Received', out: 'Sent', reward: 'Mining reward', mixed: 'Payment' };
function recentHtml(address) {
  const mine = loadReceipts().filter(r => r.address === address).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  if (!mine.length) return '';
  const top = mine.slice(0, PAGE_FIRST), older = mine.length - top.length;
  return `<h3 class="wdash-recent-title">Recent activity</h3><ul class="wdash-txs">${top.map(r => { const d = dirOf(r), v = net(r);
    return `<li class="wdash-tx rc-${d}"><span class="wdash-tx-ic" aria-hidden="true">${d === 'in' || d === 'reward' ? '↙' : d === 'out' ? '↗' : '⇄'}</span><span class="wdash-tx-main"><b>${DIR_LABEL[d]}</b><small>${r.height === null ? 'Block not reported' : 'Block ' + r.height.toLocaleString()} · ${r.status === 'final' ? 'final' : r.status === 'confirming' ? 'confirming' : 'status unknown'}</small></span><b class="rc-amt ${v === null ? '' : v >= 0n ? 'up' : 'down'}">${esc(amt(v))}</b></li>`; }).join('')}</ul>
   ${older > 0 ? `<button type="button" class="btn tx-more" data-act="Activity">Show more · ${older.toLocaleString()} older</button>` : ''}`;
}

export function attachDash(ctx, id = 'wd') {
  const root = el(id); if (!root) return () => {};
  let who = null, micro = null, alive = true;
  let stop = () => {};
  const paint = () => {
    if (!alive || !el(id)) { alive = false; stop(); return; }
    const p = lastPrice();
    el(`${id}-noid`).textContent = micro === null ? '—' : fmtNoid(micro);
    el(`${id}-usd`).textContent = micro === null ? '—' : money(usdOf(micro, p));
    el(`${id}-src`).textContent = p ? `${sourceLine(p)} · $${Number(p.usd).toFixed(4)}/NOID` : 'USD hidden: no fresh price';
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
    addrBtn.onclick = async () => { await copyText(who.address); addrBtn.textContent = 'Copied'; setTimeout(() => { if (el(`${id}-addr`)) addrBtn.textContent = maskAddr(who.address); }, 1400); };
    const { isParanoid } = await import('../core/theme.js?v=20261122b-v252-cd9f3263c-4c2e42335e');
    const allowed = !isParanoid() && !(who.kind === 'wallet' && !V.state().unlocked);
    const estimate = () => { root.classList.add('is-estimate'); setHTML(el(`${id}-prov`), '<b class="wdash-est">ESTIMATE · VERIFYING</b> <span>From the public explorer while the balance is verified. Sending waits for the verified balance.</span>'); };
    const waiting = () => { micro = null; root.classList.remove('is-estimate'); setHTML(el(`${id}-prov`), '<b class="wdash-est">WAITING FOR VERIFICATION</b>'); };
    let verified = false;
    try {
      const d = await apiGet('/api/explorer/address?id=' + encodeURIComponent(who.address)), b = d.data || d;
      const m = typeof b.balanceMicro === 'string' && /^\d+$/.test(b.balanceMicro) ? b.balanceMicro : null;
      if (m !== null && b.balanceProvenance === 'node-verified') { micro = m; verified = true; root.classList.remove('is-estimate'); el(`${id}-prov`).textContent = 'Verified by our node'; }
    } catch {  }
    if (!verified && el(`${id}-prov`)) {
      if (!allowed) waiting();
      else {
        try { const r = await apiGet('/api/address?address=' + encodeURIComponent(who.address)); const n = (await import('../data/chain-reader.js?v=20261122b-v252-cd9f3263c-4c2e42335e')).normalizeBalance(r.data); micro = n?.micro && /^\d+$/.test(n.micro) ? n.micro : null; }
        catch { micro = null; }
        if (!el(`${id}-prov`)) return;
        if (micro === null) waiting(); else estimate();
      }
    }
    paint();
    const lv = await import('../core/local-verifier.js?v=20261122b-v252-cd9f3263c-4c2e42335e');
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
