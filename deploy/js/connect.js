import { applyTheme } from './core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { siteOrigin } from './core/connect-rules.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { createRequests, h, err } from './features/wallet-requests.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as L from './core/wallet-link.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { siteStatus } from './core/site-check.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

applyTheme();
const $ = id => document.getElementById(id);
const DEV = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const [nonce, modeAsked, frameAsked] = location.hash.slice(1).split('.');
const FRAME = frameAsked === 'frame' && window.parent !== window;
const PEER = FRAME ? window.parent : window.opener;
const tell = (msg, origin) => { try { PEER.postMessage(msg, origin); } catch {} };
const MODE = ['desktop', 'ios', 'android'].includes(modeAsked) ? modeAsked : 'web';
let busy = false;
function show(...kids) { const m = $('cx'); m.replaceChildren(...kids.filter(Boolean)); }
const { handle } = createRequests(show);
const WHO = { ios: 'iPhone app', android: 'Android app', desktop: 'Desktop Wallet' };
const ONLY_YOU = 'Only approve in your wallet if you pressed Connect here yourself.';
const phoneHere = /iPhone|iPad|Android/i.test(navigator.userAgent) && matchMedia('(pointer:coarse)').matches;
let link = null;
const relay = async (path, body, signal) => {
  const r = await fetch('/api/wallet-link/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal, referrerPolicy: 'same-origin' } : { signal, referrerPolicy: 'same-origin' });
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
let pending = null;
let pairWake = null;
const wakeNow = () => { try { pairWake?.(); } catch {} try { link?.wake?.(); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wakeNow(); });
window.addEventListener('pageshow', wakeNow); window.addEventListener('focus', wakeNow); window.addEventListener('online', wakeNow);
async function restore(origin) {
  const rec = await L.loadLink(store(origin)); if (!rec) return null;
  try { const i = await relay('info?sid=' + rec.sid); if (i.paired && i.origin === origin) return start(origin, rec, L.channel(rec.keys, rec.sid, 's2w', rec)); } catch {}
  await L.forgetLink(store(origin)); return null;
}
function start(origin, rec, ch) {
  const okAccounts = a => (Array.isArray(a) && a.length && a.length <= 8 && a.every(x => typeof x === 'string' && /^o1[a-z0-9]{20,140}$/.test(x)) ? a.slice() : null);
  const l = { origin, sid: rec.sid, ch, after: rec.after || 0, app: rec.app, code: rec.keys.code, keys: rec.keys, url: rec.url || null, waiting: new Map(), alive: true,
    accounts: okAccounts(rec.accounts), okAccounts, wake: null };
  l.save = () => !l.alive ? Promise.resolve() : L.saveLink(store(origin), { sid: l.sid, origin, keys: l.keys, app: l.app, url: l.url, after: l.after, ...(l.accounts ? { accounts: l.accounts } : {}), ...(l.paused ? { pausedAt: l.paused.at, ...(l.paused.ends !== null ? { endsAfter: l.paused.ends } : {}) } : {}), ...l.ch.counters, at: Date.now() });
  l.paused = Number.isSafeInteger(rec.pausedAt) ? { at: rec.pausedAt, ends: Number.isSafeInteger(rec.endsAfter) ? rec.endsAfter : null } : null; l.pauseTimer = null;
  const pauseLeft = () => (l.paused && l.paused.ends !== null ? l.paused.at + l.paused.ends * 1000 - Date.now() : Infinity);
  l.pause = ends => { l.paused = { at: Date.now(), ends }; clearTimeout(l.pauseTimer); armPause(); tell({ type: 'p1w-state', state: 'paused', ...(ends !== null ? { ends_after: ends } : {}) }, origin); l.save(); };
  l.resume = () => { if (!l.paused) return; l.paused = null; clearTimeout(l.pauseTimer); tell({ type: 'p1w-state', state: 'resumed' }, origin); l.save(); };
  const armPause = () => { const left = pauseLeft(); if (left === Infinity) return; l.pauseTimer = setTimeout(() => { if (l.alive && l.paused) l.end('Your wallet stayed locked, so this link ended. Connect again.'); }, Math.max(0, left)); };
  l.end = async (why, bySite = false) => { clearTimeout(l.pauseTimer); l.alive = false; tell({ type: 'p1w-state', state: 'ended', by: bySite ? 'site' : 'wallet' }, origin); if (link === l) link = null; await L.forgetLink(store(origin)); for (const w of l.waiting.values()) w({ error: { code: 4900, message: why } }); l.waiting.clear(); };
  if (l.paused) { if (pauseLeft() <= 0) { setTimeout(() => l.end('Your wallet stayed locked, so this link ended. Connect again.'), 0); } else armPause(); }
  (async () => { let fails = 0; while (l.alive) {
    const ac = new AbortController(); l.wake = () => ac.abort();
    let got; try { got = await relay(`recv?sid=${l.sid}&side=site&after=${l.after}`, null, ac.signal); fails = 0; }
    catch (e) { if (e.status === 404) return l.end('The wallet link ended. Connect again.'); if (ac.signal.aborted) { fails = 0; continue; }
      await new Promise(r => { const t = setTimeout(r, Math.min(30e3, 1500 * 2 ** fails++)); l.wake = () => { clearTimeout(t); fails = 0; r(); }; }); continue; }
    for (const m of got.msgs) { l.after = m.n; let a; try { a = await l.ch.open(m.box); } catch { continue; }
      if (a?.type === 'bye') return l.end('You disconnected this site in your wallet.');
      if (a?.type === 'paused') { const s = Number(a.ends_after); l.pause(Number.isSafeInteger(s) && s >= 0 && s <= 86400 ? s : null); continue; }
      if (a?.type === 'resumed') { l.resume(); continue; }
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
        MODE !== 'desktop' && !phoneHere ? h('p', { class: 'cx-linktext', id: 'cx-linktext' }, url) : null,
        MODE !== 'desktop' && navigator.share ? h('button', { class: 'btn subtle', id: 'cx-share', type: 'button', onclick: () => navigator.share({ title: 'Connect with Parano1d World', url }).catch(() => {}) }, 'Send to my phone') : null,
        h('p', { class: 'cx-only', id: 'cx-only' }, ONLY_YOU),
        h('p', { class: 'muted cx-expire' }, `This code works for ${mins} more minute${mins === 1 ? '' : 's'} and only once.`),
        MODE === 'desktop' ? h('p', { class: 'muted' }, 'No Desktop Wallet yet? ', h('a', { href: '/desktop-wallet.html', target: '_blank', rel: 'noopener' }, 'Get it here'), '.') : null]
      : h('p', {}, 'That code expired. Make a new one to continue.')),
    h('section', { class: 'panel' }, h('ul', { class: 'cx-ticks' }, h('li', {}, 'Your keys stay in your wallet'), h('li', {}, 'You approve every request in the wallet'), h('li', {}, 'Sealed end to end: our relay sees only ciphertext'))),
    h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => pairScreen.cancel?.() }, 'Cancel'),
      phase === 'expired' ? h('button', { class: 'btn primary', id: 'cx-again', type: 'button', onclick: () => pairScreen.again?.() }, 'New code') : null));
}
const returnFor = (origin, msg) => { if (!phoneHere || typeof msg?.returnUrl !== 'string' || msg.returnUrl.length > 512) return null;
  try { const u = new URL(msg.returnUrl); return u.origin === origin && !u.username && !u.password ? u.origin + u.pathname + (/^#[A-Za-z]{1,24}(\/[A-Za-z0-9]{1,64}){0,2}$/.test(u.hash) ? u.hash : '') : null; } catch { return null; } };
async function pair(origin, ret = null) {
  for (let round = 0; ; round++) {
    const sid = L.newSid(), kp = await L.newKeyPair(), url = L.linkText(sid, kp.pub, FRAME ? L.GO_BASE : L.LINK_BASE);
    await relay('open', { sid, origin, ...(ret ? { return: ret } : {}) });
    const until = Date.now() + L.UNPAIRED_MS; let cancelled = false; const ac = new AbortController();
    if (FRAME) tell({ type: 'p1w-offer', url, until }, origin);
    pairScreen.cancel = () => { if (cancelled) return; cancelled = true; ac.abort(); if (FRAME) tell({ type: 'p1w-state', state: 'cancelled' }, origin); }; pairScreen(origin, url, until - Date.now(), 'waiting');
    const tick = setInterval(() => { if (!cancelled) pairScreen(origin, url, until - Date.now(), 'waiting'); }, 30e3);
    try {
      while (!cancelled && Date.now() < until) {
        const one = new AbortController(), stop = () => one.abort(); ac.signal.addEventListener('abort', stop); pairWake = stop;
        let got; try { got = await relay(`recv?sid=${sid}&side=site&after=0`, null, one.signal); } catch (e) { if (cancelled || e.status === 404) break; if (!one.signal.aborted) await new Promise(r => { const t = setTimeout(r, 2000); pairWake = () => { clearTimeout(t); r(); }; }); continue; }
        finally { ac.signal.removeEventListener('abort', stop); }
        const m = got.msgs.find(x => x.walletPub); if (!m) continue;
        const keys = await L.deriveKeys(kp.privateKey, m.walletPub, sid, origin), ch = L.channel(keys, sid, 's2w');
        let hello; try { hello = L.cleanHello(await ch.open(m.box)); } catch {} if (!hello) continue;
        const rec = { sid, keys, app: hello.app, after: m.n, url }; const l = start(origin, rec, ch); await l.save();
        if (FRAME) tell({ type: 'p1w-state', state: 'linked', fresh: true, code: keys.code, app: hello.app, ...(l.url ? { open: l.url } : {}) }, origin); return l;
      }
    } finally { clearInterval(tick); }
    if (cancelled) { try { await relay('close', { sid }); } catch {} throw new Error('cancelled'); }
    if (FRAME && round < 5) { tell({ type: 'p1w-state', state: 'renewing' }, origin); continue; }
    const again = await new Promise(res => { pairScreen.again = () => res(true); pairScreen.cancel = () => res(false); pairScreen(origin, url, 0, 'expired'); });
    if (!again) throw new Error('cancelled');
  }
}
async function viaLink(origin, msg) {
  { const st = siteStatus(origin, { dev: DEV }); if (msg.method !== 'p1w_chainId' && st.kind === 'never') return { error: { code: 4100, message: st.kind === 'never' ? `This wallet never connects to ${st.host}: ${st.reason}.` : `${st.host} isn't on the checked list (Parano1d World and Noidium), so it can't connect.` } }; }
  if (msg.method === 'p1w_chainId') return { result: 'parano1d:mainnet' };
  if (!link || link.origin !== origin || !link.alive) link = await restore(origin);
  if (!link) { if (msg.method === 'p1w_accounts') return { result: [] }; if (msg.method === 'p1w_disconnect') return { result: true };
    try { link = await (pending && pending.origin === origin ? pending.p : pair(origin, returnFor(origin, msg))); } catch { return err('rejected'); } finally { pending = null; } }
  const l = link, id = 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  if ((msg.method === 'p1w_accounts' || msg.method === 'p1w_requestAccounts') && l.accounts) return { result: l.accounts.slice() };
  const quick = /^p1w_(accounts|getBalance|getAssets|balanceState|disconnect)$/.test(msg.method);
  if (!quick) show(h('section', { class: 'panel cx-wait' }, h('div', { class: 'card-label' }, `APPROVE IN YOUR ${String(L.WALLET_APPS[l.app] || WHO[MODE]).toUpperCase()}`),
    h('p', {}, 'The request is waiting in your wallet. Check the same 6-digit code shows in your wallet: ', h('b', { id: 'cx-code' }, l.code), '.'), h('div', { class: 'cx-spin', 'aria-hidden': 'true' })));
  const answer = new Promise(res => { l.waiting.set(id, res); setTimeout(() => { if (l.waiting.get(id) === res && l.waiting.delete(id)) res({ error: { code: 4900, message: 'The wallet did not answer in time.' } }); }, quick ? 60e3 : 15 * 60e3); });
  if (FRAME && !quick && typeof msg.id === 'string') byPage.set(msg.id, { l, id, origin });
  await relay('send', { sid: l.sid, to: 'wallet', box: await l.ch.seal({ id, method: msg.method, params: Array.isArray(msg.params) ? msg.params : [] }) }); await l.save();
  if (FRAME && !quick) tell({ type: 'p1w-pending', id: msg.id, code: l.code, open: l.url }, origin);
  const r = await answer; byPage.delete(msg.id);
  if ((msg.method === 'p1w_accounts' || msg.method === 'p1w_requestAccounts') && !r.error) { const a = l.okAccounts(r.result); if (a) { l.accounts = a; await l.save(); } }
  if (msg.method === 'p1w_disconnect' && r.result) { try { await relay('send', { sid: l.sid, to: 'wallet', box: await l.ch.seal({ type: 'bye' }) }); } catch {} await l.end('Disconnected.', true); }
  if (!quick) show(h('section', { class: 'panel' }, h('p', {}, r.error ? 'Not approved.' : 'Done.'), h('p', { class: 'muted' }, `Linked to your ${L.WALLET_APPS[l.app] || WHO[MODE]}. Keep this window open while you use the site.`)));
  return r;
}
const byPage = new Map();
function stopWaiting(pageId, from) {
  const w = byPage.get(pageId); if (!w || w.origin !== from) return; byPage.delete(pageId);
  const res = w.l.waiting.get(w.id); if (!res) return;
  const late = a => { if (a && !a.error && a.result !== undefined) tell({ type: 'p1w-late', id: pageId, result: a.result }, w.origin); };
  w.l.waiting.set(w.id, late); setTimeout(() => { if (w.l.waiting.get(w.id) === late) w.l.waiting.delete(w.id); }, 15 * 60e3);
  res({ error: { code: 4001, message: 'Cancelled on this site.' } });
  (async () => { try { await relay('send', { sid: w.l.sid, to: 'wallet', box: await w.l.ch.seal({ type: 'cancel', id: w.id }) }); await w.l.save(); } catch {} })();
}
let gotRequest = false;
window.addEventListener('message', async e => {
  if (!PEER || e.source !== PEER || !e.data) return;
  if (FRAME && e.data.type === 'p1w-cancel') { pairScreen.cancel?.(); return; }
  if (FRAME && e.data.type === 'p1w-wake') { try { link?.wake?.(); } catch {} return; }
  if (FRAME && e.data.type === 'p1w-stop' && typeof e.data.id === 'string') { const o = siteOrigin({ origin: e.origin, frameId: 0 }, DEV); if (o) stopWaiting(e.data.id, o); return; }
  if (FRAME && e.data.type === 'p1w-offer') {
    const origin = siteOrigin({ origin: e.origin, frameId: 0 }, DEV); if (!origin || MODE === 'web') return;
    const st = siteStatus(origin, { dev: DEV }); if (st.kind === 'never') { tell({ type: 'p1w-state', state: 'refused', reason: st.reason }, e.origin); return; }
    if (!link || link.origin !== origin || !link.alive) link = await restore(origin);
    if (link) { tell({ type: 'p1w-state', state: 'linked', code: link.code, app: link.app, ...(link.url ? { open: link.url } : {}) }, e.origin); if (link.paused) tell({ type: 'p1w-state', state: 'paused', ...(link.paused.ends !== null ? { ends_after: Math.max(0, Math.round((link.paused.at + link.paused.ends * 1000 - Date.now()) / 1000)) } : {}) }, e.origin); return; }
    if (!pending || pending.origin !== origin) { const p = pair(origin, returnFor(origin, e.data)); pending = { origin, p }; p.catch(() => { if (pending?.p === p) pending = null; }); }
    return;
  }
  if (e.data.type !== 'p1w-request' || typeof e.data.id !== 'string') return;
  gotRequest = true;
  const origin = siteOrigin({ origin: e.origin, frameId: 0 }, DEV);
  const reply = r => e.source.postMessage({ type: 'p1w-response', id: e.data.id, ...r }, e.origin);
  if (!origin) { reply(err('origin')); return; }
  if (busy) { reply(err('pending')); return; }
  busy = true; let r; try { r = MODE === 'web' ? await handle(origin, e.data) : await viaLink(origin, e.data); } catch { r = err('rejected'); } busy = false; reply(r);
  if (MODE === 'web' && e.data.method !== 'p1w_chainId' && e.data.method !== 'p1w_accounts' && !e.data.method.startsWith('p1w_get')) show(h('section', { class: 'panel' }, h('p', {}, 'Done. You can close this window.')));
});
function noSite() {
  const back = h('button', { class: 'btn primary', type: 'button', onclick: () => { if (history.length > 1) history.back(); else location.href = '/'; try { window.close(); } catch {} } }, 'Back');
  const here = h('a', { class: 'btn subtle', href: '/#Wallet' }, 'Open my wallet here');
  show(h('section', { class: 'panel' }, h('h2', {}, 'Nothing to connect here'), h('p', { class: 'muted' }, 'This page opens when a site asks your Parano1d World wallet to connect, but no request reached it. Some phone browsers open it as a separate tab that can\'t talk to the site.'),
    h('p', { class: 'muted' }, 'Go back to the site and tap Connect again. On parano1dworld.com itself you don\'t need this page: your wallet is built in.'), h('div', { class: 'action-row' }, back, here)));
}
if (!PEER || !/^[0-9a-f]{32}$/.test(nonce || '')) noSite();
else if (FRAME) PEER.postMessage({ type: 'p1w-ready', nonce }, '*'); 
else { PEER.postMessage({ type: 'p1w-ready', nonce }, '*');  setTimeout(() => { if (!gotRequest) noSite(); }, 20000); }
