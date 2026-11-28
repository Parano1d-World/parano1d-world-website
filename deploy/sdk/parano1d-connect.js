/*! Parano1d World Connect v1 · lets a website connect to a Parano1d World wallet. Uses the browser extension
    (window.parano1d) when installed, otherwise a wallet window on parano1dworld.com. The wallet only ever
    shares the public addresses the person chooses; every signature needs their approval. */
(function (g) {
  'use strict';
  var script = document.currentScript, SITE = script && /^https?:\/\//.test(script.src) ? new URL(script.src).origin : 'https://parano1dworld.com';
  var win = null, ready = null, seq = 0, waiting = {};
  function nonce() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  window.addEventListener('message', function (e) {
    if (e.origin !== SITE || !e.data || e.source !== win) return;
    var d = e.data;
    if (d.type === 'p1w-ready' && ready && d.nonce === ready.nonce) { ready.resolve(); return; }
    if (d.type === 'p1w-response' && waiting[d.id]) { var w = waiting[d.id]; delete waiting[d.id];
      if (d.error) { var err = new Error(String(d.error.message || 'Request failed')); err.code = d.error.code; w.reject(err); } else w.resolve(d.result); }
  });
  function open() {
    if (win && !win.closed) return Promise.resolve();
    var n = nonce();
    win = window.open(SITE + '/connect.html#' + n, 'parano1d-world-wallet', 'popup,width=420,height=680');
    if (!win) return Promise.reject(Object.assign(new Error('Allow pop-ups for this site to use the Parano1d World wallet.'), { code: 4900 }));
    return new Promise(function (resolve, reject) { ready = { nonce: n, resolve: resolve };
      var t = setInterval(function () { if (win.closed) { clearInterval(t); reject(Object.assign(new Error('The wallet window was closed.'), { code: 4001 })); } }, 400); });
  }
  function viaWindow(method, params) {
    return open().then(function () { return new Promise(function (resolve, reject) {
      var id = 'r' + (++seq); waiting[id] = { resolve: resolve, reject: reject };
      win.postMessage({ type: 'p1w-request', id: id, method: method, params: params || [] }, SITE);
      var t = setInterval(function () { if (win.closed && waiting[id]) { clearInterval(t); delete waiting[id]; reject(Object.assign(new Error('You closed the wallet window.'), { code: 4001 })); } }, 400);
    }); });
  }
  g.Parano1dConnect = Object.freeze({
    hasExtension: function () { return !!(window.parano1d && window.parano1d.isParano1dWorld); },
    request: function (args) { args = args || {}; return this.hasExtension() ? window.parano1d.request(args) : viaWindow(String(args.method || ''), args.params); },
  });
})(window);
