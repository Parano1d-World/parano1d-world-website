import { applyTheme } from './core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as L from './core/wallet-link.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { createRequests, h, uncheckedGate, uncheckedAllowed } from './features/wallet-requests.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { siteStatus } from './core/site-check.js?v=20261122b-v252-cacc9602f-0338806c3f';

applyTheme();
const $ = id => document.getElementById(id);
const APP = location.protocol === 'p1w:' ? 'desktop' : 'web';
function show(...kids) { $('cx').replaceChildren(...kids.filter(Boolean)); }
const note = (title, text, extra) => show(h('section', { class: 'panel' }, h('h2', {}, title), h('p', { class: 'muted' }, text), extra || null));
const api = async (path, body) => {
  const r = await fetch('/api/wallet-link/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  let j = {}; try { j = await r.json(); } catch {} if (!r.ok || !j.ok) throw Object.assign(new Error(j.error || 'Wallet Link is not answering.'), { status: r.status }); return j;
};

let tradeOffFirst = false;
async function main() {
  const link = L.parseLink(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  if (!link) return note('Wallet Link', 'This page opens when you scan a site\'s "Connect with Parano1d World" code or tap its link. That link was not complete. Ask the site for a new code.');
  const name = 'w:' + link.sid; let rec = await L.loadLink(name), info;
  try { info = await api('info?sid=' + link.sid); tradeOffFirst = info.tradeOff === true ? (info.tradeOffText || true) : false; } catch (e) { if (rec) await L.forgetLink(name); return note('Link expired', e.message); }
  const origin = info.origin, host = new URL(origin).host;
  { const st = siteStatus(origin, { dev: /^(127\.0\.0\.1|localhost)$/.test(location.hostname) });
    if (st.kind === 'never') return note('Not linked', `This wallet never links to ${st.host}: ${st.reason}. Nothing was shared.`);
    if (st.kind === 'unchecked' && !rec && !uncheckedAllowed(origin) && !(await uncheckedGate(show, st, origin))) return note('Not linked', 'Nothing was shared. You can close this window.'); }
  if (info.paired && !rec) return note('Already used', 'Another wallet already answered this code. If that wasn\'t you, close this page and ask the site for a new code.');
  let keys, walletPub;
  if (rec && rec.origin === origin) { keys = rec.keys; walletPub = rec.walletPub; }
  else { const kp = await L.newKeyPair(); keys = await L.deriveKeys(kp.privateKey, link.sitePub, link.sid, origin); walletPub = kp.pub; rec = null; }
  const ch = L.channel(keys, link.sid, 'w2s', rec || {});
  const via = `Wallet Link · code ${keys.code}`;
  let tradeOff = false;
  const { handle, siteCard } = createRequests(show, { via, tradeOff: () => tradeOff });
  let after = rec?.after || 0, live = true;
  const save = () => L.saveLink(name, { sid: link.sid, origin, keys, walletPub, after, ...ch.counters, at: Date.now() });
  const bye = async () => { live = false; try { await api('send', { sid: link.sid, to: 'site', box: await ch.seal({ type: 'bye' }) }); } catch {} await L.forgetLink(name);
    note('Disconnected', `${host} can no longer reach this wallet through this link. You can close this window.`); };
  const idle = () => show(siteCard(origin, ''),
    h('section', { class: 'panel cx-linked' }, h('div', { class: 'card-label' }, 'LINKED'), h('p', {}, `${host} can send requests here. Each one waits for your approval on this screen.`),
      h('p', { class: 'muted' }, 'Keep this window open while you use the site. Your keys stay in this wallet; only your answers travel, sealed end to end.')),
    h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-bye', type: 'button', onclick: bye }, 'Disconnect')));

  if (!rec) {
    const go = await new Promise(resolve => show(siteCard(origin, 'p1w_link'),
      h('section', { class: 'panel cx-code' }, h('div', { class: 'card-label' }, 'CHECK THE CODE'), h('b', { class: 'cx-codebig', id: 'cx-code' }, keys.code),
        h('p', { class: 'muted' }, `After you press Link, ${host} shows this same code. If it ever shows a different one, disconnect.`)),
      h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'LINKING LETS THIS SITE'), h('ul', { class: 'cx-ticks' }, h('li', {}, 'Ask to see the public addresses you choose'), h('li', {}, 'Ask you to approve transactions, one at a time')),
        h('div', { class: 'card-label' }, 'IT NEVER GETS'), h('ul', { class: 'cx-crosses' }, h('li', {}, 'Your master key, password or PIN'), h('li', {}, 'Anything you don\'t approve here'))),
      h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => resolve(false) }, 'Cancel'), h('button', { class: 'btn primary', id: 'cx-ok', type: 'button', onclick: () => resolve(true) }, 'Link'))));
    if (!go) return note('Not linked', 'Nothing was shared. You can close this window.');
    try { await api('send', { sid: link.sid, to: 'site', walletPub, box: await ch.seal({ type: 'hello', app: APP, name: '', v: 1 }) }); }
    catch (e) { return note('Could not link', e.message); }
    await save();
  }
  idle();
  let fails = 0;
  while (live) {
    let got;
    try { got = await api(`recv?sid=${link.sid}&side=wallet&after=${after}`); fails = 0; tradeOff = got.tradeOff === true ? (got.tradeOffText || true) : tradeOffFirst; }
    catch (e) { if (e.status === 404) { await L.forgetLink(name); return note('Link ended', `The link with ${host} has ended. Connect again from the site when you need to.`); }
      await new Promise(r => setTimeout(r, Math.min(30e3, 1500 * 2 ** fails++))); continue; }
    for (const m of got.msgs) {
      after = m.n; let msg; try { msg = await ch.open(m.box); } catch { continue; }
      if (msg?.type === 'bye') { live = false; await L.forgetLink(name); return note('Disconnected', `${host} ended the link.`); }
      if (!msg || typeof msg.id !== 'string' || msg.id.length > 40) continue;
      const r = await handle(origin, msg);
      try { await api('send', { sid: link.sid, to: 'site', box: await ch.seal({ id: msg.id, ...r }) }); } catch {}
      await save(); if (live) idle();
    }
    await save();
  }
}
main().catch(() => note('Wallet Link', 'Something went wrong. Close this window and connect again from the site.'));
