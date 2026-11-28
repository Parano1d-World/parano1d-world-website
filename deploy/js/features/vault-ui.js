import { esc, el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { keyGrid, keyDisplay, pinEntry, pinChooser } from '../core/secret-entry.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { addAccount, listAccounts, setMainNickname, shortAddr } from '../core/accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { KEYS, save, load, loadRaw } from '../core/store.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const pendingBackups = () => { const v = load(KEYS.backupPending, []); return Array.isArray(v) ? v.filter(x => /^[a-f0-9]{16}$/.test(x)) : []; };
export const markBackup = (id, pending) => save(KEYS.backupPending, pending ? [...new Set([...pendingBackups(), id])] : pendingBackups().filter(x => x !== id));

const clearInputs = root => root?.querySelectorAll('input,textarea').forEach(i => { i.value = ''; });
const pwField = (id, label, auto = 'new-password') => `<label class="input-label" for="${id}">${label}</label><div class="vx-pw"><input id="${id}" type="password" autocomplete="${auto}" spellcheck="false"/><button type="button" class="mini" data-show="${id}" aria-pressed="false">Show</button></div>`;
const pinField = (id, label) => `<label class="input-label" for="${id}">${label}</label><div class="sx-slot" data-pin="${id}" data-label="${esc(label)}"></div>`;
const pins = new Map();
async function mountPins(root, digits = null) {
  const n = digits || await V.pinDigits();
  root?.querySelectorAll('[data-pin]').forEach(slot => { const p = pinEntry({ id: slot.dataset.pin, digits: n, label: slot.dataset.label || 'PIN' }); pins.set(slot.dataset.pin, p); slot.replaceWith(p.root); });
}
function bindShow(root) { root.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { const i = el(b.dataset.show), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(on)); }); }

export function registerAccount(w) {
  const a = w.addresses[0].address;
  if (listAccounts().some(x => x.address === a)) return;
  if (w.role === 'main' && !loadRaw(KEYS.address)) { save(KEYS.address, a); setMainNickname(w.nickname); return; }
  const r = addAccount({ nickname: w.nickname, address: a, role: w.role === 'main' ? 'other' : w.role });
  if (!r.ok && (w.role === 'game' || w.role === 'mining')) addAccount({ nickname: w.nickname, address: a, role: 'other' });
}

export const REVIEW_MS = 90_000;
export function confirmWithPin({ title, rows = [], action = 'Confirm', expiresMs = REVIEW_MS }) {
  return new Promise(resolve => {
    let done = false, timer = null; const deadline = Date.now() + expiresMs;
    const finish = v => { if (done) return; done = true; clearInterval(timer); resolve(v); };
    modal(`<div class="txs txs-pin"><div class="txs-head"><span class="txs-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg></span><div class="txs-title"><div class="eyebrow">STEP 2 OF 2 · CONFIRM WITH YOUR PIN</div><h2>${esc(title)}</h2></div><ol class="txs-steps" aria-hidden="true"><li class="on"></li><li class="on"></li></ol></div>
      ${rows.length ? `<div class="txs-card"><dl class="vx-review txs-dl">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="${/address|to|from/i.test(k) ? 'mono' : ''}">${esc(v)}</dd>`).join('')}</dl></div>` : ''}
      <form id="vx-pin-form" novalidate>${pinField('vx-pin', 'ENTER YOUR WALLET PIN')}<p class="error" id="vx-pin-error" role="alert"></p>
      <div class="txs-actions"><button class="btn primary" type="submit">${esc(action)}</button><button class="btn subtle" type="button" id="vx-pin-cancel">Cancel</button></div></form>
      <p class="fine-label txs-fine"><span id="vx-review-timer">REVIEW EXPIRES IN ${Math.ceil(expiresMs / 1000)} S</span> · 5 WRONG PINS LOCK THE WALLET · SIGNED ON THIS DEVICE</p></div>`, { label: title, onClose: () => finish(false) });
    mountPins(el('vx-pin-form')).then(() => el('vx-pin')?.focus());
    const expire = () => {
      const f = el('vx-pin-form'); if (f) f.querySelectorAll('input,button[type=submit]').forEach(x => { x.disabled = true; if (x.tagName === 'INPUT') x.value = ''; });
      const e = el('vx-pin-error'); if (e) e.textContent = 'This review expired. Nothing was approved; start again to see current details.';
      clearInterval(timer); setTimeout(() => { closeModal(); finish(false); }, 1500);
    };
    timer = setInterval(() => { const left = deadline - Date.now(), t = el('vx-review-timer'); if (!t) return clearInterval(timer); if (left <= 0) return expire(); t.textContent = `REVIEW EXPIRES IN ${Math.ceil(left / 1000)} S`; }, 250);
    el('vx-pin-cancel').onclick = () => { closeModal(); finish(false); };
    el('vx-pin-form').onsubmit = async e => {
      e.preventDefault(); if (done) return; const pin = el('vx-pin').value; pins.get('vx-pin')?.clear();
      if (Date.now() >= deadline) return expire();
      try { await V.confirmPin(pin); if (done) return; finish(true); closeModal(); }
      catch (x) { el('vx-pin-error').textContent = x.message; if (!V.state().unlocked) { setTimeout(() => { closeModal(); finish(false); }, 1200); } }
    };
  });
}

export function unlockForm(id = 'vx-unlock') {
  return `<form id="${id}" class="vx-unlock" novalidate><div id="${id}-pinbox" hidden>${pinField(id + '-pin', 'WALLET PIN')}<button type="button" class="link-btn" id="${id}-usepw">Use password instead</button></div>
  <div id="${id}-pkbox" hidden><button type="button" class="btn primary" id="${id}-pk">Unlock with passkey</button></div>
  <div id="${id}-pwbox">${pwField(id + '-pw', 'DEVICE PASSWORD', 'current-password')}</div><p class="error" id="${id}-error" role="alert"></p><button class="btn primary" type="submit">Unlock</button></form>`;
}
export function bindUnlock(id = 'vx-unlock', onDone = () => {}) {
  const f = el(id); if (!f) return; bindShow(f); mountPins(f);
  let mode = 'password';
  const show = m => { mode = m; el(id + '-pinbox').hidden = m !== 'pin'; el(id + '-pwbox').hidden = m === 'pin'; el(id + '-error').textContent = ''; (m === 'pin' ? el(id + '-pin') : el(id + '-pw'))?.focus({ preventScroll: true }); };
  V.hasQuickUnlock().then(q => { if (!q || !el(id)) return; if (V.unlockMethod() === 'passkey') { el(id + '-pkbox').hidden = false; } else show('pin'); }).catch(() => {});
  el(id + '-pk').onclick = async () => { try { await V.unlockWithPasskey(); onDone(); } catch (x) { el(id + '-error').textContent = x.name === 'NotAllowedError' ? 'Passkey cancelled. Try again or use your password.' : x.message; if (!(await V.hasQuickUnlock())) el(id + '-pkbox').hidden = true; } };
  el(id + '-usepw').onclick = () => show('password');
  f.onsubmit = async e => {
    e.preventDefault(); const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Unlocking…';
    const fld = el(id + (mode === 'pin' ? '-pin' : '-pw')), val = fld.value; fld.value = ''; fld.dispatchEvent(new Event('input'));
    try { if (mode === 'pin') await V.unlockWithPin(val); else await V.unlock(val); onDone(); }
    catch (x) { el(id + '-error').textContent = x.message; b.disabled = false; b.textContent = 'Unlock'; if (mode === 'pin' && !(await V.hasQuickUnlock())) show('password'); }
  };
}

function backupStep(res, then) {
  let k = res.masterHex; res.masterHex = '';
  const finish = () => { markBackup(res.wallet.id, false); k = ''; clearInputs(el('vx-flow')); closeModal(); then(res.wallet); };
  const writeDown = () => {
    setHTML(el('vx-flow'), `<div class="eyebrow">STEP 2 OF 3 · WRITE DOWN YOUR MASTER KEY</div><h2>Write all 16 groups down, in order.</h2>
     <p class="muted">Each group has four characters (0–9 and a–f). This key is your wallet: it restores every address on any device and in the official Parano1d wallets. Anyone who sees it can spend your NOID, and Parano1d World can never recover it for you.</p>
     <div id="vx-key" class="sx-keyslot"></div>
     <div class="vx-keyid"><span>KEY ID</span><b>${esc(res.wallet.keyId)}</b><small>Check this ID matches when you restore.</small></div>
     <ul class="vx-rules"><li>Paper or another offline backup. Never a screenshot, photo, email, chat or cloud note.</li><li>Never type it into any website except your own wallet restore screen.</li></ul>
     <p class="help" id="vx-key-timer">The key hides by itself after 15 minutes.</p>
     <label class="vx-check"><input type="checkbox" id="vx-saved"/> I wrote down all 16 groups in order, and the Key ID.</label>
     <div class="gl-actions"><button class="btn subtle" type="button" id="vx-hide">Hide key now</button><button class="btn primary" id="vx-next" disabled>Next · verify backup</button></div>`);
    el('vx-key').append(keyDisplay(k));
    const hideTimer = setTimeout(() => { const box = el('vx-key'); if (box) { box.replaceChildren(); el('vx-key-timer').textContent = 'Hidden after 15 minutes. Close and use Wallet › Backup key to see it again.'; } }, 15 * 60_000);
    el('vx-hide').onclick = () => { el('vx-key').replaceChildren(); el('vx-hide').disabled = true; el('vx-key-timer').textContent = 'Key hidden. Tick the box when your copy is complete.'; };
    el('vx-saved').onchange = () => { el('vx-next').disabled = !el('vx-saved').checked; };
    el('vx-next').onclick = () => { clearTimeout(hideTimer); verify(); };
  };
  const verify = () => {
    setHTML(el('vx-flow'), `<div class="eyebrow">STEP 3 OF 3 · VERIFY YOUR BACKUP</div><h2>Enter all 16 groups from your written copy.</h2>
     <p class="muted">The key is hidden now. Type it from your paper, group by group, to prove the copy is complete and correct.</p>
     <div id="vx-verify-slot"></div><p class="error" id="vx-verify-error" role="alert"></p>
     <div class="gl-actions"><button class="btn subtle" type="button" id="vx-review">Review my master key</button><button class="btn primary" id="vx-finish" disabled>Verify backup</button></div>`);
    const g = keyGrid({ firstId: 'vx-verify', label: 'Your written master key', onChange: (v, full) => {
      el('vx-finish').disabled = !(full && v === k);
      el('vx-verify-error').textContent = full && v !== k ? 'This does not match. Check each group against your paper; tap Edit to fix a group.' : '';
    } });
    el('vx-verify-slot').append(g.root); g.focus();
    el('vx-review').onclick = () => { g.clear(); writeDown(); };
    el('vx-finish').onclick = () => { g.clear(); finish(); };
  };
  writeDown();
}

export async function restoreFileFlow(f, then = () => {}) {
  const text = f.size < 200000 ? await f.text() : '';
  modal(`<div class="eyebrow">RESTORE BACKUP FILE</div><h2>${esc(f.name.slice(0, 60))}</h2><p class="muted">Enter the device password this backup was made with.</p><form id="vx-imp" novalidate><label class="input-label" for="vx-imp-pw">DEVICE PASSWORD</label><input id="vx-imp-pw" type="password" autocomplete="current-password"/><p class="error" id="vx-imp-error" role="alert"></p><button class="btn primary" type="submit">Restore</button></form>`, { label: 'Restore backup file' });
  el('vx-imp').onsubmit = async e => { e.preventDefault(); const pw = el('vx-imp-pw').value; el('vx-imp-pw').value = '';
    try { if (!text) throw new Error('Choose your Parano1d World backup file.'); await V.importFile(text, pw); const ws = await V.wallets(); for (const w of ws) registerAccount(w); closeModal(); then(ws[0]); } catch (x) { el('vx-imp-error').textContent = x.message; } };
}
const PURPOSE = { game: 'Gaming', mining: 'Mining', other: 'Other' };
const purposePicker = role => `<div class="input-label">PURPOSE (OPTIONAL TAG)</div><div class="sx-seg vx-purpose" role="radiogroup" aria-label="Wallet purpose">${Object.entries(PURPOSE).map(([k, l]) => `<button type="button" role="radio" class="sx-segbtn${(role || 'other') === k ? ' on' : ''}" aria-checked="${(role || 'other') === k}" data-purpose="${k}">${l}</button>`).join('')}</div>`;
function bindPurpose(get) { document.querySelectorAll('[data-purpose]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-purpose]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); get(b.dataset.purpose); }); }

export function walletFlow(kind, then = () => {}, role = null) {
  const adding = kind.startsWith('add'), restoring = kind.endsWith('restore');
  let purpose = kind === 'add-game' ? 'game' : role || (adding ? 'other' : null), grid = null, master = null, nick = '';
  const roleFor = () => (adding ? purpose : purpose === 'game' || purpose === 'mining' ? purpose : 'main');
  const flow = () => el('vx-flow');
  modal(`<div id="vx-flow"></div>`, { label: restoring ? 'Restore your wallet' : 'Create a wallet' });
  const keyScreen = () => {
    setHTML(flow(), `<h2 class="vx-title">Restore your wallet.</h2><p class="muted">Restore the 64-character hexadecimal master key exported by the official Parano1d wallet.</p>
     <section class="vx-keypanel"><h3>Parano1d master key</h3><p class="help">16 groups of 4 hex characters. Paste the full 64-character key into the first box to fill all groups.</p><div id="vx-master-slot"></div><p class="help" id="vx-master-id" aria-live="polite"></p></section>
     <label class="input-label" for="vx-nick">WALLET NAME (OPTIONAL)</label><input id="vx-nick" maxlength="40" placeholder="Personal" autocomplete="off" spellcheck="false" value="${esc(nick)}"/>
     ${adding ? purposePicker(purpose) : ''}
     <p class="vx-note">Compare the restored address with your desktop wallet before receiving or sending funds. Your key stays on this device.</p>
     <p class="error" id="vx-error" role="alert"></p>
     <div class="vx-stack"><button class="btn primary vx-wide" id="vx-restore-go" disabled>Restore wallet</button><button class="btn link" type="button" id="vx-cancel">Cancel and return to wallet choices</button>${adding ? '' : '<label class="btn link vx-file">Have a backup file instead?<input type="file" id="vx-key-file" accept="application/json,.json" hidden/></label>'}</div>`);
    grid = keyGrid({ firstId: 'vx-master', onChange: async (v, full) => {
      const go = el('vx-restore-go'); if (go) go.disabled = !full;
      const out = el('vx-master-id'); if (!out) return;
      out.textContent = full ? 'Key ID ' + (await import('../engine/noid-keys.js?v=20261122b-v252-cd9f3263c-4c2e42335e')).keyId(Uint8Array.from(v.match(/../g), h => parseInt(h, 16))) + ' · check it matches your backup' : '';
    } });
    el('vx-master-slot').append(grid.root); grid.focus();
    if (adding) bindPurpose(p => { purpose = p; });
    el('vx-cancel').onclick = () => { grid.clear(); closeModal(); };
    if (el('vx-key-file')) el('vx-key-file').onchange = () => { const f = el('vx-key-file').files[0]; grid.clear(); closeModal(); if (f) restoreFileFlow(f, then); };
    el('vx-restore-go').onclick = () => {
      const v = grid.value(); if (v.length !== 64) { el('vx-error').textContent = `The master key has 64 characters; ${v.length} entered. Fill all 16 groups.`; return; }
      master = v; nick = el('vx-nick').value.trim(); grid.clear(); adding ? pinScreen() : protectScreen();
    };
  };
  const introScreen = () => {
    setHTML(flow(), `<h2 class="vx-title">Create your wallet.</h2><p class="muted">A new master key is made on this device. It is your wallet in every official Parano1d app.</p>
     <ul class="vx-guide"><li><span aria-hidden="true">🔒</span><div><b>Keep the key private</b><small>Anyone who sees your master key can spend your NOID.</small></div></li>
      <li><span aria-hidden="true">📝</span><div><b>Keep an offline backup</b><small>Write it on paper. Never a screenshot, photo, email or cloud note.</small></div></li>
      <li><span aria-hidden="true">⚠</span><div><b>There is no password reset</b><small>Parano1d World never receives your key and cannot restore it for you.</small></div></li></ul>
     ${adding ? `<label class="input-label" for="vx-nick">WALLET NAME (OPTIONAL)</label><input id="vx-nick" maxlength="40" placeholder="${purpose === 'game' ? 'Game wallet' : purpose === 'mining' ? 'Mining wallet' : 'Savings'}" autocomplete="off"/>${purposePicker(purpose)}` : ''}
     <label class="vx-check"><input type="checkbox" id="vx-ack"/> I understand: only I can keep my master key safe.</label>
     <div class="vx-stack"><button class="btn primary vx-wide" id="vx-intro-go" disabled>Create wallet</button><button class="btn link" type="button" id="vx-cancel">Cancel and return to wallet choices</button></div>`);
    if (adding) bindPurpose(p => { purpose = p; });
    el('vx-ack').onchange = () => { el('vx-intro-go').disabled = !el('vx-ack').checked; };
    el('vx-cancel').onclick = closeModal;
    el('vx-intro-go').onclick = () => { if (el('vx-nick')) nick = el('vx-nick').value.trim(); adding ? pinScreen() : protectScreen(); };
  };
  const done = res => { registerAccount(res.wallet); if (restoring) { res.masterHex = ''; closeModal(); then(res.wallet); } else { markBackup(res.wallet.id, true); backupStep(res, then); } };
  const protectScreen = () => {
    let digits = 6;
    setHTML(flow(), (restoring ? `<h2 class="vx-title">Protect this device.</h2><p class="muted">Your key is encrypted on this device with a password. You'll use your wallet PIN to approve payments.</p>`
      : `<div class="eyebrow">STEP 1 OF 3 · CREATE</div><h2>Create your wallet</h2><p class="muted">A new 256-bit master key is generated on this device and encrypted with your device password. Next you write it down and check your copy.</p>
      <label class="input-label" for="vx-nick">WALLET NAME (OPTIONAL)</label><input id="vx-nick" maxlength="40" placeholder="Main wallet" autocomplete="off" spellcheck="false"/>
      <h3 class="vx-sub">Device password</h3><p class="help">Encrypts your wallets on this device. Use a passphrase of several words.</p>`) + `
     <form id="vx-form" novalidate>
      ${pwField('vx-pw1', 'DEVICE PASSWORD (AT LEAST 12 CHARACTERS)')}<p class="help" id="vx-pw-hint" aria-live="polite">Must be at least 12 characters.</p>${pwField('vx-pw2', 'REPEAT PASSWORD')}
      <h3 class="vx-sub">Wallet PIN</h3><p class="help">You'll enter this PIN to approve every payment, game link and new wallet. It is separate from your password and never leaves this device.</p><div id="vx-pin-choice"></div>${pinField('vx-pin1', restoring ? 'PIN' : 'CREATE YOUR PIN')}${pinField('vx-pin2', restoring ? 'REPEAT PIN' : 'ENTER THE SAME PIN AGAIN')}
      <p class="error" id="vx-error" role="alert"></p>
      <div class="vx-stack"><button class="btn primary vx-wide" type="submit">${restoring ? 'Finish and open wallet' : 'Create'}</button>${restoring ? '<button class="btn link" type="button" id="vx-back">‹ Back to the master key</button>' : ''}</div></form>`);
    bindShow(flow()); mountPins(el('vx-form'), 6);
    el('vx-pin-choice').append(pinChooser(n => { digits = n; pins.get('vx-pin1')?.setDigits(n); pins.get('vx-pin2')?.setDigits(n); }).root);
    const pw = el('vx-pw1'), hint = el('vx-pw-hint');
    pw.oninput = () => { const n = pw.value.length; hint.textContent = n >= 12 ? '✓ Long enough.' : `Must be at least 12 characters (${n} of 12).`; hint.classList.toggle('ok', n >= 12); };
    pw.focus();
    if (el('vx-back')) el('vx-back').onclick = () => { master = null; keyScreen(); };
    el('vx-form').onsubmit = async e => {
      e.preventDefault(); const err = el('vx-error'), btn = e.target.querySelector('button[type=submit]'), label = btn.textContent; err.textContent = '';
      try {
        const pwv = el('vx-pw1').value, pin = el('vx-pin1').value; if (!restoring && el('vx-nick')) nick = el('vx-nick').value.trim();
        const pp = V.passwordProblem(pwv); if (pp) throw new Error(pp);
        if (pwv !== el('vx-pw2').value) throw new Error('The two passwords do not match.');
        const pinP = V.pinProblem(pin, digits); if (pinP) throw new Error(pinP);
        if (pin !== el('vx-pin2').value) throw new Error('The two PINs do not match. Enter the same PIN again.');
        btn.disabled = true; btn.textContent = 'Encrypting…';
        const res = await V.setup({ password: pwv, pin, nickname: nick || (roleFor() === 'game' ? 'Game wallet' : roleFor() === 'mining' ? 'Mining wallet' : 'Main wallet'), role: roleFor(), importHex: master });
        master = null; clearInputs(el('vx-form')); done(res);
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = label; }
    };
  };
  const pinScreen = () => {
    setHTML(flow(), `<h2 class="vx-title">${restoring ? 'Add this wallet.' : 'Approve the new wallet.'}</h2><p class="muted">Tagged <b>${PURPOSE[purpose] || 'Other'}</b>. Enter your wallet PIN to ${restoring ? 'add it' : 'create it'} on this device.</p>
     <form id="vx-form" novalidate>${pinField('vx-pin1', 'ENTER YOUR WALLET PIN')}<p class="error" id="vx-error" role="alert"></p>
      <div class="vx-stack"><button class="btn primary vx-wide" type="submit">${restoring ? 'Add wallet' : 'Create wallet'}</button><button class="btn link" type="button" id="vx-cancel">Cancel</button></div></form>`);
    mountPins(el('vx-form')); el('vx-cancel').onclick = () => { master = null; closeModal(); };
    el('vx-form').onsubmit = async e => {
      e.preventDefault(); const err = el('vx-error'), btn = e.target.querySelector('button[type=submit]'), label = btn.textContent; err.textContent = '';
      try {
        btn.disabled = true; btn.textContent = 'Working…';
        const res = await V.addWallet({ pin: el('vx-pin1').value, nickname: nick || (purpose === 'game' ? 'Game wallet' : purpose === 'mining' ? 'Mining wallet' : 'Wallet'), role: purpose, importHex: master });
        master = null; clearInputs(el('vx-form')); done(res);
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = label; pins.get('vx-pin1')?.clear(); }
    };
  };
  restoring ? keyScreen() : adding ? introScreen() : protectScreen();
}

export function addWalletChooser(then = () => {}) {
  modal(`<div class="eyebrow">YOUR WALLETS</div><h2 class="vx-title">Add wallet.</h2><p class="muted">Each wallet has its own master key, kept apart from the others. Tag it for gaming or mining if you like.</p>
   <div class="vx-addgrid"><button class="vx-addopt" data-add="add" data-role="other"><b>Create a new wallet</b><small>New master key, backed up and verified.</small></button>
    <button class="vx-addopt" data-add="add-restore" data-role="other"><b>Import an existing wallet</b><small>From its 64-character master key.</small></button>
    <button class="vx-addopt" data-add="add" data-role="game" id="vx-add-game"><b>Gaming wallet</b><small>Separate wallet the game links to.</small></button>
    <button class="vx-addopt" data-add="add" data-role="mining" id="vx-add-mining"><b>Mining wallet</b><small>Separate payout wallet for your rigs.</small></button></div>`, { label: 'Add wallet' });
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => walletFlow(b.dataset.add, then, b.dataset.role === 'other' ? null : b.dataset.role));
}

export function removeFlow(w, count, then = () => {}) {
  if (!w) return;
  if (count <= 1) { modal(`<div class="eyebrow">REMOVE WALLET</div><h2>${esc(w.nickname)}</h2><p class="muted">This is the only wallet on this device, so it can't be removed here. To start over, use Settings › Erase this device's wallet data.</p><button class="btn subtle" id="vx-rm-close">Close</button>`, { label: 'Remove wallet' }); el('vx-rm-close').onclick = closeModal; return; }
  modal(`<div class="eyebrow">REMOVE WALLET</div><h2>Remove ${esc(w.nickname)}?</h2>
   <p class="muted">Its encrypted key is deleted from this device. Coins, tokens and NFTs stay on the chain; you can only get them back with this wallet's 64-character master key.</p>
   <p class="mono small">${esc(w.addresses[0].address.slice(0, 10))}…${esc(w.addresses[0].address.slice(-8))}</p>
   <form id="vx-rm" novalidate><label class="check"><input type="checkbox" id="vx-rm-ok"/> I have this wallet's master key written down</label>
    ${pwField('vx-rm-pw', 'DEVICE PASSWORD', 'current-password')}<p class="error" id="vx-rm-error" role="alert"></p>
    <div class="gl-actions"><button class="btn subtle" type="button" id="vx-rm-cancel">Cancel</button><button class="btn danger" type="submit" id="vx-rm-go" disabled>Remove from this device</button></div></form>`, { label: 'Remove wallet' });
  bindShow(el('vx-rm'));
  el('vx-rm-ok').onchange = () => { el('vx-rm-go').disabled = !el('vx-rm-ok').checked; };
  el('vx-rm-cancel').onclick = closeModal;
  el('vx-rm').onsubmit = async e => {
    e.preventDefault(); const pw = el('vx-rm-pw').value; el('vx-rm-pw').value = '';
    try { await V.removeWallet(w.id, pw); closeModal(); then(); } catch (x) { el('vx-rm-error').textContent = /password|decrypt/i.test(x.message) ? 'Wrong password.' : x.message; }
  };
}

export function revealFlow(w) {
  modal(`<div class="eyebrow">VIEW BACKUP KEY</div><h2>${esc(w.nickname)}</h2><p class="muted">Re-enter your device password. Make sure nobody can see your screen.</p>
   <form id="vx-rev" novalidate>${pwField('vx-rev-pw', 'DEVICE PASSWORD', 'current-password')}<p class="error" id="vx-rev-error" role="alert"></p><button class="btn primary" type="submit">Show backup key</button></form><div id="vx-rev-out"></div>`, { label: 'View backup key', onClose: () => { const o = el('vx-rev-out'); if (o) setHTML(o, ''); } });
  bindShow(el('vx-rev'));
  el('vx-rev').onsubmit = async e => {
    e.preventDefault(); const pw = el('vx-rev-pw').value; el('vx-rev-pw').value = '';
    try {
      const r = await V.revealBackup(w.id, pw); el('vx-rev').hidden = true;
      setHTML(el('vx-rev-out'), `<p class="muted">16 groups of 4 characters, in order.</p><div id="vx-key" class="sx-keyslot"></div><div class="vx-keyid"><span>KEY ID</span><b>${esc(r.keyId)}</b></div><p class="help" id="vx-rev-timer">Hides in 180 s.</p><button class="btn subtle" id="vx-rev-hide">Hide key now</button>`);
      el('vx-key').append(keyDisplay(r.masterHex)); r.masterHex = ''; markBackup(w.id, false);
      let left = 180; const t = setInterval(() => { left--; const n = el('vx-rev-timer'); if (!n || left <= 0) { clearInterval(t); closeModal(); return; } n.textContent = `Hides in ${left} s.`; }, 1000);
      el('vx-rev-hide').onclick = () => { clearInterval(t); closeModal(); };
    } catch (x) { el('vx-rev-error').textContent = x.message; }
  };
}
export const shortOf = w => shortAddr(w.addresses[0].address);

export function changePinFlow() {
  if (!V.state().unlocked) { modal(`<div class="eyebrow">WALLET PIN</div><h2>Unlock first</h2><p class="muted">Unlock your wallet with your password, then change the PIN.</p><button class="btn subtle" id="vx-cp-close">Close</button>`, { label: 'Change PIN' }); el('vx-cp-close').onclick = closeModal; return; }
  modal(`<div class="eyebrow">WALLET PIN</div><h2>Change your PIN</h2><p class="muted">The PIN approves every payment, game link and new wallet on this device. It is separate from your password.</p>
   <form id="vx-cp" novalidate>${pinField('vx-cp-old', 'ENTER YOUR CURRENT PIN')}<div id="vx-cp-choice"></div>${pinField('vx-cp-new', 'CREATE YOUR NEW PIN')}${pinField('vx-cp-new2', 'ENTER THE SAME NEW PIN AGAIN')}
   <p class="error" id="vx-cp-error" role="alert"></p><div class="gl-actions"><button class="btn subtle" type="button" id="vx-cp-cancel">Cancel</button><button class="btn primary" type="submit">Save new PIN</button></div></form>`, { label: 'Change PIN' });
  let digits = 6;
  (async () => {
    const f = el('vx-cp'), cur = await V.pinDigits();
    const op = pinEntry({ id: 'vx-cp-old', digits: cur, label: 'Current PIN' }); pins.set('vx-cp-old', op); f.querySelector('[data-pin="vx-cp-old"]').replaceWith(op.root);
    await mountPins(f, 6);
    const c = pinChooser(n => { digits = n; pins.get('vx-cp-new')?.setDigits(n); pins.get('vx-cp-new2')?.setDigits(n); }); el('vx-cp-choice').append(c.root);
    el('vx-cp-old')?.focus();
  })();
  el('vx-cp-cancel').onclick = closeModal;
  el('vx-cp').onsubmit = async e => {
    e.preventDefault(); const err = el('vx-cp-error'); err.textContent = '';
    const o = el('vx-cp-old').value, n = el('vx-cp-new').value, n2 = el('vx-cp-new2').value;
    try {
      const p = V.pinProblem(n, digits); if (p) throw new Error(p);
      if (n !== n2) throw new Error('The two new PINs do not match. Enter the same PIN again.');
      await V.changePin(o, n); closeModal(); modal(`<div class="eyebrow">WALLET PIN</div><h2>PIN changed</h2><p class="muted">Use your new ${digits}-digit PIN from now on.</p><button class="btn primary" id="vx-cp-ok">Done</button>`, { label: 'PIN changed' }); el('vx-cp-ok').onclick = closeModal;
    } catch (x) { err.textContent = x.message; for (const id of ['vx-cp-old', 'vx-cp-new', 'vx-cp-new2']) pins.get(id)?.clear(); }
  };
}
