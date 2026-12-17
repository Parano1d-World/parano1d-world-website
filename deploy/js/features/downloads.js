import { esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { storeUrl } from '../core/extension-install.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const storeOk = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === host ? x.href : null; } catch { return null; } };
const CARDS = [
  { id: 'desktop', icon: '🖥', title: 'Desktop Wallet', sub: 'Windows, Mac and Linux', text: 'The full wallet on your computer, with its own node, mining and Wallet Link for sites.',
    links: [['Windows', '/desktop-wallet#dw-windows'], ['Mac', '/desktop-wallet#dw-mac'], ['Linux', '/desktop-wallet#dw-linux']] },
  { id: 'ios', icon: '📱', title: 'iPhone app', sub: 'Parano1d World Wallet', text: 'Your wallet on iPhone, with its own on-phone node, Face ID approvals and Nearby payments.', store: 'apple' },
  { id: 'android', icon: '🤖', title: 'Android app', sub: 'Parano1d World Wallet', text: 'Your wallet on Android, with its own on-phone node and Nearby payments.', store: 'google' },
  { id: 'extension', icon: '🧩', title: 'Browser extension', sub: 'Chrome, Edge and Brave', text: 'Connect your wallet to sites like Parano1d World, with every request reviewed first.', links: [['Get the extension', '#ExtensionLink']],
    note: () => storeUrl() ? '' : 'Before it\u2019s in the Chrome Web Store, installing needs Developer mode turned on in your browser\u2019s extensions page. The guide shows each step.' },
  { id: 'mining', icon: '⛏', title: 'Mining', sub: 'Windows', text: 'Mine NOID on your own computer: download, install, and it starts. GPU checked before installing.', links: [['Set up mining', '#Mining']] },
  { id: 'web', icon: '🌐', title: 'Web wallet', sub: 'Any browser', text: 'No download needed. Use your browser’s Install app option to add it to your home screen.', links: [['Open the web wallet', '#Wallet']] },
];
const card = c => `<article class="panel dl-card" id="dl-${c.id}"><div class="dl-top"><span class="dl-icon" aria-hidden="true">${c.icon}</span><div><h2>${esc(c.title)}</h2><p class="muted">${esc(c.sub)}</p></div></div>
  <p>${esc(c.text)}</p>${c.note && c.note() ? `<p class="muted dl-note">${esc(c.note())}</p>` : ''}<div class="dl-links" data-links="${c.id}">${c.store ? '<span class="soon-badge dl-soon">Coming soon</span>'
    : c.links.map(([t, h], i) => `<a class="btn${i ? ' subtle' : ''}" href="${esc(h)}">${esc(t)}</a>`).join('')}</div></article>`;

export default {
  title: 'Downloads',
  render: () => `<div class="dl">
  <div class="page-heading"><div><div class="eyebrow">PARANO1D WORLD · DOWNLOADS</div><h1>Downloads</h1>
    <p>Every Parano1d World app in one place. Each download is checked: SHA-256 checksums for every file are listed below.</p></div></div>
  <div class="dl-grid">${CARDS.map(card).join('')}</div>
  <p class="muted dl-foot">Checksums: <a href="/downloads/desktop/SHA256SUMS">SHA256SUMS</a> · Only download from parano1dworld.com or the official app stores. Never share your master key.</p></div>`,
  async attach() {
    let stores = {}; try { const r = await fetch('/app-links/ids.json', { cache: 'no-store', redirect: 'error' }); stores = (await r.json()).stores || {}; } catch {}
    const live = stores.live || {};
    for (const [id, key, host, label] of [['ios', 'apple', 'apps.apple.com', 'Download on the App Store'], ['android', 'google', 'play.google.com', 'Get it on Google Play']]) {
      const url = live[key] === true ? storeOk(stores[key], host) : null, box = document.querySelector(`[data-links="${id}"]`);
      if (!url || !box) continue;
      const a = document.createElement('a'); Object.assign(a, { className: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer', textContent: label }); box.replaceChildren(a);
    }
  },
};
