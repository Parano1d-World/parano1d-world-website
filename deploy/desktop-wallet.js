(() => {
  const ua = navigator.userAgent, uad = navigator.userAgentData, plat = (uad && uad.platform) || navigator.platform || '';
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(plat) && navigator.maxTouchPoints > 1);
  const os = iOS ? 'ios' : /Android/.test(ua) ? 'android' : /CrOS/.test(ua) ? 'chromeos'
    : /win/i.test(plat) || /Windows/.test(ua) ? 'windows' : /mac/i.test(plat) || /Mac OS X/.test(ua) ? 'mac' : /linux/i.test(plat) || /Linux/.test(ua) ? 'linux' : '';
  const $ = id => document.getElementById(id);
  const mb = n => n ? (n / 1048576).toFixed(1) + ' MB' : '';
  const steps = list => { const ol = $('dw-steps'); ol.textContent = ''; for (const t of list) { const li = document.createElement('li'); li.textContent = t; ol.append(li); } };
  const copyBtn = b => b.addEventListener('click', () => {
    const t = $(b.dataset.copy).textContent;
    navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = b.dataset.label || 'Copy'; }, 1600); }, () => { b.textContent = 'Select & copy'; });
  });
  const show = async () => {
    for (const b of document.querySelectorAll('[data-copy]')) copyBtn(b);
    if (!os) return;
    let arch = '', bits = '', win11 = null;
    try { if (uad && uad.getHighEntropyValues) { const h = await uad.getHighEntropyValues(['architecture', 'bitness', 'platformVersion']); arch = h.architecture || ''; bits = h.bitness || ''; if (os === 'windows' && h.platformVersion) win11 = parseInt(h.platformVersion, 10) >= 13; } } catch {}
    let files = {}, ver = ''; try { const j = await (await fetch('/downloads/desktop/version.json', { cache: 'no-store' })).json(); files = j.files || {}; ver = j.version || ''; } catch {}
    const big = $('dw-big'), hero = $('dw-hero'), v = ver ? 'Version ' + ver : '';
    document.querySelectorAll('[data-mac-dmg]').forEach(n => { n.hidden = !files[n.dataset.macDmg]; });
    const anyDmg = Object.keys(files).some(f => f.endsWith('.dmg')); document.querySelectorAll('[data-mac-dmg-steps]').forEach(n => { n.hidden = !anyDmg; });
    const set = (name, meta, label, sub, href, st, note) => { $('dw-os-name').textContent = name; $('dw-meta').textContent = meta.filter(Boolean).join(' · '); $('dw-big-label').textContent = label; $('dw-big-sub').textContent = sub; big.href = href; steps(st); $('dw-hero-note').textContent = note; hero.hidden = false; };
    document.querySelectorAll('[data-win-setup]').forEach(n => { n.hidden = !files['Parano1d-World-Wallet-Setup.exe']; });
    if (os === 'windows' && files['Parano1d-World-Wallet-Setup.exe']) {
      const cpu = arch === 'arm' ? 'ARM' : arch === 'x86' && bits === '64' ? 'x64 (Intel/AMD)' : '64-bit';
      set(win11 === true ? 'Windows 11' : win11 === false ? 'Windows 10' : 'Windows', [cpu, v], 'Download for Windows', ['Setup .exe', mb(files['Parano1d-World-Wallet-Setup.exe']?.bytes)].filter(Boolean).join(' · '), '/downloads/desktop/Parano1d-World-Wallet-Setup.exe',
        ['Open the download (Parano1d-World-Wallet-Setup.exe).', 'If Windows says "Windows protected your PC", choose More info, then Run anyway. (It shows once because the installer isn\u2019t code-signed yet.)', 'Click Install. Setup downloads the app runtime, checks every file and adds Start menu and Desktop icons.', 'Click Finish to open your wallet.'],
        'Installs for your Windows user only; no administrator needed. Uninstall any time from Settings › Apps.');
      big.setAttribute('download', '');
    } else if (os === 'windows') {
      const cpu = arch === 'arm' ? 'ARM' : arch === 'x86' && bits === '64' ? 'x64 (Intel/AMD)' : '64-bit';
      set(win11 === true ? 'Windows 11' : win11 === false ? 'Windows 10' : 'Windows', [cpu, v], 'Download for Windows', ['.zip', mb(files['Parano1d-World-Wallet-Windows.zip']?.bytes)].filter(Boolean).join(' · '), '/downloads/desktop/Parano1d-World-Wallet-Windows.zip',
        ['Open the download and choose Extract all, then Extract.', 'In the extracted folder, double-click Install.cmd. If Windows says "Windows protected your PC", choose More info, then Run anyway.', 'A blue window shows the progress. There are no questions. The wallet opens when it is done.'],
        'Installs for your Windows user only; no administrator needed. The installer also fetches the official runtime (about 120 MB) and checks it.');
      big.setAttribute('download', '');
    } else if (os === 'mac' && (files['Parano1d-World-Wallet-Mac-AppleSilicon.dmg'] || files['Parano1d-World-Wallet-Mac-Intel.dmg'])) {
      const intel = arch === 'x86' && files['Parano1d-World-Wallet-Mac-Intel.dmg'], f = intel || !files['Parano1d-World-Wallet-Mac-AppleSilicon.dmg'] ? 'Parano1d-World-Wallet-Mac-Intel.dmg' : 'Parano1d-World-Wallet-Mac-AppleSilicon.dmg';
      const chip = f.includes('Intel') ? 'Intel' : 'Apple silicon';
      set('Mac', [chip, v], 'Download for Mac', ['.dmg', chip, mb(files[f]?.bytes)].filter(Boolean).join(' · '), '/downloads/desktop/' + f,
        ['Click Download for Mac.', 'Open the download, then drag Parano1d World Wallet onto Applications.', 'Open it from Applications or Launchpad. It is signed and checked by Apple, so it opens normally.', 'Mining: in the app, open Mining and choose Start. It installs and runs on this Mac by itself.'],
        'macOS 12 or newer.' + (arch ? '' : ' Not sure which chip? Apple menu › About This Mac: "Chip Apple M…" means Apple silicon; "Processor Intel" means Intel.'));
      big.setAttribute('download', '');
    } else if (os === 'linux' && files['Parano1d-World-Wallet-Linux.deb']) {
      const cpu = arch === 'arm' ? 'ARM64' : arch === 'x86' ? 'x64' : 'x64 or ARM64';
      set('Linux', [cpu, v], 'Download for Linux', ['.deb', mb(files['Parano1d-World-Wallet-Linux.deb']?.bytes)].filter(Boolean).join(' · '), '/downloads/desktop/Parano1d-World-Wallet-Linux.deb',
        ['Click Download for Linux.', 'Double-click the download. Your software app opens: choose Install and enter your password once.', 'It fetches the official runtime (about 120 MB), checks it and installs. Open Parano1d World Wallet from your applications menu.'],
        'For Ubuntu, Debian, Linux Mint, Pop!_OS and similar. Fedora and others: use the terminal line under Linux below.');
      big.setAttribute('download', '');
    } else if (os === 'mac' || os === 'linux') {
      const mac = os === 'mac', cpu = arch === 'arm' ? (mac ? 'Apple silicon' : 'ARM64') : arch === 'x86' ? (mac ? 'Intel' : 'x64') : (mac ? 'Apple silicon or Intel' : 'x64 or ARM64');
      if (!mac) $('dw-cmd-hero').textContent = $('dw-cmd-linux').textContent;
      set(mac ? 'Mac' : 'Linux', [cpu, v], 'Copy install command', 'Download, check and install in one line', '#dw-hero-cmd',
        mac ? ['Click Copy install command.', 'Open Terminal: press Command + Space, type Terminal, press Return.', 'Paste (Command + V) and press Return. It downloads the installer, checks its SHA-256 and only then runs it. No questions, no password: the wallet opens when it is done.', 'If macOS asks to use "Parano1d World Wallet Safe Storage" in your keychain, enter your Mac password and choose Always Allow.']
            : ['Click Copy install command.', 'Open a terminal, paste it and press Enter. It downloads the installer, checks its SHA-256 and only then runs it.', 'If it asks for your password (some systems, such as Ubuntu 24.04), enter it once: it sets up the sandbox helper.', 'Open Parano1d World Wallet from your applications menu.'],
        mac ? 'Installs into Applications in your home folder. macOS 12 or newer. It picks the right build for your Mac.' : 'Installs for your user. Ubuntu 22.04+, Debian 12+, Fedora 38+ and similar.');
      $('dw-hero-cmd').hidden = false;
      big.addEventListener('click', e => { e.preventDefault(); const t = $('dw-cmd-hero').textContent; navigator.clipboard.writeText(t).then(() => { $('dw-big-label').textContent = 'Copied. Now paste it into ' + (mac ? 'Terminal' : 'a terminal'); }, () => { $('dw-cmd-hero').scrollIntoView({ block: 'center' }); }); });
    } else {
      const name = os === 'ios' ? (/iPad/.test(ua) || navigator.maxTouchPoints > 1 && !/iPhone/.test(ua) ? 'iPad' : 'iPhone') : os === 'android' ? 'Android' : 'Chromebook';
      set(name, [os === 'chromeos' ? 'Use the web wallet or the browser extension' : 'The desktop app is for Windows, Mac and Linux'], 'Open the web wallet', os === 'chromeos' ? 'Works in your browser' : 'Works on this ' + name, '/#Wallet',
        os === 'chromeos' ? ['Open the web wallet.', 'Use your browser menu: Install Parano1d World to keep it as an app.'] : ['Open the web wallet.', os === 'ios' ? 'Tap Share, then Add to Home Screen, to keep it as an app.' : 'Use the browser menu: Install app or Add to Home screen.'],
        os === 'chromeos' ? '' : 'The Parano1d Wallet app for ' + (os === 'ios' ? 'iPhone' : 'Android') + ' is coming soon.');
    }
    const sec = document.querySelector(`[data-os="${os}"]`); if (sec) sec.classList.add('is-you');
  };
  const NAMES = { 'Parano1d-World-Wallet-Windows.zip': 'dl-win', 'Parano1d-World-Wallet-Linux.deb': 'dl-linux', 'Parano1d-World-Wallet-Mac-AppleSilicon.dmg': 'dl-mac-arm', 'Parano1d-World-Wallet-Mac-Intel.dmg': 'dl-mac-intel', 'parano1d-world-extension.zip': 'dl-ext' };
  const countOnce = name => { const today = new Date().toISOString().slice(0, 10); let st = null; try { st = JSON.parse(localStorage.getItem('p1w_counted_v1') || 'null'); } catch {}
    if (!st || st.day !== today || !Array.isArray(st.names)) st = { day: today, names: [] }; if (st.names.includes(name)) return;
    st.names.push(name); try { localStorage.setItem('p1w_counted_v1', JSON.stringify(st)); } catch { return; }
    fetch('/api/count', { method: 'POST', keepalive: true, credentials: 'omit', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) }).catch(() => {}); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); const b = e.target.closest && e.target.closest('[data-copy],#dw-big');
    const f = a ? a.getAttribute('href').split('/').pop().split('?')[0] : '';
    if (NAMES[f]) countOnce(NAMES[f]); else if (b && /install\.sh/.test((document.getElementById(b.dataset.copy || 'dw-cmd-hero') || {}).textContent || '') && !/--uninstall/.test((document.getElementById(b.dataset.copy || '') || {}).textContent || '')) countOnce(/Mac/.test(navigator.platform || navigator.userAgent) ? 'dl-mac' : 'dl-linux'); }, true);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', show) : show();
})();
