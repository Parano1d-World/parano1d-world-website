import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { siteStatus } from '../core/site-check.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as L from '../core/wallet-link.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listDevices, forgetDevice } from '../core/device.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { sites, saveSites, forgetUnchecked } from './wallet-requests.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { extensionInstalled } from '../core/extension-install.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const VIA = 'p1w_connect_via', WHO = { ext: 'Browser extension', web: 'Web wallet', ...L.WALLET_APPS };
const relaySend = async body => { const r = await fetch('/api/wallet-link/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('relay'); };
const short = a => (typeof a === 'string' && a.length > 16 ? a.slice(0, 8) + '…' + a.slice(-6) : String(a || ''));
const host = o => { try { return new URL(o).host; } catch { return String(o); } };
const since = t => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const ic = key => `<span class="st-ic st-socket" aria-hidden="true">${svgIcon(key)}</span>`;
const offBtn = (id, label) => `<button type="button" class="mini cn-off" data-cn="${esc(id)}" aria-label="Disconnect ${esc(label)}">Disconnect</button>`;
const row = (key, title, lines, control, cls = '') => `<div class="st-row cn-row${cls}">${ic(key)}<span class="st-txt"><b>${esc(title)}</b>${lines.filter(Boolean).map(l => `<small>${l}</small>`).join('')}</span>${control}</div>`;
const sec = (title, note, rows) => rows.length ? `<h2 class="st-sec">${esc(title)}</h2>${note ? `<p class="muted small cn-note">${esc(note)}</p>` : ''}<div class="panel st-list">${rows.join('')}</div>` : '';
const viaNow = () => { try { const v = localStorage.getItem(VIA); return WHO[v] ? v : null; } catch { return null; } };

export const connectionsBody = () => `<div id="cn-root"><p class="muted">Loading your connections…</p></div><p class="visually-hidden" id="cn-said" aria-live="polite"></p>`;

async function gather() {
  const own = location.origin, all = sites(), links = await L.listLinks(), rigs = await listDevices().catch(() => []);
  const wallets = {}; try { const V = await import('../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c'); for (const w of await V.wallets()) for (const a of w.addresses || []) wallets[a.address] = w.nickname || ''; } catch {}
  const who = a => (wallets[a] ? `${esc(wallets[a])} · ` : '') + `<span class="mono">${esc(short(a))}</span>`;
  const items = [];
  const byOrigin = new Map();
  for (const [origin, e] of Object.entries(all)) if (L.ORIGIN.test(origin)) byOrigin.set(origin, { origin, accounts: Array.isArray(e?.accounts) ? e.accounts : [], trades: e?.trades === true, at: Number(e?.at) || 0, links: [] });
  for (const l of links.filter(l => l.side === 'wallet')) { const s = byOrigin.get(l.origin) || { origin: l.origin, accounts: [], trades: false, at: l.at, links: [] }; s.links.push(l.name); byOrigin.set(l.origin, s); }
  const siteRows = [...byOrigin.values()].sort((a, b) => b.at - a.at).map(s => {
    const st = siteStatus(s.origin, { dev: /^(127\.0\.0\.1|localhost)$/.test(location.hostname) }), id = 'site:' + s.origin; items.push({ id, kind: 'site', ...s });
    const badge = st.kind === 'checked' ? '<span class="cn-chip ok">Checked site</span>' : '<span class="cn-chip warn">Unchecked site</span>';
    return row('Link', host(s.origin), [badge + (s.links.length ? ' · through Wallet Link' : ''), s.accounts.length ? 'Sees ' + s.accounts.map(who).join(', ') : 'Sees no address yet',
      s.trades ? `Trading allowed · <button type="button" class="linklike cn-trades" data-cn="${esc('trades:' + s.origin)}">Turn off</button>` : 'Trading off', s.at ? 'Since ' + esc(since(s.at)) : ''], offBtn(id, host(s.origin)));
  });
  const via = viaNow(), linkRows = [];
  const mine = links.filter(l => l.side === 'site' && l.origin === own);
  if (via || mine.length) { const id = 'own'; items.push({ id, kind: 'own', via, links: mine.map(l => l.name) });
    linkRows.push(row('Wallet', 'Markets on this site', ['Uses: ' + esc(WHO[via] || WHO[mine[0]?.app] || 'a linked wallet'), mine[0]?.at ? 'Since ' + esc(since(mine[0].at)) : ''], offBtn(id, 'Markets on this site'))); }
  for (const l of links.filter(l => l.side === 'site' && l.origin !== own).sort((a, b) => b.at - a.at)) { const id = 'link:' + l.name; items.push({ id, kind: 'link', name: l.name });
    linkRows.push(row('Wallet', host(l.origin), ['Linked to your ' + esc(WHO[l.app] || 'wallet'), l.at ? 'Last used ' + esc(since(l.at)) : ''], offBtn(id, host(l.origin)))); }
  const rigRows = rigs.map(d => { const id = 'rig:' + d.storeKey, name = (d.label && d.label !== d.name ? d.label : '') || d.name || 'Mining computer'; items.push({ id, kind: 'rig', key: d.storeKey });
    return row('Monitor', name, [d.fingerprint ? 'Key <span class="mono">' + esc(d.fingerprint) + '</span>' : '', d.pairedAt ? 'Paired ' + esc(since(d.pairedAt)) : '', 'After unpairing, also revoke this browser on the rig dashboard.'], offBtn(id, name)); });
  const ext = IS_DESKTOP_APP ? [] : [extensionInstalled()
    ? row('Plug', 'Browser extension', ['Installed in this browser. Sites it connects are listed and disconnected in the extension itself.'], '<a class="mini aslink" href="#ExtensionLink">Link wallet</a>')
    : row('Plug', 'Browser extension', ['Not installed in this browser.'], '<a class="mini aslink" href="#ExtensionLink">Get it</a>')];
  return { items, html: { siteRows, linkRows, rigRows, ext } };
}

const newConn = () => IS_DESKTOP_APP
  ? `<div class="panel cn-new"><h2>New connection</h2><p class="muted">On the site, choose <b>Desktop Wallet</b>. The link opens here by itself and asks you before anything is shared.</p></div>`
  : `<div class="panel cn-new"><h2>New connection</h2><p class="muted">On the site, choose <b>Web wallet</b> or Wallet Link and copy its link. Paste it here. Or point your phone's camera at the site's QR code.</p>
     <form id="cn-form" class="cn-form" novalidate><label class="visually-hidden" for="cn-link">Wallet Link from the site</label><input id="cn-link" class="cn-input mono" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url" placeholder="https://parano1dworld.com/walletlink#…" maxlength="300"/>
     <button class="btn primary" id="cn-go" type="submit">New connection</button></form><p class="cn-err" id="cn-err" role="alert"></p></div>`;
export async function attachConnections() {
  const root = el('cn-root'); if (!root) return;
  const { items, html } = await gather();
  const any = html.siteRows.length + html.linkRows.length + html.rigRows.length;
  setHTML(root, (any ? sec('Sites using this wallet', 'They can see the addresses shown and ask you to approve payments. Disconnect removes their access here.', html.siteRows)
      + sec('Linked to your phone or Desktop Wallet', 'This browser holds the link; the wallet that signs is on your other device.', html.linkRows)
      + sec('Mining computers', 'This browser can start, stop and tune these.', html.rigRows)
      + sec('Browser', '', html.ext)
    : `<div class="cn-empty"><span class="cn-empty-ic" aria-hidden="true">${svgIcon('Link')}</span><h2>No connections yet</h2><p class="muted">Sites you connect to this wallet, wallets you link to a site and mining computers you pair all show here, each with Disconnect.</p>
       <div class="cn-empty-go"><a class="btn subtle aslink" href="#Mining">Pair a mining computer</a></div></div>`
      + (IS_DESKTOP_APP ? '' : sec('Browser', '', html.ext))) + newConn());
  const form = el('cn-form');
  if (form) form.onsubmit = e => { e.preventDefault(); const raw = el('cn-link').value, link = L.parseLink(raw);
    if (!link) { el('cn-err').textContent = raw.trim() ? 'That isn’t a Wallet Link. Copy the whole link the site shows (it starts with https://parano1dworld.com/walletlink# or go.parano1dworld.com).' : 'Paste the link from the site first.'; return; }
    location.assign('/walletlink#' + L.linkText(link.sid, link.sitePub, '')); };
  const said = t => { const s = el('cn-said'); if (s) s.textContent = t; };
  root.onclick = async e => {
    const b = e.target.closest('button[data-cn]'); if (!b) return; const id = b.dataset.cn;
    if (id.startsWith('trades:')) { const o = id.slice(7), s = sites(); if (s[o]) { s[o].trades = false; saveSites(s); } said('Trading turned off for ' + host(o) + '.'); return attachConnections(); }
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to disconnect'; b.classList.add('armed'); setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.textContent = 'Disconnect'; b.classList.remove('armed'); } }, 4000); return; }
    const it = items.find(x => x.id === id); if (!it) return; b.disabled = true; b.textContent = 'Disconnecting…';
    if (it.kind === 'site') { const s = sites(); delete s[it.origin]; saveSites(s); forgetUnchecked(it.origin); for (const n of it.links) await L.endLink(n, relaySend); said(host(it.origin) + ' disconnected.'); }
    if (it.kind === 'own') { try { localStorage.removeItem(VIA); } catch {} if (it.via === 'ext') { try { await window.parano1d?.request?.({ method: 'p1w_disconnect' }); } catch {} } for (const n of it.links) await L.endLink(n, relaySend); said('Markets on this site disconnected.'); }
    if (it.kind === 'link') { await L.endLink(it.name, relaySend); said('Link ended.'); }
    if (it.kind === 'rig') { await forgetDevice(it.key); said('Mining computer unpaired here. Also revoke it on the rig dashboard.'); }
    attachConnections();
  };
}
