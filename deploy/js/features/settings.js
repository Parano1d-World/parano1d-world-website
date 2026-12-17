import * as Sealed from '../core/sealed.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { privacy, isCustom, setLevel, setSwitch, resetSwitches, switchesHere, levelText } from '../core/privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { verifierStatus, localVerifyOn, setLocalVerify } from '../core/local-verifier.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { onlineDelivery, setOnlineDelivery, SETUP_NOTE } from '../core/chat-delivery.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { artworkOn, setArtwork } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { notifyOn, setNotify, notifyBlockedReason, NOTIFY_KINDS, kindOn, setKind } from '../core/notify.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { largePaySettings, setLargePay } from '../core/large-payment.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ARTWORK_NOTE } from './asset-views.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { LANGS, langChoice, setLang, t as tr } from '../core/i18n.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { navPrefs, saveNav, resetNav, navLabel, LOCKED } from '../core/nav-prefs.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isParanoid, setParanoid, getTheme, setTheme, THEMES, THEME_LABELS } from '../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { switchParanoid } from '../core/paranoid-profile.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, loadRaw } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { CAPABILITIES, LABELS } from '../core/capabilities.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { editAddress, readAddress, maskAddr } from './shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { hasConsent, revokeConsent } from './consent.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { VERSION } from '../core/version.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { avatarPage, attachAvatarPage, editorPage, attachEditor } from './avatar-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { myAvatarHTML } from '../core/avatar.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { connectionsBody, attachConnections } from './connections.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { moveBody, attachMove } from './move-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const ic = (key, wi = '', cls = '') => `<span class="st-ic${wi ? '' : ' st-socket'}${cls ? ' ' + cls : ''}" aria-hidden="true"${wi ? ` data-wi="${wi}"` : ''}>${svgIcon(key)}</span>`;
const sec = (title, rows) => `<h2 class="st-sec">${esc(title)}</h2><div class="panel st-list">${rows.join('')}</div>`;
const link = (href, key, wi, title, desc, extra = '') => `<a class="st-row st-link" href="${href}"${extra}>${ic(key, wi)}<span class="st-txt"><b>${esc(title)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</span><span class="st-chev" aria-hidden="true">›</span></a>`;
const toggle = (id, key, wi, title, desc, on, { disabled = false, descId = '' } = {}) => `<div class="st-row">${ic(key, wi)}<span class="st-txt"><b id="${id}-l">${esc(title)}</b><small${descId ? ` id="${descId}"` : ''}>${esc(desc)}</small></span><button type="button" class="st-switch" id="${id}" role="switch" aria-checked="${on}" aria-labelledby="${id}-l"${disabled ? ' disabled' : ''}><span></span></button></div>`;
const watchShort = a => (a.length > 24 ? `${a.slice(0, 10)}\u2026${a.slice(-8)}` : a);
const row = (key, wi, title, desc, control = '', { descId = '', danger = false } = {}) => `<div class="st-row${danger ? ' st-danger' : ''}">${ic(key, wi)}<span class="st-txt"><b>${esc(title)}</b>${desc || descId ? `<small${descId ? ` id="${descId}"` : ''}>${esc(desc)}</small>` : ''}</span>${control}</div>`;
const header = (key, wi, title, line) => `<header class="st-head">${ic(key, wi, 'st-head-ic')}<div><h1>${esc(title)}</h1><p>${esc(line)}</p></div></header>`;
const back = '<a class="st-back" href="#Settings">‹ Settings</a>';

const PAGES = {
  ...(true ? { Privacy: { key: 'Shield', wi: 'privacy', title: 'Privacy level', line: IS_DESKTOP_APP ? 'What our servers, peers and the picture server see.' : 'What our node and the picture server see.', desc: 'Private, Fast or Custom' } } : {}),
  Wallet: { key: 'Wallet', wi: 'dome', title: 'Wallet', line: 'Keep your wallet locked, backed up and organized.', desc: 'Lock, backup and your accounts' },
  Move: { key: 'Phone', wi: 'dome', title: 'Move or sync devices', line: 'Keep the same wallets, contacts, chats and settings on your devices. No server involved.', desc: 'Move to a new device, or sync the ones you use' },
  Connections: { key: 'Link', wi: 'network', title: 'Connections', line: 'Sites, linked wallets and mining computers connected here.', desc: 'See what\'s connected and disconnect' },
  Chat: { key: 'Chat', wi: 'comms', title: 'Chat', line: 'Private messages, signed by your wallet.', desc: 'Your contacts and how messages travel' },
  NFTs: { key: 'NFTs', wi: 'nfts', title: 'NFTs', line: 'Every picture is checked against the blockchain.', desc: 'Show or hide NFT pictures' },
  Network: { key: 'Network', wi: 'network', title: 'Network', line: 'How this device connects and checks the blockchain.', desc: 'Offline mode and checking the chain' },
  Appearance: { key: 'Palette', wi: '', title: 'Appearance', line: 'Tap a look to see it right away.', desc: 'Look, language and hiding balances' },
  Menu: { key: 'Grid', wi: '', title: 'Menu tabs', line: 'Put the menu in your order. Hide what you don\'t use.', desc: 'Order and show the menu' },
  About: { key: 'Info', wi: 'support', title: 'About', line: 'Version, privacy and help.', desc: 'Version, privacy and help' },
};
const SUB = {
  Avatar: { key: 'Contacts', wi: 'squad', title: 'Your avatar', line: 'Shown in your wallet and chat on this device.', parent: 'Chat' },
  AvatarEdit: { key: 'Palette', wi: '', title: 'Create your avatar', line: 'Pick a character, then make it yours.', parent: 'Avatar' },
};
const LOOKS = { system: ['Monitor', 'Follows your device\'s light or dark setting'], dark: ['Moon', 'Always dark'], light: ['Sun', 'Always light'], terminal: ['Cpu', 'Deep green, mono labels and flowing code on the lock screen'], cyber: ['Grid', 'Pixel headings and outlined panels'], world: ['Gamepad', 'Lime on black, like the game'] };
const paraDesc = on => on ? 'On: our own node only. The public room is paused.' : 'Most private. Our own node only.';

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
     row('Lock', 'privacy', 'Auto-lock', 'Locks the wallet by itself after this long without activity.', `<select id="set-autolock" aria-label="Auto-lock after">${V.AUTO_LOCK_CHOICES.map(n => `<option value="${n}"${n === V.autoLockMinutes() ? ' selected' : ''}>${n === 60 ? '1 hour' : n === 1 ? '1 minute' : n + ' minutes'}</option>`).join('')}</select>`),
     V.state().unlocked ? row('Lock', 'privacy', 'Lock now', 'Wipes the keys from this tab\'s memory.', '<button class="mini" id="st-lock">Lock</button>') : '',
   ])}
   ${sec('Key passphrase', [
     row('Key', 'privacy', 'Key passphrase', 'A second seal on your keys, typed at every unlock. Checking…', '<span class="st-ctl" id="kp-ctl"></span>', { descId: 'kp-note' }),
     toggle('set-kp-every', 'Shield', 'privacy', 'Ask before every approval', 'Off. When on, every payment, swap and link needs the key passphrase as well as the PIN.', false, { disabled: true, descId: 'kp-every-note' }),
   ])}
   ${sec('Large payments', [
     toggle('set-large-pay', 'Shield', 'privacy', 'Pause large payments', 'Off by default. Payments of this amount or more (fee included) wait 10 seconds, with Cancel, before signing.', largePaySettings().on),
     row('Lock', '', 'Pause from', 'Whole NOID. 0 never pauses.', `<input class="st-num" id="set-large-pay-noid" type="text" inputmode="numeric" maxlength="9" aria-label="Pause payments from this many NOID" value="${esc(largePaySettings().noid)}"/>`),
   ])}
   ${sec('Notifications', [
     toggle('set-notify', 'Bell', 'comms', 'Browser pop-ups', notifyBlockedReason() || 'Off by default. On: a pop-up when NOID arrives or a payment is confirmed while this tab is in the background. Your browser asks first. No address or key is ever shown.', notifyOn(), { disabled: Boolean(notifyBlockedReason()) && !notifyOn(), descId: 'set-notify-note' }),
     `<div class="st-row st-kinds" id="set-notify-kinds"${notifyOn() ? '' : ' hidden'}>${ic('Bell', 'comms')}<span class="st-txt"><b>Alert me about</b><span class="st-kindlist">${NOTIFY_KINDS.map(([k, t]) => `<label class="s2-check"><input type="checkbox" data-nkind="${k}"${kindOn(k) ? ' checked' : ''}/> ${esc(t)}</label>`).join('')}</span></span></div>`,
   ])}
   ${sec('Backup and accounts', [
     link('#Wallet', 'Download', 'dome', 'Your wallets and backups', 'Download an encrypted backup, view a master key, add or remove a wallet'),
     link('#Contacts', 'Contacts', 'squad', 'Contacts', 'Names for the addresses you pay'),
   ])}
   ${sec('Tracked public address', [
     row('Eye', '', 'Watched address', ctx.state.address ? watchShort(ctx.state.address) : 'None added. A public address to watch: balances and activity, no spending.',
       `<span class="st-ctl">${ctx.state.address ? '<button class="mini" id="copy-watched" aria-label="Copy the whole watched address">Copy</button>' : ''}<button class="mini" id="edit-settings">${ctx.state.address ? 'Edit' : 'Add'}</button>${ctx.state.address ? '<button class="mini danger" id="remove-address">Remove</button>' : ''}</span>`),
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
   ${IS_DESKTOP_APP ? sec('This computer', [toggle('set-local-verify', 'Cpu', 'node', 'Verify on this device', 'Checking whether this build includes the verifier…', localVerifyOn(), { disabled: true, descId: 'lv-note' }),
     toggle('set-full-node', 'Network', 'node', 'Run a full node on this computer', 'Checking…', false, { disabled: true, descId: 'fn-note' }),
     toggle('set-device-bound', 'Lock', 'privacy', 'Tie this wallet to this computer', 'Checking this computer\u2019s keystore…', false, { disabled: true, descId: 'db-note' })]) : ''}
   ${sec('Check the connection', [
     row('Pulse', 'sync', 'Connection test', 'Tests this site\'s read-only backend and the public explorer. Your address is not sent.', '<button class="mini" id="diagnose-api">Run test</button>'),
   ])}<div id="diagnostic-output" role="status" aria-live="polite" class="muted st-out">Not tested yet.</div>`;
}
function appearance(ctx) {
  const t = getTheme();
  return `<h2 class="st-sec">Look</h2><div class="panel st-list st-lookbox"><button type="button" class="st-row st-look-head" id="st-look-head" aria-expanded="false" aria-controls="st-looks">${ic(LOOKS[t][0], '')}<span class="st-txt"><b>Look</b><small id="st-look-now">${esc(THEME_LABELS[t])}</small></span><span class="st-chev st-look-chev" aria-hidden="true">›</span></button><div id="st-looks" role="radiogroup" aria-label="Look" hidden>${THEMES.map(k => `<button type="button" class="st-row st-look" role="radio" aria-checked="${k === t}" data-look="${k}">${ic(LOOKS[k][0], '')}<span class="st-txt"><b>${esc(THEME_LABELS[k])}</b><small>${esc(LOOKS[k][1])}</small></span><span class="st-check" aria-hidden="true">✓</span></button>`).join('')}</div></div>
   ${sec('Privacy on screen', [toggle('mask-toggle', 'EyeOff', 'privacy', 'Hide balances and address', 'Hide your address from onlookers', Boolean(ctx.state.mask))])}
   ${sec('Language', [`<div class="st-row">${ic('Ecosystem', '')}<span class="st-txt"><b id="set-lang-l">Language</b><small>Automatic follows this browser's language.</small></span><select id="set-lang" aria-labelledby="set-lang-l" translate="no">${LANGS.map(([k, n]) => `<option value="${k}"${k === langChoice() ? ' selected' : ''}>${k === 'auto' ? esc(tr('Automatic')) : esc(n)}</option>`).join('')}</select></div>`])}`;
}
export function capabilityTable() {
  return `<table class="cap-table"><thead><tr><th>Feature</th><th>Status</th></tr></thead><tbody>${Object.entries(CAPABILITIES).filter(([k]) => !['swapExecute', 'crossChainSwap', 'nftTrade'].includes(k)).map(([k, c]) => `<tr><td>${esc(LABELS[k] || k)}<small>${esc(c.reason)}</small></td><td><span class="cap-${c.enabled ? 'on' : 'off'}">${c.enabled ? 'Available' : 'Not on the website yet'}</span></td></tr>`).join('')}</tbody></table>`;
}
function about() {
  return `${sec('This build', [row('Info', 'support', 'Version', VERSION + ' · locked features stay locked until their release gate passes.'),
     ...(IS_DESKTOP_APP ? [] : [row('Shield', 'privacy', 'Code fingerprint', 'The SHA-256 of this page, which locks every script and stylesheet. Check it against the copy on GitHub (GitHub sees your IP address when you check).', '<button class="mini" id="st-fp">Check against GitHub</button>', { descId: 'st-fp-note' })])])}
   ${sec('Help and storage', [
     link('mailto:support@koajent.com', 'Mail', 'support', 'Contact support', 'Questions, problems or something to report. Never send your master key, password or PIN, including to support.'),
     link('/privacy', 'Shield', 'privacy', 'Privacy policy', 'What this site stores and sends', ' target="_blank" rel="noopener"'),
     row('Trash', '', 'Your wallet lives in this browser', 'Clearing this site\'s data in your browser settings also erases your encrypted wallet vault on this device. Before you do, or before Delete data, download an encrypted backup (Wallet → Download encrypted backup) or make sure your master keys are written down.'),
     row('Trash', '', 'Delete data', 'Delete everything this site stores in this browser, and optionally ask to hide your public #parano1d posts.', '<button class="mini danger" type="button" id="st-del">Delete…</button>', { danger: true }),
     link('/delete-data', 'Info', 'support', 'How deleting your data works', 'On every device, and what stays on the blockchain', ' target="_blank" rel="noopener"'),
   ])}
   ${IS_DESKTOP_APP ? `<h2 class="st-sec">This app</h2><div class="panel st-uninstall"><p class="muted">Removes the Desktop Wallet from this computer. Your computer asks you to confirm. Your encrypted wallet data is kept unless you tick the box below; back up your master key first.</p>
     <label class="gc-ack"><input type="checkbox" id="st-un-data"/> Also delete my encrypted wallet data from this computer</label>
     <button class="btn danger-btn" id="st-uninstall" type="button">Uninstall Parano1d World Wallet</button><p class="muted small" id="st-un-out" role="status"></p></div>` : ''}
   <h2 class="st-sec">What this build can do</h2><div class="panel st-caps">${capabilityTable()}</div>`;
}
function menuTabs() {
  return `<h2 class="st-sec">Menu</h2><div class="panel st-list st-tabs" id="st-tabs">${tabRows()}</div>
   <p class="muted small st-tabs-note">Drag a tab by its handle to move it. Settings and Security always stay in the menu. Saved on this device only.</p>
   <button type="button" class="btn st-tabs-reset" id="st-tabs-reset">Reset to the standard menu</button>`;
}
function tabRows() {
  return navPrefs().map(e => { const locked = LOCKED.includes(e.id), name = navLabel(e);
    return `<div class="st-row st-tab${e.shown ? '' : ' st-tab-off'}" data-tab="${esc(e.id)}"><button type="button" class="st-grip" aria-label="Move ${esc(name)}. Drag, or use the up and down arrow keys."><span aria-hidden="true">⋮⋮</span></button><span class="st-txt"><b>${esc(name)}</b></span>
     ${locked ? '<span class="st-tab-lock muted small">Always shown</span>' : `<button type="button" class="st-switch" role="switch" aria-checked="${e.shown}" aria-label="Show ${esc(name)}" data-show="${esc(e.id)}"><span></span></button>`}</div>`; }).join('');
}
function wireTabs() {
  const box = el('st-tabs'); if (!box) return;
  const ids = () => [...box.querySelectorAll('[data-tab]')].map(r => r.dataset.tab);
  const redraw = focusId => { setHTML(box, tabRows()); wireTabs(); if (focusId) box.querySelector(`[data-tab="${CSS.escape(focusId)}"] .st-grip`)?.focus(); };
  const commit = (order, focusId) => { const cur = navPrefs(); saveNav(order.map(id => cur.find(e => e.id === id))); redraw(focusId); };
  box.querySelectorAll('[data-tab]').forEach(r => {
    const id = r.dataset.tab, grip = r.querySelector('.st-grip');
    grip.onkeydown = ev => { const d = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if (!d) return; ev.preventDefault();
      const o = ids(), i = o.indexOf(id), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; commit(o, id); };
    grip.onpointerdown = ev => {
      if (ev.button !== 0) return; ev.preventDefault(); r.classList.add('st-tab-drag');
      const start = ids().join(','), pid = ev.pointerId;
      const move = mv => { if (mv.pointerId !== pid) return; mv.preventDefault();
        const rows = [...box.querySelectorAll('[data-tab]')].filter(x => x !== r);
        const after = rows.find(x => { const b = x.getBoundingClientRect(); return mv.clientY < b.top + b.height / 2; });
        if (after) { if (r.nextElementSibling !== after) box.insertBefore(r, after); } else if (box.lastElementChild !== r) box.appendChild(r); };
      const end = up => { if (up.pointerId !== pid) return; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
        r.classList.remove('st-tab-drag'); const o = ids(); if (o.join(',') !== start) commit(o); };
      window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    };
  });
  box.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { const list = navPrefs(), e = list.find(x => x.id === b.dataset.show); e.shown = !e.shown; saveNav(list); redraw(); });
  const rs = el('st-tabs-reset'); if (rs) rs.onclick = () => { resetNav(); redraw(); };
}
function privacyPage() {
  const v = privacy(), on = isParanoid();
  if (on) return sec('Parano1d mode is on', [row('Lock', 'privacy', 'Every switch is locked', 'Parano1d mode is the strictest level. Turn it off at the top of Settings to choose Private or Fast.')]);
  const card = k => `<button class="st-row st-level" id="pl-${k}" role="radio" aria-checked="${v.level === k}">${ic(k === 'private' ? 'Shield' : 'Pulse', 'privacy')}<span class="st-txt"><b>${esc(levelText()[k].title)}${v.level === k && isCustom(v) ? ' · Custom' : ''}</b><small>${esc(levelText()[k].line)}</small></span></button>`;
  return `<div class="panel st-list" role="radiogroup" aria-label="Privacy level">${card('private')}${card('fast')}</div>
   ${sec('Switches', switchesHere().map(([k, t, d]) => toggle('ps-' + k, k === 'externalMedia' ? 'Image' : k === 'livePrices' ? 'Info' : k === 'serverLookups' ? 'Eye' : 'Network', 'privacy', t, d, v.switches[k])))}
   <div class="panel st-list">${row('Settings', '', 'Reset to defaults', 'Puts only these four switches back to the level\'s preset. Keys, wallets, contacts and payments are never touched.', `<button class="mini" id="pl-reset" ${isCustom(v) ? '' : 'disabled'}>Reset</button>`)}</div>
   <p class="muted st-foot">A VPN hides your IP address from our nodes and from blockchain peers. It doesn't hide the addresses you look up in Fast.</p>`;
}
const BODY = { Move: moveBody, Connections: connectionsBody, Privacy: privacyPage, Wallet: wallet, Chat: chat, NFTs: nfts, Network: network, Appearance: appearance, Menu: menuTabs, About: about };

let themeHooked = false, syncRef = () => {};
function wireUnlock() {
  const um = () => document.querySelectorAll('[data-unlock]').forEach(b => { const on = b.dataset.unlock === V.unlockMethod(); b.setAttribute('aria-checked', String(on)); b.classList.toggle('primary', on); });
  if (el('set-autolock')) el('set-autolock').onchange = e => { try { V.setAutoLock(e.target.value); } catch {} };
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
    try { const r = await fetch(path, { redirect: 'error', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); const d = await r.json(); if (!r.ok || !d.ok) throw new Error(d.error || 'HTTP ' + r.status); lines.push(`<li><b>${label}</b>: responding</li>`); }
    catch (e) { lines.push(`<li><b>${label}</b>: unavailable (${esc(String(e.message || e).slice(0, 90))})</li>`); }
  }
  if (document.contains(out)) { setHTML(out, `<ul>${lines.join('')}</ul>`); btn.disabled = false; }
}
async function fillWalletCard() {
  const name = el('st-wname'); if (!name) return;
  let ws = []; try { ws = await V.wallets(); } catch {}
  const w = ws[0], watch = readAddress(), st = el('st-wstatus'); if (!el('st-wname')) return;
  if (w && el('st-wav')) setHTML(el('st-wav'), `<span class="st-avatar st-avatar-pic">${myAvatarHTML(w.addresses[0].address, 44, Sealed.get('p1w_dm_name_v1') || w.nickname || '')}</span>`);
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
    flip('st-paranoid', on => { try { switchParanoid(on); } catch (e) { modal(`<h2>Parano1d mode</h2><p>${esc(e.message)}</p>`, { label: 'Parano1d mode' }); return; } ctx.state.mask = loadRaw(KEYS.mask) === 'true'; ctx.rerender(); });
    const sync = () => { const b = el('st-paranoid'); if (b) { const on = isParanoid(); b.setAttribute('aria-checked', String(on)); const d = el('st-paranoid-d'); if (d) d.textContent = paraDesc(on); }
      document.querySelectorAll('.st-look').forEach(x => x.setAttribute('aria-checked', String(x.dataset.look === getTheme())));
      const now = el('st-look-now'); if (now) now.textContent = THEME_LABELS[getTheme()] || ''; };
    if (!themeHooked) { themeHooked = true; document.addEventListener('p1w-theme', () => syncRef()); } syncRef = sync;
    if (ctx.params?.[0] === 'Avatar') return void attachAvatarPage();
    if (ctx.params?.[0] === 'AvatarEdit') return void attachEditor();
    if (!page) { fillWalletCard(); return; }
    if (page === 'Connections') return void attachConnections();
    if (page === 'Move') return void attachMove();
    if (page === 'Privacy') {
      const redraw = () => ctx.rerender();
      el('pl-private')?.addEventListener('click', () => { setLevel('private'); redraw(); });
      el('pl-fast')?.addEventListener('click', () => {
        if (privacy().level === 'fast') return;
        modal(`<div class="eyebrow">PRIVACY LEVEL</div><h2>Switch to Fast?</h2><p>Our Parano1d World nodes will see <b>your IP address</b> and <b>the addresses you look up</b>. A VPN is recommended: it hides your IP from our nodes and from blockchain peers.</p><div class="row"><button class="btn subtle" id="pl-no">Stay Private</button><button class="btn primary" id="pl-yes">Use Fast</button></div>`, { label: 'Switch to Fast' });
        el('pl-no').onclick = () => closeModal(); el('pl-yes').onclick = () => { setLevel('fast'); closeModal(); redraw(); };
      });
      for (const [k] of switchesHere()) flip('ps-' + k, on => { setSwitch(k, on); redraw(); });
      el('pl-reset')?.addEventListener('click', () => { resetSwitches(); redraw(); });
      return;
    }
    if (page === 'Wallet') {
      wireUnlock();
      flip('set-large-pay', on => setLargePay({ on }));
      if (el('set-large-pay-noid')) el('set-large-pay-noid').onchange = e => { const v = e.target.value.trim(); if (/^\d{1,9}$/.test(v)) setLargePay({ noid: String(Number(v)) }); else e.target.value = largePaySettings().noid; };
      document.querySelectorAll('[data-nkind]').forEach(c => c.onchange = () => setKind(c.dataset.nkind, c.checked));
      flip('set-notify', async (on, b) => { const got = await setNotify(on); b.setAttribute('aria-checked', String(got)); const kb = el('set-notify-kinds'); if (kb) kb.hidden = !got; if (on && !got) el('set-notify-note').textContent = notifyBlockedReason() || 'Not turned on: the browser didn\u2019t allow notifications.'; });
      el('change-pin').onclick = () => import('./vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => m.changePinFlow());
      (async () => {
        const k = await V.keyPassphrase(), open = V.state().unlocked, n = el('kp-note'), c = el('kp-ctl'), t = el('set-kp-every'), tn = el('kp-every-note'); if (!n) return;
        n.textContent = k.on ? 'On · asked at every unlock. Your keys are sealed with it as well as your password (Argon2id, 64 MiB). It is never stored; forget it and only your master key restores the wallet.'
          : 'Off. When on, your keys get a second seal: the key passphrase is typed at every unlock (about 3 seconds while it opens). It is never stored.';
        n.classList.toggle('st-on', k.on); n.classList.toggle('st-off', !k.on);
        const btn = (id, label, cls = '') => `<button class="mini${cls}" id="${id}"${open || id === 'kp-forgot' ? '' : ' disabled'}>${label}</button>`;
        setHTML(c, k.on ? btn('kp-change', 'Change') + btn('kp-off', 'Turn off', ' danger') + btn('kp-forgot', 'Forgot it', ' subtle') : btn('kp-on', 'Turn on'));
        if (!open && !k.on) n.textContent += ' Unlock the wallet to turn it on.';
        t.setAttribute('aria-checked', String(k.every)); t.disabled = !k.on; tn.textContent = !k.on ? 'Off. Turn on the key passphrase first.' : k.every ? 'On: every payment, swap and link needs the key passphrase as well as the PIN.' : 'Off: the PIN approves; the key passphrase is asked at unlock.';
        tn.classList.toggle('st-on', k.every); tn.classList.toggle('st-off', !k.every);
        const go = kind => import('./vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c').then(m => m.keyPassphraseFlow(kind, () => ctx.rerender()));
        for (const [id, kind] of [['kp-on', 'on'], ['kp-change', 'change'], ['kp-off', 'off'], ['kp-forgot', 'forgot']]) if (el(id)) el(id).onclick = () => go(kind);
        t.onclick = () => { if (!t.disabled) go(k.every ? 'every-off' : 'every-on'); };
      })();
      if (el('st-lock')) el('st-lock').onclick = () => { V.lock(); ctx.rerender(); };
      el('edit-settings').onclick = () => editAddress(ctx);
      if (el('copy-watched')) el('copy-watched').onclick = async () => { const b = el('copy-watched'); try { await copyText(ctx.state.address); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; } setTimeout(() => { b.textContent = 'Copy'; }, 1600); };
      if (el('remove-address')) el('remove-address').onclick = () => { ctx.setAddress(''); ctx.rerender(); };
    }
    if (page === 'Chat') flip('set-chat-online', on => setOnlineDelivery(on));
    if (page === 'About' && el('st-fp')) el('st-fp').onclick = async () => {
      const n = el('st-fp-note'), b = el('st-fp'); b.disabled = true; n.textContent = 'Checking…';
      try { const { compareWithGithub, FINGERPRINT_TEXT } = await import('../core/code-fingerprint.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); const r = await compareWithGithub();
        n.textContent = `This page ${r.mine.slice(0, 12)}…${r.mine.slice(-8)}${r.github ? ` · GitHub ${r.github.slice(0, 12)}…${r.github.slice(-8)}` : ''}. ${FINGERPRINT_TEXT[r.state]}`;
        n.classList.toggle('st-on', r.state === 'match'); n.classList.toggle('st-off', r.state === 'differs'); }
      catch (e) { n.textContent = e.message; } finally { b.disabled = false; } };
    if (page === 'About' && el('st-del')) el('st-del').onclick = async () => {
      const [{ deleteDataFlow }, W, B] = await Promise.all([import('./vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), import('./wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c'), import('../core/payment-busy.js?v=20261122b-v252-c9951b958-05b0ba3e2c')]);
      deleteDataFlow({ pending: W.pendingList, busy: B.paymentBusy });
    };
    if (page === 'About' && el('st-uninstall')) el('st-uninstall').onclick = async () => {
      const out = el('st-un-out'); out.textContent = 'Waiting for your confirmation…';
      try { const j = await (await fetch('/local/uninstall', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ removeData: el('st-un-data').checked }) })).json();
        out.textContent = j.ok ? 'Uninstalling. The app closes now.' : j.cancelled ? 'Cancelled. Nothing was removed.' : (j.error || 'The uninstaller could not start.'); }
      catch { out.textContent = 'The uninstaller could not start.'; } };
    if (page === 'NFTs') flip('set-artwork', on => setArtwork(on));
    if (page === 'Appearance') {
      document.querySelectorAll('.st-look').forEach(b => b.onclick = () => { setTheme(b.dataset.look); sync(); });
      const lh = el('st-look-head'); if (lh) lh.onclick = () => { const open = lh.getAttribute('aria-expanded') !== 'true'; lh.setAttribute('aria-expanded', String(open)); el('st-looks').hidden = !open; };
      flip('mask-toggle', on => { ctx.setMask(on); ctx.rerender(); });
      el('set-lang').onchange = e => setLang(e.target.value);
    }
    if (page === 'Menu') wireTabs();
    if (page === 'Network') {
      el('clear-explorer-consent').onclick = () => { revokeConsent(); el('consent-state').textContent = 'Revoked. Lookups will ask again.'; el('clear-explorer-consent').disabled = true; };
      el('diagnose-api').onclick = diagnose;
      if (el('set-full-node')) (async () => {
        const t = el('set-full-node'), n = el('fn-note'), draw = j => { if (!el('set-full-node')) return; t.setAttribute('aria-checked', String(Boolean(j.on))); t.disabled = !(j.on || j.available);
          n.textContent = !j.available && !j.on ? 'Not available yet: this computer\u2019s verifier hasn\u2019t passed its self-test.' : j.on && !j.available ? 'On: starts by itself once this computer\u2019s verifier passes its self-test. Turn off to stop it.' : j.on ? `On: this computer keeps syncing from mainnet peers and checks headers and the State proof itself, every 3 minutes at most${Number.isSafeInteger(j.height) ? ` · verified to block ${j.height.toLocaleString('en-US')}` : ''}${j.last ? ` · last ${new Date(j.last).toLocaleTimeString()}` : ''}${j.error ? ` · last try: ${j.error}` : ''}. Uses some network and processor time.` : 'Off. When on, this computer keeps its own verified copy of the chain up to date in the background (uses some network and processor time), so your wallet is checked here first.';
          n.classList.toggle('st-on', Boolean(j.on)); };
        let j = { on: true, available: false }; try { j = await (await fetch('/local/verifier/fullnode', { cache: 'no-store' })).json(); } catch {} draw(j);
        t.onclick = async () => { t.disabled = true; try { j = await (await fetch('/local/verifier/fullnode', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on: !j.on }) })).json(); if (j.ok === false) n.textContent = j.error; else draw(j); } catch { n.textContent = 'Could not change this right now.'; t.disabled = false; } };
      })();
      if (el('set-device-bound')) (async () => { const t = el('set-device-bound'), n = el('db-note'); let st = { available: false };
        try { const r = await fetch('/local/keystore/status', { cache: 'no-store' }); if (r.ok) st = await r.json(); } catch {}
        const has = (await V.wallets()).length > 0, bound = await V.deviceBound(); if (!el('set-device-bound')) return;
        t.setAttribute('aria-checked', String(bound)); t.disabled = !(bound || (st.available && has && V.state().unlocked));
        n.textContent = bound ? 'On: a copy of the wallet file can\u2019t be opened on another computer. After a system reinstall or on a new computer, only your master key restores it.'
          : !st.available ? 'Not available: this computer has no keystore the wallet can use.' : !has ? 'Create or restore a wallet first.' : !V.state().unlocked ? 'Unlock the wallet to change this.'
          : 'Off. When on, a copy of the wallet file can\u2019t be opened on another computer, and only your master key restores the wallet after a system reinstall or on a new computer.';
        t.onclick = async () => { const { deviceBoundFlow } = await import('./vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); deviceBoundFlow(!bound, () => ctx.rerender()); }; })();
      if (el('set-local-verify')) verifierStatus().then(st => { const n = el('lv-note'), t = el('set-local-verify'); if (!n || !t) return;
        t.disabled = !st.available; t.setAttribute('aria-checked', String(localVerifyOn())); n.textContent = st.available ? `On by default. Runs the Parano1d node program on this computer (the same one the phones use): it talks to mainnet peers and checks the chain, receipts and balances itself. The first sync downloads about 85 MB and takes a few minutes.${st.accepted ? ` Verified up to block ${Number(st.accepted.height).toLocaleString()}.` : ''}` : st.selfTest === 'pending' ? 'Checking the verifier on this computer…' : st.offered && ['failed', 'missing'].includes(st.selfTest) ? 'The verifier on this computer did not pass its self-test, so nothing is labelled verified on this device. The app repairs it in the background, at most once an hour. Until then receipts and balances are checked by the Parano1d World node and labelled that way.' : 'Not included in this build yet. Receipts and balances are checked by our node and labelled that way.';
        flip('set-local-verify', on => setLocalVerify(on)); });
    }
  },
};
