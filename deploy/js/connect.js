import { applyTheme } from './core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { siteOrigin } from './core/connect-rules.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { createRequests, h, err } from './features/wallet-requests.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as L from './core/wallet-link.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { siteStatus } from './core/site-check.js?v=20261122b-v252-cacc9602f-0338806c3f';

applyTheme();
const $ = id => document.getElementById(id);
const DEV = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const [nonce, modeAsked] = location.hash.slice(1).split('.');
const MODE = ['desktop', 'ios', 'android'].includes(modeAsked) ? modeAsked : 'web';
let busy = false;
function show(...kids) { const m = $('cx'); m.replaceChildren(...kids.filter(Boolean)); }
const { handle } = createRequests(show);
const WHO = { ios: 'iPhone app', android: 'Android app', desktop: 'Desktop Wallet' };
const phoneHere = /iPhone|iPad|Android/i.test(navigator.userAgent) && matchMedia('(pointer:coarse)').matches;
let link = null;
const relay = async (path, body) => {
  const r = await fetch('/api/wallet-link/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  let j = {}; try { j = await r.json(); } catch {} if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || 'Wallet Link is not answering.'), { status: r.status }); return j;
};
function qrNode(text) {
  const q = new window.LocalQRCode(0, window.LocalQRErrorLevel.M); q.addData(text); q.make();
  const n = q.getModuleCount(), pad = 3, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${n + 2 * pad} ${n + 2 * pad}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Wallet Link code'); svg.setAttribute('class', 'cx-qr');
  const bg = document.createElementNS(NS, 'rect'); bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#fff'); svg.append(bg);
  let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + pad} ${y + pad}h1v1h-1z`;
  const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('fill', '#0a1410'); svg.append(path); return svg;
}
const store = origin => `s:${origin}:${MODE}`;
async function restore(origin) {
  const rec = await L.loadLink(store(origin)); if (!rec) return null;
  try { const i = await relay('info?sid=' + rec.sid); if (i.paired && i.origin === origin) return start(origin, rec, L.channel(rec.keys, rec.sid, 's2w', rec)); } catch {}
  await L.forgetLink(store(origin)); return null;
}
function start(origin, rec, ch) {
  const l = { origin, sid: rec.sid, ch, after: rec.after || 0, app: rec.app, code: rec.keys.code, keys: rec.keys, waiting: new Map(), alive: true };
  l.save = () => L.saveLink(store(origin), { sid: l.sid, origin, keys: l.keys, app: l.app, after: l.after, ...l.ch.counters, at: Date.now() });
  l.end = async why => { l.alive = false; if (link === l) link = null; await L.forgetLink(store(origin)); for (const w of l.waiting.values()) w({ error: { code: 4900, message: why } }); l.waiting.clear(); };
  (async () => { let fails = 0; while (l.alive) {
    let got; try { got = await relay(`recv?sid=${l.sid}&side=site&after=${l.after}`); fails = 0; }
    catch (e) { if (e.status === 404) return l.end('The wallet link ended. Connect again.'); await new Promise(r => setTimeout(r, Math.min(30e3, 1500 * 2 ** fails++))); continue; }
    for (const m of got.msgs) { l.after = m.n; let a; try { a = await l.ch.open(m.box); } catch { continue; }
      if (a?.type === 'bye') return l.end('You disconnected this site in your wallet.');
      const w = a && l.waiting.get(a.id); if (w) { l.waiting.delete(a.id); w(a.error ? { error: { code: Number(a.error.code) || 4001, message: String(a.error.message || 'Rejected').slice(0, 200) } } : { result: a.result }); } }
    await l.save(); } })();
  link = l; return l;
}
function pairScreen(origin, url, left, phase) {
  const who = WHO[MODE], host = new URL(origin).host, mins = Math.max(0, Math.ceil(left / 60e3));
  const open = MODE === 'desktop' ? h('a', { class: 'btn primary cx-open', href: url.replace(L.LINK_BASE, L.DESKTOP_BASE) }, 'Open Desktop Wallet')
    : phoneHere ? h('a', { class: 'btn primary cx-open', href: url }, 'Open the Parano1d World app') : null;
  const qrWanted = MODE !== 'desktop';
  show(h('section', { class: 'panel cx-pair' }, h('div', { class: 'card-label' }, `CONNECT ${host.toUpperCase()} WITH YOUR ${who.toUpperCase()}`),
      phase === 'waiting' ? [
        qrWanted ? h('div', { class: 'cx-qrbox' + (phoneHere ? ' small' : '') }, qrNode(url)) : null,
        h('ol', { class: 'cx-steps' }, MODE === 'desktop' ? [h('li', {}, 'Click Open Desktop Wallet below.'), h('li', {}, 'Check the site and the code, then press Link.')]
          : phoneHere ? [h('li', {}, 'Tap the button below to open the app on this phone.'), h('li', {}, 'Or scan the code from another phone.')]
          : [h('li', {}, "Scan with your phone's camera or the wallet's Scan."), h('li', {}, 'Press Link in the app, then check the same 6-digit code shows in your wallet.')]),
        open, h('button', { class: 'btn subtle cx-copy', id: 'cx-copy', type: 'button', 'data-link': MODE === 'desktop' ? url.replace(L.LINK_BASE, L.DESKTOP_BASE) : url, onclick: async ev => { try { await navigator.clipboard.writeText(ev.currentTarget.dataset.link); ev.currentTarget.textContent = 'Link copied'; } catch {} } }, 'Copy link'),
        h('p', { class: 'muted cx-expire' }, `This code works for ${mins} more minute${mins === 1 ? '' : 's'} and only once.`),
        MODE === 'desktop' ? h('p', { class: 'muted' }, 'No Desktop Wallet yet? ', h('a', { href: '/desktop-wallet.html', target: '_blank', rel: 'noopener' }, 'Get it here'), '.') : null]
      : h('p', {}, 'That code expired. Make a new one to continue.')),
    h('section', { class: 'panel' }, h('ul', { class: 'cx-ticks' }, h('li', {}, 'Your keys stay in your wallet'), h('li', {}, 'You approve every request in the wallet'), h('li', {}, 'Sealed end to end: our relay sees only ciphertext'))),
    h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => pairScreen.cancel?.() }, 'Cancel'),
      phase === 'expired' ? h('button', { class: 'btn primary', id: 'cx-again', type: 'button', onclick: () => pairScreen.again?.() }, 'New code') : null));
}
const returnFor = (origin, msg) => { if (!phoneHere || typeof msg?.returnUrl !== 'string' || msg.returnUrl.length > 512) return null;
  try { const u = new URL(msg.returnUrl); return u.origin === origin && !u.username && !u.password ? u.origin + u.pathname : null; } catch { return null; } };
async function pair(origin, ret = null) {
  for (;;) {
    const sid = L.newSid(), kp = await L.newKeyPair(), url = L.linkText(sid, kp.pub);
    await relay('open', { sid, origin, ...(ret ? { return: ret } : {}) });
    const until = Date.now() + L.UNPAIRED_MS; let cancelled = false;
    pairScreen.cancel = () => { cancelled = true; }; pairScreen(origin, url, until - Date.now(), 'waiting');
    const tick = setInterval(() => { if (!cancelled) pairScreen(origin, url, until - Date.now(), 'waiting'); }, 30e3);
    try {
      while (!cancelled && Date.now() < until) {
        let got; try { got = await relay(`recv?sid=${sid}&side=site&after=0`); } catch (e) { if (e.status === 404) break; await new Promise(r => setTimeout(r, 2000)); continue; }
        const m = got.msgs.find(x => x.walletPub); if (!m) continue;
        const keys = await L.deriveKeys(kp.privateKey, m.walletPub, sid, origin), ch = L.channel(keys, sid, 's2w');
        let hello; try { hello = L.cleanHello(await ch.open(m.box)); } catch {} if (!hello) continue;
        const rec = { sid, keys, app: hello.app, after: m.n }; const l = start(origin, rec, ch); await l.save(); return l;
      }
    } finally { clearInterval(tick); }
    if (cancelled) { try { await relay('close', { sid }); } catch {} throw new Error('cancelled'); }
    const again = await new Promise(res => { pairScreen.again = () => res(true); pairScreen.cancel = () => res(false); pairScreen(origin, url, 0, 'expired'); });
    if (!again) throw new Error('cancelled');
  }
}
async function viaLink(origin, msg) {
  { const st = siteStatus(origin, { dev: DEV }); if (msg.method !== 'p1w_chainId' && st.kind === 'never') return { error: { code: 4100, message: st.kind === 'never' ? `This wallet never connects to ${st.host}: ${st.reason}.` : `${st.host} isn't on the checked list (Parano1d World and Noidium), so it can't connect.` } }; }
  if (msg.method === 'p1w_chainId') return { result: 'parano1d:mainnet' };
  if (!link || link.origin !== origin || !link.alive) link = await restore(origin);
  if (!link) { if (msg.method === 'p1w_accounts') return { result: [] }; if (msg.method === 'p1w_disconnect') return { result: true };
    try { link = await pair(origin, returnFor(origin, msg)); } catch { return err('rejected'); } }
  const l = link, id = 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const quick = /^p1w_(accounts|getBalance|getAssets|balanceState|disconnect)$/.test(msg.method);
  if (!quick) show(h('section', { class: 'panel cx-wait' }, h('div', { class: 'card-label' }, `APPROVE IN YOUR ${String(L.WALLET_APPS[l.app] || WHO[MODE]).toUpperCase()}`),
    h('p', {}, 'The request is waiting in your wallet. Check the same 6-digit code shows in your wallet: ', h('b', { id: 'cx-code' }, l.code), '.'), h('div', { class: 'cx-spin', 'aria-hidden': 'true' })));
  const answer = new Promise(res => { l.waiting.set(id, res); setTimeout(() => { if (l.waiting.delete(id)) res({ error: { code: 4900, message: 'The wallet did not answer in time.' } }); }, quick ? 60e3 : 10 * 60e3); });
  await relay('send', { sid: l.sid, to: 'wallet', box: await l.ch.seal({ id, method: msg.method, params: Array.isArray(msg.params) ? msg.params : [] }) }); await l.save();
  const r = await answer;
  if (msg.method === 'p1w_disconnect' && r.result) { try { await relay('send', { sid: l.sid, to: 'wallet', box: await l.ch.seal({ type: 'bye' }) }); } catch {} await l.end('Disconnected.'); }
  if (!quick) show(h('section', { class: 'panel' }, h('p', {}, r.error ? 'Not approved.' : 'Done.'), h('p', { class: 'muted' }, `Linked to your ${L.WALLET_APPS[l.app] || WHO[MODE]}. Keep this window open while you use the site.`)));
  return r;
}
window.addEventListener('message', async e => {
  if (!window.opener || e.source !== window.opener || !e.data || e.data.type !== 'p1w-request' || typeof e.data.id !== 'string') return;
  const origin = siteOrigin({ origin: e.origin, frameId: 0 }, DEV);
  const reply = r => e.source.postMessage({ type: 'p1w-response', id: e.data.id, ...r }, e.origin);
  if (!origin) { reply(err('origin')); return; }
  if (busy) { reply(err('pending')); return; }
  busy = true; let r; try { r = MODE === 'web' ? await handle(origin, e.data) : await viaLink(origin, e.data); } catch { r = err('rejected'); } busy = false; reply(r);
  if (MODE === 'web' && e.data.method !== 'p1w_chainId' && e.data.method !== 'p1w_accounts' && !e.data.method.startsWith('p1w_get')) show(h('section', { class: 'panel' }, h('p', {}, 'Done. You can close this window.')));
});
if (!window.opener || !/^[0-9a-f]{32}$/.test(nonce || '')) show(h('section', { class: 'panel' }, h('h2', {}, 'Parano1d World wallet'), h('p', { class: 'muted' }, 'This window opens when a site asks to connect to your Parano1d World wallet. Open it from the site\'s Connect button.')));
else window.opener.postMessage({ type: 'p1w-ready', nonce }, '*');
