import { applyTheme } from './core/theme.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { apiGet } from './core/api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from './core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { siteOrigin, cleanRpc, originWarnings, RPC_ERR, CHAIN_ID } from './core/connect-rules.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { readAddress } from './features/shared.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

applyTheme();
const KEY = 'p1w_sites_v1', $ = id => document.getElementById(id);
const DEV = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) n.append(c); return n; };
const short = a => a.slice(0, 7) + '…' + a.slice(-5);
const sites = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saveSites = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const err = k => ({ error: { code: RPC_ERR[k][0], message: RPC_ERR[k][1] } });
const nonce = location.hash.slice(1);
let busy = false;

function show(...kids) { const m = $('cx'); m.replaceChildren(...kids.filter(Boolean)); }
const TITLES = { p1w_requestAccounts: 'wants to connect to your wallet', p1w_signMessage: 'asks you to sign a message', p1w_signTransaction: 'asks you to sign a transaction', p1w_sendTransaction: 'asks you to sign and send a transaction' };
function siteCard(origin, method) {
  const host = new URL(origin).host, warns = originWarnings(origin);
  return h('section', { class: 'panel cx-site' }, h('span', { class: 'cx-ic', 'aria-hidden': 'true' }, host.replace(/^www\./, '').slice(0, 1).toUpperCase()),
    h('div', {}, h('b', { id: 'cx-host' }, host), h('span', { class: 'muted' }, TITLES[method] || 'sent a request')),
    warns.length ? h('div', { class: 'cx-warn', role: 'alert' }, warns.map(w => h('p', {}, w))) : null);
}
function ask(origin, c) {
  return new Promise(async resolve => {
    if (c.method === 'p1w_requestAccounts') {
      let list = []; try { list = (await V.wallets()).map(w => ({ address: w.addresses[0].address, name: w.nickname, kind: 'Wallet on this device' })); } catch {}
      const tracked = readAddress(); if (tracked && !list.some(x => x.address === tracked)) list.push({ address: tracked, name: 'Tracked address', kind: 'Watch-only' });
      const boxes = list.map((a, i) => h('label', { class: 'cx-pick' }, h('input', { type: 'checkbox', value: a.address, checked: i === 0 }), h('span', {}, h('b', {}, a.name), h('span', { class: 'mono muted' }, short(a.address) + ' · ' + a.kind))));
      const ok = h('button', { class: 'btn primary', id: 'cx-ok', type: 'button', onclick: () => { const acc = boxes.map(b => b.querySelector('input')).filter(i => i.checked).map(i => i.value); resolve(acc.length ? { accounts: acc } : null); } }, 'Connect');
      boxes.forEach(b => b.querySelector('input').onchange = () => { ok.disabled = !boxes.some(x => x.querySelector('input').checked); });
      show(siteCard(origin, c.method),
        list.length ? h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'CHOOSE WALLETS TO SHARE'), ...boxes) : h('section', { class: 'panel' }, h('p', { class: 'cx-warnline' }, 'No wallet in this browser yet. Create or restore one on parano1dworld.com, then try again.')),
        h('section', { class: 'panel' }, h('div', { class: 'card-label' }, 'THIS SITE WILL BE ABLE TO'), h('ul', { class: 'cx-ticks' }, h('li', {}, 'See the public address of the wallets you choose'), h('li', {}, 'See their balances, tokens and NFTs'), h('li', {}, 'Ask you to approve transactions')),
          h('div', { class: 'card-label' }, 'IT WILL NEVER'), h('ul', { class: 'cx-crosses' }, h('li', {}, 'See your master key, password or PIN'), h('li', {}, 'Move funds without your approval each time'))),
        h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => resolve(null) }, 'Cancel'), list.length ? ok : null));
    } else {
      const p = c.params[0] || {};
      show(siteCard(origin, c.method), h('section', { class: 'panel' }, c.method === 'p1w_signMessage' ? [h('div', { class: 'card-label' }, 'MESSAGE'), h('pre', { class: 'cx-msg' }, String(p.message))] : [h('div', { class: 'card-label' }, 'TRANSACTION, AS DESCRIBED BY THE SITE'), h('p', { class: 'muted' }, 'Before signing is switched on, the wallet will decode the transaction itself and show exactly what leaves your wallet. A site\'s own description is never trusted.'), h('pre', { class: 'cx-msg' }, JSON.stringify(p.summary ?? p, null, 2).slice(0, 4000))]),
        h('div', { class: 'cx-gate', role: 'note' }, h('b', {}, 'Signing is locked in this test build.'), ' It turns on after the release checks pass. Nothing will be signed or sent.'),
        h('div', { class: 'cx-bar' }, h('button', { class: 'btn subtle', id: 'cx-no', type: 'button', onclick: () => resolve(null) }, 'Reject'), h('button', { class: 'btn primary', id: 'cx-ok', type: 'button', disabled: true }, 'Approve')));
    }
    $('cx-no')?.focus();
  });
}
async function handle(origin, msg) {
  const c = cleanRpc(msg); if (c.error) return err(c.error);
  const all = sites(), allowed = all[origin]?.accounts || [];
  switch (c.method) {
    case 'p1w_chainId': return { result: CHAIN_ID };
    case 'p1w_accounts': return { result: allowed };
    case 'p1w_disconnect': delete all[origin]; saveSites(all); return { result: true };
    case 'p1w_getBalance': case 'p1w_getAssets': {
      if (!allowed.includes(c.params[0])) return err('unauthorized');
      try { const r = await apiGet((c.method === 'p1w_getBalance' ? '/api/explorer/address?id=' : '/api/explorer/holdings?id=') + c.params[0]);
        return { result: c.method === 'p1w_getBalance' ? { address: c.params[0], balanceMicro: r.balanceMicro, provenance: r.balanceProvenance } : { address: c.params[0], height: r.height ?? null, assets: r.assets || [] } };
      } catch (e) { return { error: { code: 4900, message: e.message } }; }
    }
    case 'p1w_requestAccounts': {
      if (allowed.length) return { result: allowed };
      const d = await ask(origin, c); if (!d) return err('rejected');
      all[origin] = { accounts: d.accounts, at: Date.now() }; saveSites(all); return { result: d.accounts };
    }
    default:
      if (!allowed.length) return err('unauthorized');
      if (c.method === 'p1w_signMessage' && !allowed.includes(c.params[0].address)) return err('unauthorized');
      return (await ask(origin, c), err('rejected'));
  }
}
window.addEventListener('message', async e => {
  if (!window.opener || e.source !== window.opener || !e.data || e.data.type !== 'p1w-request' || typeof e.data.id !== 'string') return;
  const origin = siteOrigin({ origin: e.origin, frameId: 0 }, DEV);
  const reply = r => e.source.postMessage({ type: 'p1w-response', id: e.data.id, ...r }, e.origin);
  if (!origin) { reply(err('origin')); return; }
  if (busy) { reply(err('pending')); return; }
  busy = true; const r = await handle(origin, e.data); busy = false; reply(r);
  if (e.data.method !== 'p1w_chainId' && e.data.method !== 'p1w_accounts' && !e.data.method.startsWith('p1w_get')) show(h('section', { class: 'panel' }, h('p', {}, 'Done. You can close this window.')));
});
if (!window.opener || !/^[0-9a-f]{32}$/.test(nonce)) show(h('section', { class: 'panel' }, h('h2', {}, 'Parano1d World wallet'), h('p', { class: 'muted' }, 'This window opens when a site asks to connect to your Parano1d World wallet. Open it from the site\'s Connect button.')));
else window.opener.postMessage({ type: 'p1w-ready', nonce }, '*');
