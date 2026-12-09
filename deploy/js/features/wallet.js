import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { heading, panel, ext, esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { editAddress, maskAddr } from './shared.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { listAccounts, addAccount, removeAccount, shortAddr, MAX_ACCOUNTS, renameAccount, moveAccount } from '../core/accounts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as V from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { walletFlow, addWalletChooser, restoreFileFlow, revealFlow, removeFlow, unlockForm, bindUnlock, pendingBackups, registerAccount } from './vault-ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { showReceive } from './receive.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { dashMarkup, attachDash } from './wallet-dash.js?v=20261122b-v252-cacc9602f-0338806c3f';

const ROLE = { main: 'Main', game: 'Game wallet', mining: 'Mining wallet', other: 'Wallet' };
const GROUP = { main: 'Main', game: 'Gaming', mining: 'Mining', other: 'Other' };
export const groupOfWallet = w => w.category || GROUP[w.role] || 'Other';
function grouped(ws, unlocked) {
  const order = ['Main', 'Gaming', 'Mining'], names = [...new Set(ws.map(groupOfWallet))];
  names.sort((a, b) => { const r = x => x === 'Other' ? 99 : order.includes(x) ? order.indexOf(x) : 10; return (r(a) - r(b)) || a.localeCompare(b); });
  return names.map(g => `<section class="vx-group" aria-label="${esc(g)} wallets"><h4 class="vx-group-h">${esc(g)} <span>${ws.filter(w => groupOfWallet(w) === g).length}</span></h4><div class="vx-grid">${ws.filter(w => groupOfWallet(w) === g).map(w => card(w, unlocked)).join('')}</div></section>`).join('');
}

function walletsPanel() {
  const list = listAccounts(), hasGame = list.some(a => a.role === 'game');
  return panel(`<div class="card-label">WATCH-ONLY ADDRESSES</div><h3>Addresses you follow</h3>
  <p class="muted">Public addresses only: balances and activity, no spending. Wallets you create or restore above appear here automatically.</p>
  ${list.length ? `<ul class="wl-list">${list.map(a => `<li><div><b>${esc(a.nickname)}</b><span class="mono">${esc(shortAddr(a.address))}</span></div><span class="gl-badge ${a.role}">${ROLE[a.role]}</span><button class="mini" data-rename-acct="${esc(a.address)}" aria-label="Rename ${esc(a.nickname)}">Rename</button>${a.role === 'main' ? '' : `<button class="mini" data-move-acct="${esc(a.id)}" data-dir="-1" aria-label="Move ${esc(a.nickname)} up">↑</button><button class="mini" data-move-acct="${esc(a.id)}" data-dir="1" aria-label="Move ${esc(a.nickname)} down">↓</button><button class="mini danger" data-remove-acct="${esc(a.id)}" aria-label="Remove ${esc(a.nickname)}">Remove</button>`}</li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}
  ${list.length < MAX_ACCOUNTS ? `<form id="wl-add" class="gl-add wl-add" novalidate><div class="wl-row"><div><label class="input-label" for="wl-nick">NICKNAME</label><input id="wl-nick" maxlength="24" value="${hasGame ? '' : 'Game wallet'}" autocomplete="off"/></div><div><label class="input-label" for="wl-role">TYPE</label><select id="wl-role">${hasGame ? '' : '<option value="game">Game wallet</option>'}<option value="other">Other wallet</option></select></div></div>
   <label class="input-label" for="wl-addr">PUBLIC ADDRESS</label><textarea id="wl-addr" rows="2" placeholder="o1…" spellcheck="false" autocomplete="off"></textarea><p class="error" id="wl-error" role="alert"></p><button class="btn subtle" type="submit">Add address</button></form>` : ''}`, 'setup-explain wallets-panel');
}

const card = (w, unlocked) => `<article class="vx-card ${w.role}">
  <div class="vx-card-top"><div><b>${esc(w.nickname)}</b><span class="gl-badge ${w.role}">${ROLE[w.role]}</span></div><span class="vx-lockstate">${unlocked ? 'Unlocked' : 'Locked'}</span></div>
  <div class="mono vx-addr">${esc(w.addresses[0].address)}</div>
  <div class="vx-keyid small"><span>KEY ID</span><b>${esc(w.keyId)}</b></div>
  ${pendingBackups().includes(w.id) ? `<p class="vx-warn" role="alert">Master key backup not confirmed. View it now and write it down.</p>` : ''}
  <div class="vx-actions"><button class="mini" data-rename="${esc(w.id)}" data-nick="${esc(w.nickname)}">Rename</button><button class="mini" data-category="${esc(w.id)}">Category</button><button class="mini" data-move="${esc(w.id)}" data-dir="-1" aria-label="Move ${esc(w.nickname)} up">↑</button><button class="mini" data-move="${esc(w.id)}" data-dir="1" aria-label="Move ${esc(w.nickname)} down">↓</button><button class="mini" data-receive="${esc(w.id)}">Receive</button><button class="mini danger" data-remove-wallet="${esc(w.id)}">Remove</button>${unlocked ? `<button class="mini" data-reveal="${esc(w.id)}">View backup key</button>` : ''}<button class="mini" data-copy-addr="${esc(w.addresses[0].address)}">Copy address</button></div></article>`;

function categoryFlow(ws, w, refresh) {
  const custom = [...new Set(ws.map(x => x.category).filter(Boolean))];
  modal(`<div class="eyebrow">${w ? 'WALLET CATEGORY' : 'NEW CATEGORY'}</div><h2>${w ? esc(w.nickname) : 'Add a wallet in a new category'}</h2>
   <p class="muted">${w ? 'Group this wallet to keep things organised. It changes only the label on this device.' : 'Name a category (for example Savings, Trading or Family), then create or import a wallet in it.'}</p>
   ${w ? `<div class="side-list">${[['', `Default (${GROUP[w.role]})`], ...custom.map(c => [c, c])].map(([v, l]) => `<button type="button" class="side-row${(w.category || '') === v ? ' selected' : ''}" data-cat="${esc(v)}"><b>${esc(l)}</b></button>`).join('')}</div>` : ''}
   <label class="input-label" for="vx-cat-name">${w ? 'OR A NEW CATEGORY' : 'CATEGORY NAME'}</label><input id="vx-cat-name" maxlength="24" autocomplete="off" placeholder="e.g. Savings"/>
   <p class="error" id="vx-cat-error" role="alert"></p>
   <div class="gl-actions">${w ? '<button class="btn primary" id="vx-cat-save">Move to new category</button>' : '<button class="btn primary" id="vx-cat-create">Create wallet</button><button class="btn subtle" id="vx-cat-import">Import wallet</button>'}</div>`, { label: 'Wallet category' });
  const err = m => { el('vx-cat-error').textContent = m; };
  const name = () => { const n = el('vx-cat-name').value.trim(); if (!n) { err('Enter a category name.'); return null; } if (!/^[A-Za-z0-9 ._'-]{1,24}$/.test(n)) { err('Category: 1–24 letters, numbers, spaces, . _ \' -'); return null; } return n; };
  const apply = async (id, c) => { try { await V.setWalletCategory(id, c); closeModal(); refresh(); } catch (x) { err(x.message); } };
  document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => apply(w.id, b.dataset.cat));
  if (w) el('vx-cat-save').onclick = () => { const n = name(); if (n) apply(w.id, n); };
  else for (const [id, kind] of [['vx-cat-create', 'add'], ['vx-cat-import', 'add-restore']]) el(id).onclick = () => { const n = name(); if (!n) return;
    walletFlow(kind, async nw => { try { const id2 = nw?.id || (await V.wallets()).at(-1)?.id; if (id2) await V.setWalletCategory(id2, n); } catch {} refresh(); }); };
}
async function vaultSection(ctx) {
  const ws = await V.wallets(), st = V.state();
  if (!ws.length) return panel(`<div class="card-label">YOUR WALLET · ENCRYPTED ON THIS DEVICE</div><h3>Your world. Your wallet.</h3>
    <p class="muted">One master key in the official NOID format (64 characters), encrypted with your device password. Addresses are derived exactly like the official Parano1d wallets, so your backup works in all of them.</p>
    <div class="vx-start"><button class="btn primary" id="vx-create">Create a new wallet</button><button class="btn subtle" id="vx-restore">Import an existing wallet</button><label class="btn subtle vx-file">Restore backup file<input type="file" id="vx-file" accept="application/json,.json" hidden/></label></div>
    <p class="error" id="vx-file-error" role="alert"></p>`, 'vx-panel');
  if (!st.unlocked) return panel(`<div class="card-label">YOUR WALLETS · LOCKED</div><h3>Welcome back</h3>
    <p class="muted">Enter your device password to play, connect the game, approve payments or view a backup key. Balances and addresses stay visible while locked.</p>
    ${grouped(ws, false)}${unlockForm('vx-unlock')}`, 'vx-panel locked');
    return panel(`<div class="card-label">YOUR WALLETS · UNLOCKED</div><h3>Your wallets</h3><p class="muted">${ws.length} wallet${ws.length === 1 ? '' : 's'} on this device. Add Gaming, Mining or other wallets with <b>Add wallet</b>.</p>
    ${grouped(ws, true)}
    <div class="vx-start"><button class="btn primary" id="vx-add-wallet">+ Add wallet</button><button class="btn subtle" id="vx-add-category">+ Wallet in a new category</button><button class="btn subtle" id="vx-export">Download encrypted backup</button><button class="btn subtle" id="vx-lock">Lock now</button></div>
    <p class="help">The encrypted backup file needs your device password. Keep your master keys too: they work even if this file is lost.</p><p class="muted" id="vx-status" role="status"></p>`, 'vx-panel');
}

export default {
  title: 'Wallet',
  render(ctx) {
    return `${heading('YOUR WALLET', 'One wallet. Your control.', 'Your keys are created and encrypted on this device. Parano1d World never receives them.')}
  ${dashMarkup('wd')}
  <div id="vx-root"><section class="panel vx-panel"><p class="muted">Loading your wallet…</p></section></div>
  <div class="onboard-grid compact"><a class="onboard-card" href="https://web.parano1d.org/" target="_blank" rel="noopener noreferrer"><div class="onboard-number">OFFICIAL <span aria-hidden="true">↗</span></div><h2>Official web wallet</h2><p>The same master key also works in the official Parano1d wallet for sending and contracts.</p><small>External site · web.parano1d.org</small></a>
${location.protocol === 'p1w:' ? '' : `   <a class="onboard-card" href="/desktop-wallet"><div class="onboard-number">DESKTOP WALLET <span aria-hidden="true">→</span></div><h2>Desktop Wallet</h2><p>The full wallet as an app for Windows, Mac and Linux. Keys stay encrypted on your computer.</p><small>Download · Windows · macOS · Linux</small></a>
   <button class="onboard-card" id="vx-extension"><div class="onboard-number">CHROME EXTENSION <span aria-hidden="true">→</span></div><h2>Wallet in your toolbar</h2><p>Balances, tokens and receive QR codes in a small popup or expanded view. Public addresses only.</p><small>Download · install · link</small></button>`}
   <button class="onboard-card" id="connect-public-address"><div class="onboard-number">WATCH ONLY <span aria-hidden="true">→</span></div><h2>${ctx.state.address ? 'Change tracked address' : 'Track a public address'}</h2><p>${ctx.state.address ? 'Tracking ' + esc(maskAddr(ctx.state.address)) + '.' : 'Follow any public o1… address. No keys involved.'}</p><small>Stored in this browser</small></button></div>
  <div id="wallets">${walletsPanel()}</div>`;
  },
  attach(ctx) {
    attachDash(ctx, 'wd');
    el('connect-public-address').onclick = () => editAddress(ctx);
    if (el('vx-extension')) el('vx-extension').onclick = async () => {
      let hash = ''; try { const m = await (await fetch('/downloads/manifest.json', { redirect: 'error', cache: 'no-store' })).json(); hash = m.files['parano1d-world-extension.zip']?.sha256 || ''; } catch {}
      modal(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Chrome extension</div><h2>Install the extension</h2>
        <ol class="gl-steps"><li><a class="btn primary aslink" href="/downloads/parano1d-world-extension.zip" download>Download extension (.zip)</a></li><li>Unzip it. In Chrome open <b class="mono">chrome://extensions</b> and turn on <b>Developer mode</b>.</li><li>Click <b>Load unpacked</b> and choose the unzipped folder. Pin <b>Parano1d World</b> from the puzzle menu.</li><li>Click <b>Link wallet</b> in the extension, then confirm here with your PIN.</li></ol>
        ${hash ? `<p class="help">SHA-256 <span class="mono">${esc(hash)}</span></p>` : ''}<p class="muted">The extension never holds keys. Payments are always confirmed here with your PIN.</p>
        <div class="gl-actions"><a class="btn subtle aslink" href="#ExtensionLink">Link extension now</a></div>`, { label: 'Install the Chrome extension' });
    };
    const bindWatch = () => {
      el('wallets').querySelectorAll('[data-move-acct]').forEach(b => b.onclick = () => { moveAccount(b.dataset.moveAcct, Number(b.dataset.dir)); setHTML(el('wallets'), walletsPanel()); bindWatch(); });
      el('wallets').querySelectorAll('[data-rename-acct]').forEach(b => b.onclick = () => { const a = listAccounts().find(x => x.address === b.dataset.renameAcct); if (!a) return;
        modal(`<div class="eyebrow">WALLET</div><h2>Rename</h2><form id="wl-ren" novalidate><label class="input-label" for="wl-ren-nick">NICKNAME</label><input id="wl-ren-nick" maxlength="24" value="${esc(a.nickname)}" autocomplete="off"/><p class="error" id="wl-ren-error" role="alert"></p><button class="btn primary" type="submit">Save</button></form>`, { label: 'Rename wallet' });
        el('wl-ren').onsubmit = e => { e.preventDefault(); if (!renameAccount(a.address, el('wl-ren-nick').value)) { el('wl-ren-error').textContent = 'Nickname: 1–24 letters, numbers, spaces, . _ \' -'; return; } closeModal(); setHTML(el('wallets'), walletsPanel()); bindWatch(); }; });
      el('wallets').querySelectorAll('[data-remove-acct]').forEach(b => b.onclick = () => { removeAccount(b.dataset.removeAcct); setHTML(el('wallets'), walletsPanel()); bindWatch(); });
      const f = el('wl-add'); if (!f) return;
      f.onsubmit = e => { e.preventDefault(); const r = addAccount({ nickname: el('wl-nick').value, address: el('wl-addr').value, role: el('wl-role').value });
        if (!r.ok) { if (r.secret) el('wl-addr').value = ''; el('wl-error').textContent = r.error; return; }
        setHTML(el('wallets'), walletsPanel()); bindWatch(); };
    };
    bindWatch();
    const refresh = async () => {
      if (ctx.current() !== 'Wallet' || !el('vx-root')) return;
      const html = await vaultSection(ctx);
      if (ctx.current() !== 'Wallet' || !el('vx-root') || !el('wallets')) return;
      setHTML(el('vx-root'), html);
      ctx.state.address = (await import('./shared.js?v=20261122b-v252-cacc9602f-0338806c3f')).readAddress();
      if (ctx.current() !== 'Wallet' || !el('vx-root') || !el('wallets')) return;
      setHTML(el('wallets'), walletsPanel()); bindWatch();
      const on = (id, fn) => { const n = el(id); if (n) n.onclick = fn; };
      on('vx-create', () => walletFlow('create', refresh)); on('vx-restore', () => walletFlow('restore', refresh));
      on('vx-add-wallet', () => addWalletChooser(refresh));
      on('vx-lock', () => { V.lock(); refresh(); });
      on('vx-export', async () => { let file; try { file = await V.exportFile(); } catch (e) { el('vx-status').textContent = e.message; return; } const blob = new Blob([file], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `parano1d-world-wallet-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); el('vx-status').textContent = 'Encrypted backup downloaded. Store it somewhere other than this device.'; });
      const file = el('vx-file');
      if (file) file.onchange = () => { const f = file.files[0]; file.value = ''; if (f) restoreFileFlow(f, refresh); };
      bindUnlock('vx-unlock', refresh);
      const ws = await V.wallets(); if (!el('vx-root')) return;
      el('vx-root').querySelectorAll('[data-reveal]').forEach(b => b.onclick = () => revealFlow(ws.find(w => w.id === b.dataset.reveal)));
      on('vx-add-category', () => categoryFlow(ws, null, refresh));
      el('vx-root').querySelectorAll('[data-category]').forEach(b => b.onclick = () => categoryFlow(ws, ws.find(w => w.id === b.dataset.category), refresh));
      el('vx-root').querySelectorAll('[data-remove-wallet]').forEach(b => b.onclick = () => removeFlow(ws.find(w => w.id === b.dataset.removeWallet), ws.length, refresh));
      el('vx-root').querySelectorAll('[data-receive]').forEach(b => b.onclick = () => showReceive(ws.find(w => w.id === b.dataset.receive).addresses[0].address));
      el('vx-root').querySelectorAll('[data-rename]').forEach(b => b.onclick = () => {
        const w = ws.find(x => x.id === b.dataset.rename); if (!w) return;
        modal(`<div class="eyebrow">WALLET</div><h2>Rename wallet</h2><form id="vx-ren" novalidate><label class="input-label" for="vx-ren-nick">NICKNAME</label><input id="vx-ren-nick" maxlength="24" value="${esc(w.nickname)}" autocomplete="off"/><p class="error" id="vx-ren-error" role="alert"></p><button class="btn primary" type="submit">Save</button></form>`, { label: 'Rename wallet' });
        el('vx-ren').onsubmit = async e => { e.preventDefault(); const n = el('vx-ren-nick').value.trim();
          try { await V.renameWallet(w.id, n); renameAccount(w.addresses[0].address, n); closeModal(); refresh(); } catch (x) { el('vx-ren-error').textContent = x.message; } };
      });
      el('vx-root').querySelectorAll('[data-move]').forEach(b => b.onclick = async () => { await V.moveWallet(b.dataset.move, Number(b.dataset.dir)); refresh(); });
      el('vx-root').querySelectorAll('[data-copy-addr]').forEach(b => b.onclick = async () => { try { await copyText(b.dataset.copyAddr); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; } });
    };
    refresh();
    const off = V.onChange(() => { if (ctx.current() === 'Wallet') refresh(); else off(); });
  },
};
