import { heading, el, esc, ext } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { DASHBOARD } from '../core/local-ports.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, isWorkerLabel, isGpuIdList } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { loadDevice, saveDevice, forgetDevice, newKeyPair, signCommand, listDevices, setActiveRig } from '../core/device.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ago } from './explorer.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { wizardShell, attachWizard } from './mining-setup.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { APP_LINKS, IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { thisComputerCard } from './mining-thispc.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { rigCard, updatedLine, addComputerRow, miningHeader, rigProblemHtml } from './rig-card.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const POOLS = { 'gbpool-ssl': 'GB Pool · TLS', gbpool: 'GB Pool · standard', innovlab: 'InnovLab', 'luckypool-us': 'LuckyPool · US', suprnova: 'Suprnova', 'rplant-na': 'RPlant · North America' };

export function toRigConfig(s) {
  return { payoutAddress: normalizeAddress(s.payout), worker: s.worker, cpuThreads: Number(s.threads), gpuDevices: s.devices, gpuMode: s.profile, pool: s.method === 'solo-pool' ? 'gbpool-solo' : s.pool, preferredMode: s.device === 'cpu' ? 'cpu-solo' : (s.method === 'solo-pool' ? 'gpu-solo-pool' : 'gpu-pool') };
}
export function validateMining(s) {
  if (!isPublicAddress(s.payout)) return 'Enter a valid public o1… payout address. Never a secret or recovery phrase.';
  if (!isWorkerLabel(s.worker)) return 'Worker label: 1–24 letters, numbers, _ or -.';
  if (s.device === 'gpu' && !isGpuIdList(s.devices)) return 'GPU IDs: comma-separated numbers 0–31.';
  if (s.device === 'cpu' && !(Number.isInteger(+s.threads) && +s.threads >= 1 && +s.threads <= 256)) return 'CPU threads: 1–256.';
  if (!(s.pool in POOLS)) return 'Choose a listed pool.';
  return '';
}
const metric = (id, label, kind) => `<article id="${id}"><span>${label}</span><strong>—</strong><small>${provenanceBadge(kind)}</small></article>`;
const UNINSTALL = `<p class="muted">As easy as installing: one click, and it removes only what the rig kit put on that computer.</p>
 <a class="btn danger-btn aslink" id="mine-uninstall" href="${DASHBOARD}#uninstall" target="_blank" rel="noopener noreferrer">Uninstall automatically</a>
 <ol class="ms-prompts small"><li>Open this page <b>on the mining computer</b> and press <b>Uninstall automatically</b>. Your mining dashboard opens at Uninstall and signs in by itself.</li><li>Type <b>UNINSTALL</b> in the box and press <b>Uninstall now</b>.</li><li>"Do you want to allow this app to make changes to your device?" → <b>Yes</b>. No other questions: it finishes by itself and the dashboard stops answering when done. Using a remote-desktop app such as RustDesk? It may not show this prompt: click Yes on the PC itself, or use the app's Request Elevation.</li><li>Back here, press <b>Unpair</b> for that computer.</li></ol>
 <p class="muted small">It stops mining, puts GPU power back to default and removes the dashboard, the GPU miner, the shortcuts and its Apps entry. If the rig kit added a CPU-mining node, that is removed too, but its chain copy (about 12 GB) is kept so a reinstall is quick. Never touched: your wallets, other miners (NOID-GPU, SRBMiner and others), the explorer gateway and any node that feeds it, a node that was there before, your tunnel, Node.js and every other file.</p>
 <details class="small"><summary>Uninstall from Windows instead</summary><p class="muted small"><b>Settings → Apps → Installed apps → Parano1d World Mining → ⋯ → Uninstall</b> (or Start menu → <b>Uninstall Parano1d Mining</b>), then answer each question and press <b>Enter</b>:</p><ul class="ms-prompts small"><li>"Uninstall now?" → type <b>Y</b>.</li><li>"Do you want to allow this app to make changes…?" → <b>Yes</b>.</li><li>Only if the kit added a CPU node: "Also delete its chain copy?" → <b>Y</b> frees about 12 GB, <b>N</b> keeps it.</li><li>"Press Enter to close" → <b>Enter</b>.</li></ul></details>
`;
export default {
  title: 'Mining',
  render: () => `<section class="mine-hero" aria-labelledby="mine-title"><div class="mine-hero-art"><img class="mine-emblem" src="/brand/mining-emblem-512.png?v=${ASSET_V}" alt="Parano1d World Mining" width="260" height="260"/></div>
  <div class="mine-hero-copy"><span class="section-kicker">PARANO1D WORLD / MINING</span><h1 id="mine-title">Mine NOID. Stay in control.</h1><p>Mine with an NVIDIA graphics card or any computer's CPU. Mining runs on your own computer in the background, never on this site, and keeps going when this page or the browser is closed.</p>
  <div class="mine-pills"><span>${svgIcon('Security')} Checksum-verified miners</span><span>${svgIcon('Mining')} GPU power &amp; CPU threads</span><span>${svgIcon('Network')} Phone control</span><span>${svgIcon('Settings')} Heat &amp; battery safety</span></div></div></section>
  <section class="mine-open" aria-label="Open your mining dashboard"><div><b>Already installed?</b><span class="muted"> On the mining computer, open your dashboard and press <b>Sign me in on this computer</b>: no code to type. The Parano1d Mining shortcut on the Desktop does the same.</span></div>
   <a class="btn primary" id="mine-open-dash" href="${DASHBOARD}" target="_blank" rel="noopener noreferrer">Open my mining dashboard</a></section>
  <div class="mining-metrics" id="mining-metrics">${metric('m-hash', 'HASHRATE', 'miner-reported')}${metric('m-shares', 'SHARES OK / REJECTED', 'miner-reported')}${metric('m-up', 'UPTIME', 'miner-reported')}${metric('m-gpu', 'HOTTEST GPU', 'miner-reported')}</div>
  <p class="muted metric-note" id="metric-note">Live figures appear once this device is paired with your rig. — means not connected, never zero. Hashrate is not earnings: rewards show at your address in the <a class="xp-link" id="payout-link" href="#Explorer">Explorer</a>.</p>
  <div class="mining-layout"><div class="mining-main-col">${wizardShell()}</div>
  <section class="mining-side-stack">${IS_DESKTOP_APP ? '<article class="mining-side-card" id="rig-local" aria-live="polite"><span class="section-kicker">THIS COMPUTER</span><h3>Mining on this computer</h3><p class="muted">Checking…</p></article>' : ''}<article class="mining-side-card" id="rig-remote" aria-live="polite"><span class="section-kicker">CONTROL YOUR RIG</span><h3>Start &amp; stop from anywhere</h3><p class="muted">Loading…</p></article>
  <details class="mining-side-card mine-uninstall"><summary><span class="section-kicker">UNINSTALL</span><h3>Remove the miner</h3></summary>${UNINSTALL}</details></section></div>
  <section class="mining-guide"><div class="section-top"><h2>Supported mining routes</h2><span class="fine-label">EXTERNAL REFERENCES ↗</span></div><div class="mining-guide-grid">
   <a href="https://docs.parano1d.org/mining" target="_blank" rel="noopener noreferrer"><b>CPU solo with the official node ↗</b><p>The node's built-in miner: <code>--mode miner --cpu-threads N</code>. Solo: a full block reward each time your node finds a block.</p></a>
   <a href="https://github.com/gustlborg/gb-parano1d-miner/releases" target="_blank" rel="noopener noreferrer"><b>NVIDIA GPU miner ↗</b><p>Multi-GPU, named pools, solo-pool, per-device selection. Discloses a 2% developer fee. The rig kit verifies every download against the release checksums.</p></a>
  </div></section>
  <section class="mining-guide mining-reqs" id="mining-requirements"><div class="section-top"><h2>Mining requirements and fixes</h2></div>
  <ul><li><b>GPU mining:</b> an NVIDIA graphics card (GeForce GTX 1000 series or newer) with a recent NVIDIA driver, on Windows 10 or 11 (64-bit).</li>
  <li><b>CPU mining:</b> any 64-bit Windows PC. It's much slower and mines solo, so rewards are occasional and not guaranteed.</li>
  <li><b>Not supported:</b> AMD or Intel graphics for GPU mining; mining setup on macOS and Linux for now.</li>
  <li><b>Which graphics card do I have?</b> Open Task Manager → Performance → GPU.</li></ul>
  <h3>If something goes wrong</h3>
  <dl class="mining-fixes">
  <dt>No NVIDIA card</dt><dd>Mine with your processor, or add an NVIDIA card (desktop PCs only), then press Check again.</dd>
  <dt>NVIDIA driver too old or missing</dt><dd>Install the Game Ready or Studio driver for your card from <a href="https://www.nvidia.com/en-us/drivers/" target="_blank" rel="noopener noreferrer">nvidia.com ↗</a>, restart, then press Check again.</dd>
  <dt>The graphics driver didn't start the miner</dt><dd>Restart the computer. If it happens again, reinstall the NVIDIA driver with Clean install, then press Check again.</dd>
  <dt>Laptop with NVIDIA and Intel graphics</dt><dd>Settings → System → Display → Graphics: set Parano1d Mining to High performance, then press Check again.</dd>
  <dt>Another program is using the card</dt><dd>Close it or stop its mining, then press Start.</dd>
  <dt>Card too hot</dt><dd>Clean the fans and improve airflow, or lower GPU power on the Controls card. With Auto-restart on, mining resumes once it cools.</dd>
  <dt>Pool can't be reached</dt><dd>Check the computer is online; a firewall or VPN may be blocking it. The miner keeps trying every minute.</dd>
  <dt>Not enough memory on the card</dt><dd>Mine with your processor instead.</dd>
  <dt>Paused on battery</dt><dd>Plug in, or turn off Stop on battery in Settings. Mining makes laptops run hot; keep it on a hard surface.</dd>
  <dt>Windows' permission prompt was declined</dt><dd>Press Install again and choose Yes.</dd>
  </dl>
  <p class="muted small">The mining dashboard shows the same message and buttons when it finds one of these. It never shows earnings estimates; a hashrate is shown only after it has been measured on your computer.</p></section>`,
  attach(ctx) {
    const pay = load(KEYS.mining, {})?.payout; if (isPublicAddress(pay || '')) el('payout-link').href = '#Explorer/address/' + normalizeAddress(pay);
    attachWizard();
    remoteInit(ctx);
  },
};

let rigTimer = null, pairLink = null;
async function rigCall(name, body) {
  const r = await fetch('/api/rig/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
  const j = await r.json().catch(() => ({ ok: false, error: 'Bad response' }));
  if (!r.ok || j.ok === false) { const e = new Error(j.error || 'Rig request failed'); e.rig = j.rig; e.status = r.status; e.code = j.code; throw e; }
  return j;
}
const deviceName = () => IS_DESKTOP_APP ? 'Desktop Wallet' : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android phone' : 'This browser';
async function pairWith(code, name) {
  const { keyPair, jwk } = await newKeyPair();
  const r = await rigCall('pair', { code, jwk, name: (name || deviceName()).slice(0, 40) });
  const rigId = typeof r.rigId === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(r.rigId) ? r.rigId : null;
  await saveDevice({ deviceId: r.deviceId, fingerprint: r.fingerprint, name: r.name, label: (name || '').slice(0, 40) || null, rigId, keyPair, pairedAt: Date.now() });
}
const pairError = x => x.rig === 'not-configured' ? 'Your node gateway is not connected to this site yet.' : x.rig === 'offline' ? 'The rig is offline (the dashboard, tunnel or computer is off).' : x.message;
function pairForm(msg = '', another = false) {
  if (!el('rig-remote')) return;
  setHTML(el('rig-remote'), `<span class="section-kicker">CONTROL YOUR RIG</span><h3>${another ? 'Pair another computer' : 'Pair this device'}</h3>
   ${IS_DESKTOP_APP
    ? '<p class="muted">On the rig\'s mining dashboard press <b>Show pairing QR</b> and type the code shown under the QR here. This Desktop Wallet then controls the rig with its own key, kept on this computer.</p><details class="pair-manual" open><summary>Pairing code</summary>'
    : '<p class="muted">On the rig\'s mining dashboard press <b>Show pairing QR</b> and scan it with this phone\'s camera. It opens this page and pairs by itself.</p><details class="pair-manual"><summary>No camera? Type the code instead</summary>'}
   <form id="pair-form" class="form-stack" novalidate><label class="input-label" for="pair-code">PAIRING CODE</label><input id="pair-code" autocomplete="one-time-code" spellcheck="false" placeholder="XXXX-XXXX-XXXX" maxlength="16"/>
   <label class="input-label" for="pair-name">NAME OR LOCATION</label><input id="pair-name" maxlength="40" value="${esc(another ? 'Mining computer' : deviceName())}"/>
   <button class="btn primary" type="submit">Pair this device</button></form></details>
   <p class="error" id="pair-error" role="alert">${esc(msg)}</p>
   <p class="muted small">A signing key is made inside this browser and never leaves it. A paired device can start, stop and change power and safety; it can never change your payout address, pool or miner files.</p>`);
  if (msg || another) el('rig-remote').querySelector('details')?.setAttribute('open', '');
  if (another) { const c = document.createElement('button'); c.type = 'button'; c.className = 'linklike'; c.textContent = 'Back to my rig'; c.onclick = () => rigStatus(); el('rig-remote').append(c); }
  el('pair-form').onsubmit = async e => {
    e.preventDefault(); const err = el('pair-error'); err.textContent = '';
    const code = el('pair-code').value.trim(); if (!/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(code)) { err.textContent = 'Enter the 12-character code shown on the rig.'; return; }
    try { await pairWith(code, el('pair-name').value.trim()); rigStatus(); } catch (x) { err.textContent = pairError(x); }
  };
}
const fmtUptime = since => since ? ago(Date.parse(since) / 1000).replace(' ago', '') : '—';
function fillMetrics(st) {
  const t = st.telemetry || {}, running = st.running, gpus = st.stats?.gpus || [];
  const hot = gpus.filter(g => g.tempC !== null).sort((a, b) => b.tempC - a.tempC)[0];
  const vals = { 'm-hash': running ? (t.hashrateText || 'waiting…') : '—', 'm-shares': running || t.accepted ? `${t.accepted ?? 0} / ${t.rejected ?? 0}${Number.isFinite(t.rejectPct) && t.rejectPct > 0 ? ` (${t.rejectPct}% rejected)` : ''}` : '—', 'm-up': running ? fmtUptime(st.startedAt) : '—', 'm-gpu': hot ? `${hot.tempC} °C` : '—' };
  for (const [id, v] of Object.entries(vals)) { const n = el(id)?.querySelector('strong'); if (n) n.textContent = v; }
  const note = el('metric-note'); if (note) note.textContent = running ? (t.hashrateText ? 'Live from your rig (miner-reported). Hashrate is not earnings.' : st.launched?.mode === 'cpu-solo' ? 'CPU mining runs inside your node. Its rate appears once the node has caught up with the network and reports it.' : 'Waiting for the miner’s first hashrate report (usually under a minute).') : 'Rig connected · not mining right now.';
}
const onOff = v => v === 'on';
function tuneBox(st) {
  const t = st.tuning; if (!t) return '';
  return `<details class="rig-tune"><summary>Power &amp; safety</summary>
   <label class="input-label" for="rt-threads">CPU THREADS <output id="rt-threads-out">${t.cpuThreads} of ${t.maxThreads}</output></label><input id="rt-threads" type="range" min="1" max="${t.maxThreads}" value="${t.cpuThreads}" ${onOff(t.cpuThreadsAuto) ? 'disabled' : ''}/>
   <label class="check-row"><input type="checkbox" id="rt-auto" ${onOff(t.cpuThreadsAuto) ? 'checked' : ''}/> Auto (half the threads)</label>
   <label class="input-label" for="rt-power">GPU POWER${(t.cards || []).length > 1 ? ', EVERY CARD' : ''} <output id="rt-power-out">${t.gpuPowerPct} %</output></label><input id="rt-power" type="range" min="40" max="100" step="5" value="${t.gpuPowerPct}"/>
   ${(t.cards || []).length > 1 ? `<div class="rt-cards" role="group" aria-label="Graphics cards"><p class="muted small">${t.cardsTogether ? 'Every card uses the power above. Move one card\u2019s slider to set it on its own.' : 'Each card has its own power. Move the slider above to set them all the same again.'}</p>${t.cards.map(c => `<div class="rt-card"><label class="check-row"><input type="checkbox" data-card-on="${c.index}" ${c.on ? 'checked' : ''}/> Mine on GPU ${c.index} · ${esc(c.name || 'NVIDIA')}</label>
     <label class="input-label" for="rt-card${c.index}">POWER <output id="rt-card${c.index}-out">${c.powerPct} %</output></label><input id="rt-card${c.index}" data-card-pw="${c.index}" type="range" min="40" max="100" step="5" value="${c.powerPct}" ${c.on ? '' : 'disabled'}/></div>`).join('')}</div>` : ''}
   <label class="check-row"><input type="checkbox" id="rt-safety" ${onOff(t.safetyOn) ? 'checked' : ''}/> Stop if a GPU reaches <output id="rt-maxc-out">${t.gpuMaxC} °C</output></label><input id="rt-maxc" type="range" min="60" max="95" value="${t.gpuMaxC}" aria-label="GPU temperature limit"/>
   <label class="check-row"><input type="checkbox" id="rt-battery" ${onOff(t.batteryStop) ? 'checked' : ''}/> Stop on battery power</label>
   <label class="check-row"><input type="checkbox" id="rt-awake" ${onOff(t.keepAwake) ? 'checked' : ''}/> Keep the rig awake while mining</label>
   <p class="muted small" id="rt-msg" role="status"></p></details>`;
}
let tuneOpen = false;
const rigName = (dev, s = {}) => (dev.label && dev.label !== dev.name ? dev.label : '') || (typeof s.worker === 'string' && s.worker) || 'Mining computer';
async function rigSwitcher(box, dev) {
  const all = await listDevices(); if (all.length < 2) return;
  const nav = document.createElement('div'); nav.className = 'rig-switch'; nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', 'Paired computers');
  setHTML(nav, all.map((d, i) => `<button type="button" role="tab" class="mini${d.storeKey === dev.storeKey ? ' primary' : ''}" aria-selected="${d.storeKey === dev.storeKey}" data-rig="${esc(d.storeKey)}">${esc(d.label || (all.length > 1 ? 'Computer ' + (i + 1) : 'Rig'))}</button>`).join(''));
  box.prepend(nav);
  nav.querySelectorAll('[data-rig]').forEach(b => b.onclick = () => { setActiveRig(b.dataset.rig); rigStatus(); });
}
async function rigStatus() {
  const box = el('rig-remote'); if (!box) return;
  const dev = await loadDevice();
  if (!dev?.keyPair) return pairForm();
  if (box.querySelector('.rig-tune input:focus, .rig-tune input:active')) return;
  let st;
  try { st = await rigCall('cmd', await signCommand(dev, 'status')); }
  catch (e) {
    if (e.status === 401) { setHTML(box, `<span class="section-kicker">CONTROL YOUR RIG</span><h3>This device is no longer paired</h3><p class="muted">${esc(e.message)}</p><button class="btn primary" id="rig-repair">Pair again</button>`); el('rig-repair').onclick = async () => { await forgetDevice(); pairForm(); }; return; }
    if (e.code === 'phone-control-off') { setHTML(box, `${miningHeader(`/brand/mining-emblem-512.png?v=${ASSET_V}`, (await listDevices()).length)}<div class="rc-head"><span class="rc-ic">${svgIcon('Monitor')}</span><b class="rc-name">${esc(rigName(dev))}</b><span class="rc-pill warn">Phone control off</span></div><p class="muted">Phone control is turned off on this computer. To use it from here, open its mining dashboard on that computer and turn on <b>Allow control from a phone</b>. Mining (if running) carries on by itself.</p><div class="action-row"><button class="btn subtle" id="rig-retry">Try again</button><button class="btn subtle" id="rig-unpair">Unpair</button></div>`); el('rig-retry').onclick = rigStatus; el('rig-unpair').onclick = async () => { await forgetDevice(); pairForm(); }; return; }
    setHTML(box, `${miningHeader(`/brand/mining-emblem-512.png?v=${ASSET_V}`, (await listDevices()).length)}<div class="rc-head"><span class="rc-ic">${svgIcon('Monitor')}</span><b class="rc-name">${esc(rigName(dev))}</b><span class="rc-pill warn">Offline</span></div><p class="muted">${esc(e.rig === 'offline' ? 'The rig, its dashboard or the tunnel is offline. Mining (if running) carries on by itself on the rig.' : e.message)}</p><p class="muted">Paired as <b>${esc(dev.name)}</b> · key ${esc(dev.fingerprint)}</p><div class="action-row"><button class="btn subtle" id="rig-retry">Try again</button><button class="btn subtle" id="rig-unpair">Unpair</button></div>`);
    el('rig-retry').onclick = rigStatus; el('rig-unpair').onclick = async () => { await forgetDevice(); pairForm(); }; return;
  }
  fillMetrics(st);
  const s = st.settings || {}, t = st.telemetry || {}, stop = st.stop, hw = st.hardwareSummary || {};
  const stopText = !stop ? '' : stop.state === 'confirmed' ? 'Stopped (confirmed: the miner exited).' : stop.state === 'timeout' ? 'Stop NOT confirmed after 60 s. Check the rig.' : 'Stopping… waiting for the miner to exit.';
  const gpus = (st.stats?.gpus || []).map(g => `<li>GPU ${g.index}${hw.gpus?.find(x => x.index === g.index) ? ' · ' + esc(hw.gpus.find(x => x.index === g.index).name) : ''}: ${g.tempC ?? '—'} °C · ${g.powerW === null ? '—' : Math.round(g.powerW) + ' W'} · ${g.utilPct ?? '—'} %</li>`).join('');
  const MODE = { 'gpu-pool': 'GPU · pool', 'gpu-solo-pool': 'GPU · solo via pool', 'cpu-solo': 'CPU · solo (your node)' };
  setHTML(box, `${miningHeader(`/brand/mining-emblem-512.png?v=${ASSET_V}`, (await listDevices()).length)}
   ${st.problem ? rigProblemHtml(st.problem) : st.safetyEvent ? `<p class="rig-safety" role="status">⚠ Safety stop: ${esc(st.safetyEvent.reason)}</p>` : ''}
   ${rigCard({ name: rigName(dev, s), state: st.running ? 'mining' : 'idle', hashrate: t.hashrateText, accepted: t.accepted ?? (st.running ? 0 : undefined), rejected: t.rejected, startedAt: st.startedAt, mode: st.launched?.mode || st.preferredMode, pool: st.launched?.pool || s.pool, worker: st.launched?.worker || s.worker, payout: [st.payout, st.settings?.payoutAddress, st.launched?.wallet].find(x => typeof x === 'string' && isPublicAddress(x)) || null })}
   <details class="rc-more"><summary>Computer details ${provenanceBadge('miner-reported')}</summary><dl class="rig-kv"><dt>Mode</dt><dd>${esc(MODE[st.launched?.mode || st.preferredMode] || '—')}</dd><dt>Computer</dt><dd>${esc(hw.cpuModel || '—')}${hw.threads ? ` · ${hw.threads} threads` : ''}${st.stats?.cpuLoadPct != null ? ` · CPU ${st.stats.cpuLoadPct} %` : ''}</dd><dt>GPU miner</dt><dd>${s.minerInstalled ? `GB v${esc(s.minerVersion || '?')} (verified)` : 'not installed'}</dd></dl></details>
   ${gpus ? `<ul class="rig-gpus">${gpus}</ul>` : ''}
   ${stopText ? `<p class="muted" role="status">${esc(stopText)}</p>` : ''}
   ${await updateNote(st)}
   <div class="rig-actions">${st.running ? '<button class="btn danger-btn" id="rig-stop">■ Stop mining</button>' : `<label class="visually-hidden" for="rig-mode">Mining mode</label><select id="rig-mode"><option value="preferred">Saved choice (${esc(MODE[st.preferredMode] || st.preferredMode || '')})</option><option value="gpu-pool">GPU · pool</option><option value="gpu-solo-pool">GPU · solo via pool</option><option value="cpu-solo">CPU · solo</option></select><button class="btn primary" id="rig-start">▶ Start mining</button>`}</div>
   <p class="error" id="rig-error" role="alert"></p>
   ${tuneBox(st)}
   <details><summary>Recent miner log</summary><pre class="rig-log">${esc((st.logs || []).slice(-8).map(l => l.line).join('\n') || 'No output yet')}</pre></details>
   ${updatedLine()}
   <p class="muted small">Paired as <b>${esc(dev.name)}</b> · key ${esc(dev.fingerprint)} · <button class="linklike" id="rig-unpair">Unpair</button></p>
   ${addComputerRow()}`);
  await rigSwitcher(box, dev);
  el('rig-add').onclick = () => pairForm('', true);
  const act = async (cmd, args) => { const b = el(cmd === 'stop' ? 'rig-stop' : 'rig-start'); if (b) b.disabled = true; try { await rigCall('cmd', await signCommand(dev, cmd, args)); setTimeout(rigStatus, 800); } catch (e) { el('rig-error').textContent = e.message; if (b) b.disabled = false; } };
  if (el('rig-stop')) el('rig-stop').onclick = () => act('stop');
  if (el('rig-check')) el('rig-check').onclick = () => act('check');
  if (el('rig-start')) el('rig-start').onclick = () => act('start', { mode: el('rig-mode').value });
  el('rig-unpair').onclick = async () => { await forgetDevice(dev.storeKey); const left = await listDevices(); if (left.length) rigStatus(); else pairForm('Unpaired here. Also revoke this device on the rig dashboard.'); };
  const tb = box.querySelector('.rig-tune'); if (tb) { if (tuneOpen) tb.open = true; tb.ontoggle = () => { tuneOpen = tb.open; }; }
  const tune = async args => { const m = el('rt-msg'); m.textContent = 'Applying…'; try { const r = await rigCall('cmd', await signCommand(dev, 'tune', args)); m.textContent = r.applied === 'saved' ? 'Saved on the rig.' : `Saved · ${r.applied}.`; setTimeout(rigStatus, 1500); } catch (e) { m.textContent = e.message; } };
  const bind = (id, out, fmt, fn) => { const n = el(id); if (!n) return; n.oninput = () => { if (out) el(out).textContent = fmt(n.value); }; n.onchange = () => fn(n); };
  bind('rt-threads', 'rt-threads-out', v => `${v} of ${st.tuning.maxThreads}`, n => tune({ cpuThreads: Number(n.value) }));
  bind('rt-power', 'rt-power-out', v => `${v} %`, n => tune({ gpuPowerPct: n.value }));
  box.querySelectorAll('[data-card-on]').forEach(n => { n.onchange = () => tune({ card: n.dataset.cardOn, on: n.checked ? 'on' : 'off' }); });
  box.querySelectorAll('[data-card-pw]').forEach(n => { const out = el(`rt-card${n.dataset.cardPw}-out`); n.oninput = () => { out.textContent = n.value + ' %'; }; n.onchange = () => tune({ card: n.dataset.cardPw, powerPct: n.value }); });
  bind('rt-maxc', 'rt-maxc-out', v => `${v} °C`, n => tune({ gpuMaxC: n.value }));
  bind('rt-auto', null, null, n => tune({ cpuThreads: n.checked ? 'auto' : Number(el('rt-threads').value) }));
  bind('rt-safety', null, null, n => tune({ safetyOn: n.checked ? 'on' : 'off' }));
  bind('rt-battery', null, null, n => tune({ batteryStop: n.checked ? 'on' : 'off' }));
  bind('rt-awake', null, null, n => tune({ keepAwake: n.checked ? 'on' : 'off' }));
}
let latestKit = null, latestAt = 0;
async function publishedKitBuild() {
  if (Date.now() - latestAt < 30 * 60_000) return latestKit;
  try { const m = await (await fetch('/downloads/manifest.json', { redirect: 'error', cache: 'no-store', credentials: 'omit' })).json(); const k = m.files?.['parano1d-world-rig-kit.zip']?.kitBuild; latestKit = /^[a-f0-9]{16}$/.test(k || '') ? k : null; latestAt = Date.now(); } catch {}
  return latestKit;
}
async function updateNote(st) {
  const latest = await publishedKitBuild(); if (!latest || st.kitBuild === latest) return '';
  const where = IS_DESKTOP_APP ? 'If that computer is this one, use <b>Update Miner</b> in the This computer card. Otherwise, on' : 'On';
  return `<p class="rig-update" role="status"><b>Update Miner available.</b> ${where} the mining computer open its dashboard (the Parano1d Mining shortcut) and press <b>Update Miner</b>; Windows asks permission there.${st.kitBuild ? '' : ' This rig\'s kit is older than the Update Miner button: download the rig kit on that computer once and run Start-Here.'}</p>`;
}
const isPhone = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
function appPairCard(code, onBrowser) {
  const box = el('rig-remote'); if (!box) return onBrowser();
  const get = [APP_LINKS.ios ? ext(APP_LINKS.ios, 'App Store', 'mini') : '', APP_LINKS.android ? ext(APP_LINKS.android, 'Google Play', 'mini') : ''].filter(Boolean).join('');
  setHTML(box, `<span class="section-kicker">CONTROL YOUR RIG</span><h3>Pair in the Parano1d World Wallet app</h3>
   <p class="muted">Code <b class="mono">${esc(code)}</b>. The app keeps its own key for this rig; you can revoke it on the rig at any time.</p>
   <div class="rig-actions"><a class="btn primary" id="rig-openapp" href="paramo1d://mining/pair/${esc(code)}">Open in app</a><button class="btn subtle" id="rig-browser">Pair this browser instead</button></div>
   <p class="muted small" id="rig-getapp" hidden>${get ? 'App not installed? Get it: ' + get : 'App not installed? The Parano1d World Wallet app is coming soon to the App Store and Google Play; pair this browser for now.'}</p>`);
  el('rig-openapp').onclick = () => setTimeout(() => { if (document.visibilityState === 'visible' && el('rig-getapp')) el('rig-getapp').hidden = false; }, 1500);
  el('rig-browser').onclick = onBrowser;
}
async function remoteInit(ctx) {
  clearInterval(rigTimer);
  const [p0, code] = ctx.params || [];
  if (p0 === 'pair' && code && pairLink !== code) {
    pairLink = code; history.replaceState(null, '', '#Mining');
    const pairHere = async () => {
      const box = el('rig-remote'); if (box) setHTML(box, '<span class="section-kicker">CONTROL YOUR RIG</span><h3>Pairing with your rig…</h3><p class="muted">Making this device’s key and checking the code with your rig.</p>');
      try { await pairWith(code); } catch (x) { pairForm(pairError(x)); return false; } return true;
    };
    if (isPhone() && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code)) { appPairCard(code.toUpperCase(), async () => { if (await pairHere()) rigStatus(); }); return; }
    if (!(await pairHere())) return;
  }
  rigStatus();
  if (IS_DESKTOP_APP) thisComputerCard(el('rig-local'), { pairWith, refresh: rigStatus });
  rigTimer = setInterval(() => { if (ctx.current() !== 'Mining') return clearInterval(rigTimer); if (document.visibilityState === 'visible' && !document.querySelector('#rig-remote input:focus,#rig-remote select:focus')) rigStatus(); }, 10000);
}
