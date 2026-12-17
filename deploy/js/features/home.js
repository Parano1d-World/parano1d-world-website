import { setNodeChip, offlineWord } from '../core/node-chip.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { dashMarkup, attachDash } from './wallet-dash.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readAddress } from './shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { playUrl } from '../core/game-link.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, ext } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { normalizeNetwork } from '../data/chain-reader.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export function desktopOs(ua = navigator.userAgent, plat = navigator.userAgentData?.platform || navigator.platform || '', touch = navigator.maxTouchPoints || 0) {
  if (/iPhone|iPad|iPod|Android/.test(ua) || (/Mac/.test(plat) && touch > 1)) return null;
  return /win/i.test(plat) || /Windows/.test(ua) ? 'Windows' : /mac/i.test(plat) || /Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? null : /linux/i.test(plat) || /Linux/.test(ua) ? 'Linux' : null;
}
function desktopCta() {
  let os = null; try { os = desktopOs(); } catch {}
  return `<a class="dw-cta" href="/desktop-wallet" id="home-dw"><span class="dw-cta-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></span><span class="dw-cta-t"><b>${os ? `Download the Desktop Wallet for ${os}` : 'Get the Desktop Wallet'}</b><small>${os ? 'Free · wallet, explorer and one-click mining' : 'For Windows, Mac and Linux · open this page on your computer'}</small></span></a>`;
}
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { GAME_LIVE, APP_LINKS } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const FEATURES = [
  { name: 'Wallet', desc: 'Create or restore a wallet in the official NOID format, protected by your password and PIN.', icon: 'Wallet', wi: 'home', go: 'Wallet', status: 'Encrypted on this device' },
  { name: 'Receive NOID', desc: 'Make a receive QR for your public address on this device.', icon: 'Receive', wi: 'receive', go: 'Receive', status: 'Works locally' },
  { name: 'Markets', desc: 'Native token prices from our node. Trading is on Noidium.', icon: 'Swap', wi: 'alliance', go: 'Swap', status: 'Prices only' },
  { name: 'Mining', desc: 'Plan CPU/GPU settings and run the local rig companion on your own machine.', icon: 'Mining', wi: 'mining', go: 'Mining', status: 'Local companion' },
  { name: 'Activity', desc: 'Load recent public activity from an indexed explorer, after you consent.', icon: 'Activity', wi: 'receipts', go: 'Activity', status: 'Indexed · partial' },
  { name: 'Security', desc: 'What this site stores, what it sends, and what it can never do.', icon: 'Security', wi: 'dome', go: 'Security', status: 'Read first' },
];
const ECOSYSTEM = [
  ['https://web.parano1d.org/', 'WALLET', 'Wallet', 'Official browser wallet', 'Create a wallet, restore a recovery key and send transactions in the existing Parano1d web wallet.', 'web.parano1d.org', true, 'home'],
  ['#Explorer', 'BLOCKCHAIN', 'Explorer', 'Explorer · live', 'Live blocks, transactions and balances. If the node is away it says so and links the public explorers.', 'parano1dworld.com', false, 'node'],
  ['https://parano1d.org/', 'PROTOCOL', 'Network', 'Parano1d network', 'The underlying protocol, node releases and official project resources.', 'parano1d.org', false, 'network'],
  ['https://docs.parano1d.org/', 'DOCUMENTATION', 'Docs', 'Guides and documentation', 'Wallet setup, backup, sync, fees and transaction guides.', 'docs.parano1d.org', false, 'receipts'],
];

const LEARN = [['#Film', 'Film', 'Watch the film', 'How Parano1d works, in 3 minutes'], ['#About', 'About', 'How it works', 'Every piece of Parano1d World, explained'],
  ['#Roadmap', 'Roadmap', 'Roadmap', 'Where every build stands'], ['/what-is-noid', 'Learn', 'What is NOID?', 'The coin and the chain, in plain words']];
export default {
  title: 'Parano1d World',
  render: () => `<section class="world-hero" aria-labelledby="world-heading"><div class="world-hero-inner">
  <h1 id="world-heading" class="visually-hidden">Parano1d World</h1>
  <img class="world-hero-logo" src="/parano1d-world-logo.png?v=${ASSET_V}" alt="Parano1d World" width="560" height="560"/>
  <div class="wd-hero" aria-hidden="true"><img class="wd-hq" src="/world/World-hq.png?v=${ASSET_V}" alt="" width="480" height="442" loading="lazy"/><div class="wd-title">PARANO<b>1</b>D</div><div class="wd-sub">WORLD</div></div>
  <div class="cy-hero" aria-hidden="true"><span class="cy-corner tl"></span><span class="cy-corner tr"></span><i class="cy-emblem cy-emblem-xl"></i><div class="cy-title">Parano1d World</div><div class="cy-sub"><span>::</span><span>Play · Wallet · Mine</span><span>::</span></div></div>
  <div class="world-play-row"><a class="world-button world-primary world-play" id="home-play" href="${playUrl()}" rel="noopener"><span class="play-label"><span aria-hidden="true">▶</span> PLAY PARANO1D WORLD</span>${GAME_LIVE ? '' : ' <span class="soon-badge">Coming soon</span>'}</a></div>
  <p class="world-tagline">Explore the Parano1d ecosystem</p>
  <p class="world-pillars">WALLET <i></i> ASSETS <i></i> NFTs <i></i> COMMUNITY</p>
  <div class="world-cta"><button class="world-button world-outline" data-go="Wallet">SET UP YOUR WALLET</button><button class="world-button world-outline" id="home-explore">EXPLORE</button></div>
  ${desktopCta()}
  <div class="app-badges" aria-label="Parano1d World apps">${APP_LINKS.ios ? `<a href="${esc(APP_LINKS.ios)}" target="_blank" rel="noopener noreferrer"><img src="/brand/app-store-badge.svg" alt="Download on the App Store" height="44"/></a>` : '<span class="app-soon"><b>iPhone app</b><small>Coming soon</small></span>'}${APP_LINKS.android ? `<a href="${esc(APP_LINKS.android)}" target="_blank" rel="noopener noreferrer"><img src="/brand/google-play-badge.png" alt="Get it on Google Play" height="44"/></a>` : '<span class="app-soon"><b>Android app</b><small>Coming soon</small></span>'}</div>
  <p class="world-safety">Your keys stay yours · Created and encrypted on your device · Never share your master key</p></div></section>
  <div class="world-lower home-dash" id="home-dash-wrap" hidden>${dashMarkup('hd')}</div>
  <section class="world-lower" id="world-features"><div class="section-top"><h2>Explore Parano1d World</h2><span class="fine-label">EACH CARD SHOWS ITS REAL STATUS</span></div>
  <div class="world-feature-grid">${FEATURES.map(x => `<button class="world-feature" data-go="${x.go}"><span class="feature-symbol" aria-hidden="true" data-wi="${x.wi}">${svgIcon(x.icon)}</span><b>${x.name}</b><span>${x.desc}</span><small>${x.status} <span aria-hidden="true">→</span></small></button>`).join('')}</div></section>
  <section class="world-lower world-learn" id="world-learn" aria-labelledby="world-learn-h"><div class="section-top"><h2 id="world-learn-h">Learn</h2><span class="fine-label">NEW HERE? START WITH THE FILM</span></div>
  <div class="world-learn-grid">${LEARN.map(([href, icon, name, desc]) => `<a class="world-learn-card" href="${href}"><span class="feature-symbol" aria-hidden="true">${svgIcon(icon)}</span><span><b>${name}</b><small>${desc}</small></span><span class="world-learn-go" aria-hidden="true">→</span></a>`).join('')}</div></section>
  <section class="world-links" aria-label="Parano1d ecosystem destinations"><div class="section-top"><div><span class="section-kicker">THE ECOSYSTEM</span><h2>Know where you're going.</h2></div><span class="fine-label">EXTERNAL SITES OPEN IN A NEW TAB ↗</span></div>
  <div class="network-health-line"><span id="network-summary" role="status" aria-live="polite">Checking…</span><button id="check-network" type="button" class="mini">Refresh ↻</button></div>
  <div class="ecosystem-grid">${ECOSYSTEM.map(([href, kind, sym, title, desc, host, feat, wi]) => href.startsWith('#') ? `<a href="${href}" class="ecosystem-card${feat ? ' featured' : ''}" aria-label="${esc(title)}, on this site"><span class="ecosystem-eyebrow">${kind} · THIS SITE</span><div class="ecosystem-symbol" aria-hidden="true" data-wi="${wi}">${svgIcon(sym)}</div><h3>${title}</h3><p>${desc}</p><strong>OPEN <span aria-hidden="true">→</span></strong><small>${host}</small></a>` : `<a href="${href}" target="_blank" rel="noopener noreferrer" class="ecosystem-card${feat ? ' featured' : ''}" aria-label="${esc(title)}, external site ${host}, opens in new tab"><span class="ecosystem-eyebrow">${kind} · EXTERNAL SITE</span><div class="ecosystem-symbol" aria-hidden="true" data-wi="${wi}">${svgIcon(sym)}</div><h3>${title}</h3><p>${desc}</p><strong>OPEN <span aria-hidden="true">↗</span></strong><small>${host}</small></a>`).join('')}</div></section>`,
  attach(ctx) {
    (async () => { let has = Boolean(readAddress()); try { has = has || (await V.wallets()).length > 0; } catch {}
      const w = el('home-dash-wrap'); if (has && w) { w.hidden = false; attachDash(ctx, 'hd'); } })();
    el('home-explore').onclick = () => el('world-features')?.scrollIntoView({ behavior: 'smooth' });
    { const lb = document.getElementById('landing-learn'); if (lb) lb.onclick = () => el('world-learn')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
    el('check-network').onclick = () => checkNetwork(ctx);
    checkNetwork(ctx);
  },
};

export async function checkNetwork(ctx) {
  const status = el('network-status'), summary = el('network-summary');
  if (status) setNodeChip('sync', 'SYNCING');
  try {
    const r = await apiGet('/api/explorer/status');
    const h = Number.isSafeInteger(r.chain?.height) ? r.chain.height : null, live = r.nodeOnline === true;
    if (status) setNodeChip(live ? 'ok' : 'sync', live ? 'SYNCED' : 'SYNCING');
    if (summary) setHTML(summary, `Our node${h !== null ? ` · height ${h.toLocaleString()}` : ' · height not reported'}${Number.isSafeInteger(r.peers) ? ` · ${r.peers} peers` : ''} ${provenanceBadge('node-verified')} <a href="#Explorer">Open explorer →</a>`);
    return;
  } catch (nodeErr) {
    try {
      const r = await apiGet('/api/network');
      const n = normalizeNetwork(r.data);
      if (status) setNodeChip('down', offlineWord());
      if (summary) setHTML(summary, `Our node is not reachable right now, so this is NOID Scan's public index${n.tipHeight !== null ? ` · tip height ${n.tipHeight.toLocaleString()}` : ' · height not reported'} ${provenanceBadge('explorer-indexed', r.fetchedAt)}`);
    } catch (e) {
      if (status) setNodeChip('down', offlineWord());
      if (summary) summary.textContent = 'Our node is not reachable (' + nodeErr.message + '). ' + (/Paranoid/.test(e.message) ? 'Paranoid mode allows only our node, so no other site was asked.' : 'The public index is unavailable too (' + e.message + ').') + ' No network state was verified.';
    }
  }
}
