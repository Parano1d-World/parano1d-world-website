import { IS_DESKTOP_APP } from '../core/flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { privacy, setLevel } from '../core/privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const INTRO_KEY = 'p1w_privacy_intro_v1';
let store = null; export const setStoreForTests = s => { store = s; };
const ls = () => store || globalThis.localStorage;
export const introSeen = () => { try { return ls().getItem(INTRO_KEY) === 'done'; } catch { return true; } };
const markSeen = () => { try { ls().setItem(INTRO_KEY, 'done'); } catch {} };

const SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l7.5 3v6c0 4.9-3.2 8.9-7.5 10.5C7.7 20.4 4.5 16.4 4.5 11.5v-6z"/><path class="pi-tick" d="M8.5 12l2.4 2.4 4.6-4.8"/></svg>';
const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z"/></svg>';

export const CHOICES = () => IS_DESKTOP_APP ? {
  private: { pros: ['Wallet data comes from blockchain peers and is checked on this computer', 'Our servers never see your addresses', 'Live USD prices stay on (no address is sent)'],
    con: 'The first balance takes longer while this computer checks the chain itself.' },
  fast: { pros: ['Balances, history, tokens and NFTs load instantly from our node', 'Token and NFT pictures on'],
    con: 'Our node sees this computer’s IP address and the addresses you look up.' },
} : {
  private: { pros: ['Our node sees an address only when you fetch its balance or send', 'History, token and NFT lookups stay off until you allow them', 'Live USD prices stay on (no address is sent)'],
    con: 'History, tokens, NFTs and pictures don’t load by themselves.' },
  fast: { pros: ['Balances, history, tokens and NFTs load instantly', 'Token and NFT pictures on'],
    con: 'Our node sees your IP address and the addresses you look up.' },
};

const card = (k, c, now) => `<button type="button" class="pi-card pi-${k}${now === k ? ' pi-now' : ''}" id="pi-${k}" aria-describedby="pi-${k}-con">
  <span class="pi-head"><span class="pi-icon">${k === 'private' ? SHIELD : BOLT}</span><span class="pi-name"><b>${k === 'private' ? 'Private' : 'Fast'}</b><small>${k === 'private' ? 'Most private' : 'Fastest'}</small></span>${k === 'private' ? '<span class="pi-badge">Recommended</span>' : ''}</span>
  <ul class="pi-pros">${c.pros.map(p => `<li>${p}</li>`).join('')}</ul>
  <span class="pi-con" id="pi-${k}-con">${c.con}</span>
  <span class="pi-go">${k === 'private' ? 'Use Private' : 'Use Fast'} <span aria-hidden="true">→</span></span></button>`;

export function maybeAskPrivacy() {
  if (introSeen()) return Promise.resolve(privacy().level);
  markSeen();
  const now = privacy().level, c = CHOICES();
  return new Promise(resolve => {
    let done = false; const finish = () => { if (!done) { done = true; resolve(privacy().level); } };
    modal(`<div class="pi">
      <div class="pi-hero"><span class="pi-orb" aria-hidden="true">${SHIELD}</span><div class="eyebrow">YOUR WALLET IS READY · ONE CHOICE</div>
      <h2>How private should it be?</h2><p class="muted">Pick how this ${IS_DESKTOP_APP ? 'computer' : 'browser'} gets your wallet data. You can change it any time in Settings → Privacy.</p></div>
      <div class="pi-cards" role="group" aria-label="Privacy level">${card('private', c.private, now)}${card('fast', c.fast, now)}</div>
      <p class="pi-foot"><span aria-hidden="true">🔑</span> Either way your keys never leave this ${IS_DESKTOP_APP ? 'computer' : 'device'}. A VPN hides your IP address in both.</p></div>`, { label: 'Choose your privacy level', onClose: finish });
    for (const k of ['private', 'fast']) el('pi-' + k).onclick = () => { const changed = privacy().level !== k; setLevel(k); closeModal(); finish(); if (changed) window.dispatchEvent(new Event('p1w-privacy-level')); };
  });
}
