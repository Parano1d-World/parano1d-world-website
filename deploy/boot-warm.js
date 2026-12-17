(function () {
  'use strict';
  try {
    if (!/^https?:$/.test(location.protocol) || /Electron/.test(navigator.userAgent)) return;
    var seg = (location.hash || '').replace(/^#\/?/, '').split('/'), page = seg[0] || '', sub = seg[1] || '', X = '/api/explorer/', list = [];
    if (page === 'Swap' || page === 'Markets') { if (!sub) list = [X + 'usd?range=1d', X + 'markets?limit=500&sort=liquidity', X + 'network']; }
    else if (page === 'Explorer') {
      if (!sub) list = [X + 'status', X + 'blocks?limit=24', X + 'charts?blocks=240', X + 'statemap', X + 'mempool', X + 'network', X + 'richlist?limit=15', X + 'entities', X + 'labels', X + 'markets?limit=8&sort=liquidity'];
      else if (sub === 'holders') list = [X + 'holders'];
      else if (sub === 'richlist') list = [X + 'richlist?limit=100&offset=0'];
    }
    if (!list.length) return;
    var paranoid = false; try { paranoid = localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch (e) {}
    var headers = { accept: 'application/json' }; if (paranoid) headers['x-p1w-paranoid'] = 'on';
    var warm = Object.create(null), at = Date.now();
    list.forEach(function (path) {
      if (paranoid && /^\/api\/network(\?|$)/.test(path)) return;
      var opt = { redirect: 'error', method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: headers }; try { if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opt.signal = AbortSignal.timeout(12000); } catch (e) {}
      var p = fetch(path, opt)
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }, function () { return { ok: r.ok, status: r.status, data: null }; }); });
      p.catch(function () {}); warm[path] = { at: at, p: p };
    });
    Object.defineProperty(window, '__p1wWarm', { value: warm, configurable: false, writable: false });
  } catch (e) {}
})();
