import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { el } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { KEYS, loadRaw, save, remove } from '../core/store.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const hasConsent = () => loadRaw(KEYS.consent, 'session') === 'yes';
export const revokeConsent = () => remove(KEYS.consent, 'session');
export function requestConsent() {
  if (hasConsent()) return Promise.resolve(true);
  return new Promise(resolve => {
    let done = false; const finish = v => { if (!done) { done = true; resolve(v); } };
    modal(`<div class="eyebrow">PRIVACY / NETWORK DATA</div><h2>Allow public address lookup?</h2><p class="muted">To show indexed balance or activity, this site sends your <b>public address</b> to <b>our own Parano1d node</b>. Only if our node is unreachable does it ask <b>NOID Scan (parano1d-scan.com)</b> as a backup, a third-party index that can link the address to the request. Paranoid mode never uses the backup. History may be partial.</p><p class="muted">No keys are sent. Permission lasts for this tab only and can be revoked in Settings.</p><div class="action-row"><button class="btn primary" id="approve-explorer">Allow for this tab</button><button class="btn subtle" id="decline-explorer">Not now</button></div>`, { label: 'Allow public address lookup', onClose: () => finish(false) });
    el('approve-explorer').onclick = () => { save(KEYS.consent, 'yes', 'session'); finish(true); closeModal(); };
    el('decline-explorer').onclick = () => closeModal();
  });
}
