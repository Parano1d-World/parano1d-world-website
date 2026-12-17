import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { cleanRpc, originWarnings, RPC_ERR, CHAIN_ID } from '../core/connect-rules.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readAddress } from './shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { siteStatus } from '../core/site-check.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { tradeBlockedHere, TRADE_OFF_TEXT } from '../core/regions.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const KEY = 'p1w_sites_v1', $ = id => document.getElementById(id);
export const CLAIMED = 'Only link if you pressed Connect on this site yourself, just now. A link someone sent you can show any site\u2019s name.';
export const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n[k] = v; else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) n.append(c); return n; };
export const err = k => ({ error: { code: RPC_ERR[k][0], message: RPC_ERR[k][1] } });
export const sites = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
export const saveSites = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(globalThis.location?.hostname || '');
const SIGN_TRADE = new Set(['p1w_nativeRequest', 'p1w_signTransaction', 'p1w_sendTransaction']);
const fail = (code, message) => ({ error: { code, message } });
const OK_KEY = 'p1w_unchecked_ok_v1', DAY = 24 * 60 * 60e3;
const okList = () => { try { return JSON.parse(localStorage.getItem(OK_KEY) || '{}') || {}; } catch { return {}; } };
const okSave = l => { try { localStorage.setItem(OK_KEY, JSON.stringify(l)); } catch {} };
export function uncheckedAllowed(origin, now = Date.now()) {
  const l = okList(), e = l[origin]; if (!e || now - e.last > DAY) { if (e) { delete l[origin]; okSave(l); } return false; }
  l[origin] = { ...e, last: now }; okSave(l); return true;
}
export function forgetUnchecked(origin) { const l = okList(); if (l[origin]) { delete l[origin]; okSave(l); } }
export function uncheckedGate(show, st, origin) {
  return new Promise(resolve => {
    const go = h('button', { class: 'btn subtle cx-red-go', id: 'cx-red-go', type: 'button', disabled: true, onclick: () => { const l = okList(); l[origin] = { at: Date.now(), last: Date.now(), first: true }; okSave(l); resolve(true); } }, 'Continue');
    const inp = h('input', { class: 'cx-red-in', id: 'cx-red-in', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', placeholder: st.base, 'aria-label': 'Type the site name ' + st.base });
    inp.oninput = () => { go.disabled = inp.value.trim().toLowerCase() !== st.base; };
    const sub = st.host.slice(0, st.host.length - st.base.length);
    show(h('section', { class: 'panel cx-red', role: 'alert' }, h('span', { class: 'cx-red-ic', 'aria-hidden': 'true' }, '⚠'), h('h2', {}, "This site isn't on the checked list"),
        h('p', {}, 'Scam sites copy real ones. Only continue if you got this address from someone you trust.'),
        h('div', { class: 'cx-red-dom' }, h('small', {}, 'https://' + sub), h('b', { id: 'cx-red-base' }, st.base)),
        h('ul', {}, h('li', {}, 'Checked sites: parano1dworld.com and noidium.com'), h('li', {}, 'Every request from this site shows a red "Unchecked site" band'), h('li', {}, 'Forgotten after 24 hours without use')), h('p', { class: 'cx-red-law' }, "Trading laws differ by state and country. You're responsible for whether trading is allowed where you are.")),
      h('section', { class: 'panel' }, h('label', { class: 'cx-red-lbl', for: 'cx-red-in' }, "Type the site's name to continue"), inp, h('p', { class: 'muted cx-red-small' }, "Tapping alone can't approve a site that isn't checked.")),
      h('div', { class: 'cx-bar' }, h('button', { class: 'btn primary', id: 'cx-red-no', type: 'button', onclick: () => resolve(false) }, 'Keep me safe · Cancel'), go));
    inp.focus();
  });
}
export function createRequests(show, { via = '', tradeOff = () => false } = {}) {
  let unchecked = false;
const short = a => a.slice(0, 7) + '…' + a.slice(-5);

const TITLES = { p1w_link: 'wants to link to this wallet', '': 'is linked to this wallet', p1w_requestAccounts: 'wants to connect to your wallet', p1w_signMessage: 'asks you to sign a message', p1w_signTransaction: 'asks you to sign a transaction', p1w_sendTransaction: 'asks you to sign and send a transaction' };
function siteCard(origin, method) {
  const host = new URL(origin).host, warns = originWarnings(origin);
  return h('div', { class: 'cx-sitewrap' }, unchecked ? h('div', { class: 'cx-band', role: 'alert' }, 'UNCHECKED SITE · ' + host) : null, h('section', { class: 'panel cx-site' }, h('span', { class: 'cx-ic', 'aria-hidden': 'true' }, host.replace(/^www\./, '').slice(0, 1).toUpperCase()),
    h('div', {}, h('b', { id: 'cx-host' }, host), h('span', { class: 'muted' }, TITLES[method] || 'sent a request'), via ? h('span', { class: 'cx-via' }, via) : null, via && method !== 'p1w_link' ? h('p', { class: 'cx-claim' }, 'Name given by the link, not checked by this wallet.') : null),
    warns.length ? h('div', { class: 'cx-warn', role: 'alert' }, warns.map(w => h('p', {}, w))) : null));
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
  unchecked = false;
  if (c.method !== 'p1w_chainId') {
    const st = siteStatus(origin, { dev: LOCAL });
    if (st.kind === 'never') return fail(4100, `This wallet never connects to ${st.host || 'this site'}: ${st.reason}.`);
    if (st.kind === 'unchecked') {
      if (c.method === 'p1w_disconnect') { forgetUnchecked(origin); const a = sites(); delete a[origin]; saveSites(a); return { result: true }; }
      if (!uncheckedAllowed(origin)) {
        if (c.method !== 'p1w_requestAccounts') return fail(4100, `${st.host} isn't on this wallet's checked list (Parano1d World and Noidium). Connect it first.`);
        if (!(await uncheckedGate(show, st, origin))) return err('rejected');
        const a = sites(); delete a[origin]; saveSites(a);
      }
      unchecked = true;
    }
  }
  if (SIGN_TRADE.has(c.method)) { const t = tradeOff(); if (tradeBlockedHere() || t) return fail(4900, typeof t === 'string' ? t : TRADE_OFF_TEXT); }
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
  return { handle, siteCard };
}
