import * as Sealed from './core/sealed.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from './core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { startI18n } from './core/i18n.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
{ const r = document.documentElement; let go = false; try { const v = localStorage.getItem('p1w_lang_v1'); go = v ? v !== 'en' : /^(es|zh)/i.test(navigator.language || ''); } catch {}
  if (go) { r.classList.add('i18n-loading'); const show = () => r.classList.remove('i18n-loading'); setTimeout(show, 1500); startI18n().then(show, show); } else startI18n(); }
import { el, esc } from './core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { playUrl } from './core/game-link.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from './core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ASSET_V as ASSET_V_HEAD } from './core/version.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { GAME_LIVE, IS_DESKTOP_APP } from './core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ensureLevel, livePricesOn } from './core/privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setPriceGate } from './core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
ensureLevel(); setPriceGate(livePricesOn);
import { checkNetwork } from './features/home.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ROUTES, ICONS, WORLD_ICON, BOTTOM, NAV, NAV_LABEL, groupOf, resolveRoute, parseRoute, hrefFor } from './core/router.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { navShown, navPrefs, saveNav, pins, togglePin } from './core/nav-prefs.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { closeModal, modal } from './core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { initTerminalCode } from './core/terminal-code.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { watchPrice, sourceLine } from './core/price.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { NOIDIUM_URL, PARTNERS } from './core/noidium.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load, save } from './core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readAddress, writeAddress, maskAddr } from './features/shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import home from './features/home.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import wallet from './features/wallet.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import receive from './features/receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { charge, checkout } from './features/charge.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { gift, claim, paper } from './features/gift.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { shop, order } from './features/shop.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { stores } from './features/stores.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { market } from './features/market.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import send from './features/send.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import assets from './features/assets.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import activity from './features/activity.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import contacts from './features/contacts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import swap from './features/swap.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import nfts from './features/nfts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import collections from './features/nft-collections.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import receipts from './features/receipts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import chat from './features/chat.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import mining from './features/mining.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import settings from './features/settings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import security from './features/security.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import explorer from './features/explorer.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import gameConnect from './features/game-connect.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import gamePay from './features/game-pay.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import extensionLink from './features/extension-link.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import ecosystem from './features/ecosystem.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import roadmap from './features/roadmap.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import about from './features/about.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import film from './features/film.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import downloads from './features/downloads.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import social from './features/social.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import staking from './features/staking.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as Vault from './core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { countOnce, watchDownloads } from './core/count.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { walletMode, onboardHtml, attachOnboard, viewBanner, hasVaultNow, startGameWallet } from './features/onboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { applyTheme, THEMES, THEME_LABELS, getTheme, setTheme, isParanoid, setParanoid } from './core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { switchParanoid } from './core/paranoid-profile.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const PAGES = { Home: home, Downloads: downloads, Social: social, Staking: staking, Wallet: wallet, Receive: receive, Charge: charge, Checkout: checkout, Gift: gift, Claim: claim, Paper: paper, Shop: shop, Order: order, Market: market, Stores: stores, Send: send, Assets: assets, Activity: activity, Contacts: contacts, Swap: swap, NFTs: nfts, Collections: collections, Receipts: receipts, Chat: chat, Mining: mining, Ecosystem: ecosystem, Settings: settings, Security: security, Explorer: explorer, GameConnect: gameConnect, GamePay: gamePay, ExtensionLink: extensionLink, Roadmap: roadmap, About: about, Film: film };
let current = 'Home', prefill = null, params = [], query = '';

const ctx = {
  state: { address: readAddress(), mask: load(KEYS.mask, false) === true, hasVault: hasVaultNow() },
  current: () => current,
  get params() { return params; },
  get query() { return query; },
  get prefill() { return prefill; },
  setAddress(a) { this.state.address = a; writeAddress(a); },
  setMask(m) { this.state.mask = m; save(KEYS.mask, m); },
  navigate(name, data = null) {
    prefill = data;
    const h = hrefFor(name);
    if (location.hash === h) render(); else location.hash = h;
  },
  rerender: () => render({ keepScroll: true }),
};

let drawNav = () => {};
function shell() {
  const labelOf = (n, sub) => (sub || n === 'Swap' || n === 'NFTs' || n === 'Collections' || n === 'Market') && NAV_LABEL[n] ? NAV_LABEL[n] : n;
  const link = (n, sub, pinned) => { const on = pinned || pins().includes(n), lb = labelOf(n, sub || pinned);
    return `<a class="nav-item${sub ? ' nav-sub' : ''}${on ? ' pinned' : ''}" href="${hrefFor(n)}" data-route="${n}"${!sub && !pinned ? ` data-nav-id="${n}"` : ''}><span class="nav-icon" aria-hidden="true" data-wi="${WORLD_ICON[n]}">${svgIcon(n)}</span><span>${lb}</span><button type="button" class="nav-pin" data-pin="${n}" aria-pressed="${on}" aria-label="${on ? 'Unpin' : 'Pin'} ${lb} ${on ? 'from' : 'to'} the top" title="${on ? 'Unpin' : 'Pin to the top'}">${on ? '★' : '☆'}</button></a>`; };
  const play = playUrl(); if (el('landing-play')) el('landing-play').setAttribute('href', play);
  const noOneLink = `<a class="nav-item nav-partner nav-brand" href="${PARTNERS.noone.url}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-partner="noone" aria-label="No One game, opens a new tab"><img class="brand-mark noone-mark" src="/brand/noone-logo.png" alt="" width="93" height="30"/><span class="nav-ext" aria-hidden="true">↗</span></a>`;
  const noidiumLink = `<a class="nav-item nav-partner nav-brand" href="${NOIDIUM_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-noidium data-partner="noidium" aria-label="Noidium, opens a new tab"><img class="brand-mark on-dark" src="/brand/noidium-logo.png" alt="" width="104" height="16"/><img class="brand-mark on-light" src="/brand/noidium-logo-light.png" alt="" width="104" height="16"/><span class="nav-ext" aria-hidden="true">↗</span></a>`;
  drawNav = () => {
  setHTML(el('navigation'), `<a class="nav-item nav-play" href="${play}" rel="noopener"><span class="nav-icon" aria-hidden="true">▶</span><span class="nav-play-label">Play Parano1d World</span>${GAME_LIVE ? '' : '<span class="soon-badge">Soon</span>'}</a>` + (pins().length ? `<div class="nav-pinned" role="group" aria-label="Pinned"><span class="nav-section-label">Pinned</span>${pins().filter(r => ROUTES.includes(r) || ['About', 'Film', 'Roadmap'].includes(r)).map(r => link(r, false, true)).join('')}</div>` : '') + navShown().map(g => g.route ? link(g.route) :
      `<div class="nav-group" data-group="${g.group}" data-nav-id="${g.group}"><button type="button" class="nav-item nav-head" aria-expanded="false" aria-controls="ng-${g.group}"><span class="nav-icon" aria-hidden="true" data-wi="${WORLD_ICON[g.group]}">${svgIcon(g.group)}</span><span>${g.group}</span><span class="nav-caret" aria-hidden="true">›</span></button>
       <div class="nav-items" id="ng-${g.group}" hidden>${g.items.map(n => link(n, true)).join('')}</div></div>`).join('') + `<div class="nav-partners" role="group" aria-label="Ecosystem"><span class="nav-section-label">Ecosystem</span>${noidiumLink}${noOneLink}</div>` + `<a class="nav-item nav-downloads" href="${hrefFor('Downloads')}" data-route="Downloads"><span class="nav-icon" aria-hidden="true">${svgIcon('Downloads')}</span><span>Downloads</span></a>`);
    document.querySelectorAll('.nav-head').forEach(b => b.onclick = () => setGroup(b.parentElement.dataset.group, b.getAttribute('aria-expanded') !== 'true'));
    document.querySelectorAll('.nav-pin').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); togglePin(b.dataset.pin); });
    wireNavDrag();
  };
  drawNav();
  setHTML(el('bottom-nav'), `<a href="${play}" class="bn-play" rel="noopener"><span aria-hidden="true">▶</span>Play${GAME_LIVE ? '' : '<span class="soon-dot" title="Coming soon"></span>'}</a>` + BOTTOM.map(n => `<a href="${hrefFor(n)}" data-route="${n}"><span aria-hidden="true" data-wi="${WORLD_ICON[n]}">${svgIcon(n)}</span>${n}</a>`).join('') + '<button type="button" id="bottom-more" aria-controls="sidebar" aria-expanded="false"><span aria-hidden="true" data-wi="more">☰</span>Menu</button>');
}
function wireNavDrag() {
  const nav = el('navigation'); if (!nav) return; const tops = () => [...nav.children].filter(x => x.dataset.navId);
  tops().forEach(item => item.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('.nav-pin')) return;
    const touch = ev.pointerType !== 'mouse', sx = ev.clientX, sy = ev.clientY, pid = ev.pointerId; let dragging = false, timer = 0;
    const startDrag = () => { dragging = true; item.classList.add('nav-dragging'); nav.classList.add('nav-reordering'); try { navigator.vibrate?.(15); } catch {} };
    const cleanup = () => { clearTimeout(timer); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); nav.removeEventListener('touchmove', block); };
    const block = t => { if (dragging) t.preventDefault(); };
    const move = mv => { if (mv.pointerId !== pid) return;
      if (!dragging) { if (Math.hypot(mv.clientX - sx, mv.clientY - sy) < 8) return; if (touch) { cleanup(); return; } startDrag(); }
      mv.preventDefault(); const rows = tops().filter(x => x !== item); if (!rows.length) return;
      const after = rows.find(x => { const b = x.getBoundingClientRect(); return mv.clientY < b.top + b.height / 2; });
      if (after) { if (item.nextElementSibling !== after) nav.insertBefore(item, after); } else rows.at(-1).after(item); };
    const end = up => { if (up.pointerId !== pid) return; cleanup(); if (!dragging) return;
      item.classList.remove('nav-dragging'); nav.classList.remove('nav-reordering');
      const stop = e => { e.preventDefault(); e.stopPropagation(); }; window.addEventListener('click', stop, { capture: true }); setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 700);
      const order = tops().map(x => x.dataset.navId), cur = navPrefs(); saveNav([...order.map(id => cur.find(e => e.id === id)).filter(Boolean), ...cur.filter(e => !order.includes(e.id))]); };
    if (touch) timer = setTimeout(startDrag, 450);
    nav.addEventListener('touchmove', block, { passive: false });
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }));
}
const openGroups = new Set();
function setGroup(name, open) {
  const g = document.querySelector(`.nav-group[data-group="${name}"]`); if (!g) return;
  if (open) for (const other of [...openGroups]) if (other !== name) setGroup(other, false);
  if (open) openGroups.add(name); else openGroups.delete(name);
  g.querySelector('.nav-head').setAttribute('aria-expanded', String(open)); g.querySelector('.nav-items').hidden = !open; g.classList.toggle('open', open);
}
function toggleMenu(open) {
  const s = el('sidebar'), want = open ?? !s.classList.contains('expanded');
  s.classList.toggle('expanded', want);
  for (const id of ['menu', 'bottom-more', 'landing-menu']) el(id)?.setAttribute('aria-expanded', String(want));
}
function render({ keepScroll = false } = {}) {
  const page = PAGES[current];
  document.body.classList.toggle('home-mode', current === 'Home');
  const focused = ['GameConnect', 'GamePay', 'ExtensionLink'].includes(current);
  document.body.classList.toggle('game-mode', focused);
  document.title = current === 'Home' ? 'Parano1d World' : `${page.title || current} | Parano1d World`;
  el('crumb').textContent = focused ? page.title : (current === 'Swap' ? 'Markets' : current === 'NFTs' ? 'NFT Gallery' : current === 'Collections' ? 'NFT Collections' : current === 'Charge' ? 'Get Paid' : current === 'Gift' ? 'Gift Cards' : current === 'Market' ? 'NFT Marketplace' : current === 'Paper' ? 'Paper Wallet' : current);
  el('account-label').textContent = ctx.state.address ? (ctx.state.mask ? 'Address hidden' : maskAddr(ctx.state.address)) : 'Track an address';
  document.querySelectorAll('[data-route]').forEach(a => { const on = a.dataset.route === current; a.classList.toggle('selected', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const cg = groupOf(current); if (cg) setGroup(cg, true);
  document.querySelectorAll('.nav-group').forEach(g => g.classList.toggle('has-current', g.dataset.group === cg));
  { const more = el('bottom-more'); if (more) more.classList.toggle('selected', !BOTTOM.includes(current) && !['GameConnect', 'GamePay', 'ExtensionLink'].includes(current)); }
  const wm = walletMode(current, ctx);
  document.body.classList.toggle('view-only', wm === 'view');
  if (wm === 'onboard') { setHTML(el('page'), onboardHtml(current, ctx)); attachOnboard(el('page'), ctx); }
  else { setHTML(el('page'), (wm === 'view' ? viewBanner() : '') + page.render(ctx)); page.attach(ctx); if (wm === 'view') attachOnboard(el('page'), ctx); }
  if (current === 'Wallet' && params[0] === 'game' && !IS_DESKTOP_APP) gameWalletShortcut(wm);
  applyTheme(); updatePill(); initTerminalCode();
  prefill = null;
  if (!keepScroll) { window.scrollTo({ top: 0 }); el('page').focus({ preventScroll: true }); }
}
function gameWalletShortcut(wm) {
  if (!ctx.state.hasVault) { setTimeout(() => startGameWallet(ctx), 0); return; }
  let tries = 0; const go = () => {
    const cardEl = el('page').querySelector('.vx-card.game');
    if (cardEl) { cardEl.scrollIntoView({ block: 'center' }); cardEl.classList.add('vx-flash'); return; }
    const add = el('vx-add-wallet'); if (add) { add.click(); setTimeout(() => el('vx-add-game')?.click(), 0); return; }
    if (++tries < 20) setTimeout(go, 150);
  }; setTimeout(go, 0);
}
async function updatePill() {
  const pill = el('account'); const ws = await Vault.wallets().catch(() => []);
  if (!ws.length) { delete pill.dataset.lock; return; }
  const unlocked = Vault.state().unlocked, main = ws.find(w => w.role === 'main') || ws[0];
  pill.dataset.lock = unlocked ? 'unlocked' : 'locked';
  el('account-label').textContent = unlocked ? `${main.nickname} · ${main.addresses[0].address.slice(0, 6)}…${main.addresses[0].address.slice(-4)}` : `Locked · ${main.nickname}`;
  pill.setAttribute('aria-label', unlocked ? 'Wallet unlocked. Open wallet' : 'Wallet locked. Open wallet to unlock');
}
const syncVault = async () => { const has = (await Vault.wallets().catch(() => [])).length > 0; const was = ctx.state.hasVault; ctx.state.hasVault = has; if (was !== has && walletMode(current, { state: { ...ctx.state, hasVault: was } }) !== walletMode(current, ctx)) render({ keepScroll: true }); };
Vault.onChange(() => { updatePill(); syncVault(); });
Vault.wallets().then(() => { updatePill(); syncVault(); });
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => Vault.keepAlive(), { passive: true });
function homeScreenIcon() {
  if (IS_DESKTOP_APP) return;
  const m = current === 'Mining', v = ASSET_V_HEAD;
  el('app-manifest')?.setAttribute('href', (m ? '/mining.webmanifest' : '/site.webmanifest') + '?v=' + v);
  el('touch-icon')?.setAttribute('href', (m ? '/brand/mining-apple-180.png' : '/apple-touch-icon.png') + '?v=' + v);
}
function desktopUpdates() {
  if (!IS_DESKTOP_APP) return;
  const check = async () => {
    try { const j = await (await fetch('/local/update', { cache: 'no-store' })).json(); if (!j.available || el('dk-update')) return;
      const bar = document.createElement('div'); bar.id = 'dk-update'; bar.className = 'dk-update' + (j.second?.state === 'differs' ? ' dk-update-bad' : ''); bar.setAttribute('role', 'status');
      const sc = j.second?.state, bad = sc === 'differs';
      const line = bad ? '<b>Don\'t install this update yet.</b> Its fingerprint on parano1dworld.com doesn\'t match the copy on GitHub. Wait until both copies agree.'
        : sc === 'match' ? '<b>A new Desktop Wallet version is available.</b> Its fingerprint matches on parano1dworld.com and on GitHub. Install it over this one; your wallets stay.'
        : '<b>A new Desktop Wallet version is available.</b> The GitHub copy of its fingerprint isn\'t published yet, so only the website\'s copy was checked. Install it over this one; your wallets stay.';
      setHTML(bar, `<span>${line}</span>${bad ? '' : '<a class="btn primary aslink" href="https://parano1dworld.com/desktop-wallet" target="_blank" rel="noopener noreferrer">How to update</a>'}<button type="button" class="btn subtle" id="dk-update-later">Later</button>`);
      document.body.appendChild(bar); el('dk-update-later').onclick = () => bar.remove();
    } catch {}
  };
  check(); setInterval(check, 6 * 3600_000);
}
function trimDesktop() { if (!IS_DESKTOP_APP) return; document.documentElement.classList.add('desktop-app'); document.querySelectorAll('a[href="/desktop-wallet"],a[href^="/desktop-wallet#"],a[href="#ExtensionLink"],a[href="#GameConnect"],a[href^="#GameConnect?"]').forEach(a => a.remove()); }
let hasWallet = false;
const refreshHasWallet = () => { try { const c = JSON.parse(localStorage.getItem('p1w_conn_v1') || 'null'); if (c && /^o1[a-z0-9]{20,140}$/.test(c.addr || '')) { hasWallet = true; return; } } catch {}
  Vault.wallets().then(w => { const was = hasWallet; hasWallet = w.length > 0; if (hasWallet && !was && current === 'Home' && !/^#Home\/welcome$/i.test(location.hash) && !IS_DESKTOP_APP) onRoute(); }).catch(() => {}); };
refreshHasWallet(); window.addEventListener('p1w-conn', refreshHasWallet);
function onRoute() { closeModal(); toggleMenu(false); releaseScroll(); ({ name: current, params, query = '' } = parseRoute(location.hash));
  const welcome = /^#Home\/welcome$/i.test(location.hash);
  if (!IS_DESKTOP_APP && hasWallet && current === 'Home' && !welcome) { current = 'Wallet'; history.replaceState(null, '', location.pathname + location.search + '#Wallet'); }
  if (welcome) params = [];
  if (IS_DESKTOP_APP && ['GameConnect', 'GamePay', 'ExtensionLink'].includes(current)) { current = 'Home'; params = []; }
  render(); homeScreenIcon(); trimDesktop(); desktopUpdates(); }

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) { e.preventDefault(); ctx.navigate(resolveRoute(go.dataset.go)); return; }
  if (e.target.closest('#menu,#landing-menu,#bottom-more')) { toggleMenu(); return; }
  if (el('sidebar').classList.contains('expanded') && !e.target.closest('#sidebar')) toggleMenu(false);
  if (e.target.closest('#brand,#inner-home')) ctx.navigate('Home');
  if (e.target.closest('#account')) ctx.navigate('Wallet');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });
function releaseScroll() {
  document.body.classList.remove('pw9-sheet'); document.documentElement.classList.remove('kb-up');
  for (const n of [document.documentElement, document.body]) { if (n.style.overflow === 'hidden') n.style.overflow = ''; if (n.style.position === 'fixed') n.style.position = ''; }
}
window.addEventListener('pageshow', releaseScroll);
window.addEventListener('hashchange', onRoute);
window.addEventListener('p1w-privacy-level', () => render({ keepScroll: true }));

setInterval(() => { if (document.visibilityState === 'visible' && !document.querySelector('#modal-root [role=dialog]')) PAGES[current].poll?.(ctx); }, 60000);
setInterval(() => { if (document.visibilityState !== 'visible') return; try { const j = JSON.parse(localStorage.getItem('p1w_pending_v1') || '[]'); if (!Array.isArray(j) || !j.some(p => p && !['confirmed', 'completed', 'failed'].includes(p.state))) return; } catch { return; }
  import('./features/wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => m.reconcile()).catch(() => {}); }, 30000);

if (IS_DESKTOP_APP) { try { await (await import('./core/local-verifier.js?v=20261122b-v252-c9951b958-05b0ba3e2c')).verifierStatus(); } catch {} }
shell();
if (!IS_DESKTOP_APP) import('./core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => m.keepLive()).catch(() => {});
if (!IS_DESKTOP_APP) import('./core/watch-alerts.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => { m.resumeWatches(); m.startStakeWatch(() => ctx.state.address); }).catch(() => {});
if (IS_DESKTOP_APP) Vault.setDeviceSecretProvider(async ({ create }) => { const r = await fetch('/local/keystore/secret', { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ create: create === true }) });
  const j = await r.json().catch(() => null); if (!r.ok || !j?.ok || typeof j.secret !== 'string') return null; return Uint8Array.from(atob(j.secret), c => c.charCodeAt(0)); });
if (IS_DESKTOP_APP) document.addEventListener('p1w-verifier-status', () => { try { render({ keepScroll: true }); } catch {} });
window.addEventListener('p1w-nav-changed', () => { openGroups.clear(); drawNav(); render({ keepScroll: true }); });
const AWAY_KEY = 'p1w-away-route', AWAY_MS = 10 * 60e3, PLAIN_ROUTE = /^#[A-Za-z]{1,24}(\/[A-Za-z0-9]{1,64}){0,2}$/;
window.addEventListener('parano1d:away', e => { try { const u = new URL(e.detail?.returnUrl || ''); if (u.origin === location.origin && PLAIN_ROUTE.test(u.hash)) localStorage.setItem(AWAY_KEY, JSON.stringify({ h: u.hash, at: Date.now() })); awaySet = true; } catch {} });
let awaySet = false; document.addEventListener('visibilitychange', () => { if (awaySet && document.visibilityState === 'visible') { awaySet = false; try { localStorage.removeItem(AWAY_KEY); } catch {} } });
function backFromApp() {
  try { const v = JSON.parse(localStorage.getItem(AWAY_KEY) || 'null'); localStorage.removeItem(AWAY_KEY);
    return v && typeof v.h === 'string' && PLAIN_ROUTE.test(v.h) && Date.now() - v.at >= 0 && Date.now() - v.at < AWAY_MS ? v.h : null; } catch { return null; }
}
async function startPage() {
  if (location.hash && location.hash !== '#') { try { localStorage.removeItem(AWAY_KEY); } catch {} return; }
  const back = backFromApp(); if (back) { history.replaceState(null, '', location.pathname + location.search + back); return; }
  try { const has = await Promise.race([Vault.wallets().then(w => w.length > 0), new Promise(r => setTimeout(() => r(false), 1500))]);
    if (has && (!location.hash || location.hash === '#')) history.replaceState(null, '', location.pathname + location.search + '#Wallet'); } catch {}
}
Sealed.init().catch(() => {}).then(startPage).finally(onRoute);
watchDownloads();
if (!IS_DESKTOP_APP) setTimeout(() => { Vault.wallets().then(ws => { if (ws.length) countOnce('wallet-user'); }).catch(() => {}); }, 3000);
checkNetwork({}).catch?.(() => {});

{
  const chip = el('price-chip'), val = el('price-val'); let prev = null;
  if (chip) {
    chip.onclick = () => { location.hash = '#Explorer'; };
    watchPrice(p => {
      const v = p ? Number(p.usd) : null;
      val.textContent = v ? '$' + (v < 1 ? v.toFixed(4) : v.toFixed(2)) : '—';
      chip.dataset.state = !p ? 'none' : p.via === 'saved' ? 'saved' : p.via;
      chip.dataset.move = prev && v ? (v > prev ? 'up' : v < prev ? 'down' : 'flat') : 'flat';
      chip.setAttribute('aria-label', p ? `NOID price $${p.usd}. ${sourceLine(p)}. Updated ${new Date(p.updated).toLocaleTimeString()}. Open the explorer` : 'NOID price unavailable');
      chip.title = p ? `${sourceLine(p)} · updated ${new Date(p.updated).toLocaleTimeString()}` : 'Price unavailable: no fresh source';
      prev = v;
    });
  }
}

const LOOK_LINES = { system: 'Follows your device\'s light or dark setting', dark: 'Always dark', light: 'Always light', terminal: 'Deep green, mono labels, flowing code', cyber: 'Pixel headings and outlined panels', world: 'Lime on black, like the game' };
{
  const mount = (host, key, before) => {
    if (!host) return;
    const box = document.createElement('div'); box.className = 'appear-controls';
    setHTML(box, `<button type="button" class="para-switch" id="para-${key}" role="switch" aria-checked="false"><span class="para-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="pd-shield" d="M12 2.6 19.6 5.5v5.9c0 4.8-3.2 8.4-7.6 10-4.4-1.6-7.6-5.2-7.6-10V5.5z"/><path class="pd-tick" d="m8.7 12.2 2.3 2.3 4.4-4.6"/></svg></span><span class="para-label">Parano1d</span></button>
      <div class="appear-wrap"><button type="button" class="appear-btn" id="appear-${key}" aria-haspopup="true" aria-expanded="false" aria-controls="appear-menu-${key}" aria-label="Appearance" title="Appearance"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/></svg></button>
      <div class="appear-menu" id="appear-menu-${key}" role="menu" aria-label="Appearance" hidden><div class="appear-title">Appearance</div>${THEMES.map(t => `<button type="button" role="menuitemradio" class="appear-item" data-look="${t}"><span class="appear-swatch sw-${t}" aria-hidden="true"></span><span class="appear-name">${THEME_LABELS[t]}<small>${LOOK_LINES[t]}</small></span><span class="appear-tick" aria-hidden="true">✓</span></button>`).join('')}<a class="appear-more" href="#Settings/Appearance">Appearance settings ›</a><p class="appear-note">Parano1d mode turns the interface orange, keeps every lookup on our own node and hides your address.</p></div></div>`);
    host.insertBefore(box, before || null);
    const btn = box.querySelector('.appear-btn'), menu = box.querySelector('.appear-menu');
    const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = e => { e.stopPropagation(); const open = menu.hidden; document.querySelectorAll('.appear-menu').forEach(m => { m.hidden = true; }); menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('[aria-checked="true"]')?.focus(); };
    menu.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); btn.focus(); } });
    document.addEventListener('click', e => { if (!box.contains(e.target)) close(); });
    menu.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { setTheme(b.dataset.look); render({ keepScroll: true }); });
    menu.querySelector('.appear-more').onclick = () => close();
    box.querySelector('.para-switch').onclick = () => { try { switchParanoid(!isParanoid()); } catch (e) { modal(`<h2>Parano1d mode</h2><p>${esc(e.message)}</p>`, { label: 'Parano1d mode' }); return; } ctx.state.mask = load(KEYS.mask, false) === true; render({ keepScroll: true }); };
  };
  mount(document.querySelector('.topbar .top-actions'), 'top', el('account'));
  mount(el('landing-top'), 'home');
  const sync = () => {
    const on = isParanoid(), look = getTheme();
    document.querySelectorAll('.para-switch').forEach(b => { b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', `Parano1d mode ${on ? 'on' : 'off'}`); });
    document.querySelectorAll('.appear-item').forEach(b => b.setAttribute('aria-checked', String(b.dataset.look === look)));
  };
  document.addEventListener('p1w-theme', sync); sync();
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  const hidden = document.visibilityState === 'hidden';
  document.documentElement.classList.toggle('privacy-blur', hidden);
  if (hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > 15 * 60_000 && Vault.state().unlocked) Vault.lock();
});
window.addEventListener('pagehide', () => document.documentElement.classList.add('privacy-blur'));
window.addEventListener('pageshow', () => { if (document.visibilityState === 'visible') document.documentElement.classList.remove('privacy-blur'); });

document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="https://play."]'); if (!a) return;
  try { const u = new URL(a.href), r = document.documentElement; u.search = ''; u.searchParams.set('look', ['dark', 'light', 'cyber', 'world'].includes(r.dataset.theme) ? r.dataset.theme : 'dark'); u.searchParams.set('p', r.dataset.paranoid === 'on' ? '1' : '0'); a.href = u.toString(); } catch {}
}, true);
