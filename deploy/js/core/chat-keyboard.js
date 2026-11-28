const MOBILE = '(max-width: 760px)';
let bar = null, active = null;

function place() {
  if (!bar || !active) return;
  const vv = window.visualViewport;
  const keyboard = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
  bar.style.setProperty('--kb', keyboard + 'px');
}
function show(field) {
  if (!window.matchMedia?.(MOBILE).matches) return;
  active = field;
  document.documentElement.classList.add('kb-up');
  if (!bar) {
    bar = document.createElement('div'); bar.className = 'kb-done'; bar.hidden = true;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Done'; b.setAttribute('aria-label', 'Done: close the keyboard');
    b.addEventListener('pointerdown', e => e.preventDefault());
    b.addEventListener('click', () => closeKeyboard());
    bar.append(b); document.body.append(bar);
    window.visualViewport?.addEventListener('resize', place); window.visualViewport?.addEventListener('scroll', place);
  }
  bar.hidden = false; place();
}
function hide() {
  active = null;
  document.documentElement.classList.remove('kb-up');
  if (bar) bar.hidden = true;
}
export function closeKeyboard() { const f = active || document.activeElement; if (f && typeof f.blur === 'function') f.blur(); hide(); }

export function attachComposer(field, box = field?.parentElement) {
  if (!field || field.dataset.kb) return; field.dataset.kb = '1';
  if (box) {
    box.classList.add('kb-box');
    box.addEventListener('click', e => { if (e.target.closest('button,a,select,input:not([type=hidden]),label')) return; if (document.activeElement !== field) field.focus(); });
  }
  field.addEventListener('focus', () => show(field));
  field.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== field) hide(); }, 120));
}
