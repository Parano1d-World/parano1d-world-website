import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as M from '../core/move.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { buildBundle, checkBundle, planImport, importPlan } from '../core/move-bundle.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readContacts, importInvitations } from './contacts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { pendingFor } from './wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { qrSvg } from './receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as W from '../core/move-wifi.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const MAX_FILE = 256 * 1024 * 1024;
const pw = (id, label, auto = 'off') => `<label class="input-label" for="${id}">${label}</label><input id="${id}" type="password" autocomplete="${auto}" spellcheck="false" maxlength="256">`;
const busy = (b, on, text) => { b.disabled = on; if (text) b.textContent = text; };
const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

export const moveBody = () => `<div class="panel mv-panel mv-how"><h2>Move or sync</h2><p class="muted">Keep the same wallets, contacts, chats and settings on your phone, desktop and browser. Each run adds what the other device has that this one doesn't; nothing is ever replaced or deleted. Nothing syncs on its own. Run it again whenever you want the devices to match.</p></div>
 ${IS_DESKTOP_APP ? `<div class="panel mv-panel mv-wifi"><h2>With your phone, over Wi-Fi</h2>
  <p class="muted">This computer shows a QR code and your phone scans it. Both must be on the same Wi-Fi. Then you type a 6-digit code on each device, so only your two devices can take part. Nothing goes through our servers.</p>
  <div class="action-row"><button class="btn primary" id="mv-wsend" type="button">Send my wallets to my phone</button><button class="btn subtle" id="mv-wget" type="button">Get wallets from my phone</button></div></div>` : ''}
 <div class="panel mv-panel">
  <h2>Send my wallets</h2>
  <p class="muted">Saves an encrypted file with your wallets, contacts, chats, watched addresses and settings, as they are now. Your wallets stay in this browser too. Open it in the Parano1d app, the Desktop Wallet or another browser. Nothing goes through our servers.</p>
  <button class="btn primary" id="mv-out" type="button">Save a move file</button>
 </div>
 <div class="panel mv-panel">
  <h2>Get wallets from my other device</h2>
  <p class="muted">Open a .p1wbackup file from your other device. Everything is checked before anything is saved, and nothing already here is replaced.</p>
  <label class="btn" for="mv-in">Open a move file</label><input id="mv-in" type="file" accept=".p1wbackup,application/octet-stream" hidden>
 </div>
 <div class="panel mv-panel mv-never"><h2>Never moved</h2><p class="muted small">Website connections, paired mining computers, your PIN and unlock settings, alerts, the verified chain copy, pending payments and any website's own login. Your key passphrase never travels: if you use one, set it again on the new device.</p>
 <p class="muted small">${IS_DESKTOP_APP ? 'Your phone does the scanning: this computer never uses a camera.' : 'On the website, use the file. The Desktop Wallet can also do it over Wi-Fi.'}</p></div>`;

export function attachMove() {
  if (el('mv-wsend')) el('mv-wsend').onclick = wifiSend;
  if (el('mv-wget')) el('mv-wget').onclick = wifiGet;
  if (el('mv-out')) el('mv-out').onclick = sendFlow;
  if (el('mv-in')) el('mv-in').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) receiveFlow(f); };
}

async function sendFlow() {
  if (!V.state().unlocked) { modal('<h2>Unlock first</h2><p class="muted">Unlock your wallet, then come back to move it.</p>', { label: 'Unlock first' }); return; }
  const kp = (await V.keyPassphrase()).on;
  modal(`<div class="eyebrow">MOVE OR SYNC</div><h2>Save a move file</h2>
   <p class="muted">The file holds your master keys, encrypted with the passphrase you choose here. Anyone with the file and the passphrase can take your funds. Keep both safe and delete the file after the move.</p>
   <form id="mv-f" novalidate>${pw('mv-pw', 'DEVICE PASSWORD', 'current-password')}${kp ? pw('mv-kp', 'KEY PASSPHRASE') : ''}
   ${pw('mv-p1', 'FILE PASSPHRASE · AT LEAST 12 CHARACTERS', 'new-password')}${pw('mv-p2', 'REPEAT FILE PASSPHRASE', 'new-password')}
   <p class="error" id="mv-err" role="alert"></p><button class="btn primary" id="mv-go" type="submit">Encrypt and save</button></form>`, { label: 'Save a move file' });
  el('mv-f').onsubmit = async e => {
    e.preventDefault(); const err = el('mv-err'), go = el('mv-go'); err.textContent = '';
    const p1 = el('mv-p1').value, p2 = el('mv-p2').value;
    if (p1.length < 12) { err.textContent = 'Use at least 12 characters for the file passphrase.'; return; }
    if (p1 !== p2) { err.textContent = 'The file passphrases do not match.'; return; }
    const password = el('mv-pw').value, passphrase = kp ? el('mv-kp').value : null; el('mv-pw').value = ''; if (kp) el('mv-kp').value = '';
    busy(go, true, 'Encrypting… this takes a few seconds');
    let bytes = null;
    try {
      const b = await buildBundle({ password, passphrase, contacts: readContacts(), pendingFor });
      bytes = M.bundleBytes(b); b.wallets.forEach(w => { w.master_hex = ''; });
      const file = await M.sealFile(p1, bytes); el('mv-p1').value = el('mv-p2').value = '';
      const url = URL.createObjectURL(new Blob([file], { type: 'application/octet-stream' })), a = document.createElement('a');
      a.href = url; a.download = `Parano1d-move-${stamp()}.p1wbackup`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setHTML(el('mv-f'), `<p><b>Saved.</b> ${b.wallets.length} wallet${b.wallets.length === 1 ? '' : 's'}, ${b.contacts.length} contact${b.contacts.length === 1 ? '' : 's'}, ${b.watch_only.length} watched.</p><p class="muted">Open it on the new device with the same file passphrase, then delete the file.</p><button class="btn" type="button" id="mv-done">Done</button>`);
      el('mv-done').onclick = closeModal;
    } catch (x) { err.textContent = /incorrect password/i.test(x.message) ? 'Wrong password.' : x.message; busy(go, false, 'Encrypt and save'); }
    finally { if (bytes) bytes.fill(0); }
  };
}

async function receiveFlow(file) {
  if (file.size > MAX_FILE || file.size < 80) { modal('<h2>Not a move file</h2><p class="error">This file is not a Parano1d move file.</p>', { label: 'Not a move file' }); return; }
  const data = new Uint8Array(await file.arrayBuffer());
  modal(`<div class="eyebrow">MOVE OR SYNC</div><h2>Open the move file</h2><p class="muted">${esc(file.name.slice(0, 80))}</p>
   <form id="mv-o" novalidate>${pw('mv-op', 'FILE PASSPHRASE')}<p class="error" id="mv-oerr" role="alert"></p><button class="btn primary" id="mv-ogo" type="submit">Open</button></form><div id="mv-plan"></div>`, { label: 'Open a move file', onClose: () => data.fill(0) });
  el('mv-o').onsubmit = async e => {
    e.preventDefault(); const err = el('mv-oerr'), go = el('mv-ogo'); err.textContent = ''; busy(go, true, 'Checking…');
    let plan;
    try { const p = el('mv-op').value; el('mv-op').value = ''; const json = await M.openFile(p, data); plan = checkBundle(M.parseBundle(json)); json.fill(0); }
    catch (x) { err.textContent = x.message || 'This file could not be opened.'; busy(go, false, 'Open'); return; }
    el('mv-o').hidden = true; await showPlan(plan);
  };
}

async function showPlan(plan, afterSave = null) {
  const { add, skip, room, fresh } = await planImport(plan), unlocked = V.state().unlocked;
  const ready = fresh || unlocked;
  const msgs = plan.chats.reduce((n, c) => n + c.packets.length, 0);
  setHTML(el('mv-plan'), `<ul class="mv-sum">
    <li><b>${add.length}</b> new wallet${add.length === 1 ? '' : 's'}${skip ? ` · ${skip} already here` : ''}</li>
    <li><b>${plan.contacts.length}</b> contact${plan.contacts.length === 1 ? '' : 's'} to check · <b>${plan.watch.length}</b> watched address${plan.watch.length === 1 ? '' : 'es'}${msgs ? ` · <b>${msgs}</b> messages` : ''}</li></ul>
    ${add.length > room ? `<p class="error">This browser holds ${V.MAX_WALLETS} wallets; there is room for ${room}. Nothing will be saved.</p>` : ''}
    ${!ready ? '<p class="error">Unlock your wallet first, then open the file again.</p>' : `<form id="mv-i" novalidate>
      ${fresh ? `<p class="muted">This browser has no wallet yet. Choose a device password and PIN; the keys are encrypted with them at once.</p>${pw('mv-np', 'NEW DEVICE PASSWORD · AT LEAST 12 CHARACTERS', 'new-password')}${pw('mv-np2', 'REPEAT PASSWORD', 'new-password')}` : ''}
      ${pw('mv-pin', fresh ? 'NEW PIN · 6 DIGITS' : 'YOUR PIN')}
      <p class="error" id="mv-ierr" role="alert"></p><button class="btn primary" id="mv-igo" type="submit"${add.length > room ? ' disabled' : ''}>Add to this browser</button></form>`}`);
  if (el('mv-pin')) el('mv-pin').inputMode = 'numeric';
  if (!el('mv-i')) return;
  el('mv-i').onsubmit = async e => {
    e.preventDefault(); const err = el('mv-ierr'), go = el('mv-igo'); err.textContent = '';
    const pin = el('mv-pin').value; let password = null;
    if (fresh) { password = el('mv-np').value; if (password !== el('mv-np2').value) { err.textContent = 'The passwords do not match.'; return; } const p = V.passwordProblem(password) || V.pinProblem(pin); if (p) { err.textContent = p; return; } }
    busy(go, true, 'Adding…');
    try {
      const r = await importPlan(plan, { password, pin, importInvitations }); if (afterSave) await afterSave().catch(() => {});
      plan.wallets.forEach(w => { w.hex = ''; });
      setHTML(el('mv-plan'), `<p><b>Done.</b> Added ${r.wallets} wallet${r.wallets === 1 ? '' : 's'}, ${r.contacts} contact${r.contacts === 1 ? '' : 's'}, ${r.watched} watched${r.messages ? `, ${r.messages} messages` : ''}.${r.refusedContacts ? ` ${r.refusedContacts} contact invitation${r.refusedContacts === 1 ? '' : 's'} failed the signature check and ${r.refusedContacts === 1 ? 'was' : 'were'} left out.` : ''}</p>
        ${plan.keyPassphrase ? '<p class="muted">Your other device uses a key passphrase. Set one here too: Settings › Wallet › Key passphrase.</p>' : ''}<p class="muted">Delete the move file now.</p><button class="btn" type="button" id="mv-idone">Done</button>`);
      el('mv-idone').onclick = () => { closeModal(); location.hash = '#Wallet'; };
    } catch (x) { err.textContent = x.message; busy(go, false, 'Add to this browser'); }
  };
}

const STEP = (eyebrow, title, body) => `<div class="eyebrow">${eyebrow}</div><h2>${title}</h2>${body}`;
function wifiUi(kind) {
  let pending = null;
  const qrBox = t => { let svg; try { svg = qrSvg(t); } catch { svg = '<p class="error">The QR code could not be drawn.</p>'; } return `<div class="qr-box mv-qr">${svg}</div>`; };
  return {
    showQr: t => setHTML(el('mv-w'), `${qrBox(t)}<p class="muted">${kind === 'send' ? 'On your phone, open Settings › Move or sync devices › Get wallets from my other device, and scan this code.' : 'On your phone, open Settings › Move or sync devices › Send my wallets, and scan this code.'}</p><p class="help">Waiting for your phone… The code works once and for 10 minutes.</p>`),
    showMyCode: c => { const n = el('mv-mine'); const html = `<p class="muted">Type this code on your phone:</p><p class="mv-code">${M_show(c)}</p>`; if (n) setHTML(n, html); else setHTML(el('mv-w'), `<div id="mv-mine">${html}</div><div id="mv-ask"></div>`); },
    askTheirCode: () => new Promise(res => {
      if (!el('mv-ask')) setHTML(el('mv-w'), `<div id="mv-mine"></div><div id="mv-ask"></div>`);
      setHTML(el('mv-ask'), `<form id="mv-cf" novalidate><label class="input-label" for="mv-c">TYPE THE 6-DIGIT CODE SHOWN ON YOUR PHONE</label><input id="mv-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7"><p class="error" id="mv-cerr" role="alert"></p><button class="btn primary" type="submit">Check code</button></form>`);
      pending = res; el('mv-cf').onsubmit = e => { e.preventDefault(); const v = el('mv-c').value; el('mv-c').value = ''; const r = pending; pending = null; r(v); };
    }),
    codeOk: msg => { const a = el('mv-ask'); if (a) setHTML(a, `<p class="mv-ok">${esc(msg)}</p>`); },
    wrongCode: () => { const e = el('mv-cerr'); if (e) e.textContent = 'That code does not match. Check your phone and type it again.'; },
    progress: n => { const p = el('mv-prog'); if (p) p.textContent = `Received ${(n / 1048576).toFixed(1)} MB…`; },
  };
}
const M_show = c => esc(`${c.slice(0, 3)} ${c.slice(3)}`);
async function wifiSend() {
  if (!V.state().unlocked) { modal('<h2>Unlock first</h2><p class="muted">Unlock your wallet, then come back.</p>', { label: 'Unlock first' }); return; }
  const kp = (await V.keyPassphrase()).on; let link = null;
  modal(STEP('MOVE OR SYNC · WI-FI', 'Send my wallets to my phone', `<p class="muted">Your keys are copied too. Only continue if the phone is yours and in front of you. Your wallets stay on this computer.</p>
    <form id="mv-wa" novalidate>${pw('mv-wpw', 'DEVICE PASSWORD', 'current-password')}${kp ? pw('mv-wkp', 'KEY PASSPHRASE') : ''}<p class="error" id="mv-werr" role="alert"></p><button class="btn primary" type="submit">Show the QR code</button></form><div id="mv-w"></div>`),
    { label: 'Send my wallets', onClose: () => link?.close() });
  el('mv-wa').onsubmit = async e => {
    e.preventDefault(); const password = el('mv-wpw').value, passphrase = kp ? el('mv-wkp').value : null; el('mv-wpw').value = ''; if (kp) el('mv-wkp').value = '';
    try { const w = (await V.wallets())[0]; await V.revealBackup(w.id, password, passphrase).then(r => { r.masterHex = ''; }); } catch (x) { el('mv-werr').textContent = /incorrect password/i.test(x.message) ? 'Wrong password.' : x.message; return; }
    el('mv-wa').hidden = true; link = W.appLink();
    try {
      await W.send(link, wifiUi('send'), async () => M.bundleBytes(await buildBundle({ password, passphrase, contacts: readContacts(), pendingFor })));
      setHTML(el('mv-w'), '<p><b>Done.</b> Your wallets are now on both devices.</p><button class="btn" type="button" id="mv-wdone">Done</button>'); el('mv-wdone').onclick = closeModal;
    } catch (x) { setHTML(el('mv-w'), `<p class="error">${esc(x.message)}</p><button class="btn" type="button" id="mv-wagain">Start again</button>`); el('mv-wagain').onclick = wifiSend; }
  };
}
async function wifiGet() {
  let link = W.appLink();
  modal(STEP('MOVE OR SYNC · WI-FI', 'Get wallets from my phone', '<div id="mv-w"><p class="help">Preparing…</p></div><p class="help" id="mv-prog"></p><div id="mv-plan"></div>'), { label: 'Get wallets', onClose: () => link?.close() });
  try {
    const r = await W.receive(link, wifiUi('get'));
    let plan; try { plan = checkBundle(M.parseBundle(r.bundle)); } finally { r.bundle.fill(0); }
    setHTML(el('mv-w'), '<p><b>Your phone\'s wallets arrived.</b> Everything was checked; nothing is saved until you add it.</p>'); el('mv-prog').textContent = '';
    await showPlan(plan, async () => { await r.done(); await link.close(); });
  } catch (x) { setHTML(el('mv-w'), `<p class="error">${esc(x.message)}</p><button class="btn" type="button" id="mv-wagain">Start again</button>`); el('mv-wagain').onclick = wifiGet; await link.close(); }
}
