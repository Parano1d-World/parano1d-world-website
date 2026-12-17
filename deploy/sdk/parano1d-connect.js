/*! Parano1d World Connect v2 · lets a website connect to whichever Parano1d World wallet the person uses: the
    Chrome extension, the web wallet, the Desktop Wallet, or the iPhone or Android app (Wallet Link: a QR code or
    one tap, sealed end to end). The wallet only ever shares the public addresses the person chooses; every
    signature needs their approval in their wallet, and keys never leave it. */
(function (g) {
  'use strict';
  var script = document.currentScript, SITE = script && /^https?:\/\//.test(script.src) ? new URL(script.src).origin : 'https://parano1dworld.com';
  var SITE_OFF = !!(script && script.getAttribute('data-phone-links') === 'off');
  try { var pq = new URLSearchParams(location.search).get('p1w_phone'); if (pq === '1') localStorage.setItem('p1w_phone_rows', 'on'); else if (pq === '0') localStorage.removeItem('p1w_phone_rows'); } catch (e) {}
  var TESTER = false; try { TESTER = localStorage.getItem('p1w_phone_rows') === 'on'; } catch (e) {}
  var IOS_LIVE = false;
  var ANDROID_LIVE = false;
  var IOS_ON = !SITE_OFF && (IOS_LIVE || TESTER), ANDROID_ON = !SITE_OFF && (ANDROID_LIVE || TESTER);
  var PHONE_LINKS = IOS_ON || ANDROID_ON;
  var PHONE_NOTE = 'Needs the newest app (testers only for now)', LIVE_NOTE = 'Scan a code, or tap on your phone';
  var OWN_SITE = false; try { OWN_SITE = location.origin === SITE; } catch (e) {}
  var VIA = 'p1w_connect_via', LAST = 'p1w_connect_last', CHOICES = ['ext', 'web', 'desktop', 'ios', 'android'];
  var PHONE = false; try { PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820; } catch (e) {}
  var APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent || ''), ANDROID = /Android/.test(navigator.userAgent || '');
  function lastUsed() { var v = null; try { v = localStorage.getItem(LAST); } catch (e) {} return CHOICES.indexOf(v) >= 0 ? v : null; }
  function obvious() {
    if (hasExtension() && !PHONE) return 'ext';
    if (PHONE && ((APPLE && !IOS_ON) || (ANDROID && !ANDROID_ON) || !PHONE_LINKS)) return 'web';
    return null;
  }
  var win = null, winMode = null, ready = null, seq = 0, waiting = {}, picking = null, late = {};
  function nonce() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function hasExtension() { return !!(window.parano1d && window.parano1d.isParano1dWorld); }
  function remembered() { var v = null; try { v = localStorage.getItem(VIA); } catch (e) {} return CHOICES.indexOf(v) >= 0 && (v !== 'ext' || hasExtension()) ? v : null; }
  function remember(v) { try { if (v) { localStorage.setItem(VIA, v); localStorage.setItem(LAST, v); } else localStorage.removeItem(VIA); } catch (e) {} }
  function forgetAll() { try { localStorage.removeItem(VIA); } catch (e) {} }
  function fail(msg, code) { return Object.assign(new Error(msg), { code: code }); }
  window.addEventListener('message', function (e) {
    if (e.origin === SITE && e.data && frm && e.source === frm.el.contentWindow) { onFrame(e.data); return; }
    if (e.origin !== SITE || !e.data || e.source !== win) return;
    var d = e.data;
    if (d.type === 'p1w-ready' && ready && d.nonce === ready.nonce) { ready.resolve(); return; }
    if (d.type === 'p1w-state' && (d.state === 'paused' || d.state === 'resumed' || d.state === 'ended')) {
      var ev = d.state === 'ended' ? 'disconnect' : d.state, det = d.state === 'paused' ? { endsAfter: typeof d.ends_after === 'number' && d.ends_after >= 0 ? d.ends_after : null } : d.state === 'ended' ? { by: d.by === 'site' ? 'site' : 'wallet' } : {};
      try { window.dispatchEvent(new CustomEvent('parano1d:' + ev, { detail: det })); } catch (x) {} return; }
    if (d.type === 'p1w-response' && waiting[d.id]) { var w = waiting[d.id]; delete waiting[d.id];
      if (d.error) w.reject(fail(String(d.error.message || 'Request failed'), d.error.code)); else w.resolve(d.result); }
  });
  function open(mode) {
    if (win && !win.closed && winMode === mode) return Promise.resolve();
    if (win && !win.closed) win.close();
    var n = nonce(); winMode = mode;
    win = window.open(SITE + '/connect.html#' + n + (mode === 'web' ? '' : '.' + mode), 'parano1d-world-wallet', 'popup,width=440,height=720');
    if (!win) return Promise.reject(fail('Allow pop-ups for this site to use your Parano1d World wallet.', 4900));
    return new Promise(function (resolve, reject) { ready = { nonce: n, resolve: resolve };
      var t = setInterval(function () { if (win.closed) { clearInterval(t); reject(fail('The wallet window was closed.', 4001)); } }, 400); });
  }
  function viaWindow(mode, method, params) {
    return open(mode).then(function () { return new Promise(function (resolve, reject) {
      var id = 'r' + (++seq); waiting[id] = { resolve: resolve, reject: reject };
      win.postMessage({ type: 'p1w-request', id: id, method: method, params: params || [], returnUrl: backHere() }, SITE);
      var t = setInterval(function () { if (win.closed && waiting[id]) { clearInterval(t); delete waiting[id]; reject(fail('You closed the wallet window.', 4001)); } }, 400);
    }); });
  }

  var frm = null, offerCb = null, pendSheet = null;
  function hide(n) { ['position:fixed', 'left:-9999px', 'top:0', 'width:1px', 'height:1px', 'opacity:0', 'pointer-events:none', 'border:0'].forEach(function (d) { var i = d.indexOf(':'); n.style.setProperty(d.slice(0, i), d.slice(i + 1)); }); }
  function frame(mode) {
    if (frm && frm.mode === mode && frm.el.isConnected) return frm.ready;
    if (frm) frm.el.remove();
    var n = nonce(), f = document.createElement('iframe');
    f.src = SITE + '/connect.html#' + n + '.' + mode + '.frame'; f.title = 'Parano1d World wallet link'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; hide(f);
    frm = { el: f, mode: mode, n: n, url: null, state: 'waiting' };
    frm.ready = new Promise(function (res, rej) { frm.res = res; setTimeout(function () { rej(fail('Wallet Link is not answering. Try again.', 4900)); }, 15000); });
    (document.body || document.documentElement).appendChild(f); return frm.ready;
  }
  function post(msg) { frm.el.contentWindow.postMessage(msg, SITE); }
  function onFrame(d) {
    if (d.type === 'p1w-ready' && d.nonce === frm.n) { frm.res(); return; }
    if (d.type === 'p1w-response' && waiting[d.id]) { var w = waiting[d.id]; delete waiting[d.id]; closePending(d.id); unshow(); if (!d.error && frm.fresh) { linkedNote(frm.fresh); } frm.fresh = null;
      if (d.error) w.reject(fail(String(d.error.message || 'Request failed'), d.error.code)); else w.resolve(d.result); return; }
    if (d.type === 'p1w-offer' && typeof d.url === 'string' && d.url.indexOf('https://go.parano1dworld.com/walletlink#p1wc1.') === 0) { frm.url = d.url; if (offerCb) offerCb(d.url); return; }
    if (d.type === 'p1w-state' && d.state === 'ended') { frm.state = 'ended'; forgetAll(); closePending(); unshow(); if (d.by !== 'site') sheet('Disconnected in your wallet', [el('p', 'sub', 'This site can no longer reach your Parano1d World app. Tap Connect to link again: you\u2019ll see a new code on both sides.')], 0);
      try { window.dispatchEvent(new CustomEvent('parano1d:disconnect', { detail: { by: d.by === 'site' ? 'site' : 'wallet' } })); } catch (e) {} return; }
    if (d.type === 'p1w-state' && (d.state === 'paused' || d.state === 'resumed')) {
      frm.state = d.state === 'paused' ? 'paused' : 'linked'; var ea = typeof d.ends_after === 'number' && d.ends_after >= 0 ? d.ends_after : null;
      try { window.dispatchEvent(new CustomEvent('parano1d:' + d.state, { detail: d.state === 'paused' ? { endsAfter: ea } : {} })); } catch (e) {} return; }
    if (d.type === 'p1w-state') { frm.state = d.state; if (d.state === 'cancelled') { unshow(); return; } if (d.state === 'linked') { unshow(); closeNote(); if (offerCb) offerCb(null, true); if (d.fresh) frm.fresh = String(d.code || ''); if (typeof d.open === 'string' && d.open.indexOf('https://go.parano1dworld.com/walletlink#p1wc1.') === 0) frm.open = d.open; } return; }
    if (d.type === 'p1w-pending' && waiting[d.id]) { away(); showPending(d); }
    if (d.type === 'p1w-late' && late[d.id]) { var m = late[d.id]; delete late[d.id]; try { window.dispatchEvent(new CustomEvent('parano1d:late', { detail: { method: m, result: d.result } })); } catch (e) {} }
  }
  function backHere() { var h = /^#[A-Za-z]{1,24}(\/[A-Za-z0-9]{1,64}){0,2}$/.test(location.hash) ? location.hash : ''; return location.origin + location.pathname + h; }
  try { document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && frm && frm.el && frm.el.contentWindow) { try { post({ type: 'p1w-wake' }); } catch (e) {} } }); } catch (e) {}
  var OPENS_APP = { p1w_nativeRequest: 1, p1w_signMessage: 1, p1w_signTransaction: 1, p1w_sendTransaction: 1 };
  function away() { try { window.dispatchEvent(new CustomEvent('parano1d:away', { detail: { returnUrl: backHere() } })); } catch (e) {} }
  function offer(mode, cb) { offerCb = cb; return frame(mode).then(function () { post({ type: 'p1w-offer', returnUrl: backHere() }); away(); if (frm.url) cb(frm.url); }); }
  function viaFrame(mode, method, params) {
    return frame(mode).then(function () { return new Promise(function (resolve, reject) {
      var id = 'f' + (++seq); waiting[id] = { resolve: resolve, reject: reject, method: method };
      post({ type: 'p1w-request', id: id, method: method, params: params || [], returnUrl: backHere() });
    }); });
  }
  var shade = null;
  function showFrame() {
    if (!frm) return; shade = document.createElement('div'); hide(shade);
    [['left', '0'], ['inset', '0'], ['width', 'auto'], ['height', 'auto'], ['opacity', '1'], ['pointer-events', 'auto'], ['background', 'rgba(2,7,6,.62)'], ['z-index', '2147483645']].forEach(function (x) { shade.style.setProperty(x[0], x[1]); });
    shade.onclick = function () { post({ type: 'p1w-cancel' }); unshow(); };
    [['left', '0'], ['right', '0'], ['top', 'auto'], ['bottom', '0'], ['width', '100%'], ['height', 'min(680px, 92vh)'], ['opacity', '1'], ['pointer-events', 'auto'], ['border-radius', '22px 22px 0 0'], ['background', '#020706'], ['z-index', '2147483646']].forEach(function (x) { frm.el.style.setProperty(x[0], x[1]); });
    frm.el.removeAttribute('aria-hidden'); frm.el.tabIndex = 0; (document.body || document.documentElement).appendChild(shade);
  }
  function unshow() { if (shade) { shade.remove(); shade = null; } if (frm) { hide(frm.el); frm.el.setAttribute('aria-hidden', 'true'); frm.el.tabIndex = -1; } }
  function showPending(d) {
    closePending(); closeNote(); var host = el('div'); host.setAttribute('data-parano1d-pending', ''); var root = host.attachShadow({ mode: 'closed' });
    try { var sh = new CSSStyleSheet(); sh.replaceSync(CSS); root.adoptedStyleSheets = [sh]; } catch (e) { var st = el('style'); st.textContent = CSS; root.appendChild(st); }
    var bg = el('div', 'bg pend'), card = el('div', 'card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Approve in the Parano1d World app');
    var top = el('div', 'top'), x = el('button', 'x', '✕'); x.setAttribute('aria-label', 'Hide'); top.appendChild(el('b', '', 'Approve in the Parano1d World app')); top.appendChild(x); card.appendChild(top);
    card.appendChild(el('p', 'sub', 'The request is waiting in your app. It shows the same code:')); card.appendChild(codeBox(d.code || ''));
    if (typeof d.open === 'string' && d.open.indexOf('https://go.parano1dworld.com/walletlink#p1wc1.') === 0) { var a = el('a', 'cta', 'Open the app'); a.href = d.open; card.appendChild(a); }
    bg.appendChild(card); root.appendChild(bg); x.onclick = function () { closePending(); };
    pendSheet = { host: host, id: d.id }; (document.body || document.documentElement).appendChild(host);
  }
  var note = null;
  function sheet(title, kids, dismiss) {
    closeNote(); var host = el('div'); host.setAttribute('data-parano1d-note', ''); var root = host.attachShadow({ mode: 'closed' });
    try { var sh = new CSSStyleSheet(); sh.replaceSync(CSS); root.adoptedStyleSheets = [sh]; } catch (e) { var st = el('style'); st.textContent = CSS; root.appendChild(st); }
    var bg = el('div', 'bg pend'), card = el('div', 'card'); card.setAttribute('role', 'status');
    var top = el('div', 'top'), x = el('button', 'x', '✕'); x.setAttribute('aria-label', 'Close'); top.appendChild(el('b', '', title)); top.appendChild(x); card.appendChild(top);
    kids.forEach(function (k) { card.appendChild(k); }); bg.appendChild(card); root.appendChild(bg); x.onclick = closeNote;
    note = { host: host, t: dismiss ? setTimeout(closeNote, dismiss) : 0 }; (document.body || document.documentElement).appendChild(host);
  }
  function closeNote() { if (note) { clearTimeout(note.t); note.host.remove(); note = null; } }
  function codeBox(code) { var c = el('div', 'code'); String(code).replace(/\D/g, '').split('').forEach(function (d) { c.appendChild(el('span', '', d)); }); c.setAttribute('aria-label', 'Code ' + code); return c; }
  function linkedNote(code) {
    var off = el('button', 'alt', 'Not the same code? Disconnect'); off.type = 'button';
    off.onclick = function () { closeNote(); g.Parano1dConnect.request({ method: 'p1w_disconnect' }).catch(function () {}); };
    sheet('Connected · Parano1d World app', [el('p', 'sub', 'Your app showed this code before you pressed Link:'), codeBox(code), off], 12000);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !frm || !frm.url || frm.left !== true || frm.state === 'linked' || shade) return;
    var a = el('a', 'cta', 'Open the app again'); a.href = frm.url; var q = el('button', 'alt', 'Show QR instead'); q.type = 'button';
    q.onclick = function () { closeNote(); showFrame(); };
    sheet('Not linked yet', [el('p', 'sub', 'Press Link in the Parano1d World app to connect this site. The code shows there and here once linked.'), el('p', 'sub', 'Only approve in your wallet if you pressed Connect here yourself.'), a, q], 0);
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && frm && frm.url && frm.state !== 'linked') frm.left = true; });
  function closePending(id) { if (pendSheet && (!id || pendSheet.id === id)) { pendSheet.host.remove(); pendSheet = null; } }

  var CSS = ':host{all:initial}.bg{position:fixed;inset:0;z-index:2147483646;background:rgba(2,7,6,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif;animation:f .18s ease-out}' +
    '.card{width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:linear-gradient(180deg,#0e1a15,#08110d);color:#e9f5ee;border:1px solid #1f3a2d;border-radius:22px;box-shadow:0 30px 80px -20px rgba(0,0,0,.7),0 0 0 1px rgba(62,224,127,.06) inset;padding:22px 18px 16px;animation:u .22s cubic-bezier(.2,.8,.2,1)}' +
    '@media (max-width:600px){.bg{align-items:flex-end}.card{width:100vw;border-radius:22px 22px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom))}}' +
    '.top{display:flex;align-items:center;gap:10px;margin:0 4px 4px}.top b{font-size:17px;letter-spacing:.2px;flex:1}.x{all:unset;cursor:pointer;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#9db8aa;border:1px solid #1f3a2d}.x:hover{color:#fff;border-color:#3ee07f}' +
    '.sub{color:#8fa99b;font-size:13px;margin:0 4px 14px}.list{display:flex;flex-direction:column;gap:8px}' +
    '.opt{all:unset;box-sizing:border-box;display:grid;grid-template-columns:44px 1fr auto;gap:12px;align-items:center;padding:12px;border-radius:16px;border:1px solid #1c3428;background:rgba(255,255,255,.02);cursor:pointer;transition:border-color .15s,background .15s,transform .15s}' +
    '.opt:hover,.opt:focus-visible{border-color:#3ee07f;background:rgba(62,224,127,.06)}.opt:active{transform:scale(.99)}.opt[aria-disabled=true]{opacity:.55;cursor:default}' +
    '.ic{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;background:radial-gradient(120% 120% at 30% 20%,#1d4a35,#0b1d15);border:1px solid #23503a}.ic svg{width:22px;height:22px;stroke:#7ff0ae;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '.t b{display:block;font-size:15px;color:#f1fbf5}.t span{display:block;font-size:12.5px;color:#8fa99b}.tag{font-size:11px;padding:3px 8px;border-radius:999px;border:1px solid #2a5a42;color:#7ff0ae;white-space:nowrap}.tag.off{color:#9db8aa;border-color:#2a3a33}' +
    '.foot{margin:14px 4px 0;color:#7c9588;font-size:12px;display:flex;gap:6px;align-items:flex-start}.foot svg{flex:none;width:14px;height:14px;stroke:#7ff0ae;fill:none;stroke-width:2;margin-top:2px}' +
    '.cta{all:unset;box-sizing:border-box;display:block;text-align:center;margin:6px 4px 2px;padding:14px;border-radius:14px;background:#3ee07f;color:#04140b;font-weight:700;font-size:15px;cursor:pointer;min-height:48px}.cta:active{transform:scale(.99)}' +
    '.alt{all:unset;cursor:pointer;display:block;margin:-2px 0 4px 68px;font-size:12.5px;color:#7ff0ae;text-decoration:underline;text-underline-offset:3px;min-height:24px}a.opt[aria-busy=true] .tag{opacity:.6}' +
    '.code{display:flex;gap:6px;justify-content:center;margin:4px 0 10px}.code span{width:38px;height:48px;display:grid;place-items:center;border-radius:10px;border:1px solid #2a5a42;background:#0b1d15;font:600 24px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#f1fbf5}.code span:nth-child(3){margin-right:10px}' +
    '.pend{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;pointer-events:none;align-items:flex-end}.pend .card{pointer-events:auto}' +
    '@keyframes f{from{opacity:0}}@keyframes u{from{transform:translateY(14px);opacity:0}}@media (prefers-reduced-motion:reduce){.bg,.card{animation:none}}';
  var ICONS = {
    ext: 'M10 3.5a2 2 0 0 1 4 0V5h3a1 1 0 0 1 1 1v3h-1.5a2 2 0 0 0 0 4H18v4a1 1 0 0 1-1 1h-4v-1.5a2 2 0 0 0-4 0V18H6a1 1 0 0 1-1-1v-4h1.5a2 2 0 0 0 0-4H5V6a1 1 0 0 1 1-1h4z',
    web: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18',
    desktop: 'M3 5h18v11H3zM8 20h8M12 16v4',
    ios: 'M8.5 2h7A2.5 2.5 0 0 1 18 4.5v15a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 6 19.5v-15A2.5 2.5 0 0 1 8.5 2zM10.5 4.6h3',
    android: 'M7.5 2h9A1.5 1.5 0 0 1 18 3.5v17a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20.5v-17A1.5 1.5 0 0 1 7.5 2zM12 4.6v.01M9.5 19.5h5' };
  function svg(d) { var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.appendChild(p); return s; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function choose() {
    if (picking) return picking;
    picking = new Promise(function (resolve) {
      var host = el('div'); host.setAttribute('data-parano1d-connect', ''); var root = host.attachShadow({ mode: 'closed' });
      try { var sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet]; } catch (e) { var st = el('style'); st.textContent = CSS; root.appendChild(st); }
      var bg = el('div', 'bg'), card = el('div', 'card'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', 'Connect a Parano1d World wallet');
      var top = el('div', 'top'), x = el('button', 'x', '✕'); x.setAttribute('aria-label', 'Close'); top.appendChild(el('b', '', 'Connect a wallet')); top.appendChild(x);
      card.appendChild(top); card.appendChild(el('p', 'sub', 'Use whichever Parano1d World wallet you have. You approve everything in your wallet.'));
      var list = el('div', 'list'), ext = hasExtension();
      var rows = [['ext', 'Chrome extension', ext ? 'Installed in this browser' : 'Not installed in this browser', ext ? 'Installed' : 'Get it'],
        IOS_ON ? ['ios', PHONE && APPLE ? 'Parano1d World app' : 'iPhone app', PHONE && APPLE ? 'Opens the app on this phone' : IOS_LIVE ? LIVE_NOTE : PHONE_NOTE, PHONE && APPLE ? 'Opens the app' : 'QR'] : ['ios', 'iPhone app', 'Wallet Link from the app is coming soon', 'Coming soon', true],
        ANDROID_ON ? ['android', PHONE && ANDROID ? 'Parano1d World app' : 'Android app', PHONE && ANDROID ? 'Opens the app on this phone' : ANDROID_LIVE ? LIVE_NOTE : PHONE_NOTE, PHONE && ANDROID ? 'Opens the app' : 'QR'] : ['android', 'Android app', 'Wallet Link from the app is coming soon', 'Coming soon', true],
        ['desktop', 'Desktop Wallet', 'Windows, Mac or Linux app', 'Open']].concat(OWN_SITE ? [] : [['web', 'Web wallet', 'Your wallet on parano1dworld.com', 'Window']]);
      var last = lastUsed(), rank = function (r) {
        if (r[4] || (r[0] === 'ext' && !ext)) return 9;
        if (r[0] === last) return 0;
        if (r[0] === 'ext') return 1;
        if (PHONE && ((APPLE && r[0] === 'ios') || (ANDROID && r[0] === 'android'))) return 2;
        if (PHONE && r[0] === 'web') return 3;
        return 5;
      };
      rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
      if (last) rows.forEach(function (r) { if (r[0] === last && !(r[4] || (r[0] === 'ext' && !ext))) r[3] = 'Last used'; });
      var done = function (v) { document.removeEventListener('keydown', key, true); host.remove(); picking = null; offerCb = null; resolve(v); };
      var key = function (e) { if (e.key === 'Escape') done(null); };
      rows.forEach(function (r) {
        var own = PHONE && !r[4] && ((APPLE && r[0] === 'ios') || (ANDROID && r[0] === 'android'));
        var b = el(own ? 'a' : 'button', 'opt'); if (!own) b.type = 'button'; var ic = el('span', 'ic'); ic.appendChild(svg(ICONS[r[0]])); var t = el('span', 't'); t.appendChild(el('b', '', r[1])); t.appendChild(el('span', '', r[2]));
        b.appendChild(ic); b.appendChild(t); b.appendChild(el('span', 'tag' + ((r[0] === 'ext' && !ext) || r[4] ? ' off' : ''), r[3]));
        if (r[4]) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
        b.onclick = function () { if (r[4]) return; if (r[0] === 'ext' && !ext) { window.open(SITE + '/#ExtensionLink', '_blank', 'noopener'); return; } done(r[0]); };
        if (own) {
          b.setAttribute('aria-busy', 'true'); b.setAttribute('role', 'button'); b.tabIndex = 0;
          var tag = b.querySelector('.tag'), alt = el('button', 'alt', 'Show QR instead'); alt.type = 'button';
          b.onclick = function (e) { if (!b.getAttribute('href')) { e.preventDefault(); return; } setTimeout(function () { done(r[0]); }, 0); };
          alt.onclick = function () { done(r[0]); setTimeout(showFrame, 0); };
          offer(r[0], function (url, linked) { if (linked) { done(r[0]); return; } if (url) { b.href = url; b.removeAttribute('aria-busy'); tag.textContent = r[3]; } }).catch(function () { tag.textContent = 'Not answering'; });
          tag.textContent = 'Preparing…'; list.appendChild(b); list.appendChild(alt); return;
        }
        list.appendChild(b);
      });
      card.appendChild(list);
      var foot = el('p', 'foot'); foot.appendChild(svg('M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z')); foot.appendChild(el('span', '', 'Your keys never leave your wallet. Phone and desktop links are sealed end to end.'));
      card.appendChild(foot); bg.appendChild(card); root.appendChild(bg);
      bg.onclick = function (e) { if (e.target === bg) done(null); }; x.onclick = function () { done(null); };
      document.addEventListener('keydown', key, true); (document.body || document.documentElement).appendChild(host);
      var first = list.querySelector('.opt:not([disabled])'); if (first) first.focus();
    });
    return picking;
  }
  function route(method, params, via) {
    if (via === 'ext') return window.parano1d.request({ method: method, params: params });
    if (PHONE && (via === 'ios' || via === 'android')) return viaFrame(via, method, params);
    return viaWindow(via, method, params);
  }
  g.Parano1dConnect = Object.freeze({
    hasExtension: hasExtension,
    wallets: function () { var ext = hasExtension(); return [
      { id: 'ext', name: 'Chrome extension', note: ext ? 'Installed in this browser' : 'Not installed in this browser', ready: ext },
      { id: 'desktop', name: 'Desktop Wallet', note: 'Windows, Mac or Linux app', ready: true },
      { id: 'web', name: 'Web wallet', note: OWN_SITE ? 'Already in this page' : 'Your wallet on parano1dworld.com', ready: !OWN_SITE },
      { id: 'ios', name: 'iPhone app', note: IOS_ON ? (IOS_LIVE ? LIVE_NOTE : PHONE_NOTE) : 'Coming soon', ready: IOS_ON },
      { id: 'android', name: 'Android app', note: ANDROID_ON ? (ANDROID_LIVE ? LIVE_NOTE : PHONE_NOTE) : 'Coming soon', ready: ANDROID_ON }]; },
    wallet: remembered,
    lastWallet: lastUsed,
    stopWaiting: function () { if (!frm) return 0; var n = 0; Object.keys(waiting).forEach(function (id) { if (id.charAt(0) !== 'f') return; late[id] = waiting[id].method; post({ type: 'p1w-stop', id: id }); n++; }); closePending(); return n; },
    phoneReady: function () { return PHONE && PHONE_LINKS && !(APPLE && !IOS_ON) && !(ANDROID && !ANDROID_ON); },
    reconnect: function () { var via = remembered();
      if (via === 'ext') return window.parano1d.request({ method: 'p1w_accounts' }).catch(function () { return []; });
      if (PHONE && (via === 'ios' || via === 'android')) return viaFrame(via, 'p1w_accounts', []).then(function (a) { return a || []; }, function () { return []; });
      return Promise.resolve([]); },
    choose: function () { return choose().then(function (v) { if (v) remember(v); return v; }); },
    request: function (args) {
      args = args || {}; var method = String(args.method || ''), params = args.params, via = remembered();
      if (PHONE && (via === 'ios' || via === 'android') && frm && frm.open && frm.state === 'linked' && OPENS_APP[method]) { try { away(); location.href = frm.open; } catch (e) {} }
      if (via) return route(method, params, via).then(function (r) { if (method === 'p1w_disconnect') forgetAll(); return r; });
      if (method === 'p1w_chainId') return Promise.resolve('parano1d:mainnet');
      if (method === 'p1w_accounts' || method === 'p1w_disconnect') return Promise.resolve(method === 'p1w_accounts' ? [] : true);
      if (method !== 'p1w_requestAccounts') return Promise.reject(fail('Connect a wallet first (p1w_requestAccounts).', 4100));
      var auto = obvious();
      return (auto ? Promise.resolve(auto) : choose()).then(function (v) {
        if (!v) throw fail('You closed the wallet chooser.', 4001);
        return route(method, params, v).then(function (r) { remember(v); return r; });
      });
    },
  });
})(window);
