import { maybeAskPrivacy } from './privacy-intro.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { SEALED_DB } from '../core/sealed.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { keyGrid, keyDisplay, pinEntry, pinChooser } from '../core/secret-entry.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { addAccount, listAccounts, setMainNickname, shortAddr } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, save, load, loadRaw } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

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
      <form id="vx-pin-form" novalidate>${pinField('vx-pin', 'ENTER YOUR WALLET PIN')}<div id="vx-kp-box" hidden>${pwField('vx-kp', 'KEY PASSPHRASE · ASKED BEFORE EVERY APPROVAL', 'off')}</div><p class="error" id="vx-pin-error" role="alert"></p>
      <div class="txs-actions"><button class="btn primary" type="submit">${esc(action)}</button><button class="btn subtle" type="button" id="vx-pin-cancel">Cancel</button></div></form>
      <p class="fine-label txs-fine"><span id="vx-review-timer">REVIEW EXPIRES IN ${Math.ceil(expiresMs / 1000)} S</span> · 5 WRONG PINS LOCK THE WALLET · SIGNED ON THIS DEVICE</p></div>`, { label: title, onClose: () => finish(false) });
    mountPins(el('vx-pin-form')).then(() => el('vx-pin')?.focus()); bindShow(el('vx-pin-form'));
    V.keyPassphrase().then(k => { if (k.every && el('vx-kp-box')) el('vx-kp-box').hidden = false; }).catch(() => {});
    const expire = () => {
      const f = el('vx-pin-form'); if (f) f.querySelectorAll('input,button[type=submit]').forEach(x => { x.disabled = true; if (x.tagName === 'INPUT') x.value = ''; });
      const e = el('vx-pin-error'); if (e) e.textContent = 'This review expired. Nothing was approved; start again to see current details.';
      clearInterval(timer); setTimeout(() => { closeModal(); finish(false); }, 1500);
    };
    timer = setInterval(() => { const left = deadline - Date.now(), t = el('vx-review-timer'); if (!t) return clearInterval(timer); if (left <= 0) return expire(); t.textContent = `REVIEW EXPIRES IN ${Math.ceil(left / 1000)} S`; }, 250);
    el('vx-pin-cancel').onclick = () => { closeModal(); finish(false); };
    el('vx-pin-form').onsubmit = async e => {
      e.preventDefault(); if (done) return; const pin = el('vx-pin').value, kpEl = el('vx-kp'), kp = kpEl && !el('vx-kp-box').hidden ? kpEl.value : null; pins.get('vx-pin')?.clear(); if (kpEl) kpEl.value = '';
      if (Date.now() >= deadline) return expire();
      try { await V.confirmPin(pin, kp); if (done) return; finish(true); closeModal(); }
      catch (x) { if (x.code === V.KP_NEEDED) { el('vx-kp-box').hidden = false; el('vx-kp').focus(); } el('vx-pin-error').textContent = x.message; if (!V.state().unlocked) { setTimeout(() => { closeModal(); finish(false); }, 1200); } }
    };
  });
}

export function unlockForm(id = 'vx-unlock') {
  return `<form id="${id}" class="vx-unlock" novalidate><div id="${id}-pinbox" hidden>${pinField(id + '-pin', 'WALLET PIN')}<button type="button" class="link-btn" id="${id}-usepw">Use password instead</button></div>
  <div id="${id}-pkbox" hidden><button type="button" class="btn primary" id="${id}-pk">Unlock with passkey</button></div>
  <div id="${id}-pwbox">${pwField(id + '-pw', 'DEVICE PASSWORD', 'current-password')}</div><div id="${id}-kpbox" hidden>${pwField(id + '-kp', 'KEY PASSPHRASE', 'off')}</div><p class="error" id="${id}-error" role="alert"></p><button class="btn primary" type="submit">Unlock</button></form>`;
}
export function bindUnlock(id = 'vx-unlock', onDone = () => {}) {
  const f = el(id); if (!f) return; bindShow(f);
  let mode = 'password', busy = false;
  mountPins(f).then(() => { const p = el(id + '-pin'); if (p) p.addEventListener('input', () => { if (mode === 'pin' && !busy && el(id + '-kpbox').hidden && p.maxLength > 0 && p.value.length === p.maxLength) f.requestSubmit(); }); });
  const show = m => { mode = m; el(id + '-pinbox').hidden = m !== 'pin'; el(id + '-pwbox').hidden = m === 'pin'; f.querySelector('button[type=submit]').hidden = m === 'pin' && el(id + '-kpbox').hidden; el(id + '-error').textContent = ''; (m === 'pin' ? el(id + '-pin') : el(id + '-pw'))?.focus({ preventScroll: true }); };
  const kpVal = () => { const b = el(id + '-kpbox'), i = el(id + '-kp'); if (!b || b.hidden) return null; const v = i.value; i.value = ''; return v; };
  const kpAsk = (x) => { if (x?.code !== V.KP_NEEDED) return false; el(id + '-kpbox').hidden = false; f.querySelector('button[type=submit]').hidden = false; el(id + '-kp').focus(); return true; };
  V.keyPassphrase().then(k => { if (k.on && el(id + '-kpbox')) { el(id + '-kpbox').hidden = false; f.querySelector('button[type=submit]').hidden = false; } }).catch(() => {});
  V.hasQuickUnlock().then(q => { if (!q || !el(id)) return; if (V.unlockMethod() === 'passkey') { el(id + '-pkbox').hidden = false; } else show('pin'); }).catch(() => {});
  el(id + '-pk').onclick = async () => { try { await V.unlockWithPasskey(kpVal()); onDone(); } catch (x) { kpAsk(x); el(id + '-error').textContent = x.name === 'NotAllowedError' ? 'Passkey cancelled. Try again or use your password.' : x.message; if (!(await V.hasQuickUnlock())) el(id + '-pkbox').hidden = true; } };
  el(id + '-usepw').onclick = () => show('password');
  f.onsubmit = async e => {
    e.preventDefault(); if (busy) return; busy = true; const b = f.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Unlocking…';
    const fld = el(id + (mode === 'pin' ? '-pin' : '-pw')), val = fld.value; fld.value = ''; fld.dispatchEvent(new Event('input'));
    const kp = kpVal();
    try { if (mode === 'pin') await V.unlockWithPin(val, kp); else await V.unlock(val, kp); busy = false; onDone(); }
    catch (x) { busy = false; kpAsk(x); el(id + '-error').textContent = x.message; b.disabled = false; b.textContent = 'Unlock'; if (mode === 'pin' && !(await V.hasQuickUnlock())) show('password'); }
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
  { const t = then; then = w => { t(w); maybeAskPrivacy(); }; }
  const text = f.size < 200000 ? await f.text() : '';
  modal(`<div class="eyebrow">RESTORE BACKUP FILE</div><h2>${esc(f.name.slice(0, 60))}</h2><p class="muted">Enter the device password this backup was made with.</p><form id="vx-imp" novalidate><label class="input-label" for="vx-imp-pw">DEVICE PASSWORD</label><input id="vx-imp-pw" type="password" autocomplete="current-password"/><div id="vx-imp-kpbox" hidden><label class="input-label" for="vx-imp-kp">KEY PASSPHRASE</label><input id="vx-imp-kp" type="password" autocomplete="off"/></div><p class="error" id="vx-imp-error" role="alert"></p><button class="btn primary" type="submit">Restore</button></form>`, { label: 'Restore backup file' });
  el('vx-imp').onsubmit = async e => { e.preventDefault(); const pw = el('vx-imp-pw').value, kp = el('vx-imp-kpbox').hidden ? null : el('vx-imp-kp').value; el('vx-imp-pw').value = ''; el('vx-imp-kp').value = '';
    try { if (!text) throw new Error('Choose your Parano1d World backup file.'); await V.importFile(text, pw, kp); const ws = await V.wallets(); for (const w of ws) registerAccount(w); closeModal(); then(ws[0]); } catch (x) { if (x.code === V.KP_NEEDED) el('vx-imp-kpbox').hidden = false; el('vx-imp-error').textContent = x.message; } };
}
const PURPOSE = { game: 'Gaming', mining: 'Mining', other: 'Other' };
const purposePicker = role => `<div class="input-label">PURPOSE (OPTIONAL TAG)</div><div class="sx-seg vx-purpose" role="radiogroup" aria-label="Wallet purpose">${Object.entries(PURPOSE).map(([k, l]) => `<button type="button" role="radio" class="sx-segbtn${(role || 'other') === k ? ' on' : ''}" aria-checked="${(role || 'other') === k}" data-purpose="${k}">${l}</button>`).join('')}</div>`;
function bindPurpose(get) { document.querySelectorAll('[data-purpose]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-purpose]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); get(b.dataset.purpose); }); }

export function walletFlow(kind, then = () => {}, role = null) {
  const adding = kind.startsWith('add'), restoring = kind.endsWith('restore');
  if (!adding) { const t = then; then = w => { t(w); maybeAskPrivacy(); }; }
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
      out.textContent = full ? 'Key ID ' + (await import('../engine/noid-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c')).keyId(Uint8Array.from(v.match(/../g), h => parseInt(h, 16))) + ' · check it matches your backup' : '';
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
  if (count <= 1) { modal(`<div class="eyebrow">REMOVE WALLET</div><h2>${esc(w.nickname)}</h2><p class="muted">This is the only wallet on this device, so it can't be removed here. To start over, use Settings › About › Delete data.</p><button class="btn subtle" id="vx-rm-close">Close</button>`, { label: 'Remove wallet' }); el('vx-rm-close').onclick = closeModal; return; }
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

export function deviceBoundFlow(on, then = () => {}) {
  modal(`<div class="eyebrow">THIS COMPUTER</div><h2>${on ? 'Tie this wallet to this computer?' : 'Untie this wallet from this computer?'}</h2>
   <p class="muted">${on ? 'A copy of the wallet file then can\u2019t be opened on any other computer, even with your password. After reinstalling the system, or on a new computer, only your 64-character master key restores the wallet. Encrypted backup files are not offered while this is on.' : 'The wallet goes back to opening with your password alone, and encrypted backup files work again.'}</p>
   <form id="vx-db" novalidate>${on ? '<label class="check"><input type="checkbox" id="vx-db-ok"/> I have every wallet\u2019s master key written down</label>' : ''}
    ${pwField('vx-db-pw', 'DEVICE PASSWORD', 'current-password')}<p class="error" id="vx-db-error" role="alert"></p>
    <div class="gl-actions"><button class="btn subtle" type="button" id="vx-db-cancel">Cancel</button><button class="btn primary" type="submit" id="vx-db-go"${on ? ' disabled' : ''}>${on ? 'Tie to this computer' : 'Untie'}</button></div></form>`, { label: 'This computer' });
  bindShow(el('vx-db'));
  if (on) el('vx-db-ok').onchange = () => { el('vx-db-go').disabled = !el('vx-db-ok').checked; };
  el('vx-db-cancel').onclick = () => { closeModal(); then(); };
  el('vx-db').onsubmit = async e => {
    e.preventDefault(); const pw = el('vx-db-pw').value; el('vx-db-pw').value = ''; el('vx-db-go').disabled = true; el('vx-db-error').textContent = '';
    try { await V.setDeviceBound(on, pw); closeModal(); then(); } catch (x) { el('vx-db-error').textContent = /incorrect password|decrypt/i.test(x.message) ? 'Wrong password.' : x.message; el('vx-db-go').disabled = false; }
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

export function keyPassphraseFlow(kind, then = () => {}) {
  const T = { on: ['Turn on the key passphrase', 'Turn on'], change: ['Change the key passphrase', 'Save new passphrase'], off: ['Turn off the key passphrase', 'Turn off'],
    'every-on': ['Ask before every approval', 'Turn on'], 'every-off': ['Stop asking before every approval', 'Turn off'], forgot: ['Forgot the key passphrase', 'Remove this copy'] }[kind];
  const needPw = ['on', 'change', 'off', 'forgot'].includes(kind), needCur = ['change', 'off', 'every-on', 'every-off'].includes(kind), needNew = ['on', 'change'].includes(kind);
  const intro = { on: 'Your keys get a second seal. You type this passphrase at every unlock (about 3 seconds while it opens). It is never stored, and Parano1d World can’t recover it: if you forget it, only your master key restores the wallet.',
    change: 'Type your password, the current key passphrase and the new one. The wallet is re-sealed and checked before anything is replaced.',
    off: 'Your keys go back to one seal (your password). Type your password and the key passphrase.',
    'every-on': 'Every payment, swap and link will need the key passphrase as well as the PIN.', 'every-off': 'The PIN alone approves again; the key passphrase is still asked at every unlock.',
    forgot: 'This removes this device’s sealed copy of the wallet. You then restore it from your master key (only the same wallet can be restored here). Make sure you have your master key before you continue.' }[kind];
  modal(`<div class="eyebrow">KEY PASSPHRASE</div><h2>${esc(T[0])}</h2><p class="muted">${esc(intro)}</p><form id="vx-kpf" novalidate>
    ${needPw ? pwField('vx-kpf-pw', 'DEVICE PASSWORD', 'current-password') : ''}${needCur ? pwField('vx-kpf-cur', kind === 'change' ? 'CURRENT KEY PASSPHRASE' : 'KEY PASSPHRASE', 'off') : ''}
    ${needNew ? pwField('vx-kpf-new', 'NEW KEY PASSPHRASE (10 CHARACTERS OR MORE)', 'new-password') + pwField('vx-kpf-new2', 'THE SAME KEY PASSPHRASE AGAIN', 'new-password') : ''}
    ${kind === 'on' ? '<label class="vx-check"><input type="checkbox" id="vx-kpf-every"/> Also ask before every approval</label>' : ''}
    ${kind === 'forgot' ? '<label class="vx-check"><input type="checkbox" id="vx-kpf-sure"/> I have my master key written down.</label>' : ''}
    <p class="error" id="vx-kpf-error" role="alert"></p><div class="gl-actions"><button class="btn subtle" type="button" id="vx-kpf-cancel">Cancel</button><button class="btn primary${kind === 'forgot' || kind === 'off' ? ' danger' : ''}" type="submit">${esc(T[1])}</button></div></form>`, { label: T[0] });
  const f = el('vx-kpf'); bindShow(f); f.querySelector('input')?.focus();
  el('vx-kpf-cancel').onclick = () => { clearInputs(f); closeModal(); };
  f.onsubmit = async e => {
    e.preventDefault(); const v = id => el(id)?.value ?? '', err = el('vx-kpf-error'), b = f.querySelector('button[type=submit]');
    const pw = v('vx-kpf-pw'), cur = v('vx-kpf-cur'), nw = v('vx-kpf-new'), nw2 = v('vx-kpf-new2');
    if (needNew) { const p = V.keyPassphraseProblem(nw); if (p) { err.textContent = p; return; } if (nw !== nw2) { err.textContent = 'The two key passphrases are different.'; return; } if (nw === pw) { err.textContent = 'Use a key passphrase that is different from your password.'; return; } }
    if (kind === 'forgot' && !el('vx-kpf-sure').checked) { err.textContent = 'Tick the box once your master key is written down.'; return; }
    b.disabled = true; err.textContent = 'Working… (sealing takes a few seconds)';
    try {
      if (kind === 'on') await V.setKeyPassphrase({ password: pw, passphrase: nw, every: Boolean(el('vx-kpf-every')?.checked) });
      else if (kind === 'change') { const k = await V.keyPassphrase(); await V.setKeyPassphrase({ password: pw, current: cur, passphrase: nw, every: k.every }); }
      else if (kind === 'off') await V.removeKeyPassphrase({ password: pw, passphrase: cur });
      else if (kind === 'every-on' || kind === 'every-off') await V.setKeyPassphraseEvery(kind === 'every-on', cur);
      else if (kind === 'forgot') { await V.forgetKeyPassphrase(pw); clearInputs(f); closeModal(); location.hash = '#Wallet'; then(); return; }
      clearInputs(f); closeModal(); then();
    } catch (x) { err.textContent = x.message; b.disabled = false; }
  };
}

export async function deleteDataFlow({ pending = () => [], busy = () => false } = {}) {
  const E = await import('../core/erase.js?v=20261122b-v252-c9951b958-05b0ba3e2c');
  const hasVault = (await V.wallets().catch(() => [])).length > 0, kpOn = hasVault && (await V.keyPassphrase().catch(() => ({}))).on;
  const open = E.unsettledPayments(pending(), busy());
  if (open) { modal(`<div class="eyebrow">DELETE DATA</div><h2>A payment may still settle</h2><p class="muted">Wait until every payment you sent from this browser shows as confirmed or failed, then try again. Erasing now would lose track of it.</p><div class="gl-actions"><button class="btn primary" type="button" id="dd-ok">OK</button></div>`, { label: 'Delete data' }); el('dd-ok').onclick = closeModal; return; }
  modal(`<div class="eyebrow">DELETE DATA</div><h2>Delete everything from this browser</h2>
   <p class="muted">Removes this site's wallets, encrypted keys, chats, contacts and settings from this browser.</p>
   <p class="error">Your NOID and NFTs stay on the blockchain, but only your recovery key brings them back. Write it down first.</p>
   ${hasVault ? `<label class="check"><input type="checkbox" id="dd-hide" checked/> Also ask to hide my public #parano1d posts</label>
   <p class="muted small">Sends a request signed by your chat identity to parano1dworld.com before erasing. It also removes any alert registration for that identity.</p>` : `<p class="muted small">To ask for public #parano1d posts to be hidden, email support@koajent.com.</p>`}
   <p class="muted">This can't be undone.</p>
   <form id="dd-form" novalidate>${hasVault ? pwField('dd-pw', 'DEVICE PASSWORD', 'current-password') : ''}${kpOn ? pwField('dd-kp', 'KEY PASSPHRASE', 'off') : ''}
    <label class="input-label" for="dd-type">TYPE DELETE TO CONFIRM</label><input id="dd-type" autocomplete="off" spellcheck="false" autocapitalize="characters"/>
    <p class="error" id="dd-error" role="alert"></p>
    <div class="gl-actions"><button class="btn subtle" type="button" id="dd-cancel">Cancel</button><button class="btn danger" type="submit" id="dd-go" disabled>Delete everything</button></div></form>`, { label: 'Delete data' });
  const f = el('dd-form'); bindShow(f); el('dd-cancel').onclick = closeModal;
  el('dd-type').oninput = () => { el('dd-go').disabled = el('dd-type').value.trim() !== 'DELETE'; };
  f.onsubmit = async e => {
    e.preventDefault(); if (el('dd-type').value.trim() !== 'DELETE') return;
    const go = el('dd-go'), err = el('dd-error'); go.disabled = true; err.textContent = '';
    const pw = hasVault ? el('dd-pw').value : '', kp = kpOn ? el('dd-kp').value : null; if (hasVault) el('dd-pw').value = ''; if (kpOn) el('dd-kp').value = '';
    if (E.unsettledPayments(pending(), busy())) { err.textContent = 'A payment is being sent. Try again when it has settled.'; go.disabled = false; return; }
    let note = '';
    if (hasVault) {
      go.textContent = 'Checking…';
      try { await V.unlock(pw, kp); } catch (x) { err.textContent = x.code === V.KP_NEEDED ? 'Enter your key passphrase too.' : /password|decrypt/i.test(x.message) ? 'Wrong password.' : x.message; go.textContent = 'Delete everything'; go.disabled = false; return; }
      if (el('dd-hide')?.checked) {
        go.textContent = 'Asking to hide posts…';
        const ids = []; for (const w of await V.wallets()) { try { ids.push(await V.chatIdentityOf(w.id)); } catch {} }
        const r = await E.hidePosts(ids);
        note = r.failed ? 'The request to hide your posts could not be sent. Email support@koajent.com to ask.' : 'Your request to hide your public posts was sent.';
      }
      await V.eraseStoredVault();
    }
    go.textContent = 'Deleting…';
    await E.wipeBrowserData([V.VAULT_DB, SEALED_DB]);
    setHTML(el('dd-form'), `<p class="muted">Everything was deleted from this browser. ${esc(note)}</p><div class="gl-actions"><button class="btn primary" type="button" id="dd-done">Start fresh</button></div>`);
    el('dd-done').onclick = () => location.replace('/');
  };
}
