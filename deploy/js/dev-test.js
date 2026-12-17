const C = () => window.Parano1dConnect, $ = id => document.getElementById(id);
const ONE = 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8';
const NAMES = { ext: 'Chrome extension', web: 'Web wallet', desktop: 'Desktop Wallet', ios: 'iPhone app', android: 'Android app' };
const MEANING = { 4001: 'You rejected the request in your wallet.', 4100: 'Not connected, or the wallet is locked. Connect first.', 4200: 'The wallet doesn’t allow this request from this site (for trades: switched off for this site in the wallet).',
  '-32602': 'The wallet refused the shape of this request.', '-32002': 'Another request is already waiting in the wallet.' };
const ICON = { ext: 'M4 5h16v11H4zM9 20h6M12 16v4', web: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', desktop: 'M3 5h18v11H3zM8 20h8', ios: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2', android: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM10 6h4' };
const NS = 'http://www.w3.org/2000/svg';
const icon = d => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s; };
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let account = null, last = '';

function paintWallets() {
  const list = $('dv-wallets'), now = C().wallet(); list.replaceChildren();
  for (const w of C().wallets()) { const li = h('li', 'dv-w' + (w.ready ? '' : ' off') + (now === w.id && account ? ' on' : ''));
    const ic = h('span', 'dv-wi'); ic.append(icon(ICON[w.id])); const t = h('span', 'dv-wt'); t.append(h('b', '', w.name), h('small', '', w.note));
    li.append(ic, t, h('span', 'dv-badge', now === w.id && account ? 'Connected' : w.ready ? 'Available' : w.id === 'ext' ? 'Not installed' : 'Coming soon')); list.append(li); }
}
function paintConn() {
  $('dv-connect').hidden = !!account; $('dv-pill').hidden = !account;
  if (account) { $('dv-pill-w').textContent = NAMES[C().wallet()] || 'Wallet'; $('dv-pill-a').textContent = account.slice(0, 6) + '…' + account.slice(-4); $('dv-pill-a').title = account; }
  paintWallets();
}
function result(title, req, state, body, code) {
  $('dv-rtitle').textContent = title; $('dv-req').textContent = req ? JSON.stringify(req, null, 2) : '—';
  const st = $('dv-state'); st.dataset.s = state; st.textContent = { wait: 'Waiting for your wallet…', ok: 'Done', err: code != null ? 'Error ' + code : 'Error', idle: 'Nothing run yet' }[state];
  last = body === undefined ? '' : JSON.stringify(body, null, 2); $('dv-out').textContent = state === 'wait' ? '…' : last || '—'; $('dv-copy').hidden = !last || state === 'wait';
  const m = $('dv-meaning'), text = state === 'err' ? (MEANING[String(code)] || '') : ''; m.hidden = !text; m.textContent = text;
}
async function call(title, method, params = []) {
  const req = { method, params }; result(title, req, 'wait');
  try { const r = await C().request(req); result(title, req, 'ok', r); return r; }
  catch (e) { result(title, req, 'err', { code: e?.code ?? null, message: String(e?.message || e) }, e?.code ?? null); return null; }
}
async function connect() { const r = await call('Connect wallet', 'p1w_requestAccounts'); if (Array.isArray(r) && r[0]) { account = r[0]; paintConn(); } }
$('dv-connect').onclick = connect;
$('dv-change').onclick = async () => { try { const v = await C().choose(); if (v) { account = null; paintConn(); await connect(); } } catch (e) { result('Switch wallet', null, 'err', { message: String(e?.message || e) }); } };
$('dv-disc').onclick = async () => { await call('Disconnect', 'p1w_disconnect'); account = null; paintConn(); };
const RUN = {
  chain: () => call('Network', 'p1w_chainId'),
  accounts: async () => { const r = await call('Addresses', 'p1w_accounts'); if (Array.isArray(r)) { account = r[0] || null; paintConn(); } },
  sign: () => account ? call('Sign a message', 'p1w_signMessage', [{ address: account, message: 'Parano1d World developer test' }]) : result('Sign a message', null, 'err', { code: 4100, message: 'Connect a wallet first.' }, 4100),
  trade: () => call('Sample swap request', 'p1w_nativeRequest', [{ request: { action: 'trade', asset_id: ONE, buy: true, gross_input: '1', slippage_bps: 100 } }]),
};
document.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { RUN[b.dataset.run](); $('dv-result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); });
const copy = async (btn, text) => { try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy failed'; } setTimeout(() => { btn.textContent = 'Copy'; }, 1500); };
$('dv-copy').onclick = () => copy($('dv-copy'), last);
$('dv-snipcopy').onclick = () => copy($('dv-snipcopy'), $('dv-snippet').textContent);
paintConn();
C().reconnect?.().then(a => { if (Array.isArray(a) && a[0]) { account = a[0]; paintConn(); } }, () => {});
