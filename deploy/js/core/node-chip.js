import { setHTML } from './html.js?v=20261122b-v252-cacc9602f-0338806c3f';

const SYNC = '<svg class="nc-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-13.7 5.6M4 12a8 8 0 0 1 13.7-5.6"/><path d="M18 2.8v3.9h-3.9M6 21.2v-3.9h3.9"/></svg>';
const OK = '<i class="nc-dot" aria-hidden="true"></i>';
const OFF = '<svg class="nc-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/></svg>';

export const offlineWord = () => (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'OFFLINE' : 'NEEDS ATTENTION';
export function setNodeChip(state, text) {
  const n = document.getElementById('network-status'); if (!n) return;
  n.dataset.state = state;
  n.classList.toggle('is-syncing', state === 'sync');
  n.setAttribute('aria-label', `Our node: ${state === 'sync' ? 'Syncing' : state === 'ok' ? 'Synced' : text === 'OFFLINE' ? 'Offline' : 'Needs attention'}. Open node details.`);
  setHTML(n, (state === 'sync' ? SYNC : state === 'ok' ? OK : OFF) + `<span class="nc-t">${text}</span>`);
  if (!n.dataset.bound) { n.dataset.bound = '1'; n.addEventListener('click', () => { location.hash = '#Explorer'; }); n.tabIndex = 0; n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = '#Explorer'; } }); }
}
