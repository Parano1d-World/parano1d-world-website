import { setHTML } from './html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { el, esc } from './dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { cap } from './capabilities.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

let lastFocus = null, onCloseCb = null;
const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input:not([type=hidden]):not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function closeModal() {
  const root = el('modal-root');
  if (!root || !root.innerHTML) return;
  setHTML(root, '');
  document.removeEventListener('keydown', trap, true);
  const cb = onCloseCb; onCloseCb = null; if (cb) cb();
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  lastFocus = null;
}
function trap(e) {
  const dlg = document.querySelector('#modal-root [role=dialog]');
  if (!dlg) return;
  if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
  if (e.key !== 'Tab') return;
  const items = [...dlg.querySelectorAll(FOCUSABLE)];
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
export function modal(inner, { label = 'Dialog', onClose = null } = {}) {
  if (!el('modal-root').innerHTML) lastFocus = document.activeElement;
  else if (onCloseCb) { const cb = onCloseCb; onCloseCb = null; cb(); }
  onCloseCb = onClose;
  setHTML(el('modal-root'), `<div class="modal-backdrop" id="backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1"><button class="modal-close" id="close-modal" aria-label="Close">✕</button>${inner}</div></div>`);
  el('close-modal').onclick = closeModal;
  el('backdrop').addEventListener('mousedown', e => { if (e.target.id === 'backdrop') closeModal(); });
  document.removeEventListener('keydown', trap, true);
  document.addEventListener('keydown', trap, true);
  const dlg = document.querySelector('#modal-root [role=dialog]');
  (dlg.querySelector('input,textarea,select') || dlg.querySelector('.btn.primary') || dlg).focus();
}
export function gatedButton(capName, label, { id = '' } = {}) {
  const c = cap(capName);
  if (c.enabled) return `<button class="btn primary" ${id ? `id="${id}"` : ''}>${esc(label)}</button>`;
  const rid = `gate-${capName}-${Math.random().toString(36).slice(2, 7)}`;
  return `<div class="gated"><button class="btn gated-btn" disabled aria-describedby="${rid}" ${id ? `id="${id}"` : ''} data-gate="${capName}">🔒 ${esc(label)}</button><small id="${rid}">${esc(c.reason)} <span class="gate-phase">${esc(c.phase)}</span></small></div>`;
}
export function statusLine(id, text) { const n = el(id); if (n) n.textContent = text; }

export function unavailable(target, reason, fixLabel = '', fix = null) {
  const box = typeof target === 'string' ? el(target) : target; if (!box) return;
  setHTML(box, `<span class="unavail"><span>${esc(reason)}</span>${fixLabel && fix ? ` <button class="mini primary" type="button" data-fix>${esc(fixLabel)}</button>` : ''}</span>`);
  const b = box.querySelector('[data-fix]'); if (b) b.onclick = () => fix();
}
