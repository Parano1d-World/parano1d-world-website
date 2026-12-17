let generation = 0;
if (typeof document !== 'undefined') document.addEventListener('copy', () => { generation++; }, true);
function legacyCopy(text) {
  const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.className = 'visually-hidden'; t.setAttribute('aria-hidden', 'true');
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove();
  if (!ok) throw new Error('Copy is blocked in this browser. Press and hold the address to copy it.');
}
export async function copyText(text, { expireMs = 120_000 } = {}) {
  if (navigator.clipboard?.writeText) { try { await navigator.clipboard.writeText(text); } catch { legacyCopy(text); } } else legacyCopy(text);
  const mine = ++generation;
  if (expireMs > 0) setTimeout(() => { if (generation === mine && document.hasFocus()) navigator.clipboard.writeText('').catch(() => {}); }, expireMs);
  return true;
}
