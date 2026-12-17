import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { WORLD_ICON } from '../core/router.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { watchPrice, lastPrice, sourceLine } from '../core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readAddress, maskAddr } from './shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { showReceive } from './receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { NOIDIUM_URL } from '../core/noidium.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { loadReceipts, dirOf, net, amt, PAGE_FIRST } from './activity.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { PERIODS, portfolioSeries, verifiedBalance, recordSnapshot } from '../core/portfolio.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { drawArea, axisLabels } from '../core/pf-chart.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const PF_KEY = 'p1w_portfolio_v1';
export function pfPrefs() { let v = {}; try { v = JSON.parse(localStorage.getItem(PF_KEY) || '{}') || {}; } catch {} return { period: PERIODS.includes(v.period) ? v.period : '24H', watch: v.watch !== false, unit: v.unit === 'noid' ? 'noid' : 'usd', histPeriod: PERIODS.includes(v.histPeriod) ? v.histPeriod : '30D' }; }
export function setPfPrefs(ch) { try { localStorage.setItem(PF_KEY, JSON.stringify({ ...pfPrefs(), ...ch })); } catch {} }
const pct = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';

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
     <div class="wdash-usd"><span id="${id}-usd">—</span><span class="pf-chg" id="${id}-chg" hidden></span><span class="wdash-src" id="${id}-src">Price unavailable</span></div>
     <div class="wdash-pend" id="${id}-pend" hidden></div></div>
    <div class="wdash-addr"><div class="pf-unit" role="group" aria-label="Show in" id="${id}-unit"><button type="button" data-unit="usd">USD</button><button type="button" data-unit="noid">NOID</button></div><span class="wdash-label">Address</span><button class="mono wdash-copy" id="${id}-addr" type="button" disabled>No wallet yet</button><button class="mini wdash-copybtn" id="${id}-copy" type="button" hidden aria-label="Copy the whole address">Copy</button><span class="wdash-prov" id="${id}-prov"></span></div></div>
   <div class="pf-split" id="${id}-split" hidden><div class="pf-pill"><span>Your wallets</span><b id="${id}-own">—</b></div><div class="pf-pill" id="${id}-watchpill"><span>Watch-only</span><b id="${id}-watch">—</b></div></div>
   <div class="pf-chart" id="${id}-chart" aria-live="off"></div>
   <div class="pf-foot"><div class="pf-tabs" role="group" aria-label="Chart period" id="${id}-tabs">${PERIODS.map(p => `<button type="button" data-pf="${p}">${p}</button>`).join('')}</div>
    <label class="pf-incl" id="${id}-incl-wrap" hidden><input type="checkbox" id="${id}-incl"/> Include watch-only</label></div>
   <div class="pf-legend" id="${id}-legend" hidden></div><div class="pf-stats" id="${id}-stats" hidden></div><p class="pf-note" id="${id}-pfnote"></p>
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
  const ws = await import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), st = await import('../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), hide = st.load(st.KEYS.mask, false) === true;
  import('../core/notify.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(n => n.notify('NOID received', hide ? `${who.name} · verified by our node` : `${who.name} · +${fmtNoid(BigInt(m) - prev)} NOID`, 'p1w-recv', 'recv-noid')).catch(() => {});
  ws.banner(hide ? `NOID received · ${who.name} · verified by our node` : `NOID received · ${who.name} · +${fmtNoid(BigInt(m) - prev)} NOID · new balance ${fmtNoid(m)} NOID · verified by our node`);
}

export function attachDash(ctx, id = 'wd') {
  const root = el(id); if (!root) return () => {};
  let who = null, micro = null, alive = true;
  let pf = { n: 0, micro: 0n, ownMicro: null, watchMicro: null, split: false, watchIn: true, addrs: [] };
  let stop = () => {};
  const paint = () => {
    if (!alive || !el(id)) { alive = false; stop(); return; }
    const p = lastPrice();
    const after = micro !== null && who && who.kind === 'wallet' && pend.count && pend.spend > 0n;
    const shown = micro === null ? null : after ? (BigInt(micro) - pend.spend < 0n ? 0n : BigInt(micro) - pend.spend) : micro;
    const tot = shown === null ? null : BigInt(shown) + (pf.n && !after ? pf.micro : 0n);
    el(`${id}-noid`).textContent = tot === null ? '—' : fmtNoid(tot);
    el(`${id}-usd`).textContent = tot === null ? '—' : money(usdOf(tot, p));
    root.classList.toggle('pf-usd', Boolean(p) && tot !== null && pfPrefs().unit === 'usd');
    const lab = el(`${id}-name`); if (lab && who) lab.textContent = after ? 'Verified NOID · after sending' : pf.n ? `Portfolio · ${pf.n + 1} addresses${pf.watchIn ? '' : ' · watch-only hidden'}` : who.kind === 'wallet' ? `${who.name} · balance` : 'Tracked address · balance';
    if (pf.n || pf.split) { const sp = el(`${id}-split`); if (sp) { sp.hidden = !pf.split; el(`${id}-own`).textContent = pf.ownMicro === null ? '—' : fmtNoid(pf.ownMicro + (who?.kind === 'wallet' && shown !== null ? BigInt(shown) : 0n)) + ' NOID';
      el(`${id}-watch`).textContent = !pf.watchIn ? 'Hidden' : pf.watchMicro === null ? '—' : fmtNoid(pf.watchMicro + (who?.kind === 'watch' && shown !== null ? BigInt(shown) : 0n)) + ' NOID'; el(`${id}-watchpill`).classList.toggle('off', !pf.watchIn); } }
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
  const drawChart = async () => {
    const box = el(`${id}-chart`); if (!box || !who) return; const prefs = pfPrefs();
    el(`${id}-tabs`)?.querySelectorAll('[data-pf]').forEach(b => { b.classList.toggle('on', b.dataset.pf === prefs.period); b.setAttribute('aria-pressed', String(b.dataset.pf === prefs.period)); });
    const s = await portfolioSeries(pf.addrs.length ? pf.addrs : [who.address], prefs.period).catch(() => null); if (!alive || !el(`${id}-chart`)) return;
    const chg = el(`${id}-chg`), note = el(`${id}-pfnote`);
    if (!s) { drawArea(box, []); if (chg) chg.hidden = true; return; }
    const usdMode = s.price > 0 && prefs.unit === 'usd', vals = usdMode ? s.usd : s.noid, other = usdMode ? s.noid : (s.price > 0 ? s.usd : null);
    const nfmt = v => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' NOID', ufmt = v => money(v), f = usdMode ? ufmt : nfmt;
    drawArea(box, vals, { h: 180, second: other, events: s.events, labels: axisLabels(s.times, prefs.period), label: `Portfolio ${usdMode ? 'value' : 'NOID'}, ${prefs.period}`,
      fmt: i => { const ev = s.events.find(e => e.i === i), when = new Date(s.times[i] * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        return [usdMode ? `${money(s.usd[i])} · ${nfmt(s.noid[i])}` : `${nfmt(s.noid[i])}${s.price > 0 ? ' · ' + money(s.usd[i]) : ''}`, ev ? `${when} · ${ev.delta >= 0 ? 'received' : 'sent'} ${Math.abs(ev.delta).toLocaleString('en-US', { maximumFractionDigits: 6 })} NOID` : when]; } });
    const d = vals.at(-1) - vals[0], pc = vals[0] > 0 ? d / vals[0] * 100 : null, sign = d >= 0 ? '+' : '−';
    if (chg) { chg.hidden = pc === null; chg.className = 'pf-chg ' + (d >= 0 ? 'up' : 'down'); chg.textContent = `${d >= 0 ? '▲' : '▼'} ${f(Math.abs(d))}${pc === null ? '' : ' · ' + Math.abs(pc).toFixed(2) + '%'} ${prefs.period}`; }
    const lg = el(`${id}-legend`), st = el(`${id}-stats`);
    if (lg) { lg.hidden = false; setHTML(lg, `<span><i class="lg-line"></i>${usdMode ? 'Value in USD' : 'NOID held'}</span>${other ? `<span><i class="lg-dash"></i>${usdMode ? 'NOID held' : 'Value in USD'}</span>` : ''}<span><b class="lg-in"></b>Received <b class="lg-out"></b>Sent</span>`); }
    if (st) { st.hidden = false; setHTML(st, `<div class="pf-stat"><span>${esc(prefs.period)} change</span><b class="${d >= 0 ? 'up' : 'down'}">${sign}${esc(f(Math.abs(d)))}${pc === null ? '' : ' · ' + Math.abs(pc).toFixed(2) + '%'}</b></div>
      <div class="pf-stat"><span>High</span><b>${esc(f(Math.max(...vals)))}</b></div><div class="pf-stat"><span>Low</span><b>${esc(f(Math.min(...vals)))}</b></div>
      <div class="pf-stat"><span>Received / sent</span><b>${s.received ? '+' : ''}${esc(s.received.toLocaleString('en-US', { maximumFractionDigits: 2 }))} / ${s.sent ? '−' : ''}${esc(s.sent.toLocaleString('en-US', { maximumFractionDigits: 2 }))} NOID</b></div>`); }
    if (note) note.textContent = (usdMode ? 'Balance × NOID/USDT price' : 'NOID held') + ' · checked by our node' + (s.local ? ' · Private level: history saved on this device only' : s.partial ? ' · earlier history incomplete' : '') + (s.price > 0 ? '' : ' · USD hidden: no price');
    el(`${id}-unit`)?.querySelectorAll('[data-unit]').forEach(b => { b.classList.toggle('on', b.dataset.unit === (usdMode ? 'usd' : 'noid')); b.setAttribute('aria-pressed', String(b.dataset.unit === (usdMode ? 'usd' : 'noid'))); });
  };
  const loadPortfolio = async () => {
    if (!who || !alive) return; const prefs = pfPrefs();
    let own = []; try { own = (await V.wallets()).flatMap(w => (w.addresses || []).map(x => x.address)); } catch {}
    const ownSet = new Set(own), watch = listAccounts().map(a => a.address).filter(a => !ownSet.has(a));
    const incl = el(`${id}-incl`), wrap = el(`${id}-incl-wrap`);
    if (wrap) { wrap.hidden = !watch.length || (watch.length === 1 && watch[0] === who.address); incl.checked = prefs.watch; incl.onchange = () => { setPfPrefs({ watch: incl.checked }); loadPortfolio(); }; }
    const others = [...new Set([...own, ...(prefs.watch ? watch : [])])].filter(a => a !== who.address);
    const ownOthers = others.filter(a => ownSet.has(a)), watchOthers = others.filter(a => !ownSet.has(a));
    const bal = async list => { let sum = 0n, ok = true; for (const m of await Promise.all(list.map(a => verifiedBalance(a)))) { if (m === null) ok = false; else sum += m; } return ok || sum > 0n ? sum : (list.length ? null : 0n); };
    const [o, w] = await Promise.all([bal(ownOthers), bal(watchOthers)]); if (!alive || !el(id)) return;
    pf = { n: others.length, micro: (o ?? 0n) + (w ?? 0n), ownMicro: o, watchMicro: w, split: own.length > 0 && watch.length > 0, watchIn: prefs.watch, addrs: [who.address, ...others] };
    paint(); drawChart();
  };
  el(`${id}-tabs`)?.querySelectorAll('[data-pf]').forEach(b => b.onclick = () => { setPfPrefs({ period: b.dataset.pf }); drawChart(); });
  el(`${id}-unit`)?.querySelectorAll('[data-unit]').forEach(b => b.onclick = () => { setPfPrefs({ unit: b.dataset.unit }); paint(); drawChart(); });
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
    const cbtn = el(`${id}-copy`); if (cbtn) cbtn.hidden = false;
    const doCopy = async () => { let ok = true; try { await copyText(who.address); } catch { ok = false; }
      if (cbtn) cbtn.textContent = ok ? 'Copied' : 'Copy failed'; addrBtn.textContent = ok ? 'Copied' : maskAddr(who.address);
      setTimeout(() => { if (el(`${id}-addr`)) addrBtn.textContent = maskAddr(who.address); if (cbtn && el(`${id}-copy`)) cbtn.textContent = 'Copy'; }, 1400); };
    addrBtn.onclick = doCopy; if (cbtn) cbtn.onclick = doCopy;
    const { isParanoid } = await import('../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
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
        try { const r = await apiGet('/api/address?address=' + encodeURIComponent(who.address)); const n = (await import('../data/chain-reader.js?v=20261122b-v252-c9951b958-05b0ba3e2c')).normalizeBalance(r.data); micro = n?.micro && /^\d+$/.test(n.micro) ? n.micro : null; }
        catch { micro = null; }
        if (!el(`${id}-prov`)) return;
        if (micro === null) waiting(); else estimate();
      }
    }
    try { const ws = await import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); pend = ws.pendingFor(who.address); conf = ws.confirmingFor(who.address); paint();
      if (pend.count || conf.length) { await ws.reconcile(); if (alive && el(id)) { pend = ws.pendingFor(who.address); conf = ws.confirmingFor(who.address); } } } catch {}
    paint();
    if (verified) recordSnapshot(who.address, micro);
    loadPortfolio();
    const lv = await import('../core/local-verifier.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
    if (verified && lv.verifierTrouble() && el(`${id}-prov`)) el(`${id}-prov`).textContent = lv.NOT_VERIFIED_HERE;
    if (verified && !lv.localVerifyOn() && el(`${id}-prov`)) {
      import('../core/crosscheck.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(async c => { const r = await c.crossCheck(who.address); const p = el(`${id}-prov`); if (!alive || !p || !r) return;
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
