import { esc, el } from './dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, closeModal } from './ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
const KEY = 'p1w_large_pay_v1', MICRO = 1_000_000n, DEFAULT_NOID = '1000', WAIT_S = 10;
export function largePaySettings() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { on: v.on === true, noid: /^\d{1,9}$/.test(String(v.noid ?? '')) ? String(v.noid) : DEFAULT_NOID }; }
  catch { return { on: false, noid: DEFAULT_NOID }; }
}
export function setLargePay(next) { try { localStorage.setItem(KEY, JSON.stringify({ ...largePaySettings(), ...next })); } catch {  } }
export function thresholdMicro(s = largePaySettings()) { if (!s.on || !/^\d{1,9}$/.test(s.noid)) return null; const t = BigInt(s.noid) * MICRO; return t > 0n ? t : null; }
export const needsPause = (totalMicro, s = largePaySettings()) => { const t = thresholdMicro(s); return t !== null && BigInt(totalMicro) >= t; };
export function largePaymentPause(totalMicro, label, { seconds = WAIT_S } = {}) {
  if (!needsPause(totalMicro)) return Promise.resolve(true);
  return new Promise(resolve => {
    let left = seconds, done = false;
    const finish = go => { if (done) return; done = true; clearInterval(t); closeModal(); resolve(go); };
    modal(`<div class="eyebrow">LARGE PAYMENT</div><h2>Sending ${esc(label)}</h2>
      <p class="muted">You turned on a pause for payments of ${esc(largePaySettings().noid)} NOID or more. Nothing has been signed yet.</p>
      <p class="lp-count" role="timer" aria-live="polite"><b id="lp-left">${left}</b> s</p>
      <button class="btn danger" id="lp-cancel">Cancel payment</button>`, { label: 'Large payment pause', onClose: () => finish(false) });
    el('lp-cancel').onclick = () => finish(false);
    const t = setInterval(() => { left -= 1; const n = el('lp-left'); if (n) n.textContent = String(left); if (left <= 0) finish(true); }, 1000);
  });
}
