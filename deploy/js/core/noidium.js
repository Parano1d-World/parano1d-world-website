import { modal, closeModal } from './ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { el, esc } from './dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
export const NOIDIUM_URL = 'https://noidium.com';
export const PARTNERS = Object.freeze({
  noidium: { name: 'Noidium', host: 'noidium.com', url: NOIDIUM_URL, what: 'Noidium is an independent exchange. It isn\'t run by or affiliated with Parano1d World Wallet, holds none of your funds and never sees your keys. To trade there with this wallet, connect the Parano1d World browser extension: it shows you each trade and asks for your PIN.' },
  parano1d: { name: 'parano1d.org', host: 'parano1d.org', url: 'https://parano1d.org/', what: 'Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn\'t run by them.' },
  docs: { name: 'Parano1d docs', host: 'docs.parano1d.org', url: 'https://docs.parano1d.org/', what: 'Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn\'t run by them.' },
  lab: { name: 'Parano1d Lab', host: 'lab.parano1d.org', url: 'https://lab.parano1d.org/', what: 'Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn\'t run by them.' },
  web: { name: 'Parano1d Web Wallet', host: 'web.parano1d.org', url: 'https://web.parano1d.org/', what: 'Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn\'t run by them.' },
  source: { name: 'Parano1d source', host: 'git.parano1d.org', url: 'https://git.parano1d.org/ignotusnemo/parano1d', what: 'Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn\'t run by them.' },
  research: { name: 'AutoResearch', host: 'noid.network', url: 'https://noid.network/', what: 'Listed on parano1d.org. It isn\'t run by or affiliated with Parano1d World Wallet, and never sees your keys.' },
  android: { name: 'Paramo1d for Android', host: 'github.com', url: 'https://github.com/ignotusnemo/paramo1d/releases/tag/v1.0.0', what: 'The official Paramo1d Android release from the Parano1d team. Parano1d World Wallet is a separate wallet.' },
  discord: { name: 'Parano1d Discord', host: 'discord.gg', url: 'https://discord.gg/MxtdCBm2S9', what: 'The official Parano1d community server. Nobody there will ever need your master key.' },
  x: { name: 'Parano1d dev on X', host: 'x.com', url: 'https://x.com/ignotus_nemo', what: 'The Parano1d developer\'s account on X. Nobody there will ever need your master key.' },
  noone: { name: 'No One', host: 'noone.parano1d.org', url: 'https://noone.parano1d.org/play/', what: 'A third-party game. It isn\'t run by or affiliated with Parano1d World Wallet, and never sees your keys.' },
});
const NEVER = id => 'p1w_leave_never_' + id;
const paranoid = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };

export function noidiumButton(label = 'Trade on Noidium', cls = 'btn subtle') {
  return `<a class="${cls} noidium-link" href="${NOIDIUM_URL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-noidium data-partner="noidium" aria-label="${label}, opens Noidium in a new tab">${label} <span aria-hidden="true">↗</span></a>`;
}
export const MARKET_DISCLOSURE = 'Market data is information only, not advice. Parano1d World doesn\'t operate an exchange. Prices from the Parano1d network.';

function leave(p, id) {
  modal(`<div class="leave">
    <div class="leave-route" aria-hidden="true"><span class="leave-chip"><img src="/parano1d-emblem.png" alt="" width="18" height="18"/>Parano1d World</span><span class="leave-arrow">→</span><span class="leave-chip out">${esc(p.host)} ↗</span></div>
    <h2>You're leaving Parano1d World</h2>
    <p>${esc(p.what)}</p>
    <ul class="leave-list"><li>Opens in a new tab</li><li>No address, balance or tracking is sent</li><li>Never type your master key on another site</li></ul>
    ${paranoid() ? `<p class="leave-para">${esc(p.name)} is outside Parano1d mode's protection.</p>` : ''}
    <label class="check-row"><input type="checkbox" id="nd-never"/> Don't show again for ${esc(p.name)}</label>
    <div class="gl-actions"><button class="btn primary" id="nd-go" type="button">Continue to ${esc(p.name)}</button><button class="btn subtle" id="nd-stay" type="button">Stay here</button></div></div>`, { label: 'Leaving Parano1d World' });
  el('nd-go').onclick = () => { try { if (el('nd-never').checked) localStorage.setItem(NEVER(id), '1'); } catch {} closeModal(); window.open(p.url, '_blank', 'noopener,noreferrer'); };
  el('nd-stay').onclick = () => closeModal();
  el('nd-go').focus();
}
if (typeof document !== 'undefined') document.addEventListener('click', e => {
  const a = e.target.closest?.('a[data-partner]'); if (!a) return;
  const id = a.dataset.partner, p = PARTNERS[id]; if (!p) return;
  let never = false; try { never = localStorage.getItem(NEVER(id)) === '1'; } catch {}
  if (never) return;
  e.preventDefault(); leave(p, id);
});
