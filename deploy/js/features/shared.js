import { el, esc } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { isPublicAddress, normalizeAddress, looksLikeSecret } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { KEYS, save, loadRaw, remove } from '../core/store.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export function maskAddr(a) { return a ? a.slice(0, 13) + '…' + a.slice(-9) : 'Not added'; }

export function editAddress(ctx, { then } = {}) {
  modal(`<div class="eyebrow">WATCH ONLY / LOCAL</div><h2>Add a public wallet address</h2>
  <p class="muted">Paste only your public <strong>o1… address</strong>. Never paste a 64-character master key, private key or recovery backup.</p>
  <label class="input-label" for="address-field">PUBLIC NOID ADDRESS</label>
  <textarea id="address-field" rows="3" placeholder="o1…" spellcheck="false" autocomplete="off">${esc(ctx.state.address)}</textarea>
  <div class="help">Format check only. Ownership is not verified.</div><p class="error" id="address-error" role="alert"></p>
  <button class="btn primary full" id="save-address">Save watch-only address ›</button>`, { label: 'Add public address' });
  el('save-address').onclick = () => {
    const raw = el('address-field').value;
    if (looksLikeSecret(raw)) { el('address-field').value = ''; el('address-error').textContent = 'That looks like a secret key or recovery phrase. It was cleared and not saved. Never enter secrets on this site.'; return; }
    if (!isPublicAddress(raw)) { el('address-error').textContent = 'Not a valid public address. Enter an o1… address.'; return; }
    ctx.setAddress(normalizeAddress(raw));
    closeModal();
    if (then) then(); else ctx.rerender();
  };
}
export function readAddress() { const a = loadRaw(KEYS.address); return a && isPublicAddress(a) ? normalizeAddress(a) : ''; }
export function writeAddress(a) { if (a) save(KEYS.address, a); else remove(KEYS.address); }
