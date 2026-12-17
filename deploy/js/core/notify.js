const KEY = 'p1w_notify_v1';
export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window && window.isSecureContext !== false;
export const notifyOn = () => { try { return notifySupported() && localStorage.getItem(KEY) === 'on' && Notification.permission === 'granted'; } catch { return false; } };

const KINDS_KEY = 'p1w_notify_kinds_v1';
export const NOTIFY_KINDS = [['recv-noid', 'NOID received'], ['sent-noid', 'NOID payment confirmed'], ['sent-token', 'Token transfer confirmed'], ['sent-nft', 'NFT transfer confirmed'], ['trade-done', 'Trade confirmed'], ['stake-unlock', 'Staked ONE unlocked'], ['stake-reward', 'Staking reward received']];
const kinds = () => { try { const v = JSON.parse(localStorage.getItem(KINDS_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
export const kindOn = k => kinds()[k] !== false;
export function setKind(k, on) { if (!NOTIFY_KINDS.some(([id]) => id === k)) return; try { localStorage.setItem(KINDS_KEY, JSON.stringify({ ...kinds(), [k]: Boolean(on) })); } catch {} }

export async function setNotify(on) {
  try {
    if (!on) { localStorage.setItem(KEY, 'off'); return false; }
    if (!notifySupported()) return false;
    let p = Notification.permission;
    if (p === 'default') p = await Notification.requestPermission();
    localStorage.setItem(KEY, p === 'granted' ? 'on' : 'off');
    return p === 'granted';
  } catch { return false; }
}
export function notifyBlockedReason() {
  if (!notifySupported()) return 'This browser doesn’t offer pop-up notifications for websites.';
  try { if (Notification.permission === 'denied') return 'Blocked in this browser’s site settings. Allow notifications for parano1dworld.com there, then turn this on.'; } catch {}
  return '';
}
export function notify(title, body, tag = 'p1w', kind = '') {
  if (!notifyOn() || (kind && !kindOn(kind)) || (typeof document !== 'undefined' && document.visibilityState === 'visible')) return false;
  try { const n = new Notification(String(title).slice(0, 80), { body: String(body).slice(0, 200), tag, icon: '/apple-touch-icon.png' }); n.onclick = () => { try { window.focus(); } catch {} n.close(); }; return true; } catch { return false; }
}
