import * as PI_ from './chart-indicators.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const icon = d => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  for (const p of d.split('|')) { const n = document.createElementNS(NS, 'path'); n.setAttribute('d', p); s.append(n); } return s; };
const TOOLS = [
  ['cursor', 'Crosshair', 'M12 3v18|M3 12h18'],
  ['trend', 'Trend line', 'M4 19 20 5|M4 19h.01|M20 5h.01'],
  ['ray', 'Ray', 'M4 17 21 8|M4 17h.01|M17 7l4 1-2 4'],
  ['hline', 'Horizontal line', 'M3 12h18|M7 9v6|M17 9v6'],
  ['rect', 'Rectangle', 'M5 7h14v10H5z'],
  ['fib', 'Fib retracement', 'M4 5h16|M4 10h16|M4 14h16|M4 19h16'],
  ['measure', 'Measure', 'M4 20 20 4|M8 20H4v-4|M16 4h4v4'],
  ['alert', 'Price alert', 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z|M10 20a2 2 0 0 0 4 0'],
  ['note', 'Price mark', 'M5 5h14v10H10l-5 4z'],
];
const FIB = [0, .236, .382, .5, .618, .786, 1];
const PAL = ['#f5a524', '#5aa9ff', '#e879f9', '#3ddc91', '#d8b46a', '#ff6b6b', '#7c8cf8', '#2dd4bf', '#c084fc', '#fb923c'];
const shortName = (def, p) => (def.short || def.id.toUpperCase()) + (def.params.length ? ' ' + def.params.filter(q => !q.options).map(q => p[q.k]).join(' ') : '') + (p.src && p.src !== 'close' ? ' ' + p.src : '');

function create(root, opt) {
  const S = { data: opt.data, pair: opt.pair || '', tf: opt.tf || '15m', s: 0, e: 0, yz: 1, yoff: 0, tool: 'cursor', type: 'candles', log: false, snap: true, inds: [], uid: 0,
    draw: [], marks: opt.marks || [], avg: opt.avg || null, sel: -1, pend: null, cross: null, drag: null, hist: [], fut: [] };
  S.e = S.data.length + 4; S.s = Math.max(0, S.e - (opt.bars || 80));
  root.classList.add('pc'); root.textContent = '';
  const top = el('div', 'pc-top'), body = el('div', 'pc-body'), rail = el('div', 'pc-rail'), wrap = el('div', 'pc-wrap'), cv = el('canvas', 'pc-cv'), legend = el('div', 'pc-legend'), lgTop = el('div', 'pc-lg-top'), lgRows = el('div', 'pc-lg-rows'), menu = el('div', 'pc-menu'), pop = el('div', 'pc-pop'); menu.hidden = true; pop.hidden = true; legend.append(lgTop, lgRows);
  wrap.append(cv, legend); body.append(rail, wrap); root.append(top, body, menu, pop);
  const tfs = el('div', 'pc-tfs'); for (const t of ['1m', '5m', '15m', '1h', '4h', '1D', '1W']) { const b = el('button', t === S.tf ? 'on' : '', t); b.onclick = () => { S.tf = t; [...tfs.children].forEach(x => x.classList.toggle('on', x === b)); opt.onTimeframe?.(t); }; tfs.append(b); }
  const mk = (label, title, fn, cls = '') => { const b = el('button', 'pc-btn ' + cls, label); b.title = title; b.onclick = () => fn(b); return b; };
  const bInd = mk('ƒ Indicators', 'Indicators', () => { pop.hidden = true; menu.hidden = !menu.hidden; if (!menu.hidden) { search.value = ''; listInds(); search.focus(); } }), bType = mk('Candles', 'Chart type', b => { S.type = S.type === 'candles' ? 'line' : 'candles'; b.textContent = S.type === 'candles' ? 'Candles' : 'Line'; draw(); });
  const bLog = mk('Log', 'Logarithmic scale', b => { S.log = !S.log; b.classList.toggle('on', S.log); draw(); }), bSnap = mk('Snap', 'Snap drawings to candle prices', b => { S.snap = !S.snap; b.classList.toggle('on', S.snap); }, 'on');
  const bUndo = mk('↶ Undo', 'Undo one step (Ctrl+Z)', () => api.undo(), 'pc-undo'), bRedo = mk('↷ Redo', 'Redo one step (Ctrl+Shift+Z)', () => api.redo(), 'pc-redo'),
    bClear = mk('Reset ▾', 'Remove drawings, price lines or indicators', () => { pop.hidden = true; clearMenu.hidden = !clearMenu.hidden; }, 'pc-clear'), bFit = mk('Fit', 'Show the latest candles', () => { S.yz = 1; S.yoff = 0; S.e = S.data.length + 4; S.s = Math.max(0, S.e - 80); draw(); });
  const sp = el('span', 'pc-sp'); top.append(tfs, bInd, bClear, bType, bLog, bSnap, sp, bUndo, bRedo, bFit);
  const clearMenu = el('div', 'pc-clearmenu'); clearMenu.hidden = true; root.append(clearMenu);
  const bDel = el('button', 'pc-del', 'Delete drawing'); bDel.type = 'button'; bDel.hidden = true; root.append(bDel);
  bDel.onclick = () => { if (S.sel < 0) return; remember(); S.draw.splice(S.sel, 1); S.sel = -1; save(); draw(); };
  for (const [k, label] of [['all', 'Reset everything (drawings, price lines and indicators)'], ['inds', 'Remove all indicators'], ['draw', 'Remove all drawings and price lines']]) { const b = el('button', '', label); b.dataset.k = k; b.onclick = () => { clearMenu.hidden = true; api.clear(k); }; clearMenu.append(b); }
  const snapNow = () => JSON.stringify({ d: S.draw, i: S.inds.map(({ _key, _out, ...r }) => r) });
  function syncUndo() { bUndo.disabled = !S.hist.length; bRedo.disabled = !S.fut.length; }
  function remember() { const s = snapNow(); if (S.hist[S.hist.length - 1] !== s) { S.hist.push(s); if (S.hist.length > 100) S.hist.shift(); } S.fut = []; syncUndo(); }
  function restore(s) { const o = JSON.parse(s); S.draw = o.d; S.inds = o.i; S.sel = -1; S.uid = Math.max(S.uid, ...S.inds.map(x => x.uid)); syncLegend(); save(); saveInds(); draw(); syncUndo(); }
  const search = el('input', 'pc-search'), cats = el('div', 'pc-cats'), list = el('div', 'pc-list'), bBuild = el('button', 'pc-build', '＋ Build your own indicator'); search.setAttribute('aria-label', 'Search indicators'); search.placeholder = 'Search ' + PI_.LIST.length + ' indicators'; search.type = 'search';
  let cat = 'All'; for (const c of ['All', 'Trend', 'Momentum', 'Volatility', 'Volume', 'Mine']) { const b = el('button', c === cat ? 'on' : '', c); b.onclick = () => { cat = c; [...cats.children].forEach(x => x.classList.toggle('on', x === b)); listInds(); }; cats.append(b); }
  menu.append(search, cats, list, bBuild); search.oninput = () => listInds(); bBuild.onclick = () => builder();
  function listInds() { list.textContent = ''; const q = search.value.trim().toLowerCase(); const mine = (opt.saved || []);
    if (!q && S.inds.length) { const box = el('div', 'pc-on'); box.append(el('b', 'pc-on-t', 'On the chart'));
      for (const inst of S.inds) { const def = PI_.BY[inst.id], r = el('div', 'pc-on-row'), nm = el('span', '', def ? shortName(def, inst.p) : inst.name), st = el('button', 'pc-on-set', 'Settings'), rm = el('button', 'pc-on-rm', 'Remove');
        st.type = rm.type = 'button'; st.onclick = () => settings(inst); rm.onclick = () => { api.removeInd(inst.uid); listInds(); }; r.append(nm, st, rm); box.append(r); }
      const all = el('button', 'pc-on-rm pc-on-all', 'Remove all'); all.type = 'button'; all.onclick = () => { api.clear('inds'); listInds(); }; box.append(all);
      list.append(box); }
    const rows = cat === 'Mine' ? mine.map(m => ({ mine: m, name: m.name })) : PI_.LIST.filter(d => (cat === 'All' || d.cat === cat)).map(d => ({ def: d, name: d.name })).concat(cat === 'All' ? mine.map(m => ({ mine: m, name: m.name })) : []);
    for (const r of rows.filter(r => !q || r.name.toLowerCase().includes(q))) { const b = el('button', 'pc-mi'); b.dataset.k = r.def ? r.def.id : 'custom'; const n = r.def ? S.inds.filter(x => x.id === r.def.id).length : S.inds.filter(x => x.id === 'custom' && x.name === r.mine.name).length; if (n) b.classList.add('on');
      b.append(el('i', ''), el('span', '', r.name), el('small', '', r.def ? r.def.cat : 'Mine')); b.onclick = () => { r.def ? api.addInd(r.def.id) : api.custom(r.mine); listInds(); }; list.append(b); }
    if (!list.children.length) list.append(el('p', 'pc-empty', cat === 'Mine' ? 'Nothing yet. Build your own below.' : 'No indicator matches.')); }
  function field(label, input) { const l = el('label', 'pc-f'); l.append(el('span', '', label), input); return l; }
  function settings(inst) { remember(); menu.hidden = true; pop.hidden = false; pop.textContent = ''; const def = inst.id === 'custom' ? null : PI_.BY[inst.id]; pop.append(el('b', 'pc-pop-t', def ? def.name : inst.name)); pop.dataset.uid = inst.uid;
    const changed = () => { syncLegend(); draw(); saveInds(); };
    if (def) for (const q of def.params) { if (q.options) { const inp = el('select'); inp.dataset.k = q.k; for (const o of q.options) { const op = el('option', '', o); op.value = o; if (o === inst.p[q.k]) op.selected = true; inp.append(op); } inp.oninput = () => { inst.p = PI_.cleanParams(def, { ...inst.p, [q.k]: inp.value }); changed(); }; pop.append(field(q.label, inp)); continue; }
      const box = el('div', 'pc-step'), minus = el('button', '', '−'), inp = el('input'), plus = el('button', '', '+'); inp.type = 'number'; inp.min = q.min; inp.max = q.max; inp.step = q.step; inp.value = inst.p[q.k]; inp.dataset.k = q.k; minus.type = plus.type = 'button'; minus.title = 'Less'; plus.title = 'More';
      const set = v => { inst.p = PI_.cleanParams(def, { ...inst.p, [q.k]: v }); changed(); }, bump = dir => { const v = Math.round((Number(inst.p[q.k]) + dir * q.step) / q.step) * q.step; set(Number(v.toFixed(6))); inp.value = inst.p[q.k]; };
      inp.oninput = () => set(inp.value); inp.onchange = () => { inp.value = inst.p[q.k]; }; minus.onclick = () => bump(-1); plus.onclick = () => bump(1); box.append(minus, inp, plus); pop.append(field(q.label, box)); }
    else { const ta = el('textarea'); ta.value = inst.expr; ta.rows = 3; ta.id = 'pc-formula'; if (inst.orig === undefined) inst.orig = inst.expr; const msg = el('p', 'pc-msg'); ta.oninput = () => { const r = PI_.check(ta.value); msg.textContent = r.ok ? 'Formula is valid.' : r.error; msg.classList.toggle('bad', !r.ok); if (r.ok) { inst.expr = ta.value; draw(); saveInds(); } }; pop.append(field('Formula', ta), msg); }
    const n = def ? Math.max(1, def.calc(S.data.slice(0, 2), inst.p).lines.length) : 1; for (let k = 0; k < Math.min(n, 5); k++) { const c = el('input'); c.type = 'color'; c.value = inst.colors[k] || PAL[k % PAL.length]; c.oninput = () => { inst.colors[k] = c.value; changed(); }; pop.append(field(n > 1 ? 'Colour ' + (k + 1) : 'Colour', c)); }
    const w = el('input'); w.type = 'range'; w.min = 1; w.max = 4; w.step = .5; w.value = inst.width || 1.4; w.oninput = () => { inst.width = Number(w.value); draw(); saveInds(); }; pop.append(field('Line width', w));
    const row = el('div', 'pc-pop-b'), rs = el('button', 'pc-btn', 'Reset to default'), rm = el('button', 'pc-btn', 'Remove'), done = el('button', 'pc-btn on', 'Done'); rs.id = 'pc-reset';
    rs.onclick = () => { if (def) inst.p = PI_.cleanParams(def); else inst.expr = inst.orig; inst.colors = inst.colors0.slice(); inst.width = inst.width0; changed(); settings(inst); };
    rm.onclick = () => { api.removeInd(inst.uid); pop.hidden = true; }; done.onclick = () => { pop.hidden = true; }; row.append(rs, el('span', 'pc-sp'), rm, done); pop.append(row); }
  function builder(pre = {}) { menu.hidden = true; pop.hidden = false; pop.textContent = ''; pop.append(el('b', 'pc-pop-t', 'Build your own indicator'));
    const name = el('input'); name.value = pre.name || 'My indicator'; name.maxLength = 40; const ta = el('textarea'); ta.rows = 3; ta.value = pre.expr || 'ema(close, 20) - sma(close, 50)'; ta.id = 'pc-formula'; const msg = el('p', 'pc-msg'), where = el('select'); for (const [v, t] of [['pane', 'Its own pane'], ['price', 'On the price chart']]) { const o = el('option', '', t); o.value = v; where.append(o); } if (pre.pane === false) where.value = 'price';
    const help = el('p', 'pc-help', 'Series: open, high, low, close, volume, hl2, hlc3, ohlc4. Functions: ' + PI_.FUNCTIONS.join(', ') + '. Example: rsi(close, 14) - 50');
    const row = el('div', 'pc-pop-b'), cancel = el('button', 'pc-btn', 'Cancel'), add = el('button', 'pc-btn on', 'Add to chart'); add.id = 'pc-add'; const chk = () => { const r = PI_.check(ta.value); msg.textContent = r.ok ? 'Formula is valid.' : r.error; msg.classList.toggle('bad', !r.ok); add.disabled = !r.ok || !name.value.trim(); return r.ok; };
    ta.oninput = chk; name.oninput = chk; cancel.onclick = () => { pop.hidden = true; }; add.onclick = () => { if (!chk()) return; const m = { name: name.value.trim().slice(0, 40), expr: ta.value, pane: where.value === 'pane' }; (opt.saved = opt.saved || []).push(m); opt.onSaved?.(opt.saved); api.custom(m); pop.hidden = true; };
    row.append(cancel, add); pop.append(field('Name', name), field('Formula', ta), msg, field('Show', where), help, row); chk(); }
  const saveInds = () => { try { opt.onIndicators?.(S.inds.map(({ uid, _key, _out, orig, ...r }) => r)); } catch {} };
  function stamp() { const D = S.data, l = D[D.length - 1] || {}; return D.length + '|' + (D[0]?.t ?? 0) + '|' + l.o + '|' + l.h + '|' + l.l + '|' + l.c + '|' + l.v; }
  function calcOne(inst) { try { if (inst.id === 'custom') return { inst, pane: inst.pane, out: { lines: [{ name: inst.name, vals: PI_.formula(inst.expr, S.data) }], guides: inst.pane ? [0] : null } }; const def = PI_.BY[inst.id]; return { inst, def, pane: Boolean(def.pane), out: def.calc(S.data, inst.p), special: def.special }; } catch (e) { return { inst, pane: false, out: { lines: [] }, error: e.message }; } }
  function calcAll() { const st = stamp(); return S.inds.map(inst => { const key = st + '|' + inst.id + '|' + JSON.stringify(inst.p) + '|' + (inst.expr || '') + '|' + inst.pane; if (inst._key !== key) { inst._key = key; inst._out = calcOne(inst); S.recalcs = (S.recalcs || 0) + 1; } return inst._out; }); }
  function syncLegend() { lgRows.textContent = ''; for (const inst of S.inds) { const def = PI_.BY[inst.id], r = el('div', 'pc-lg-row'); r.dataset.uid = inst.uid; const nm = el('span', 'pc-lg-n', def ? shortName(def, inst.p) : inst.name); nm.style.color = legendInk(inst.colors[0] || PAL[0]); const v = el('span', 'pc-lg-v'), gear = el('button', '', '⚙'), x = el('button', '', '✕'); gear.title = 'Settings'; x.title = 'Remove'; nm.ondblclick = () => settings(inst); nm.onclick = () => { if (matchMedia('(hover: none)').matches) { const was = r.classList.contains('open'); lgRows.querySelectorAll('.pc-lg-row.open').forEach(x => x.classList.remove('open')); r.classList.toggle('open', !was); } }; gear.onclick = () => settings(inst); x.onclick = () => api.removeInd(inst.uid); r.append(nm, v, gear, x); lgRows.append(r); } }
  for (const [k, title, d] of TOOLS) { const b = el('button', 'pc-tool' + (k === S.tool ? ' on' : '')); b.title = title; b.dataset.k = k; b.append(icon(d)); b.onclick = () => api.tool(k); rail.append(b); }
  const g = cv.getContext('2d'); let W = 0, H = 0, L = {};
  const css = v => getComputedStyle(root).getPropertyValue(v).trim() || '#888';
  const save = () => { try { opt.onChange?.(S.draw); } catch {} };

  function layout() { const d = window.devicePixelRatio || 1; W = wrap.clientWidth; cv.width = W * d;
    const ax = 66, tb = 22, PH = 76; S.calc = calcAll(); const panes = S.calc.filter(c => c.pane); H = (opt.height || 430) + panes.length * PH; cv.height = H * d; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
    L = { ax, pw: W - ax, mainH: H - tb - panes.length * PH - 6, top: 34 + S.inds.length * 17, tb, PH }; panes.forEach((c, k) => { c.y = L.mainH + 6 + k * PH; }); }
  const X = i => (i + .5 - S.s) / (S.e - S.s) * L.pw, I = x => x / L.pw * (S.e - S.s) + S.s - .5;
  let lo = 0, hi = 1; const tr = v => S.log ? Math.log(v) : v;
  const Y = p => L.top + (1 - (tr(p) - tr(lo)) / (tr(hi) - tr(lo))) * (L.mainH - L.top - 8), P = y => { const k = 1 - (y - L.top) / (L.mainH - L.top - 8), v = tr(lo) + k * (tr(hi) - tr(lo)); return S.log ? Math.exp(v) : v; };
  const dec = () => (hi < .001 ? 7 : hi < .1 ? 5 : hi < 10 ? 4 : 2), fp = p => p.toFixed(dec());
  const tlabel = t => { const d = new Date(t); return S.tf === '1D' || S.tf === '1W' ? d.toISOString().slice(5, 10) : d.toISOString().slice(11, 16); };

  function tag(y, text, bg, fg = '#04140b') { g.font = '700 10.5px DM Sans, system-ui'; g.fillStyle = bg; g.beginPath(); g.roundRect(L.pw + 2, y - 9, L.ax - 4, 18, 4); g.fill(); g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, L.pw + 7, y + .5); }
  function pill(x, y, text, bg, fg) { g.font = '700 10.5px DM Sans, system-ui'; const w = g.measureText(text).width + 12; x = Math.max(2, Math.min(L.pw - w - 2, x)); g.fillStyle = bg; g.beginPath(); g.roundRect(x, y - 9, w, 18, 5); g.fill(); g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, x + 6, y + .5); }
  function path(vals, col, w = 1.3, yf = Y, dash) { g.beginPath(); let on = false; for (let i = Math.max(0, Math.floor(S.s)); i < Math.min(vals.length, Math.ceil(S.e)); i++) { const v = vals[i]; if (v == null) { on = false; continue; } const x = X(i), y = yf(v); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); g.lineWidth = 1; }
  let queued = false; const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };
  function draw() {
    const t0 = performance.now(); layout(); const D = S.data, up = css('--up'), dn = css('--dn'), line = css('--pw9l'), mut = css('--pw9m'), acc = css('--pw9a'), txt = css('--pw9t'), gold = '#d8b46a';
    const a = Math.max(0, Math.floor(S.s)), b = Math.min(D.length, Math.ceil(S.e)), vis = D.slice(a, b); if (!vis.length) return;
    const hasVol = S.calc.some(c => c.special === 'volume');
    lo = Math.min(...vis.map(c => c.l)); hi = Math.max(...vis.map(c => c.h));
    for (const c of S.calc) { if (c.pane || c.special) continue; for (const l of c.out.lines) for (let i = a; i < b; i++) { const v = l.vals[i]; if (v != null && Number.isFinite(v) && v > 0) { if (v < lo) lo = v; if (v > hi) hi = v; } } }
    const pad = (hi - lo) * .08 || hi * .01; lo = Math.max(lo - pad * (hasVol ? 2.6 : 1), hi * 1e-6); hi += pad;
    if (S.yz !== 1 || S.yoff) { const r = hi - lo, mid = (lo + hi) / 2 + S.yoff * r; lo = Math.max(mid - r / 2 * S.yz, hi * 1e-9); hi = mid + r / 2 * S.yz; }
    g.clearRect(0, 0, W, H); g.font = '10.5px DM Sans, system-ui';
    const step = niceStep((hi - lo) / 6); g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / step) * step; v < hi; v += step) { const y = Y(v); if (y < L.top - 4 || y > L.mainH) continue; g.strokeStyle = line; g.globalAlpha = .45; g.beginPath(); g.moveTo(0, y); g.lineTo(L.pw, y); g.stroke(); g.globalAlpha = 1; g.fillStyle = mut; g.fillText(v.toFixed(Math.max(dec(), Math.min(10, Math.ceil(-Math.log10(step))))), L.pw + 7, y); }
    const bw = L.pw / (S.e - S.s), every = Math.max(1, Math.round(74 / bw)); g.textAlign = 'center';
    for (let i = a; i < b; i++) if (i % every === 0) { const x = X(i); g.strokeStyle = line; g.globalAlpha = .28; g.beginPath(); g.moveTo(x, L.top - 8); g.lineTo(x, H - L.tb); g.stroke(); g.globalAlpha = 1; g.fillStyle = mut; g.fillText(tlabel(D[i].t), x, H - 10); }
    g.save(); g.beginPath(); g.rect(0, 0, L.pw, H - L.tb); g.clip();
    if (hasVol) { const vm = Math.max(...vis.map(c => c.v)) || 1, vh = (L.mainH - L.top) * .2; for (let i = a; i < b; i++) { const c = D[i]; g.fillStyle = c.c >= c.o ? up : dn; g.globalAlpha = .22; const h = c.v / vm * vh; g.fillRect(X(i) - bw * .34, L.mainH - 2 - h, bw * .68, h); } g.globalAlpha = 1; }
    if (S.type === 'line') { path(cl, acc, 1.8); } else for (let i = a; i < b; i++) { const c = D[i], x = X(i), col = c.c >= c.o ? up : dn; g.strokeStyle = col; g.fillStyle = col; g.beginPath(); g.moveTo(x, Y(c.h)); g.lineTo(x, Y(c.l)); g.stroke(); const y1 = Y(Math.max(c.o, c.c)), y2 = Y(Math.min(c.o, c.c)); g.fillRect(x - Math.max(1, bw * .34), y1, Math.max(2, bw * .68), Math.max(1, y2 - y1)); }
    for (const c of S.calc) { if (c.pane || c.special) continue; const ls = c.out.lines, cw = c.inst.width || 1.4, colr = k => c.inst.colors[k] || PAL[k % PAL.length];
      if (c.out.fill) { const [fa, fb] = c.out.fill, A = ls[fa].vals, B = ls[fb].vals; g.beginPath(); let stt = false; for (let i = a; i < b; i++) if (A[i] != null && B[i] != null) { const x = X(i), y = Y(Math.max(A[i], lo)); stt ? g.lineTo(x, y) : g.moveTo(x, y); stt = true; } for (let i = b - 1; i >= a; i--) if (A[i] != null && B[i] != null) g.lineTo(X(i), Y(Math.max(B[i], lo))); g.closePath(); g.fillStyle = colr(fa); g.globalAlpha = .07; g.fill(); g.globalAlpha = 1; }
      ls.forEach((l, k) => { const vals = l.vals.map(v => v == null ? null : Math.max(v, lo)); if (l.dots) { g.fillStyle = colr(k); for (let i = a; i < b; i++) if (vals[i] != null) { g.beginPath(); g.arc(X(i), Y(vals[i]), 1.8, 0, 7); g.fill(); } }
        else if (l.dir) { for (const sgn of [1, -1]) path(vals.map((v, i) => l.dir[i] === sgn ? v : null), sgn === 1 ? up : dn, cw + .4); } else path(vals, colr(k), cw, Y, l.dash); }); }
    if (bDel) bDel.hidden = !(S.sel >= 0 && S.draw[S.sel]);
    S.draw.forEach((d, n) => shape(d, n === S.sel, { acc, gold, txt, mut, up, dn })); if (S.pend) shape(S.pend, true, { acc, gold, txt, mut, up, dn });
    for (const m of S.marks) { if (m.i < a || m.i >= b) continue; const c = D[m.i], buy = m.side === 'buy', x = X(m.i), y = buy ? Y(c.l) + 10 : Y(c.h) - 10; g.fillStyle = buy ? up : dn; g.beginPath(); g.moveTo(x, y + (buy ? -6 : 6)); g.lineTo(x - 6, y + (buy ? 5 : -5)); g.lineTo(x + 6, y + (buy ? 5 : -5)); g.closePath(); g.fill(); pill(x - 20, y + (buy ? 18 : -18), m.label, buy ? up : dn, buy ? '#04140b' : '#fff'); }
    g.restore();
    for (const c of S.calc) if (c.pane) pane(c, { line, mut, up, dn });
    if (S.avg) { const y = Y(S.avg.p); if (y > L.top && y < L.mainH) { g.strokeStyle = gold; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, y); g.lineTo(L.pw, y); g.stroke(); g.setLineDash([]); pill(8, y, S.avg.label, gold, '#1a1405'); tag(y, fp(S.avg.p), gold, '#1a1405'); } }
    const last = D[D.length - 1], ly = Y(last.c), lc = last.c >= last.o ? up : dn; g.strokeStyle = lc; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, ly); g.lineTo(L.pw, ly); g.stroke(); g.setLineDash([]); tag(ly, fp(last.c), lc, last.c >= last.o ? '#04140b' : '#fff');
    for (const d of S.draw) if (d.type === 'hline' || d.type === 'alert') tag(Y(d.pts[0].p), fp(d.pts[0].p), d.type === 'alert' ? gold : acc, '#04140b');
    const cx = S.cross; let li = D.length - 1;
    if (cx && cx.x < L.pw && cx.y < H - L.tb) { li = Math.max(0, Math.min(D.length - 1, Math.round(I(cx.x)))); const x = X(li); g.strokeStyle = mut; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, L.top - 8); g.lineTo(x, H - L.tb); g.moveTo(0, cx.y); g.lineTo(L.pw, cx.y); g.stroke(); g.setLineDash([]);
      if (cx.y < L.mainH) tag(cx.y, fp(P(cx.y)), txt, css('--pw9p')); g.font = '700 10.5px DM Sans, system-ui'; const tl = new Date(D[li].t).toISOString().slice(5, 16).replace('T', ' '), tw = g.measureText(tl).width + 12; g.fillStyle = txt; g.beginPath(); g.roundRect(x - tw / 2, H - L.tb + 2, tw, 18, 4); g.fill(); g.fillStyle = css('--pw9p'); g.textAlign = 'center'; g.fillText(tl, x, H - L.tb + 11.5); }
    const c = D[li], ch = (c.c / c.o - 1) * 100, col = c.c >= c.o ? 'pc-up' : 'pc-dn';
    lgTop.textContent = ''; const bit = (t, cls) => { const e = el(cls ? 'i' : 'span', cls || '', t); lgTop.append(e); };
    lgTop.append(el('b', '', S.pair)); bit(` · ${S.tf}   O `); bit(fp(c.o), col); bit(' H '); bit(fp(c.h), col); bit(' L '); bit(fp(c.l), col); bit(' C '); bit(fp(c.c), col); bit(' '); bit(`${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%`, col); if (Number.isFinite(c.v)) { bit('   Vol '); bit(Math.round(c.v).toLocaleString(), 'pc-v'); }
    const num = v => v == null ? '—' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : Math.abs(v) >= 1 ? v.toFixed(2) : v.toFixed(dec());
    S.lastDrawMs = performance.now() - t0;
    for (const k of S.calc) { const r = lgRows.querySelector(`[data-uid="${k.inst.uid}"] .pc-lg-v`); if (r) r.textContent = k.error ? k.error : k.special === 'volume' ? Math.round(c.v).toLocaleString() : [...k.out.lines.map(l => num(l.vals[li])), ...(k.out.hist ? [num(k.out.hist[li])] : [])].join('  '); }
  }
  function pane(c, k) { const y0 = c.y, h = L.PH - 6, def = c.def, out = c.out, a = Math.max(0, Math.floor(S.s)), b = Math.min(S.data.length, Math.ceil(S.e)); let mn, mx;
    if (def && def.range) [mn, mx] = def.range; else { mn = Infinity; mx = -Infinity; for (const s of [...out.lines.map(l => l.vals), ...(out.hist ? [out.hist] : [])]) for (let i = a; i < b; i++) if (s[i] != null) { mn = Math.min(mn, s[i]); mx = Math.max(mx, s[i]); }
      if (!Number.isFinite(mn)) { mn = -1; mx = 1; } if (out.hist || (out.guides || def?.guides || []).includes(0)) { const m = Math.max(Math.abs(mn), Math.abs(mx)) || 1; mn = Math.min(mn, -m * .05); mx = Math.max(mx, m * .05); } const pd = (mx - mn) * .08 || 1; mn -= pd; mx += pd; }
    const yf = v => y0 + 4 + (1 - (v - mn) / (mx - mn)) * (h - 8), guides = out.guides || def?.guides || []; g.strokeStyle = k.line; g.beginPath(); g.moveTo(0, y0); g.lineTo(W, y0); g.stroke();
    g.save(); g.beginPath(); g.rect(0, y0, L.pw, h + 4); g.clip(); for (const v of guides) { g.strokeStyle = k.mut; g.globalAlpha = .4; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(0, yf(v)); g.lineTo(L.pw, yf(v)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    if (out.hist) { const bw = L.pw / (S.e - S.s); for (let i = a; i < b; i++) if (out.hist[i] != null) { g.fillStyle = out.hist[i] >= 0 ? k.up : k.dn; g.globalAlpha = .55; const t = yf(Math.max(out.hist[i], 0)), u = yf(Math.min(out.hist[i], 0)); g.fillRect(X(i) - bw * .3, t, bw * .6, Math.max(1, u - t)); } g.globalAlpha = 1; }
    out.lines.forEach((l, n) => path(l.vals, c.inst.colors[n] || PAL[(n + 8) % PAL.length], c.inst.width || 1.4, yf)); g.restore();
    g.fillStyle = k.mut; g.font = '700 10px DM Sans, system-ui'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(def ? shortName(def, c.inst.p) : c.inst.name, 8, y0 + 5); g.font = '10.5px DM Sans, system-ui'; g.textBaseline = 'middle';
    const fmt = v => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(dec()); for (const v of guides) g.fillText(fmt(v), L.pw + 7, yf(v));
    const lv = (out.lines[0] || { vals: out.hist }).vals, last = lv[lv.length - 1]; if (last != null) { g.fillStyle = c.inst.colors[0] || PAL[8]; g.fillText(fmt(last), L.pw + 7, Math.max(y0 + 10, Math.min(y0 + h - 6, yf(last)))); } }
  function niceStep(r) { const p = Math.pow(10, Math.floor(Math.log10(r))), f = r / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  function shape(d, sel, k) { const A = d.pts[0], B = d.pts[1] || A, x1 = X(A.i), y1 = Y(A.p), x2 = X(B.i), y2 = Y(B.p); g.lineWidth = sel ? 2 : 1.5; g.strokeStyle = k.acc; g.fillStyle = k.acc;
    const dot = (x, y) => { if (!sel) return; g.fillStyle = css('--pw9p'); g.strokeStyle = k.acc; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); g.stroke(); };
    if (d.type === 'trend') { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); dot(x1, y1); dot(x2, y2); }
    else if (d.type === 'ray') { const dx = x2 - x1 || 1, t = (L.pw - x1) / dx; g.beginPath(); g.moveTo(x1, y1); g.lineTo(L.pw, y1 + (y2 - y1) * (t > 0 ? t : 0)); g.stroke(); dot(x1, y1); dot(x2, y2); }
    else if (d.type === 'hline') { g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, y1); g.lineTo(L.pw, y1); g.stroke(); g.setLineDash([]); dot(x1, y1); }
    else if (d.type === 'alert') { g.strokeStyle = k.gold; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, y1); g.lineTo(L.pw, y1); g.stroke(); g.setLineDash([]); pill(L.pw - 150, y1, '🔔 Alert at ' + fp(A.p), k.gold, '#1a1405'); }
    else if (d.type === 'note') { pill(x1 + 8, y1 - 16, d.text || fp(A.p), k.txt, css('--pw9p')); g.fillStyle = k.txt; g.beginPath(); g.arc(x1, y1, 3.5, 0, 7); g.fill(); }
    else if (d.type === 'rect') { g.globalAlpha = .12; g.fillRect(x1, y1, x2 - x1, y2 - y1); g.globalAlpha = 1; g.strokeRect(x1, y1, x2 - x1, y2 - y1); dot(x1, y1); dot(x2, y2); }
    else if (d.type === 'fib') { const xl = Math.min(x1, x2); g.font = '10.5px DM Sans, system-ui'; g.textAlign = 'left'; g.textBaseline = 'bottom'; FIB.forEach((f, n) => { const p = B.p + (A.p - B.p) * f, y = Y(p); g.strokeStyle = ['#8b98a5', '#f5a524', '#3ddc91', '#5aa9ff', '#d8b46a', '#e879f9', '#8b98a5'][n]; g.globalAlpha = .9; g.beginPath(); g.moveTo(xl, y); g.lineTo(L.pw, y); g.stroke(); g.fillStyle = g.strokeStyle; g.fillText(`${f} · ${fp(p)}`, xl + 4, y - 2); });
      g.globalAlpha = .05; g.fillStyle = k.gold; g.fillRect(xl, Math.min(Y(B.p + (A.p - B.p) * .382), Y(B.p + (A.p - B.p) * .618)), L.pw - xl, Math.abs(Y(B.p + (A.p - B.p) * .382) - Y(B.p + (A.p - B.p) * .618))); g.globalAlpha = 1; g.strokeStyle = k.mut; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); dot(x1, y1); dot(x2, y2); }
    else if (d.type === 'measure') { const upw = B.p >= A.p, c = upw ? k.up : k.dn; g.fillStyle = c; g.globalAlpha = .13; g.fillRect(x1, y1, x2 - x1, y2 - y1); g.globalAlpha = 1; g.strokeStyle = c; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const bars = Math.abs(Math.round(B.i - A.i)), mins = bars * (S.data[1].t - S.data[0].t) / 60000;
      pill((x1 + x2) / 2 - 70, Math.min(y1, y2) - 14, `${upw ? '+' : ''}${((B.p / A.p - 1) * 100).toFixed(2)}% · ${bars} bars · ${mins >= 60 ? (mins / 60).toFixed(1) + ' h' : mins + ' min'}`, c, upw ? '#04140b' : '#fff'); }
    g.lineWidth = 1; }

  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const pt = m => { let i = I(m.x), p = P(m.y); if (S.snap) { const c = S.data[Math.max(0, Math.min(S.data.length - 1, Math.round(i)))]; if (c) { const best = [c.o, c.h, c.l, c.c].sort((a, b) => Math.abs(Y(a) - m.y) - Math.abs(Y(b) - m.y))[0]; if (Math.abs(Y(best) - m.y) < 10) { p = best; i = Math.round(i); } } } return { i, p }; };
  const two = t => ['trend', 'ray', 'rect', 'fib', 'measure'].includes(t);
  function hit(m) { for (let n = S.draw.length - 1; n >= 0; n--) { const d = S.draw[n], A = d.pts[0], B = d.pts[1] || A, x1 = X(A.i), y1 = Y(A.p), x2 = X(B.i), y2 = Y(B.p);
      if (Math.hypot(m.x - x1, m.y - y1) < 9) return { n, h: 0 }; if (d.pts[1] && Math.hypot(m.x - x2, m.y - y2) < 9) return { n, h: 1 };
      if (d.type === 'hline' || d.type === 'alert') { if (Math.abs(m.y - y1) < 6) return { n, h: -1 }; continue; }
      if (d.type === 'rect' || d.type === 'measure') { if (m.x > Math.min(x1, x2) && m.x < Math.max(x1, x2) && m.y > Math.min(y1, y2) && m.y < Math.max(y1, y2)) return { n, h: -1 }; continue; }
      const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(d.type === 'ray' ? 50 : 1, ((m.x - x1) * dx + (m.y - y1) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(m.x - x1 - t * dx, m.y - y1 - t * dy) < 6) return { n, h: -1 }; } return null; }
  cv.addEventListener('pointerdown', e => { const m = pos(e); cv.setPointerCapture(e.pointerId); menu.hidden = true; pop.hidden = true;
    if (S.tool !== 'cursor') { const p = pt(m); if (!two(S.tool)) { api.add({ type: S.tool, pts: [p] }); api.tool('cursor'); } else if (!S.pend) S.pend = { type: S.tool, pts: [p, p] }; else { S.pend.pts[1] = p; api.add(S.pend); S.pend = null; api.tool('cursor'); } draw(); return; }
    if (m.x > L.pw && m.y < L.mainH) { S.drag = { axis: true, m, z: S.yz }; return; }
    const h = hit(m); S.sel = h ? h.n : -1; if (h) remember(); S.drag = h ? { ...h, m, orig: JSON.parse(JSON.stringify(S.draw[h.n].pts)) } : { pan: true, m, s: S.s, e: S.e, yoff: S.yoff }; draw(); });
  cv.addEventListener('dblclick', e => { const m = pos(e); if (m.x > L.pw) { S.yz = 1; S.yoff = 0; draw(); } });
  cv.addEventListener('pointermove', e => { const m = pos(e); S.cross = m; if (S.pend) S.pend.pts[1] = pt(m);
    else if (S.drag?.axis) { S.yz = Math.max(.05, Math.min(40, S.drag.z * Math.exp((m.y - S.drag.m.y) / 140))); }
    else if (S.drag?.pan) { const di = (m.x - S.drag.m.x) / L.pw * (S.drag.e - S.drag.s); S.s = S.drag.s - di; S.e = S.drag.e - di; if (S.yz !== 1 || S.drag.yoff) S.yoff = S.drag.yoff + (m.y - S.drag.m.y) / Math.max(1, L.mainH - L.top) * S.yz; }
    else if (S.drag) { const d = S.draw[S.drag.n]; if (S.drag.h >= 0) d.pts[S.drag.h] = pt(m); else { const di = I(m.x) - I(S.drag.m.x), k = P(m.y) / P(S.drag.m.y); d.pts = S.drag.orig.map(q => ({ i: q.i + di, p: q.p * k })); } }
    cv.style.cursor = S.tool !== 'cursor' ? 'crosshair' : m.x > L.pw ? 'ns-resize' : hit(m) ? 'pointer' : 'crosshair'; schedule(); });
  cv.addEventListener('pointerup', () => { if (S.drag && !S.drag.pan) save(); S.drag = null; });
  cv.addEventListener('pointercancel', () => { S.drag = null; S.cross = null; draw(); });
  cv.addEventListener('pointerleave', () => { S.cross = null; draw(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); const m0 = pos(e); if (m0.x > L.pw) { S.yz = Math.max(.05, Math.min(40, S.yz * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); schedule(); return; } const m = m0, c = I(m.x) + .5, k = e.deltaY > 0 ? 1.12 : 1 / 1.12, n = Math.max(12, Math.min(S.data.length + 40, (S.e - S.s) * k)), r = (c - S.s) / (S.e - S.s); S.s = c - n * r; S.e = S.s + n; schedule(); }, { passive: false });
  root.tabIndex = 0; root.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) { e.preventDefault(); (e.key === 'y' || e.shiftKey) ? api.redo() : api.undo(); return; } if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel >= 0) { remember(); S.draw.splice(S.sel, 1); S.sel = -1; save(); draw(); } if (e.key === 'Escape') { S.pend = null; api.tool('cursor'); draw(); } });
  new ResizeObserver(() => draw()).observe(wrap);
  document.addEventListener('pointerdown', e => { if (!root.isConnected) return; const t = e.target; if (!menu.hidden && !menu.contains(t) && t !== bInd) menu.hidden = true; if (!clearMenu.hidden && !clearMenu.contains(t) && t !== bClear) clearMenu.hidden = true; if (!pop.hidden && !pop.contains(t) && !lgRows.contains(t) && !menu.contains(t)) pop.hidden = true; }, true);
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.hidden = true; pop.hidden = true; clearMenu.hidden = true; } });

  const api = {
    draw, state: S,
    tool(k) { S.tool = k; cv.style.touchAction = k === 'cursor' ? '' : 'none'; [...rail.children].forEach(b => b.classList.toggle('on', b.dataset.k === k)); },
    addInd(id, p, extra = {}) { const def = PI_.BY[id]; if (!def) return null; remember(); const n = S.inds.filter(x => !PI_.BY[x.id]?.special).length, inst = { uid: ++S.uid, id, p: PI_.cleanParams(def, p), colors: extra.colors || [PAL[n % PAL.length], PAL[(n + 1) % PAL.length], PAL[(n + 2) % PAL.length], PAL[(n + 3) % PAL.length], PAL[(n + 4) % PAL.length]], width: extra.width || 1.4 }; inst.colors0 = inst.colors.slice(); inst.width0 = inst.width; S.inds.push(inst); syncLegend(); draw(); saveInds(); return inst.uid; },
    custom(m) { if (!PI_.check(m.expr).ok) return null; remember(); const n = S.inds.length, inst = { uid: ++S.uid, id: 'custom', name: String(m.name).slice(0, 40), expr: m.expr, pane: m.pane !== false, p: {}, colors: [m.color || PAL[(n + 3) % PAL.length]], width: 1.6 }; inst.colors0 = inst.colors.slice(); inst.width0 = inst.width; inst.orig = m.expr; S.inds.push(inst); syncLegend(); draw(); saveInds(); return inst.uid; },
    removeInd(uid) { remember(); S.inds = S.inds.filter(x => x.uid !== uid); syncLegend(); draw(); saveInds(); },
    indicator(k, on) { if (on) { if (!S.inds.some(x => x.id === k)) api.addInd(k); } else { remember(); S.inds = S.inds.filter(x => x.id !== k); syncLegend(); draw(); } },
    settings(uid) { const i = S.inds.find(x => x.uid === uid); if (i) settings(i); }, builder, closePop() { pop.hidden = true; },
    add(d) { remember(); S.draw.push(d); S.sel = S.draw.length - 1; save(); draw(); return d; },
    undo() { const cur = snapNow(); while (S.hist.length) { const s = S.hist.pop(); if (s !== cur) { S.fut.push(cur); restore(s); return true; } } syncUndo(); return false; },
    redo() { if (!S.fut.length) return false; S.hist.push(snapNow()); restore(S.fut.pop()); return true; },
    clear(what = 'all') { remember(); if (what !== 'inds') { S.draw = []; S.sel = -1; } if (what !== 'draw') S.inds = []; syncLegend(); save(); saveInds(); draw(); syncUndo(); },
    canUndo: () => S.hist.length > 0, canRedo: () => S.fut.length > 0,
    preview(d) { S.pend = d; draw(); }, cross(x, y) { S.cross = x == null ? null : { x, y }; draw(); },
    menu(open) { menu.hidden = !open; if (open) listInds(); }, xy: (i, p) => ({ x: X(i), y: Y(p) }), follow() { if (S.e >= S.data.length + 2) { const n = S.e - S.s; S.e = S.data.length + 4; S.s = S.e - n; } },
    setMarks(m, avg) { S.marks = m; S.avg = avg; draw(); },
  };
  Object.defineProperty(S, 'ind', { get: () => new Set(S.inds.map(x => x.id)) });
  for (const it of (opt.indicators || [['sma', { n: 7 }], ['sma', { n: 25 }], ['vol']])) api.addInd(it[0], it[1]);
  S.hist = []; S.fut = []; syncUndo();
  draw(); return api;
}
function legendInk(c) { if (document.documentElement.dataset.theme !== 'light') return c; const m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return c; const n = parseInt(m[1], 16); return `rgb(${[16, 8, 0].map(k => Math.round(((n >> k) & 255) * 0.42)).join(',')})`; }
export { create };
