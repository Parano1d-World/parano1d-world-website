let generation = 0;
if (typeof document !== 'undefined') document.addEventListener('copy', () => { generation++; }, true);
export async function copyText(text, { expireMs = 120_000 } = {}) {
  await navigator.clipboard.writeText(text);
  const mine = ++generation;
  if (expireMs > 0) setTimeout(() => { if (generation === mine && document.hasFocus()) navigator.clipboard.writeText('').catch(() => {}); }, expireMs);
  return true;
}
