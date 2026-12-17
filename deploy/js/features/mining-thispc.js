import { DASHBOARD, NODE_P2P_PORT } from '../core/local-ports.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { el, esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listDevices } from '../core/device.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { qrSvg } from './receive.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { rigCard, updatedLine, rigProblemHtml, localGpuProblem } from './rig-card.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const SITE_PAIR = 'https://parano1dworld.com/#Mining/pair/';
const BUSY = ['starting', 'downloading', 'verifying', 'waiting', 'running', 'installing', 'pairing'];
const MODE = { 'cpu-solo': 'CPU (solo, own node)', 'gpu-pool': 'GPU (pool)', 'gpu-solo-pool': 'GPU (solo pool)' };
const remoteKey = 'p1w_thispc_remote';
const remoteOk = () => { try { return localStorage.getItem(remoteKey); } catch { return null; } };
const setRemote = v => { try { localStorage.setItem(remoteKey, v); } catch {} };
let timer = null, lastJob = null;

async function call(path, body) {
  const r = await fetch('/local/mining/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const j = await r.json().catch(() => ({ ok: false, error: 'Bad response from the app' }));
  if (!r.ok || j.ok === false) throw new Error(j.error || 'Request failed');
  return j;
}

function jobText(j) {
  const secs = Math.round((Date.now() - j.since) / 1000), what = { install: 'Installing', update: 'Updating', uninstall: 'Removing' }[j.action] || 'Working';
  return {
    starting: `${what}…`,
    downloading: j.detail === 'node' ? 'Downloading the official Parano1d node (about 110 MB)…' : 'Downloading the mining kit from parano1dworld.com…',
    verifying: j.detail === 'node' ? 'Checking the node\'s fingerprint and this computer\'s processor…' : 'Checking the kit\'s Parano1d World signature and every file\'s fingerprint…',
    installing: 'Setting up the mining dashboard to run in the background…',
    waiting: secs < 20 ? 'Windows asks "Do you want to allow this app to make changes to your device?" Choose Yes.' : 'Still waiting for Windows\' permission prompt. It may be behind this window, or on the PC\'s own screen if you use a remote-desktop app: click Yes there.',
    running: `${what} with Windows' permission. This takes a few minutes the first time; keep this window open.`,
    pairing: 'Starting the mining dashboard and connecting this app to it…',
    done: j.action === 'uninstall' ? 'Mining was removed from this computer.' + (j.result?.keptChain ? ' The downloaded blockchain copy was kept.' : '') : j.action === 'update' ? 'Miner updated. Settings, wallets and paired devices were kept; start mining again when you\'re ready.' : j.result?.startFailed ? 'Mining is installed on this computer, but it did not start yet. Open the Parano1d Mining dashboard and press Start.' : 'Mining is installed on this computer.',
    declined: 'Windows permission was declined or closed, so nothing changed.',
    failed: 'Stopped: ' + (j.error || 'unknown error'),
  }[j.state] || '';
}

function phoneSection(pc, paired, remote, busy) {
  const on = pc.enabled === true;
  return `<section class="tp-phone-ctl" aria-label="Control from a phone">
   <div class="st-row tp-sw"><span class="st-ic">${svgIcon('Network')}</span><span class="st-txt"><b id="tp-pc-l">Allow control from a phone</b><small>${on ? `On${pc.since ? ' since ' + esc(new Date(pc.since).toLocaleDateString()) : ''}. Paired phones can start, stop and tune mining here.` : 'Off. Phones can\'t reach this computer, and pairing is closed.'}</small></span><button type="button" class="st-switch" id="tp-pc" role="switch" aria-checked="${on}" aria-labelledby="tp-pc-l" ${busy ? 'disabled' : ''}><span></span></button></div>
   <div class="tp-notice" id="tp-pc-notice" role="alertdialog" aria-labelledby="tp-pc-nt" hidden><b id="tp-pc-nt">Turn on phone control?</b><p id="tp-pc-text"></p><div class="rig-actions"><button type="button" class="btn primary" id="tp-pc-yes" disabled>Yes, allow phone control</button><button type="button" class="btn subtle" id="tp-pc-no">Cancel</button></div><p class="muted small" id="tp-pc-msg" aria-live="polite"></p></div>
   ${on ? `<div class="rig-actions">${!paired ? `<button class="btn" id="tp-pair" ${busy ? 'disabled' : ''}>Check phone access</button>` : ''}<button class="btn" id="tp-phone" ${busy ? 'disabled' : ''}>Pair a phone (QR)</button></div><div id="tp-qr" hidden></div>${remote === '0' ? '<p class="muted small">This computer couldn\'t be reached through parano1dworld.com at the last check.</p>' : ''}` : ''}
  </section>`;
}
function wirePhone(box, again) {
  const sw = el('tp-pc'); if (!sw) return;
  let timer = null, readTimer = null;
  const close = (msg = '') => { clearTimeout(timer); clearTimeout(readTimer); const y = el('tp-pc-yes'); if (y) y.disabled = true; el('tp-pc-notice').hidden = true; if (msg) el('tp-job').textContent = msg; };
  sw.onclick = async () => {
    sw.disabled = true;
    try {
      if (sw.getAttribute('aria-checked') === 'true') { await call('phone-control/off', {}); setRemote(''); el('tp-job').textContent = 'Phone control is off. Paired phones are kept but can do nothing until you turn it on again.'; return again(); }
      const r = await call('phone-control/request', {}); if (r.enabled) return again();
      el('tp-pc-text').textContent = r.notice; el('tp-pc-msg').textContent = ''; el('tp-pc-notice').hidden = false;
      clearTimeout(readTimer); el('tp-pc-yes').disabled = true; readTimer = setTimeout(() => { const y = el('tp-pc-yes'); if (y) { y.disabled = false; y.focus(); } }, 2200);
      timer = setTimeout(() => close('The confirmation expired; phone control stays off.'), Math.min(120000, Math.max(5000, (Date.parse(r.expiresAt) || 0) - Date.now())));
    } catch (e) { el('tp-job').textContent = e.message; } finally { sw.disabled = false; }
  };
  el('tp-pc-no').onclick = () => close('Phone control stays off.');
  el('tp-pc-yes').onclick = async () => {
    el('tp-pc-yes').disabled = true;
    try { await call('phone-control/confirm', { confirm: 'ALLOW' }); close('Phone control is on. Pair your phone with the QR below.'); again(); }
    catch (e) { el('tp-pc-msg').textContent = e.message; setTimeout(() => close(), 2500); }
  };
}

export async function thisComputerCard(box, { pairWith, refresh }, { recheck = false } = {}) {
  if (!box) return;
  clearTimeout(timer);
  let st;
  try { st = await call('status' + (recheck ? '?check=1' : '')); } catch (e) { setHTML(box, `<span class="section-kicker">THIS COMPUTER</span><h3>Mining on this computer</h3><p class="error">${esc(e.message)}</p>`); return; }
  if (!st.supported) { setHTML(box, '<span class="section-kicker">THIS COMPUTER</span><h3>Mining on this computer</h3><p class="muted">There is no official Parano1d node for this computer\'s processor, so mining can\'t be installed here.</p>'); return; }
  const win = st.platform === 'win32';
  const job = st.job, busy = job && BUSY.includes(job.state);
  if (job?.state === 'done' && job.action === 'install' && lastJob?.state !== 'done') {
  }
  if (job?.state === 'done' && lastJob && lastJob.state !== 'done' && job.action !== 'install') refresh?.();
  lastJob = job;
  const status = job ? `<p class="${job.state === 'failed' ? 'error' : 'muted'}" role="status" id="tp-job">${esc(jobText(job))}</p>` : '<p class="muted" role="status" id="tp-job"></p>';

  const gpuIssue = win && !st.installed ? localGpuProblem(st.hw) : null, gpuOk = !gpuIssue;
  if (!st.installed) {
    const wallets = listAccounts().filter(a => a.role !== 'game');
    setHTML(box, `<span class="section-kicker">THIS COMPUTER</span><h3>Install mining on this computer</h3>
     <p class="muted">${win ? 'The app downloads the signed rig kit, checks it, and installs the mining dashboard and miner after Windows asks your permission.' : 'The app downloads the official Parano1d node, checks its fingerprint and your processor, and runs mining in the background for your user account only (no administrator password).'} Nothing else on this computer is changed.</p>
     ${wallets.length ? `<form id="tp-form" class="form-stack" novalidate>
      ${win ? `<fieldset class="tp-kind"><legend class="input-label">WHAT MINES</legend>
       <label class="check-row"><input type="radio" name="tp-kind" value="gpu" ${gpuOk ? 'checked' : 'disabled'}/> NVIDIA graphics card (GPU, pool)${gpuOk ? '' : ' · unavailable here'}</label>
       <label class="check-row"><input type="radio" name="tp-kind" value="cpu" ${gpuOk ? '' : 'checked'}/> Processor (CPU, solo with its own node)</label></fieldset>
       ${gpuIssue ? rigProblemHtml(gpuIssue, { checkId: 'tp-check' }) : ''}${st.hw?.laptop ? '<p class="muted small">Mining makes laptops run hot and drains the battery. Keep it plugged in and on a hard surface. It uses half the processor and stops on battery.</p>' : ''}` : `<input type="hidden" name="tp-kind" value="cpu"/><p class="muted small">This computer mines with its processor (CPU), solo, with its own copy of the Parano1d node. The node downloads the blockchain first, then mines.</p>`}
      <label class="check-row" id="tp-p2p-row" ${win ? 'hidden' : ''}><input type="checkbox" id="tp-p2p"/> Let other nodes connect in${win ? ' (opens the P2P port in Windows Firewall)' : ` (port ${NODE_P2P_PORT}; your system may ask to allow incoming connections)`}</label>
      <label class="input-label" for="tp-payout">PAYOUT ADDRESS</label><select id="tp-payout">${wallets.map(a => `<option value="${esc(a.address)}">${esc(a.nickname || 'Wallet')} · ${esc(a.address.slice(0, 8))}…${esc(a.address.slice(-6))}</option>`).join('')}</select>
      <label class="check-row"><input type="checkbox" id="tp-start" checked/> Start mining when it's installed</label>
      <button class="btn primary" type="submit" id="tp-install" ${busy ? 'disabled' : ''}>Install mining</button></form>`
      : '<p class="muted">Create or restore a wallet in this app first: mining rewards need a wallet to go to.</p>'}
     ${status}`);
    const f = el('tp-form');
    if (f) {
      const kind = () => (f.querySelector('input[name=tp-kind]:checked') || f.querySelector('input[name=tp-kind]'))?.value;
      f.querySelectorAll('input[type=radio][name=tp-kind]').forEach(r => r.onchange = () => { el('tp-p2p-row').hidden = kind() !== 'cpu'; });
      if (win) el('tp-p2p-row').hidden = kind() !== 'cpu';
      if (el('tp-check')) el('tp-check').onclick = () => thisComputerCard(box, { pairWith, refresh }, { recheck: true });
      f.onsubmit = async e => {
        e.preventDefault(); el('tp-install').disabled = true;
        try { await call('install', { kind: kind(), p2p: el('tp-p2p').checked, payout: el('tp-payout').value, label: el('tp-payout').selectedOptions[0]?.textContent.split(' · ')[0] || '', start: el('tp-start').checked }); }
        catch (x) { el('tp-job').textContent = x.message; el('tp-install').disabled = false; return; }
        thisComputerCard(box, { pairWith, refresh });
      };
    }
  } else {
    const paired = (await listDevices()).length > 0, remote = remoteOk();
    let ctl = null, ctlErr = null;
    if (st.dashboard) { try { ctl = await call('control'); } catch (e) { ctlErr = e.message; } }
    const dashName = win ? 'Open "Parano1d Mining" from the desktop or restart the computer.' : 'Press Update Miner to restart it.';
    setHTML(box, `<span class="section-kicker">THIS COMPUTER</span>${ctl ? '' : '<h3>Mining is installed here</h3>'}
     ${!st.dashboard ? `<p class="muted">The mining dashboard is not running. ${dashName}</p>` : ctl ? `${rigCard({ name: 'This computer', state: ctl.running ? 'mining' : 'idle', hashrate: ctl.hashrate || (ctl.mode === 'cpu-solo' ? 'starting (the node syncs first)' : null), accepted: ctl.accepted ?? undefined, rejected: ctl.rejected, startedAt: ctl.startedAt, mode: ctl.mode, pool: ctl.pool, worker: ctl.worker, payout: ctl.payout || null })}
       ${ctl.note ? `<p class="muted small">${esc(ctl.note)}</p>` : ''}${ctl.problem ? rigProblemHtml(ctl.problem, { checkId: 'tp-check' }) : ''}` : `<p class="error">${esc(ctlErr || 'The dashboard did not answer.')}</p>`}
     ${st.updateAvailable ? '<p class="muted"><b>Update Miner available.</b> Updating keeps your settings, wallets and paired devices; mining stops while files are replaced.</p>' : st.latest ? '<p class="muted small">The miner is up to date.</p>' : ''}
     <div class="rig-actions">
      ${ctl ? (ctl.running ? `<button class="btn" id="tp-stop" ${busy ? 'disabled' : ''}>Stop mining</button>` : `<button class="btn primary" id="tp-start" ${busy ? 'disabled' : ''}>Start mining</button>`) : ''}
      ${st.updateAvailable ? `<button class="btn ${ctl ? '' : 'primary'}" id="tp-update" ${busy ? 'disabled' : ''}>Update Miner</button>` : ''}
      ${st.dashboard && win ? `<a class="btn subtle aslink" href="${DASHBOARD}" target="_blank" rel="noopener noreferrer">Open dashboard</a>` : ''}
     </div>
     ${ctl ? updatedLine() : ''}
     <p class="muted small">This app controls the miner on this computer directly; no pairing is needed here.</p>
     ${ctl?.phoneControl ? phoneSection(ctl.phoneControl, paired, remote, busy) : ''}
     ${status}
     <details class="tp-remove"><summary>Remove mining from this computer</summary>
      <p class="muted small">${win ? 'Removes the mining dashboard, the miner, their shortcuts and start-up tasks, and the node the kit installed.' : 'Removes the background service, the node program and the dashboard settings this app installed.'} Your wallets and any other mining software on this computer are never touched.</p>
      <label class="check-row"><input type="checkbox" id="tp-chain"/> Also delete the downloaded blockchain copy</label>
      <label class="input-label" for="tp-confirm">TYPE UNINSTALL TO CONFIRM</label><input id="tp-confirm" autocomplete="off" spellcheck="false" placeholder="UNINSTALL"/>
      <button class="btn danger-btn" id="tp-remove" ${busy ? 'disabled' : ''}>Remove mining</button></details>`);
    const again = () => thisComputerCard(box, { pairWith, refresh });
    const go = async (path, body) => { box.querySelectorAll('button').forEach(b => { b.disabled = true; }); try { await call(path, body); } catch (x) { el('tp-job').textContent = x.message; } again(); };
    if (el('tp-update')) el('tp-update').onclick = () => go('update', {});
    if (el('tp-start')) el('tp-start').onclick = () => go('start', {});
    if (el('tp-stop')) el('tp-stop').onclick = () => go('stop', {});
    if (el('tp-check')) el('tp-check').onclick = () => go('check', {});
    if (el('tp-remove')) el('tp-remove').onclick = () => { if (el('tp-confirm').value.trim().toUpperCase() !== 'UNINSTALL') { el('tp-job').textContent = 'Type UNINSTALL to confirm.'; return; } go('uninstall', { confirm: 'UNINSTALL', deleteChain: el('tp-chain').checked }); };
    wirePhone(box, again);
    if (el('tp-pair')) el('tp-pair').onclick = async () => { el('tp-pair').disabled = true; try { const { code } = await call('pair-code', {}); await pairWith(code, 'Desktop Wallet'); setRemote('1'); refresh?.(); } catch { setRemote('0'); } again(); };
    if (el('tp-phone')) el('tp-phone').onclick = async () => {
      const q = el('tp-qr');
      try { const { code } = await call('pair-code', {}); setHTML(q, `<div class="qr-box">${qrSvg(SITE_PAIR + code).replace('QR code of the public address', 'Pairing QR for a phone')}</div><p class="muted small">Scan with your phone's camera. Or type <b class="mono">${esc(code)}</b> on the phone's Mining page. The code works once and expires in a few minutes.</p>`); q.hidden = false; }
      catch (x) { el('tp-job').textContent = x.message; }
    };
  }
  const tick = () => {
    if (!box.isConnected) return;
    if (!busy && (box.querySelector('details[open]') || box.contains(document.activeElement))) { timer = setTimeout(tick, 10000); return; }
    thisComputerCard(box, { pairWith, refresh });
  };
  timer = setTimeout(tick, busy ? 2000 : 10000);
}
