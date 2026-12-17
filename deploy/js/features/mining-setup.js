import { DASHBOARD, NODE_P2P_PORT } from '../core/local-ports.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const CORE_VERSION = '2.1.0';
export const CORE_RELEASE = `https://github.com/proof-native/parano1d/releases/download/v${CORE_VERSION}`;
export const GB_VERSION = '3.0.6';
export const GB_RELEASE = `https://github.com/gustlborg/gb-parano1d-miner/releases/download/v${GB_VERSION}`;

export function parseGpu(renderer = '') {
  const r = String(renderer);
  const vendor = /nvidia|geforce|quadro|rtx|gtx|tesla/i.test(r) ? 'nvidia' : /amd|radeon|ati /i.test(r) ? 'amd' : /apple|m\d( pro| max| ultra)?\b/i.test(r) ? 'apple' : /intel|iris|uhd|arc/i.test(r) ? 'intel' : 'unknown';
  const m = r.match(/(RTX|GTX)\s?(\d{3,4})(\s?(Ti|SUPER))?/i) || r.match(/(Radeon[^,()]*?\d{3,4}[A-Z ]*)/i) || r.match(/(Apple M\d(?: Pro| Max| Ultra)?)/i) || r.match(/(Arc\s?A\d{3})/i);
  const model = m ? m[0].replace(/\s+/g, ' ').trim() : '';
  const gen = vendor === 'nvidia' ? (/GTX\s?10\d{2}/i.test(model) ? 'pascal' : /GTX\s?16\d{2}|RTX\s?20\d{2}/i.test(model) ? 'turing' : /RTX\s?[345]0\d{2}/i.test(model) ? 'modern' : 'unknown') : null;
  return { vendor, model, gen, raw: r.slice(0, 120) };
}
export function parsePlatform(ua = '', uaPlatform = '') {
  const s = `${uaPlatform} ${ua}`;
  if (/iPhone|iPad|iPod/i.test(s)) return 'ios';
  if (/Android/i.test(s)) return 'android';
  if (/CrOS/i.test(s)) return 'chromeos';
  if (/Win/i.test(s)) return 'windows';
  if (/Mac/i.test(s)) return (navigator.maxTouchPoints || 0) > 1 ? 'ios' : 'mac';
  if (/Linux|X11/i.test(s)) return 'linux';
  return 'unknown';
}
export async function detectDevice() {
  let renderer = '';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl'); const x = gl?.getExtension('WEBGL_debug_renderer_info'); renderer = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : (gl?.getParameter(gl.RENDERER) || ''); } catch {}
  const platform = parsePlatform(navigator.userAgent, navigator.userAgentData?.platform || navigator.platform || '');
  let arch = '';
  try { const h = await navigator.userAgentData?.getHighEntropyValues?.(['architecture']); arch = h?.architecture || ''; } catch {}
  const gpu = parseGpu(renderer);
  if (platform === 'mac') arch = gpu.vendor === 'apple' || arch === 'arm' ? 'arm' : (arch || 'x86');
  if (!arch) arch = /aarch64|arm64/i.test(navigator.userAgent) ? 'arm' : 'x86';
  const threads = Math.max(1, Math.min(256, navigator.hardwareConcurrency || 4));
  let laptop = false;
  try { const b = await navigator.getBattery?.(); laptop = !!b && (!b.charging || b.level < 1 || Number.isFinite(b.dischargingTime)); } catch {}
  return { platform, arch, threads, gpu, laptop };
}
export function recommend(d) {
  if (['ios', 'android'].includes(d.platform)) return { kind: 'none', why: 'Phones and tablets can’t mine NOID. Set up a computer, then pair this phone to start and stop it from here.' };
  if (d.platform === 'chromeos') return { kind: 'none', why: 'Chromebooks can’t run the Parano1d miner. Use a Windows, Mac or Linux computer.' };
  if (d.gpu.vendor === 'nvidia' && (d.platform === 'windows' || (d.platform === 'linux' && d.arch !== 'arm'))) return { kind: 'gpu', why: `NVIDIA graphics found${d.gpu.model ? ` (${d.gpu.model})` : ''}. GPU mining is the fastest way to mine NOID; it pays out steadily through a pool.` };
  if (d.gpu.vendor === 'nvidia' && d.platform === 'mac') return { kind: 'cpu', why: 'The NOID GPU miners run on Windows and Linux only, so this Mac mines with its CPU.' };
  const g = { amd: 'AMD', intel: 'Intel', apple: 'Apple' }[d.gpu.vendor];
  if (g) return { kind: 'cpu', why: `${g} graphics can\u2019t mine NOID yet (the GPU miners are NVIDIA-only), so this computer mines with its CPU through the official Parano1d node.` };
  return { kind: 'cpu', why: 'This computer mines with its CPU through the official Parano1d node. If it has an NVIDIA graphics card on Windows or Linux, choose NVIDIA GPU instead.' };
}
const cpuThreads = d => Math.max(1, Math.floor(d.threads / 2));
const threadsText = () => 'about half of the computer\'s processor threads by default, so it stays responsive (change it any time on the dashboard, where the real count is read on the computer itself)';
const cmd = (text, label = 'Copy') => `<div class="ms-cmd"><pre><code>${esc(text)}</code></pre><button type="button" class="mini" data-copy="${esc(text)}">${label}</button></div>`;
export function stepsFor(platform, kind, d, addr) {
  const A = addr || 'o1YOUR_ADDRESS', T = d.platform === 'mac' ? '$(( $(sysctl -n hw.logicalcpu) / 2 ))' : '$(( $(nproc) / 2 ))';
  const kit = IS_DESKTOP_APP ? `<button type="button" class="btn primary" id="ms-kit-save">Download the rig kit</button> <span class="small" id="ms-kit-status" role="status"></span>`
    : `<a class="btn primary aslink" href="/downloads/parano1d-world-rig-kit.zip" download>Download the rig kit</a>`;
  if (platform === 'windows') {
    const kitSteps = [
    ['Download the rig kit', `One ZIP with everything. ${kit} <span class="muted ms-hash" id="ms-kit-hash"></span>`],
    ['Unzip and start it', 'Right-click the ZIP → <b>Extract All</b> → <b>Extract</b>. Open the new folder and double-click <b>Start-Here.cmd</b>.<ul class="ms-prompts"><li>"Windows protected your PC" → <b>More info</b> → <b>Run anyway</b> (the kit is open source and not code-signed yet).</li><li>"Do you want to allow this app to make changes to your device?" → <b>Yes</b>. A blue setup window opens.</li></ul>'],
    ['Answer the setup questions', `Type each answer and press <b>Enter</b>:<ul class="ms-prompts"><li><b>First screen (a menu with E and numbers 0–7):</b> type the letter <b>E</b> for <b>Easy setup</b> and press Enter. Pressing Enter on its own also picks E. Don't choose a number: E does everything for you.</li><li>GPU or CPU → type <b>${kind === 'gpu' ? 'G' : 'C'}</b>.</li><li>It lists what it will install. "Start now?" → type <b>Y</b>.</li>${kind === 'gpu' ? '' : `<li>"Accept incoming peers on port ${NODE_P2P_PORT}?" → <b>Y</b> recommended (helps the network; opens one firewall port for the node only) or <b>N</b>.</li>`}</ul>${kind === 'gpu' ? 'It installs the mining dashboard (GPU mining needs no node)' : 'It installs the official Parano1d node in miner mode (checked against its SHA256SUMS) and the mining dashboard'}${' '}and Node.js if this PC doesn't have it. It adds a <b>Parano1d Mining</b> desktop shortcut and opens the dashboard already signed in. The setup window closes by itself 15 seconds after "All set". It never asks for anything secret: only your public o1 payout address.`],
    ['Pick your wallet and press one button', `In the dashboard choose your wallet${addr ? ' (or paste the address below)' : ''} and press <b>${kind === 'gpu' ? 'Mine with NVIDIA GPU' : 'Mine with CPU'}</b>. ${kind === 'gpu' ? 'The first start downloads the GB GPU miner (about 30 seconds), verifies it and mines on every NVIDIA card through GB Pool. To use another pool, tap LuckyPool, Suprnova or More pools on the same card: nothing else to install. Set GPU power % and a temperature limit under Power &amp; safety.' : `It mines with ${threadsText(d, T)} once the node has caught up with the network.`}${addr ? cmd(addr, 'Copy address') : ''}`],
    ['Control it from your phone (optional)', 'On the dashboard press <b>Show pairing QR</b> and scan it with your phone. It opens this page and pairs by itself. Start, stop, power and safety then work from anywhere.']];
    const hand = `<details class="ms-byhand"><summary>Or use the rig kit by hand (a computer used only for mining)</summary><ol class="ms-steps">${kitSteps.map(([t, b]) => `<li><b>${t}</b><div>${b}</div></li>`).join('')}</ol></details>`;
    return [
      ['Get the Parano1d World app', IS_DESKTOP_APP ? 'You already have it: this is the app.' : `<a class="btn primary aslink" href="/desktop-wallet.html">Download for Windows</a><p class="muted">Open the download, then double-click <b>Install.cmd</b>. It installs for your user and opens the app.</p>`],
      ['Press Install mining', `In the app open <b>Mining</b> → <b>This computer</b>, pick your wallet and press <b>Install mining</b>. It checks your graphics card first: ${kind === 'gpu' ? 'with an NVIDIA card it mines on the GPU' : 'it mines with the processor'}. Windows asks "Allow this app to make changes?" once: choose <b>Yes</b>. Nothing to type.`],
      ['Mining starts', 'The app shows the hashrate, each graphics card and its power, and any problem with how to fix it. Pair your phone there to control it from anywhere.' + hand],
    ];
  }
  if (platform === 'linux' && kind === 'gpu') return [
    ['Check your NVIDIA driver', `Linux x86_64 only. Driver 580 or newer is needed (no CUDA Toolkit). ${cmd('nvidia-smi')}`],
    ['Download and verify the GPU miner', cmd(`mkdir -p ~/noid-gpu && cd ~/noid-gpu\ncurl -LO ${GB_RELEASE}/parano1d-miner-${GB_VERSION}-linux.tar.gz\ncurl -LO ${GB_RELEASE}/SHA256SUMS\nsha256sum --ignore-missing -c SHA256SUMS\ntar xzf parano1d-miner-${GB_VERSION}-linux.tar.gz`) + '<p class="muted">The check must print <b>OK</b>. If it doesn’t, delete the files and stop.</p>'],
    ['Start mining', cmd(`cd "$(dirname "$(find ~/noid-gpu -name gb-parano1d-miner -type f | head -1)")"\n./gb-parano1d-miner cuda-mine --pool gbpool-ssl --coinbase ${A} --worker rig0 --search-binary ./gb-parano1d-engine`) + '<p class="muted">Uses every NVIDIA card. Add <code>--devices 0,1</code> to pick cards, <code>--mode efficiency</code> for the most hashes per watt.</p>'],
    ['Watch it and get paid', 'Hashrate shows in the terminal. Pool payouts arrive at your address; check them in <b>Explorer</b>. Leave the terminal open or run it in <code>screen</code>/<code>tmux</code>.'],
  ];
  if (platform === 'mac' || platform === 'linux') {
    const os = platform === 'mac' ? 'macos' : 'linux', arch = d.arch === 'arm' ? 'aarch64' : 'x86_64', file = `parano1d-core-v${CORE_VERSION}-${os}-${arch}.tar.gz`;
    const shaCmd = platform === 'mac' ? 'shasum -a 256 --ignore-missing -c SHA256SUMS' : 'sha256sum --ignore-missing -c SHA256SUMS';
    const byHand = [
      ['Open Terminal', platform === 'mac' ? 'Press <b>⌘ Space</b>, type <b>Terminal</b>, press Enter.' : 'Open a terminal window.'],
      [`Download and verify the official node (${platform === 'mac' ? (d.arch === 'arm' ? 'Apple Silicon' : 'Intel Mac') : arch})`, cmd(`mkdir -p ~/parano1d && cd ~/parano1d\ncurl -LO ${CORE_RELEASE}/${file}\ncurl -LO ${CORE_RELEASE}/SHA256SUMS\n${shaCmd}\ntar xzf ${file}`) + '<p class="muted">The check must print <b>OK</b>. If it doesn’t, delete the files and stop.</p>'],
      ['Check the processor', cmd(`cd "$(dirname "$(find ~/parano1d -name parano1d -type f | head -1)")"${platform === 'mac' ? '\nxattr -dr com.apple.quarantine . 2>/dev/null' : ''}\n./parano1d --check-hardware`) + '<p class="muted">The last line must say <b>NODE READY</b>.</p>'],
      ['Start mining', cmd(`./parano1d --mode miner --cpu-threads ${T} --miner-address ${A}`) + `<p class="muted">Uses half of this computer's processor threads (the command counts them), so it stays usable. The node first syncs with the network, then mines. CPU mining is solo: you earn a full block reward each time your node finds a block, nothing in between. Keep the window open (or run it in <code>screen</code>).</p>`],
      ['Check progress', cmd('./parano1d-cli status\n./parano1d-cli mining') + 'Rewards appear at your address in <b>Explorer</b>.'],
    ];
    const hand = `<details class="ms-byhand"><summary>Or set it up by hand in ${platform === 'mac' ? 'Terminal' : 'a terminal'}</summary><ol class="ms-steps">${byHand.map(([t, b]) => `<li><b>${t}</b><div>${b}</div></li>`).join('')}</ol></details>`;
    return [
      ['Get the Desktop Wallet', `<a class="btn" href="/desktop-wallet.html">Download the Desktop Wallet for ${platform === 'mac' ? 'Mac' : 'Linux'}</a><p class="muted">${platform === 'mac' ? 'Open the download and drag the app onto Applications.' : 'Follow the steps on that page.'}</p>`],
      ['Start mining', 'In the app, open <b>Mining</b> and press <b>Start</b>. It downloads the official Parano1d node, checks its fingerprint and keeps mining in the background, even after you close the window. Nothing to type.'],
      ['Check progress', 'The app’s Mining page shows the hashrate and rewards. Rewards appear at your address in <b>Explorer</b>.' + hand],
    ];
  }
  return [['Use a computer', 'Mining runs on a Windows, Mac or Linux computer. Open this page there; it will show the exact steps for that computer.']];
}

export function firstTimeGuide(platform, kind, { laptop = false } = {}) {
  const win = platform === 'windows', mac = platform === 'mac', gpu = kind === 'gpu';
  const lid = win ? 'Search the Start menu for <b>Control Panel</b> → <b>Power Options</b> → <b>Choose what closing the lid does</b> → set <b>When I close the lid · Plugged in</b> to <b>Do nothing</b> → <b>Save changes</b>.'
    : mac ? 'A MacBook sleeps when you close the lid unless it\u2019s plugged in and connected to an external display, keyboard and mouse. Leave the lid open, or use it that way.'
    : 'Set your system\u2019s lid-close action to <b>Do nothing</b> while plugged in (Settings → Power).';
  const laptopTips = ['<b>Keep it plugged in.</b> Mining on battery drains it in minutes and can wear the battery out.', '<b>Closing the lid:</b> ' + lid, '<b>Give it air.</b> Use it on a hard, flat surface, not a bed or sofa. If it gets very hot or loud, lower the CPU threads on the dashboard.'];
  const ready = [
    '<b>A wallet for your rewards.</b> Open <a href="#Wallet">Wallet</a> and create one first (write down the master key and keep it offline). The setup pays rewards to that wallet.',
    '<b>A computer that stays on.</b> Plug it in and set sleep to <b>Never</b>: ' + (win ? 'Start → Settings → System → Power → Screen and sleep → set "When plugged in, put my device to sleep after" to <b>Never</b>.' : mac ? 'Apple menu → System Settings → Displays → Advanced (or Energy) → turn on <b>Prevent automatic sleeping when the display is off</b>.' : 'turn off automatic suspend in your system’s power settings.'),
    '<b>About 5 GB of free disk space</b> and an internet connection.',
    ...(win ? ['<b>An administrator account</b> on this computer: Windows asks for permission once while installing.'] : []),
    ...(gpu ? ['<b>NVIDIA driver 580 or newer.</b> To check: ' + (win ? 'right-click the desktop → <b>NVIDIA Control Panel</b> → <b>System Information</b> (Help menu) and read "Driver version"; or open the NVIDIA App → Drivers.' : 'run <code>nvidia-smi</code> and read "Driver Version".') + ' To update, get the latest Game Ready or Studio driver from <a href="https://www.nvidia.com/en-us/drivers/" target="_blank" rel="noopener noreferrer">nvidia.com/drivers</a>, install it and restart.'] : []),
  ];
  const fixes = [
    ...(win ? [
      ['"Windows protected your PC" (blue box)', 'Click <b>More info</b>, then <b>Run anyway</b>. The kit is open source but not code-signed yet.'],
      ['"Do you want to allow this app to make changes?"', 'Click <b>Yes</b>. It installs the background service. If you’re not an administrator, ask the computer’s owner to sign in and click Yes.'],
      ['"Node.js could not be installed"', 'Go to <a href="https://nodejs.org/" target="_blank" rel="noopener noreferrer">nodejs.org</a>, download the <b>LTS</b> installer for Windows, run it with all the default choices, then double-click <b>Start-Here.cmd</b> again.'],
      ['Your antivirus removes or blocks the miner', 'Many antivirus programs flag every crypto miner. Only restore or allow it if you downloaded the kit from parano1dworld.com and the SHA-256 fingerprint shown on this page matches. Then run Start-Here.cmd → <b>3 Install or repair</b>.'],
      ['The dashboard doesn’t open', 'Double-click the <b>Parano1d Mining</b> shortcut on your desktop. If it’s missing, run Start-Here.cmd and choose <b>3 Install or repair</b>.'],
    ] : mac ? [
      ['"The app can’t be opened" or "unidentified developer"', 'In Finder open <b>Applications</b>, right-click (or Control-click) <b>Parano1d World Wallet</b> → <b>Open</b> → <b>Open</b>. You only do this once.'],
      ['Start does nothing', 'Quit the app (⌘Q), open it again and press <b>Start</b>. Make sure you’re online; the first start downloads the official node.'],
    ] : [
      ['The node won’t start', 'Use the by-hand steps above: the "Check the processor" line must end in <b>NODE READY</b>.'],
    ]),
    ['Hashrate shows 0 at first', gpu ? 'The first start downloads and checks the GPU miner, which takes about a minute. If it stays at 0, update the NVIDIA driver (above) and restart the computer.' : 'The node first syncs with the network. That can take a while the first time; mining starts by itself when it’s done.'],
    ['No rewards yet', gpu ? 'Pool payouts arrive in batches. Give it a few hours, then check your address in <a href="#Explorer">Explorer</a>.' : 'CPU mining is solo: you get a full block reward each time your computer finds a block, which can take days on one computer. The dashboard shows it’s working.'],
    ['Still stuck?', 'Tell us your computer type and the exact message on screen. Never share your master key: nobody needs it to help you.<br><a class="btn subtle aslink" href="#Chat">Ask in Chat</a> <a class="btn subtle aslink" href="mailto:support@koajent.com">Email support</a>'],
  ];
  return `${laptop ? `<div class="ms-laptop" role="note"><b>This looks like a laptop.</b><ul class="ms-prompts">${laptopTips.map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}<details class="ms-first"><summary>First time mining? What you need and what to do if something goes wrong</summary>
  <h4>Before you start</h4><ul class="ms-prompts">${ready.map(r => `<li>${r}</li>`).join('')}</ul>
  ${laptop ? '' : `<h4>Mining on a laptop?</h4><ul class="ms-prompts">${laptopTips.map(t => `<li>${t}</li>`).join('')}</ul>`}
  <h4>If something goes wrong</h4><dl class="ms-fix">${fixes.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join('')}</dl>
  <p class="muted">Mining uses electricity and makes the computer warm and louder. You can stop it any time from the dashboard or your phone.</p></details>`;
}

let device = null, choice = null, platformOverride = null, archOverride = null, chosenAddr = null;
async function walletList() {
  try { return (await V.wallets()).map((w, i) => ({ address: w.addresses?.[0]?.address || '', label: w.nickname || (w.role === 'main' ? 'Main wallet' : `Wallet ${i + 1}`), role: w.role })).filter(w => isPublicAddress(w.address)).map(w => ({ ...w, address: normalizeAddress(w.address) })).sort((a, b) => ((b.role === 'mining') - (a.role === 'mining')) || ((b.role === 'main') - (a.role === 'main'))); } catch { return []; }
}
async function payoutAddress() {
  const ws = await walletList(); if (ws[0]) return ws[0].address;
  const s = load(KEYS.mining, {})?.payout; return isPublicAddress(s || '') ? normalizeAddress(s) : '';
}
const LABEL = { windows: 'Windows', mac: 'Mac', linux: 'Linux', ios: 'iPhone / iPad', android: 'Android', chromeos: 'Chromebook', unknown: 'Unknown' };
export function wizardShell() {
  return `<section class="panel ms" id="mining-setup" aria-labelledby="ms-title"><div class="ms-head"><div><span class="section-kicker">EASY SETUP · ABOUT 10 MINUTES</span><h2 id="ms-title">Start mining NOID</h2></div><span class="small-chip" id="ms-detected">Detecting your device…</span></div><div id="ms-body"><p class="muted">Checking this device…</p></div></section>`;
}
async function draw() {
  const box = el('ms-body'); if (!box || !device) return;
  const d = { ...device, platform: platformOverride || device.platform, arch: archOverride || device.arch, measured: !platformOverride || platformOverride === device.platform }, rec = recommend(d), ws = await walletList(), addr = chosenAddr && ws.some(w => w.address === chosenAddr) ? chosenAddr : await payoutAddress();
  const kind = choice || (rec.kind === 'none' ? 'cpu' : rec.kind);
  const gpuOk = d.platform === 'windows' || (d.platform === 'linux' && d.arch !== 'arm');
  const steps = rec.kind === 'none' && !platformOverride ? null : stepsFor(d.platform, kind, d, addr);
  const det = el('ms-detected'); if (det) det.textContent = `This device: ${LABEL[device.platform]}${device.gpu.model ? ' · ' + device.gpu.model : device.gpu.vendor !== 'unknown' ? ' · ' + device.gpu.vendor.toUpperCase() + ' graphics' : ''}${['ios', 'android'].includes(device.platform) ? '' : ` · ${device.threads} threads`}`;
  setHTML(box, `<p class="ms-why">${esc(rec.why)}</p>
  <div class="ms-choose" role="radiogroup" aria-label="What to mine with">
    <button type="button" class="ms-opt${kind === 'gpu' ? ' on' : ''}" role="radio" aria-checked="${kind === 'gpu'}" data-kind="gpu" ${gpuOk ? '' : 'disabled'}><b>NVIDIA GPU</b><span>${gpuOk ? 'Fastest · pool pays steadily' : 'Windows or Linux with an NVIDIA card'}</span>${rec.kind === 'gpu' ? '<i>Recommended</i>' : ''}</button>
    <button type="button" class="ms-opt${kind === 'cpu' ? ' on' : ''}" role="radio" aria-checked="${kind === 'cpu'}" data-kind="cpu"><b>CPU</b><span>Any Windows, Mac or Linux computer · solo blocks</span>${rec.kind === 'cpu' ? '<i>Recommended</i>' : ''}</button>
  </div>
  <div class="ms-plat"><label class="input-label" for="ms-platform">SETTING UP</label><select id="ms-platform">${['windows', 'mac', 'linux'].map(p => `<option value="${p}"${d.platform === p ? ' selected' : ''}>${LABEL[p]}${p === device.platform ? ' (this device)' : ''}</option>`).join('')}${['ios', 'android', 'chromeos', 'unknown'].includes(d.platform) ? `<option value="" selected>Choose the mining computer…</option>` : ''}</select>
  ${['mac', 'linux'].includes(d.platform) ? `<label class="input-label" for="ms-arch">CHIP</label><select id="ms-arch">${(d.platform === 'mac' ? [['arm', 'Apple Silicon (M1, M2, M3, M4…)'], ['x86', 'Intel']] : [['x86', 'x86_64 (Intel / AMD)'], ['arm', 'ARM64 (aarch64)']]).map(([v, l]) => `<option value="${v}"${d.arch === v ? ' selected' : ''}>${l}${!archOverride && device.platform === d.platform && device.arch === v ? ' (detected)' : ''}</option>`).join('')}</select>` : ''}
  ${ws.length ? `<label class="input-label" for="ms-wallet">PAY REWARDS TO</label><select id="ms-wallet">${ws.map(w => `<option value="${esc(w.address)}"${w.address === addr ? ' selected' : ''}>${esc(w.label)} · ${esc(w.address.slice(0, 8))}…${esc(w.address.slice(-6))}</option>`).join('')}</select>` : addr ? `<span class="muted">Payouts go to <b class="mono">${esc(addr.slice(0, 10))}…${esc(addr.slice(-6))}</b></span>` : '<span class="muted">Create a wallet first (Wallet → Overview) so your address is filled in for you.</span>'}
  ${addr && ['windows', 'linux', 'mac'].includes(device.platform) && d.measured ? `<a class="btn subtle aslink ms-rig-link" href="${DASHBOARD}#addr=${encodeURIComponent(addr)}&label=${encodeURIComponent((ws.find(w => w.address === addr)?.label || 'Wallet').slice(0, 24))}" target="_blank" rel="noopener noreferrer">Send this wallet to the rig dashboard ↗</a>` : ''}</div>
  ${steps ? `<ol class="ms-steps">${steps.map(([t, b], i) => `<li><span class="ms-n">${i + 1}</span><div><b>${esc(t)}</b><div class="ms-b">${b}</div></div></li>`).join('')}</ol>${firstTimeGuide(d.platform, kind, { laptop: !!device.laptop && d.measured })}` : `<p class="muted">Pick the computer you will mine on above to see its steps.</p>`}
  ${kind === 'gpu' && device.gpu.gen === 'pascal' ? '<p class="muted ms-note">GTX 10-series (Pascal): the GB miner doesn’t support these cards. Kobold Miner 1.0.0 does (2% fee); use the official guide from its release page.</p>' : ''}
  <p class="fine-label">Read by your browser on this device only; nothing about your hardware is sent anywhere.</p>`);
  box.querySelectorAll('.ms-opt').forEach(b => b.onclick = () => { choice = b.dataset.kind; draw(); });
  if (el('ms-arch')) el('ms-arch').onchange = e => { archOverride = e.target.value; if (archOverride === 'arm' && (platformOverride || device.platform) === 'linux') choice = 'cpu'; draw(); };
  if (el('ms-wallet')) el('ms-wallet').onchange = e => { chosenAddr = e.target.value; draw(); };
  if (el('ms-platform')) el('ms-platform').onchange = e => { platformOverride = e.target.value || null; if (platformOverride === 'mac') choice = 'cpu'; draw(); };
  box.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { try { await copyText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); } catch { b.textContent = 'Select and copy'; } });
  kitHash();
  const ks = el('ms-kit-save'); if (ks) ks.onclick = async () => {
    const st = el('ms-kit-status'); ks.disabled = true; st.textContent = 'Downloading the current kit and checking its SHA-256 fingerprint…';
    try { const j = await (await fetch('/local/rigkit', { method: 'POST' })).json();
      st.textContent = j.ok ? `✓ Saved to ${j.folder} as ${j.name}. Its SHA-256 matches the published fingerprint (${j.sha256.slice(0, 16)}…).` : j.error || 'The rig kit could not be downloaded.';
    } catch { st.textContent = 'The rig kit could not be downloaded. Check your internet connection and try again.'; }
    ks.disabled = false;
  };
}
async function kitHash() {
  const n = el('ms-kit-hash'); if (!n) return;
  try { const m = await (await fetch('/downloads/manifest.json', { redirect: 'error', cache: 'no-store', credentials: 'omit' })).json(); const k = m.files?.['parano1d-world-rig-kit.zip']; if (k && /^[a-f0-9]{64}$/.test(k.sha256)) n.textContent = `${(k.bytes / 1024 | 0).toLocaleString()} KB · SHA-256 ${k.sha256.slice(0, 16)}…`; } catch {}
}
export async function attachWizard() {
  try { device = device || await detectDevice(); } catch { device = { platform: 'unknown', arch: 'x86', threads: 4, gpu: parseGpu('') }; }
  draw();
}
