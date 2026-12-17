import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { rememberStake, watchTx } from '../core/watch-alerts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { xShare } from '../core/share-x.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { split as splitEst, approx } from '../core/stake-estimate.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { remember as rememberConn, forget as forgetConn, restore as restoreConn, watchReturn, paused as connPaused } from '../core/wallet-conn.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const ONE = 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8';
export const STAKE_SIGNING = true;
const TERMS = [{ days: 7, bps: 10000 }, { days: 30, bps: 15000 }, { days: 90, bps: 20000 }];
const PER_DAY = 2880, BLOCK_S = 30, CREW_BPS = 2000;
const unlockFor = (tip, days) => Math.trunc(tip) + 1 + days * PER_DAY + 32;
const S = { sum: null, me: null, days: 30, amount: '', timer: null, addr: null, err: '', via: null, ctx: null };
const provider = () => (window.parano1d && window.parano1d.isParano1dWorld ? window.parano1d : window.Parano1dConnect || null);
const pickedOther = () => { try { const v = window.Parano1dConnect?.wallet?.(); return v && v !== 'web' ? v : null; } catch { return null; } };
async function siteHas(a) { if (!a) return false; try { const V = await import('../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); return (await V.exists()) && (await V.wallets()).some(w => w.addresses?.[0]?.address === a); } catch { return false; } }
const connChip = have => !S.addr || S.via === 'view'
  ? `<button type="button" class="sk-connb" data-conn="1">Connect wallet</button>`
  : S.via === 'link' && connPaused() ? `<span class="sk-connon sk-paused" role="status"><span class="sk-dot" aria-hidden="true"></span><span>Wallet locked · open the app to continue</span></span>`
  : `<span class="sk-connon"><span class="sk-dot" aria-hidden="true"></span><span>${esc(VIA_NAME[S.via] || 'Wallet')} · ${esc(S.addr.slice(0, 6))}…${esc(S.addr.slice(-4))}${have !== null ? ` · ${units(have)} ONE` : ''}</span>${IS_DESKTOP_APP ? '' : '<button type="button" class="sk-connx" data-conn="change">Change</button>'}</span>`;
const VIA_NAME = { site: IS_DESKTOP_APP ? 'Desktop Wallet' : 'Web wallet', link: 'Connected wallet', view: 'Viewing only' };
const alive = () => Boolean(el('sk-root'));

const big = v => { try { return BigInt(String(v ?? '0')); } catch { return 0n; } };
const units = (v, dp = 2) => { const x = big(v), w = x / 1000000n, f = (x % 1000000n).toString().padStart(6, '0').slice(0, dp).replace(/0+$/, ''); return w.toLocaleString('en-US') + (f ? '.' + f : ''); };
const compact = v => { const n = Number(big(v)) / 1e6; return n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
const pct = (a, b) => { const B = big(b); return B > 0n ? Number(big(a) * 10000n / B) / 100 : 0; };
const n0 = v => Number(v || 0).toLocaleString('en-US');
const dateAt = (tip, height) => new Date(Date.now() + Math.max(0, height - tip) * BLOCK_S * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
function parseUnits(text) {
  const t = String(text || '').replace(/,/g, '').trim(); if (!/^\d{1,12}(\.\d{0,6})?$/.test(t)) return null;
  const [w, f = ''] = t.split('.'); const v = BigInt(w) * 1000000n + BigInt((f + '000000').slice(0, 6)); return v > 0n ? v : null;
}

function estDaily(lockedUnits, add = false) {
  const f = S.sum?.fund, tot = big(S.sum?.lockedUnits), u = big(lockedUnits); if (!f?.avgDailyMicro || u <= 0n) return null;
  const all = add ? tot + u : tot; if (all <= 0n) return null; return big(f.avgDailyMicro) * u / all;
}
const estLine = (micro, u, add) => { if (micro === null) return ''; const all = add ? big(S.sum.lockedUnits) + big(u) : big(S.sum.lockedUnits);
  const pct = Number(big(u) * 1000000n / all) / 10000;
  return `<p class="sk-est"><b>Estimated ${approx(micro, 3)} NOID a day</b> · ${pct < 0.01 ? '<0.01' : pct.toFixed(2)}% of all locked ONE × the fund's average of ${units(S.sum.fund.avgDailyMicro, 1)} NOID a day${S.sum.fund.avgOverDays ? ` over the last ${S.sum.fund.avgOverDays === 1 ? 'day' : S.sum.fund.avgOverDays + ' days'}` : ''}. An estimate, not a promise: the fund decides each payout.</p>`; };
const kpi = (label, value, sub, cls = '') => `<div class="sk-kpi ${cls}"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;
function timeline(tip) {
  const pos = { 7: 22, 30: 50, 90: 100 }, at = pos[S.days];
  return `<div class="sk-tl" role="radiogroup" aria-label="Lock period">
    <div class="sk-tl-track"><i class="sk-tl-fill" data-w="${at}"></i></div>
    <span class="sk-tl-now">Today</span>
    ${TERMS.map(t => `<button type="button" role="radio" class="sk-tl-stop${t.days === S.days ? ' on' : ''}" data-days="${t.days}" data-x="${pos[t.days]}" aria-checked="${t.days === S.days}">
      <b>${t.days}d</b><i aria-hidden="true"></i><small>${t.bps / 10000}× weight</small></button>`).join('')}
  </div>
  <div class="sk-unlock"><span>Unlocks at block <b>#${n0(unlockFor(tip, S.days))}</b></span><span>about ${esc(dateAt(tip, unlockFor(tip, S.days)))}</span></div>`;
}
function weightBar() {
  const term = TERMS.find(t => t.days === S.days), crew = (S.me?.crew || []).length > 0, mult = term.bps / 10000, total = mult * (crew ? 1 + CREW_BPS / 10000 : 1);
  const v = parseUnits(S.amount), w = v ? v * BigInt(term.bps) * (crew ? 12000n : 10000n) / 100000000n : null;
  const seg = (cls, part, label) => `<i class="${cls}" data-w="${(part / total * 100).toFixed(2)}"><em>${label}</em></i>`;
  return `<div class="sk-wbar" aria-hidden="true">${seg('a', 1, 'Amount')}${mult > 1 ? seg('l', mult - 1, `Lock +${Math.round((mult - 1) * 100)}%`) : ''}${crew ? seg('c', mult * CREW_BPS / 10000, 'First Crew +20%') : ''}</div>
    <div class="sk-wline"><b>${w ? units(w, 0) + ' weight' : 'Enter an amount'}</b><span>${total.toFixed(2).replace(/\.?0+$/, '')}× your ONE</span></div>${v ? estLine(estDaily(v, true), v, true) : ''}`;
}
function crewNote() {
  if (!S.me) return `<p class="sk-crew off">Holding First Crew #003–#040 adds 20% to your weight while you hold it.</p>`;
  const c = S.me.crew || [];
  return c.length ? `<p class="sk-crew on"><b>First Crew boost on</b> · this wallet holds ${c.map(s => '#' + String(s).padStart(3, '0')).join(', ')}</p>`
    : `<p class="sk-crew off">No First Crew #003–#040 in this wallet. Holding one adds 20% to your weight.</p>`;
}
function stakeCard(tip) {
  const have = S.me ? big(S.me.spendableUnits) : null;
  return `<section class="sk-card sk-stake"><div class="sk-h"><h2>Stake ONE</h2>${connChip(have)}</div>
    <p class="sk-q">How long do you want to lock?</p>${timeline(tip)}
    <div class="sk-amt"><label for="sk-amount" class="sk-q">Amount</label><div class="sk-amt-row"><input id="sk-amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(S.amount)}"/><span>ONE</span>
      ${have !== null ? ['25', '50', '100'].map(p => `<button type="button" class="sk-chip" data-pct="${p}">${p === '100' ? 'Max' : p + '%'}</button>`).join('') : ''}</div></div>
    <p class="sk-q">Your weight</p>${weightBar()}${crewNote()}
    <p class="sk-err" id="sk-err" role="alert">${esc(S.err)}</p>
    <button type="button" class="sk-go" id="sk-go">${STAKE_SIGNING ? 'Review stake' : 'Review stake'}</button>
    <p class="sk-fine">No early unlock. Your ONE never leaves your wallet and becomes spendable again by itself at the unlock block.</p></section>`;
}
function networkCard(s) {
  if (!s) return `<section class="sk-card"><div class="sk-h"><h2>The network</h2></div><p class="sk-muted">Reading from our node…</p></section>`;
  const sw = s.sweep || {}, partial = !sw.complete;
  const totalByTerm = (s.byTerm || []).reduce((a, x) => a + big(x.units), 0n);
  const weeks = s.unlockWeeks || [], mx = weeks.reduce((m, w) => big(w.units) > m ? big(w.units) : m, 1n);
  return `<section class="sk-card"><div class="sk-h"><h2>The network</h2><small class="sk-src">Our node · block ${n0(s.tip)}</small></div>
    ${partial ? `<p class="sk-sweep">Reading every wallet on chain: ${n0(sw.readThisPass)} of ${n0(sw.addresses)} so far. Totals grow until the first full pass is done.</p>` : ''}
    <div class="sk-kpis">
      ${kpi('ONE LOCKED', compact(s.lockedUnits), s.lockedPct === null ? `${n0(s.locks)} locks` : `${s.lockedPct.toFixed(1)}% of supply`)}
      ${kpi('WALLETS STAKING', n0(s.wallets), `${n0(s.crewWallets)} with First Crew`)}
      ${kpi('LAST PAYOUT', s.fund.lastPayoutMicro ? units(s.fund.lastPayoutMicro) + ' NOID' : '—', s.fund.lastPayoutDay ? `${esc(s.fund.lastPayoutDay)} · ${n0(s.fund.lastPayoutWallets)} wallets` : 'None seen yet')}
      ${kpi('FUND PAYS, ON AVERAGE', s.fund.avgDailyMicro ? units(s.fund.avgDailyMicro, 1) + ' NOID' : '—', s.fund.avgOverDays ? `a day, over the last ${s.fund.avgOverDays === 1 ? 'day' : n0(s.fund.avgOverDays) + ' days'} (${n0(s.fund.payoutDays)} payout${s.fund.payoutDays === 1 ? '' : 's'}; staking rewards only)` : 'a day, over its recent payouts')}
    </div>
    <p class="sk-q">Locked ONE by period</p>
    <div class="sk-split">${(s.byTerm || []).filter(x => x.days !== null).map(x => { const p = pct(x.units, totalByTerm); return `<div class="sk-split-row"><span>${x.days} days</span><div class="sk-bar t${x.days}"><i data-w="${p.toFixed(2)}"></i></div><b>${p.toFixed(0)}%</b><small>${compact(x.units)}</small></div>`; }).join('')}</div>
    <p class="sk-q">ONE unlocking, next 12 weeks</p>
    <div class="sk-weeks" role="img" aria-label="ONE unlocking each week for the next 12 weeks">${weeks.map((w, i) => `<i data-h="${(Number(big(w.units) * 1000n / mx) / 10).toFixed(1)}" title="Week ${i + 1}: ${esc(compact(w.units))} ONE"></i>`).join('')}</div>
    <div class="sk-weeks-x"><span>This week</span><span>Week 12</span></div>
    ${partial ? '' : `<div class="sk-share">${xShare(`${compact(s.lockedUnits)} $ONE is staked on Parano1d by ${n0(s.wallets)} wallets${s.lockedPct === null ? '' : ` (${s.lockedPct.toFixed(1)}% of supply)`}. Read from our own node. #NOID`, '#Staking', 'Share these numbers', 'sm')}</div>`}</section>`;
}
function locksCard() {
  if (!S.addr) return `<section class="sk-card"><div class="sk-h"><h2>Your locks</h2></div><button type="button" class="sk-go sk-conn" id="sk-conn">Connect wallet</button><p class="sk-muted sk-or">Chrome extension, Desktop Wallet or the Parano1d app (Wallet Link). Or look at any address:</p>
    <form class="sk-look" id="sk-look"><input id="sk-addr" placeholder="o1…" autocomplete="off" spellcheck="false"/><button type="submit" class="sk-chip">Check</button></form></section>`;
  const m = S.me; if (!m) return `<section class="sk-card"><div class="sk-h"><h2>Your locks</h2></div><p class="sk-muted">Reading this wallet from our node…</p></section>`;
  const tip = S.sum?.tip ?? m.height;
  const hide = (() => { try { return load(KEYS.mask, false) === true; } catch { return false; } })(), M = '••••••';
  const act = m.locks.filter(o => o.active), est = splitEst(estDaily(m.lockedUnits), act, tip), estOf = new Map(est ? act.map((o, i) => [o, est.perStake[i]]) : []);
  const estRow = o => { const e = estOf.get(o); if (!e) return '';
    return `<div class="sk-erow"><span class="sk-erow-l"><i class="sk-spark" aria-hidden="true">✦</i><b>${hide ? M : approx(e.dailyMicro, 3)}</b><small>NOID a day</small></span><span class="sk-erow-r"><b>${hide ? M : approx(e.byUnlockMicro, 2) + ' NOID'}</b><small>by unlock</small></span></div>`; };
  const totalCard = () => est ? `<div class="sk-etotal" role="group" aria-label="Total estimated reward"><div class="sk-etotal-h"><span>TOTAL ESTIMATED REWARD</span><span>${act.length} stake${act.length === 1 ? '' : 's'}</span></div>
      <div class="sk-etotal-n"><b>${hide ? M : approx(est.dailyMicro, 3)}</b><span>NOID a day</span></div>
      <div class="sk-etotal-u"><svg viewBox="0 0 24 24" aria-hidden="true" class="sk-cal"><rect x="3" y="5" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>${hide ? M : approx(est.byLastUnlockMicro, 2) + ' NOID'} by the last unlock</div>
      ${estLine(estDaily(m.lockedUnits), m.lockedUnits, false)}</div>` : '';
  const row = o => { const span = o.lockHeight ? o.unlockHeight - o.lockHeight : null, done = span ? Math.min(100, Math.max(0, (tip - o.lockHeight) / span * 100)) : (o.active ? null : 100);
    return `<div class="sk-lock${o.active ? '' : ' open'}"><div class="sk-lock-h"><b>${units(o.units)} ONE</b><span>${o.termDays ? `${o.termDays} days · ${TERMS.find(t => t.days === o.termDays).bps / 10000}×` : 'Custom lock'}</span><em class="${o.active ? 'locked' : 'free'}">${o.active ? 'Locked' : 'Unlocked'}</em></div>
      ${o.active ? `<div class="sk-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${done === null ? 0 : Math.round(done)}"><i data-w="${(done ?? 0).toFixed(2)}"></i><span>${done === null ? '' : Math.floor(done) + '%'}</span></div>
        <div class="sk-lock-f"><span>${o.lockHeight ? 'Locked at #' + n0(o.lockHeight) : ''}</span><span>${n0(o.blocksLeft)} blocks left · unlocks #${n0(o.unlockHeight)} · about ${esc(dateAt(tip, o.unlockHeight))}</span></div>${estRow(o)}`
        : `<div class="sk-lock-f"><span>Spendable since block #${n0(o.unlockHeight)}. No action needed.</span></div>`}</div>`; };
  const pay = m.payouts || { count: 0, totalMicro: '0', recent: [] }, own = S.via === 'site' || S.via === 'link';
  return `<section class="sk-card"><div class="sk-h"><h2>Your locks</h2><small class="sk-src">${esc(VIA_NAME[S.via] || '')} · ${esc(S.addr.slice(0, 8))}…${esc(S.addr.slice(-5))}</small></div>
    <div class="sk-kpis three">${kpi('ONE LOCKED', units(m.lockedUnits, 0), `of ${units(m.oneUnits, 0)} ONE`)}${kpi('YOUR WEIGHT', units(m.weight, 0), m.boostBps ? 'with First Crew +20%' : 'no First Crew boost')}${kpi('NOID FROM THE FUND', units(pay.totalMicro, 3), `${n0(pay.count)} payout${pay.count === 1 ? '' : 's'}`)}</div>
    ${S.sent && !sentSeen() ? `<div class="sk-lock sk-sent" role="status"><div class="sk-lock-h"><b>${units(S.sent.units)} ONE</b><span>${S.sent.days} days</span><em class="locked">${S.sent.late ? 'Still waiting' : 'Sent'}</em></div>
      <div class="sk-lock-f"><span>${S.sent.late ? 'Not in a block after 3 minutes. It may still arrive; this page keeps checking every 20 seconds.' : 'Stake sent · waiting for a block (about 30 seconds). Your weight counts once it is in.'}</span>${S.sent.txid ? `<a href="#Explorer/tx/${esc(S.sent.txid)}">${esc(S.sent.txid.slice(0, 10))}…</a>` : ''}</div></div>` : ''}
    ${m.locks.length ? m.locks.map(row).join('') : S.sent ? '' : `<p class="sk-muted">No ONE locked at this address yet.</p>`}
    ${totalCard()}
    ${pay.recent.length ? `<details class="sk-pays"><summary>Payouts received</summary><ul>${pay.recent.slice(0, 30).map(p => `<li><a href="#Explorer/tx/${esc(p.txid)}">${esc(new Date(p.ts * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</a><span>block #${n0(p.height)}</span><b>+${units(p.amountMicro, 4)} NOID</b></li>`).join('')}</ul></details>` : ''}
    ${own && (big(m.lockedUnits) > 0n || pay.count > 0) ? `<div class="sk-share">${big(m.lockedUnits) > 0n ? xShare(`I'm staking $ONE on Parano1d. It stays locked in my own wallet and unlocks by itself. #NOID`, '#Staking', 'Share my stake', 'sm') : ''}${pay.count > 0 ? xShare(`${n0(pay.count)} staking payout${pay.count === 1 ? '' : 's'} received in $NOID for staking $ONE on Parano1d, paid by the O1 Network Fund.`, '#Staking', 'Share my rewards', 'sm') : ''}</div>` : ''}
    ${m.unreadable ? `<p class="sk-fine">${m.unreadable} record${m.unreadable === 1 ? '' : 's'} could not be checked against the chain and ${m.unreadable === 1 ? 'is' : 'are'} not counted.</p>` : ''}</section>`;
}

function paint() {
  if (!alive()) return; const tip = S.sum?.tip ?? S.me?.height ?? 0, focus = document.activeElement?.id;
  setHTML(el('sk-main'), `${stakeCard(tip)}<div class="sk-side">${locksCard()}</div>${networkCard(S.sum)}`);
  el('sk-root').querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
  el('sk-root').querySelectorAll('[data-x]').forEach(b => { b.style.left = b.dataset.x + '%'; });
  el('sk-root').querySelectorAll('[data-h]').forEach(i => { i.style.height = Math.max(2, Number(i.dataset.h)) + '%'; });
  wire(); if (focus === 'sk-amount') { const a = el('sk-amount'); a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
}
function wire() {
  el('sk-root').querySelectorAll('[data-days]').forEach(b => b.onclick = () => { S.days = Number(b.dataset.days); paint(); });
  const a = el('sk-amount'); if (a) a.oninput = () => { S.amount = a.value; S.err = ''; const w = el('sk-root').querySelector('.sk-stake .sk-wbar'); if (w) paint(); };
  el('sk-root').querySelectorAll('[data-pct]').forEach(b => b.onclick = () => { const have = big(S.me?.spendableUnits); const v = have * BigInt(b.dataset.pct) / 100n; S.amount = units(v, 6).replace(/,/g, ''); S.err = ''; paint(); });
  const look = el('sk-look'); if (look) look.onsubmit = e => { e.preventDefault(); const raw = el('sk-addr').value; if (!isPublicAddress(raw)) { el('sk-addr').setCustomValidity('Enter a valid o1… address'); el('sk-addr').reportValidity(); return; } S.addr = normalizeAddress(raw); S.via = 'view'; S.me = null; paint(); loadMe(); };
  const cb = el('sk-conn'); if (cb) cb.onclick = connectWallet;
  el('sk-root').querySelectorAll('[data-conn]').forEach(b => b.onclick = async () => {
    if (b.dataset.conn === 'change') { try { if (window.Parano1dConnect?.choose) { const v = await window.Parano1dConnect.choose(); if (!v) return; } } catch { return; } forgetConn(); }
    connectWallet(); });
  el('sk-go').onclick = review;
}
function review() {
  const v = parseUnits(S.amount); S.err = '';
  if (!S.addr || !S.me) S.err = 'Connect your wallet first. Staking locks ONE that this wallet holds.';
  else if (!v) S.err = 'Enter an amount of ONE first.';
  else if (v > big(S.me.spendableUnits)) S.err = 'More than this wallet has available.';
  if (S.err) return paint();
  const tip = S.sum?.tip ?? S.me.height, ub = unlockFor(tip, S.days);
  const box = el('sk-review'); box.hidden = false;
  setHTML(box, `<div class="sk-rev" role="dialog" aria-modal="true" aria-labelledby="sk-rev-h"><h2 id="sk-rev-h">Review stake</h2>
    <dl><dt>Lock</dt><dd>${units(v)} ONE</dd><dt>Period</dt><dd>${S.days} days · ${TERMS.find(t => t.days === S.days).bps / 10000}× weight</dd><dt>Unlock block</dt><dd>#${n0(ub)} · about ${esc(dateAt(tip, ub))}</dd><dt>Stays at</dt><dd>${esc(S.addr.slice(0, 10))}…${esc(S.addr.slice(-6))} (your wallet)</dd><dt>Early unlock</dt><dd>Not possible</dd></dl>
    ${S.via === 'link' ? '<button type="button" class="sk-go" id="sk-sign">Approve in your wallet</button><p class="sk-fine">Your wallet shows this lock and checks it before you approve. Nothing is signed by this site.</p>'
      : S.via === 'view' ? '<p class="sk-wait">You are looking at an address, not a wallet. Connect the wallet that holds this ONE to stake.</p>'
      : STAKE_SIGNING ? '<button type="button" class="sk-go" id="sk-sign">Continue to sign</button><p class="sk-fine">Your wallet prepares the lock with our node, checks it, then asks for your PIN.</p>' : '<p class="sk-wait"><b>Signing here is not switched on yet.</b> This wallet checks every request before it signs, and its check for locks ships in the next wallet engine update. You can stake now through a connected wallet that supports it. Nothing has been signed or sent.</p>'}
    <p class="sk-err" id="sk-rev-err" role="alert"></p>
    <button type="button" class="sk-chip" id="sk-close">Close</button></div>`);
  el('sk-close').onclick = () => { if (S.waiting) stopAsk(); box.hidden = true; setHTML(box, ''); }; el('sk-close').focus();
  const sign = el('sk-sign'); if (sign) sign.onclick = () => submit({ action: 'lock_token', asset_id: ONE, units: v.toString(), unlock_height: ub }, v, sign);
}
const sentSeen = () => !S.sent || (S.me?.locks || []).some(o => o.unlockHeight === S.sent.unlock && o.units === S.sent.units);
function watchSent() {
  clearInterval(S.sentTimer); if (sentSeen()) { S.sent = null; return; }
  S.sentTimer = setInterval(async () => {
    if (!alive() || !S.sent) return clearInterval(S.sentTimer);
    await loadMe(true); if (sentSeen() || Date.now() - S.sent.at > 180_000) { const late = !sentSeen(); clearInterval(S.sentTimer); S.sent = late ? { ...S.sent, late: true } : null; }
    if (alive() && document.activeElement?.id !== 'sk-amount') paint();
  }, 10_000);
}
function stopAsk() { S.waiting = false; try { window.Parano1dConnect?.stopWaiting?.(); } catch {} }
async function submit(request, v, btn) {
  const err = el('sk-rev-err'); err.textContent = ''; btn.disabled = true; const label = btn.textContent; btn.textContent = S.via === 'link' ? 'Waiting for your wallet…' : 'Preparing…';
  try {
    let txid = null;
    if (S.via === 'link') { const p = provider(); if (!p) throw new Error('No connected wallet found. Connect again.');
      const ask = () => p.request({ method: 'p1w_nativeRequest', params: [{ request }] });
      S.waiting = true; let r; try {
        try { r = await ask(); }
        catch (x) {
          if (x?.code !== 4100) throw x; btn.textContent = 'Reconnecting your wallet…';
          const acc = await p.request({ method: 'p1w_requestAccounts' }); if (!Array.isArray(acc) || acc[0] !== S.addr) throw new Error('A different wallet answered. Nothing was signed.');
          rememberConn(acc[0], 'link'); btn.textContent = 'Waiting for your wallet…'; r = await ask(); }
      } finally { S.waiting = false; }
      txid = r?.txid || r?.result?.txid || null; }
    else if (S.via === 'site' && STAKE_SIGNING) {
      const V = await import('../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { planLock, authorizeAndSubmit } = await import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { reviewPayment } = await import('./payment-review.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), { approvalOk, reviewDigest } = await import('../core/payment-approval.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
      if (!V.state().unlocked) throw new Error('Unlock your wallet first.');
      const w = (await V.wallets()).find(x => x.addresses?.[0]?.address === S.addr); if (!w) throw new Error('Open the wallet that holds this ONE first.');
      btn.textContent = 'Preparing…';
      const plan = await planLock(S.addr, request); el('sk-review').hidden = true;
      const amount = units(v), fee = (Number(plan.fee) / 1e6).toFixed(6).replace(/\.?0+$/, '') + ' NOID';
      const ok = await reviewPayment({ title: 'Stake ONE', to: S.addr, amount, unit: 'ONE', fee, total: fee + ' fee', extra: [['Lock', `${amount} ONE · ${S.days} days`], ['Unlocks at block', '#' + n0(request.unlock_height) + ' · about ' + dateAt(S.sum?.tip ?? S.me.height, request.unlock_height)], ['Stays at', 'your own address'], ['Early unlock', 'not possible']], action: 'Sign & stake', ack: `I understand these ${amount} ONE can't be sent or traded until block #${n0(request.unlock_height)} (about ${dateAt(S.sum?.tip ?? S.me.height, request.unlock_height)}).` });
      if (!approvalOk(ok, { to: S.addr, amount, digest: await reviewDigest({ to: S.addr, amount, unit: 'ONE', fee, total: fee + ' fee' }) })) throw new Error('Not approved. Nothing was signed.');
      const r = await authorizeAndSubmit({ walletId: w.id, owner: S.addr, to: S.addr, units: request.units, plan, kind: 'token', label: `${amount} ONE staked`, noidOut: 0, home: false, lock: plan.lock }); if (!r?.ok) throw new Error(r?.error || 'The stake was not sent.'); txid = r.txid || null;
    } else throw new Error('Signing is not available for this wallet yet. Nothing was signed.');
    el('sk-review').hidden = true; setHTML(el('sk-review'), '');
    if (txid) watchTx(txid, { title: 'Stake confirmed', body: `${units(v)} ONE is locked for ${S.days} days.`, kind: 'stake-unlock' });
    S.sent = { units: v.toString(), unlock: request.unlock_height, days: S.days, txid, at: Date.now() };
    S.amount = ''; S.err = ''; await loadMe(true); paint(); watchSent();
  } catch (e) {
    if (e?.code === -32002) {
      setHTML(err, 'An earlier request is still waiting in your wallet. <button type="button" class="sk-chip" id="sk-unstick">Cancel it</button>');
      el('sk-unstick').onclick = () => { stopAsk(); err.textContent = 'Cancelled. Press Approve in your wallet again.'; };
      btn.disabled = false; btn.textContent = label; return;
    }
    err.textContent = e?.code === 4001 ? 'Not approved. Nothing was signed.' : e?.code === 4200 ? 'Your wallet does not offer staking yet. Update it, or try another wallet. Nothing was signed.' : (e?.message || 'The stake did not go through. Nothing was signed.'); btn.disabled = false; btn.textContent = label; }
}
async function connectWallet() {
  S.err = '';
  try {
    const p = provider(); if (!p) throw new Error('Install the Parano1d World extension, open the Desktop Wallet, or link the Parano1d app to stake from here.');
    const acc = await p.request({ method: 'p1w_requestAccounts' }); if (!Array.isArray(acc) || !/^o1[a-z0-9]{20,140}$/.test(acc[0] || '')) throw new Error('No wallet was connected.');
    S.addr = acc[0]; S.via = 'link'; rememberConn(acc[0], 'link'); S.me = null; paint(); await loadMe(); paint();
  } catch (e) { S.err = e?.code === 4001 ? 'Not connected.' : e.message; paint(); }
}
async function quietWallet(ctx) {
  const a = ctx.state.address;
  if (!IS_DESKTOP_APP) { try { const w = await restoreConn(ctx); if (w) return w; } catch {} }
  if (IS_DESKTOP_APP || (!pickedOther() && !(window.parano1d && window.parano1d.isParano1dWorld))) { if (await siteHas(a)) return { addr: a, via: 'site' }; }
  try {
    if (window.parano1d?.isParano1dWorld) { const acc = await window.parano1d.request({ method: 'p1w_accounts' }); if (Array.isArray(acc) && acc[0]) return { addr: acc[0], via: 'link' }; }
    else if (pickedOther() && window.Parano1dConnect?.reconnect) { const acc = await window.Parano1dConnect.reconnect(); if (Array.isArray(acc) && acc[0]) return { addr: acc[0], via: 'link' }; }
  } catch {}
  if (await siteHas(a)) return { addr: a, via: 'site' };
  return a ? { addr: a, via: 'view' } : null;
}
async function loadSum() { try { const r = await apiGet('/api/explorer/staking'); S.sum = r.data || r; } catch (e) { if (!S.sum) S.sumErr = e.message; } }
async function loadMe(fresh = false) { if (!S.addr) return; const a = S.addr; try { const r = await apiGet('/api/explorer/staking?id=' + encodeURIComponent(a), { fresh }); if (a === S.addr) { S.me = r.data || r; if (S.via === 'site' || S.via === 'link') rememberStake(S.me); } } catch (e) { if (a === S.addr) S.err = 'Could not read this wallet from our node right now (' + e.message + ').'; } }

export default {
  title: 'Staking',
  render: () => `<div class="sk" id="sk-root">
    <header class="sk-hero"><div><div class="eyebrow sk-eyebrow">ONE <span>/</span> STAKING</div><h1>Stake ONE, <em>earn NOID</em></h1>
      <p>Lock ONE in your own wallet for 7, 30 or 90 days. The O1 Network Fund pays NOID to stakers, shared by weight. Every number on this page is read from our own node.</p></div>
      <div class="sk-hero-terms">${TERMS.map(t => `<div><b>${t.days}d</b><span>${t.bps / 10000}×</span></div>`).join('')}<div class="crew"><b>+20%</b><span>First Crew</span></div></div></header>
    <div class="sk-main" id="sk-main"></div>
    <div class="sk-review-w" id="sk-review" hidden></div>
    <details class="sk-about"><summary>How this works, and where the numbers come from</summary><ul>
      <li>A stake is a native timelock: your ONE stays at your address, and the chain will not let it move until the unlock block. It then becomes spendable by itself. There is no unstake transaction and no early unlock.</li>
      <li>Weight is your ONE × 1 (7 days), 1.5 (30 days) or 2 (90 days), plus 20% while the wallet holds First Crew #003–#040.</li>
      <li>Rewards are NOID payments from the O1 Network Fund, made every day or two. The estimate uses what the fund actually paid stakers over the last 14 days. The fund also sends one-off transfers of about 10,000 NOID to single wallets; a payment of 1,000 NOID or more is not counted as a staking reward. On chain, every locked ONE has received the same share of each payout whatever its lock period, so the estimate is your share of all locked ONE. Payouts under 0.05 NOID wait until they reach it. The fund decides the payouts; this site only shows what it has paid on chain.</li>
      <li>Totals come from our own pass over every wallet our node has seen, refreshed every minute. Your locks are read from our node when you open this page and every 20 seconds while it is open.</li>
      <li>Durations are counted in blocks (2,880 a day at the 30-second target), so unlock dates are estimates.</li></ul></details>
  </div>`,
  async attach(ctx) {
    clearInterval(S.timer); S.err = ''; S.ctx = ctx;
    paint();
    const [, who] = await Promise.allSettled([loadSum(), quietWallet(ctx)]); if (!alive()) return;
    const w = who.status === 'fulfilled' ? who.value : null; if (w && (w.addr !== S.addr || w.via !== S.via)) { S.addr = w.addr; S.via = w.via; S.me = null; } if (w && !IS_DESKTOP_APP && (w.via === 'site' || w.via === 'link')) rememberConn(w.addr, w.via);
    paint();
    if (!IS_DESKTOP_APP) watchReturn(ctx, async w => { if (!alive()) return false; if (w.addr !== S.addr || w.via !== S.via) { S.addr = w.addr; S.via = w.via; S.me = null; paint(); await loadMe(); if (alive()) paint(); } }, () => !alive() || S.via === 'link' || S.via === 'site',
      now => { if (!alive()) return false; if (!now && S.via === 'link') { S.via = S.addr ? 'view' : null; } if (document.activeElement?.id !== 'sk-amount') paint(); });
    await loadMe(); if (!alive()) return; paint();
    S.timer = setInterval(async () => { if (!alive()) return clearInterval(S.timer); if (document.hidden || !el('sk-review').hidden) return; await Promise.allSettled([loadSum(), loadMe()]); if (alive() && document.activeElement?.id !== 'sk-amount') paint(); }, 20000);
  },
};
