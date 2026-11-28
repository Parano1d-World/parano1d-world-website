import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { verifierStatus, localVerifyOn, setLocalVerify } from '../core/local-verifier.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { onlineDelivery, setOnlineDelivery, SETUP_NOTE } from '../core/chat-delivery.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { artworkOn, setArtwork } from '../core/holdings.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ARTWORK_NOTE } from './asset-views.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { isParanoid, setParanoid, getTheme, setTheme, THEMES, THEME_LABELS } from '../core/theme.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { esc, el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { CAPABILITIES, LABELS } from '../core/capabilities.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { editAddress, readAddress, maskAddr } from './shared.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { hasConsent, revokeConsent } from './consent.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { VERSION } from '../core/version.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { avatarPage, attachAvatarPage, editorPage, attachEditor } from './avatar-ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { myAvatarHTML } from '../core/avatar.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const ic = (key, wi = '', cls = '') => `<span class="st-ic${wi ? '' : ' st-socket'}${cls ? ' ' + cls : ''}" aria-hidden="true"${wi ? ` data-wi="${wi}"` : ''}>${svgIcon(key)}</span>`;
const sec = (title, rows) => `<h2 class="st-sec">${esc(title)}</h2><div class="panel st-list">${rows.join('')}</div>`;
const link = (href, key, wi, title, desc, extra = '') => `<a class="st-row st-link" href="${href}"${extra}>${ic(key, wi)}<span class="st-txt"><b>${esc(title)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</span><span class="st-chev" aria-hidden="true">›</span></a>`;
const toggle = (id, key, wi, title, desc, on, { disabled = false, descId = '' } = {}) => `<div class="st-row">${ic(key, wi)}<span class="st-txt"><b id="${id}-l">${esc(title)}</b><small${descId ? ` id="${descId}"` : ''}>${esc(desc)}</small></span><button type="button" class="st-switch" id="${id}" role="switch" aria-checked="${on}" aria-labelledby="${id}-l"${disabled ? ' disabled' : ''}><span></span></button></div>`;
const row = (key, wi, title, desc, control = '', { descId = '', danger = false } = {}) => `<div class="st-row${danger ? ' st-danger' : ''}">${ic(key, wi)}<span class="st-txt"><b>${esc(title)}</b>${desc || descId ? `<small${descId ? ` id="${descId}"` : ''}>${esc(desc)}</small>` : ''}</span>${control}</div>`;
const header = (key, wi, title, line) => `<header class="st-head">${ic(key, wi, 'st-head-ic')}<div><h1>${esc(title)}</h1><p>${esc(line)}</p></div></header>`;
const back = '<a class="st-back" href="#Settings">‹ Settings</a>';

const PAGES = {
  Wallet: { key: 'Wallet', wi: 'dome', title: 'Wallet', line: 'Keep your wallet locked, backed up and organized.', desc: 'Lock, backup and your accounts' },
  Chat: { key: 'Chat', wi: 'comms', title: 'Chat', line: 'Private messages, signed by your wallet.', desc: 'Your contacts and how messages travel' },
  NFTs: { key: 'NFTs', wi: 'nfts', title: 'NFTs', line: 'Every picture is checked against the blockchain.', desc: 'Show or hide NFT pictures' },
  Network: { key: 'Network', wi: 'network', title: 'Network', line: 'How this device connects and checks the blockchain.', desc: 'Offline mode and checking the chain' },
  Appearance: { key: 'Palette', wi: '', title: 'Appearance', line: 'Tap a look to see it right away.', desc: 'Pick a look and hide balances' },
  About: { key: 'Info', wi: 'support', title: 'About', line: 'Version, privacy and help.', desc: 'Version, privacy and help' },
};
const SUB = {
  Avatar: { key: 'Contacts', wi: 'squad', title: 'Your avatar', line: 'Shown in your wallet and chat on this device.', parent: 'Chat' },
  AvatarEdit: { key: 'Palette', wi: '', title: 'Create your avatar', line: 'Pick a character, then make it yours.', parent: 'Avatar' },
};
const LOOKS = { system: ['Monitor', 'Follows your device\'s light or dark setting'], dark: ['Moon', 'Always dark'], light: ['Sun', 'Always light'], cyber: ['Grid', 'Pixel headings and outlined panels'], world: ['Gamepad', 'Lime on black, like the game'] };
const paraDesc = on => on ? 'On: uses only our own node, never backup sites' : 'Most private setting. Turns the app orange.';

function home(ctx) {
  const on = isParanoid();
  return `<div class="st-page">
   <div class="panel st-list st-para">${toggle('st-paranoid', 'Paranoid', 'privacy', 'Parano1d mode', paraDesc(on), on, { descId: 'st-paranoid-d' })}</div>
   <a class="panel st-wallet" id="st-wallet" href="#Wallet"><span id="st-wav">${walletAvatar()}</span><span class="st-txt"><b id="st-wname">Wallet</b><small class="mono" id="st-waddr">—</small></span><span class="st-wstatus" id="st-wstatus">…</span></a>
   ${sec('Settings', Object.entries(PAGES).map(([k, p]) => link('#Settings/' + k, p.key, p.wi, p.title, p.desc)))}
   ${sec('Help and legal', [
     link('mailto:support@koajent.com', 'Mail', 'support', 'Contact support', 'support@koajent.com · never send your master key, password or PIN'),
     link('/privacy', 'Shield', 'privacy', 'Privacy policy', 'What this site stores and sends', ' target="_blank" rel="noopener"'),
     link('#Security', 'Lock', '', 'Security', 'How your wallet is protected'),
   ])}
   <p class="st-foot muted">Parano1d World ${esc(VERSION)}</p></div>`;
}
export const walletAvatar = (cls = '') => `<span class="st-avatar${cls ? ' ' + cls : ''}" aria-hidden="true">${svgIcon('Wallet')}</span>`;

function wallet(ctx) {
  return `${sec('Unlock', [
     row('Key', 'privacy', 'Unlock your wallet with', 'Password, the default. With PIN, a locked wallet reopens with your PIN for up to 12 hours; after that, or after 5 wrong PINs, the password is needed.',
       '<div class="theme-seg st-seg" role="radiogroup" aria-label="Unlock with"><button class="mini" role="radio" data-unlock="password">Password</button><button class="mini" role="radio" data-unlock="pin">PIN</button><button class="mini" role="radio" data-unlock="passkey">Passkey</button></div>', { descId: 'unlock-note' }),
     row('Pin', '', 'Wallet PIN', 'Approves every payment, game link and new wallet. Change it, or switch between a 4-digit and a 6-digit PIN (6 is recommended).', '<button class="mini" id="change-pin">Change PIN</button>'),
     V.state().unlocked ? row('Lock', 'privacy', 'Lock now', 'Wipes the keys from this tab\'s memory. It also locks itself after 15 minutes idle.', '<button class="mini" id="st-lock">Lock</button>') : '',
   ])}
   ${sec('Backup and accounts', [
     link('#Wallet', 'Download', 'dome', 'Your wallets and backups', 'Download an encrypted backup, view a master key, add or remove a wallet'),
     link('#Contacts', 'Contacts', 'squad', 'Contacts', 'Names for the addresses you pay'),
   ])}
   ${sec('Tracked public address', [
     row('Eye', '', 'Watched address', ctx.state.address ? ctx.state.address : 'None added. A public address to watch: balances and activity, no spending.',
       `<span class="st-ctl"><button class="mini" id="edit-settings">${ctx.state.address ? 'Edit' : 'Add'}</button>${ctx.state.address ? '<button class="mini danger" id="remove-address">Remove</button>' : ''}</span>`),
   ])}`;
}
function chat() {
  return `${sec('Your avatar', [
     link('#Settings/Avatar', 'Contacts', 'squad', 'Personalize avatar', 'Initials, a symbol, a monogram or your own character'),
   ])}
   ${sec('Delivery', [
     toggle('set-chat-online', 'Chat', 'comms', 'Online message delivery', SETUP_NOTE.replace(' You can turn online delivery off in Settings → Chat.', '') + ' Off: private messages are not sent or fetched on this device.', onlineDelivery()),
   ])}
   ${sec('People', [
     link('#Contacts', 'Contacts', 'squad', 'Contacts', 'Names for the addresses you chat with and pay'),
     link('#Chat', 'Block', '', 'Blocked contacts and message requests', 'In Chat → Private'),
   ])}`;
}
function nfts() {
  return sec('Pictures', [toggle('set-artwork', 'Image', 'nfts', 'Show NFT and token artwork', ARTWORK_NOTE + ' Saved on this device.', artworkOn())]);
}
function network() {
  return `${sec('Privacy', [
     row('Paranoid', 'privacy', 'Parano1d mode', 'Switch it at the top of Settings. On: only our own node is used, never backup sites.'),
     row('Explorer', 'node', 'Explorer lookup permission', hasConsent() ? 'Allowed for this tab' : 'Not granted', `<button class="mini" id="clear-explorer-consent" ${hasConsent() ? '' : 'disabled'}>Revoke</button>`, { descId: 'consent-state' }),
   ])}
   ${IS_DESKTOP_APP ? sec('This computer', [toggle('set-local-verify', 'Cpu', 'node', 'Verify on this device', 'Checking whether this build includes the verifier…', localVerifyOn(), { disabled: true, descId: 'lv-note' })]) : ''}
   ${sec('Check the connection', [
     row('Pulse', 'sync', 'Connection test', 'Tests this site\'s read-only backend and the public explorer. Your address is not sent.', '<button class="mini" id="diagnose-api">Run test</button>'),
   ])}<div id="diagnostic-output" role="status" aria-live="polite" class="muted st-out">Not tested yet.</div>`;
}
function appearance(ctx) {
  const t = getTheme();
  return `${sec('Look', THEMES.map(k => `<button type="button" class="st-row st-look" role="radio" aria-checked="${k === t}" data-look="${k}">${ic(LOOKS[k][0], '')}<span class="st-txt"><b>${esc(THEME_LABELS[k])}</b><small>${esc(LOOKS[k][1])}</small></span><span class="st-check" aria-hidden="true">✓</span></button>`))}
   ${sec('Privacy on screen', [toggle('mask-toggle', 'EyeOff', 'privacy', 'Hide balances and address', 'Hide your address from onlookers', Boolean(ctx.state.mask))])}`;
}
export function capabilityTable() {
  return `<table class="cap-table"><thead><tr><th>Feature</th><th>Status</th></tr></thead><tbody>${Object.entries(CAPABILITIES).filter(([k]) => !['swapExecute', 'crossChainSwap', 'nftTrade'].includes(k)).map(([k, c]) => `<tr><td>${esc(LABELS[k] || k)}<small>${esc(c.reason)}</small></td><td><span class="cap-${c.enabled ? 'on' : 'off'}">${c.enabled ? 'Available' : 'Not on the website yet'}</span></td></tr>`).join('')}</tbody></table>`;
}
function about() {
  return `${sec('This build', [row('Info', 'support', 'Version', VERSION + ' · locked features stay locked until their release gate passes.')])}
   ${sec('Help and storage', [
     link('mailto:support@koajent.com', 'Mail', 'support', 'Contact support', 'Questions, problems or something to report. Never send your master key, password or PIN, including to support.'),
     link('/privacy', 'Shield', 'privacy', 'Privacy policy', 'What this site stores and sends', ' target="_blank" rel="noopener"'),
     row('Trash', '', 'Your wallet lives in this browser', 'Clearing this site\'s data in your browser settings also erases your encrypted wallet vault on this device. Before you do, download an encrypted backup (Wallet → Download encrypted backup) or make sure you have your master keys written down.', '', { danger: true }),
   ])}
   ${IS_DESKTOP_APP ? `<h2 class="st-sec">This app</h2><div class="panel st-uninstall"><p class="muted">Removes the Desktop Wallet from this computer. Your computer asks you to confirm. Your encrypted wallet data is kept unless you tick the box below; back up your master key first.</p>
     <label class="gc-ack"><input type="checkbox" id="st-un-data"/> Also delete my encrypted wallet data from this computer</label>
     <button class="btn danger-btn" id="st-uninstall" type="button">Uninstall Parano1d World Wallet</button><p class="muted small" id="st-un-out" role="status"></p></div>` : ''}
   <h2 class="st-sec">What this build can do</h2><div class="panel st-caps">${capabilityTable()}</div>`;
}
const BODY = { Wallet: wallet, Chat: chat, NFTs: nfts, Network: network, Appearance: appearance, About: about };

let themeHooked = false, syncRef = () => {};
function wireUnlock() {
  const um = () => document.querySelectorAll('[data-unlock]').forEach(b => { const on = b.dataset.unlock === V.unlockMethod(); b.setAttribute('aria-checked', String(on)); b.classList.toggle('primary', on); });
  document.querySelectorAll('[data-unlock]').forEach(b => b.onclick = async () => {
    const note = el('unlock-note');
    try {
      if (b.dataset.unlock === 'passkey' && !V.hasPasskey()) { if (!V.state().unlocked) throw new Error('Unlock your wallet first, then choose Passkey.'); await V.registerPasskey(); }
      else await V.setUnlockMethod(b.dataset.unlock);
      if (note) note.textContent = V.unlockMethod() === 'passkey' ? 'Passkey: a locked wallet reopens with Face ID, Touch ID or Windows Hello for up to 12 hours; after that the password is needed.' : V.unlockMethod() === 'pin' ? 'PIN: a locked wallet reopens with your PIN for up to 12 hours; after that, or after 5 wrong PINs, the password is needed.' : 'Password, the default.';
    } catch (x) { if (note) note.textContent = x.name === 'NotAllowedError' ? 'Passkey setup was cancelled.' : x.message; }
    um();
  }); um();
  V.passkeySupported().then(ok => { const b = document.querySelector('[data-unlock=passkey]'); if (b && !ok) { b.disabled = true; b.title = 'No built-in passkey on this device or browser'; } });
}
const flip = (id, fn) => { const b = el(id); if (b) b.onclick = () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on)); fn(on, b); }; };
async function diagnose() {
  const out = el('diagnostic-output'), btn = el('diagnose-api'); btn.disabled = true; out.textContent = 'Checking…';
  const lines = [];
  for (const [label, path] of [['Site backend', '/api/health'], ['Explorer index', '/api/network'], ['Explorer health', '/api/upstream-health']]) {
    try { const r = await fetch(path, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); const d = await r.json(); if (!r.ok || !d.ok) throw new Error(d.error || 'HTTP ' + r.status); lines.push(`<li><b>${label}</b>: responding</li>`); }
    catch (e) { lines.push(`<li><b>${label}</b>: unavailable (${esc(String(e.message || e).slice(0, 90))})</li>`); }
  }
  if (document.contains(out)) { setHTML(out, `<ul>${lines.join('')}</ul>`); btn.disabled = false; }
}
async function fillWalletCard() {
  const name = el('st-wname'); if (!name) return;
  let ws = []; try { ws = await V.wallets(); } catch {}
  const w = ws[0], watch = readAddress(), st = el('st-wstatus'); if (!el('st-wname')) return;
  if (w && el('st-wav')) setHTML(el('st-wav'), `<span class="st-avatar st-avatar-pic">${myAvatarHTML(w.addresses[0].address, 44, localStorage.getItem('p1w_dm_name_v1') || w.nickname || '')}</span>`);
  if (w) { name.textContent = w.nickname || 'Main wallet'; el('st-waddr').textContent = maskAddr(w.addresses[0].address); const u = V.state().unlocked; st.textContent = u ? 'Unlocked on this device' : 'Locked'; st.dataset.state = u ? 'on' : 'off'; }
  else if (watch) { name.textContent = 'Tracked address'; el('st-waddr').textContent = maskAddr(watch); st.textContent = 'Watch-only'; st.dataset.state = 'watch'; }
  else { name.textContent = 'No wallet yet'; el('st-waddr').textContent = 'Create or restore a wallet'; st.textContent = ''; }
}

export default {
  title: 'Settings',
  render: ctx => {
    const sub = SUB[ctx.params?.[0]];
    if (sub) return `<div class="st-page"><a class="st-back" href="#Settings/${sub.parent}">‹ ${sub.parent === 'Chat' ? 'Chat' : 'Your avatar'}</a>${header(sub.key, sub.wi, sub.title, sub.line)}${ctx.params[0] === 'Avatar' ? avatarPage() : editorPage()}</div>`;
    const p = PAGES[ctx.params?.[0]];
    if (!p) return home(ctx).replace('<div class="st-page">', '<div class="st-page"><div class="page-heading st-title"><div class="eyebrow">PREFERENCES / LOCAL</div><h1>Settings.</h1></div>');
    return `<div class="st-page">${back}${header(p.key, p.wi, p.title, p.line)}${BODY[ctx.params[0]](ctx)}</div>`;
  },
  attach(ctx) {
    const page = PAGES[ctx.params?.[0]] ? ctx.params[0] : null;
    flip('st-paranoid', on => { setParanoid(on); if (on && !ctx.state.mask) ctx.setMask(true); const d = el('st-paranoid-d'); if (d) d.textContent = paraDesc(on); });
    const sync = () => { const b = el('st-paranoid'); if (b) { const on = isParanoid(); b.setAttribute('aria-checked', String(on)); const d = el('st-paranoid-d'); if (d) d.textContent = paraDesc(on); }
      document.querySelectorAll('.st-look').forEach(x => x.setAttribute('aria-checked', String(x.dataset.look === getTheme()))); };
    if (!themeHooked) { themeHooked = true; document.addEventListener('p1w-theme', () => syncRef()); } syncRef = sync;
    if (ctx.params?.[0] === 'Avatar') return void attachAvatarPage();
    if (ctx.params?.[0] === 'AvatarEdit') return void attachEditor();
    if (!page) { fillWalletCard(); return; }
    if (page === 'Wallet') {
      wireUnlock();
      el('change-pin').onclick = () => import('./vault-ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e').then(m => m.changePinFlow());
      if (el('st-lock')) el('st-lock').onclick = () => { V.lock(); ctx.rerender(); };
      el('edit-settings').onclick = () => editAddress(ctx);
      if (el('remove-address')) el('remove-address').onclick = () => { ctx.setAddress(''); ctx.rerender(); };
    }
    if (page === 'Chat') flip('set-chat-online', on => setOnlineDelivery(on));
    if (page === 'About' && el('st-uninstall')) el('st-uninstall').onclick = async () => {
      const out = el('st-un-out'); out.textContent = 'Waiting for your confirmation…';
      try { const j = await (await fetch('/local/uninstall', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ removeData: el('st-un-data').checked }) })).json();
        out.textContent = j.ok ? 'Uninstalling. The app closes now.' : j.cancelled ? 'Cancelled. Nothing was removed.' : (j.error || 'The uninstaller could not start.'); }
      catch { out.textContent = 'The uninstaller could not start.'; } };
    if (page === 'NFTs') flip('set-artwork', on => setArtwork(on));
    if (page === 'Appearance') {
      document.querySelectorAll('.st-look').forEach(b => b.onclick = () => { setTheme(b.dataset.look); sync(); });
      flip('mask-toggle', on => { ctx.setMask(on); ctx.rerender(); });
    }
    if (page === 'Network') {
      el('clear-explorer-consent').onclick = () => { revokeConsent(); el('consent-state').textContent = 'Revoked. Lookups will ask again.'; el('clear-explorer-consent').disabled = true; };
      el('diagnose-api').onclick = diagnose;
      if (el('set-local-verify')) verifierStatus().then(st => { const n = el('lv-note'), t = el('set-local-verify'); if (!n || !t) return;
        t.disabled = !st.available; n.textContent = st.available ? `Runs the Parano1d node program on this computer: it talks to mainnet peers and checks the chain, receipts and balances itself. The first sync downloads about 85 MB and takes a few minutes.${st.accepted ? ` Verified up to block ${Number(st.accepted.height).toLocaleString()}.` : ''}` : 'Not included in this build yet. Receipts and balances are checked by our node and labelled that way.';
        flip('set-local-verify', on => setLocalVerify(on)); });
    }
  },
};
