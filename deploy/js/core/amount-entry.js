import { esc, el } from './dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { formatMicro } from './validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const plain = m => formatMicro(m).replace(/\.?0+$/, '') || '0';

export function amountEntry({ id, label = 'Amount', unit = 'NOID', placeholder = '0', pay = false, value = '', subId = '' }) {
  return `<div class="ae" id="${id}-ae"><label class="ae-label" for="${id}">${esc(label)}</label>
   <div class="ae-main"><input id="${id}" class="ae-input" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" value="${esc(value)}"/>${unit.startsWith('<') ? unit : `<span class="ae-unit">${esc(unit)}</span>`}</div>
   <p class="ae-sub" id="${subId || id + '-sub'}" aria-live="polite"></p>
   ${pay ? payStrip(id) : ''}</div>`;
}
export const payStrip = id => `<div class="ae-pay" id="${id}-ae-pay"><span class="ae-avail" id="${id}-avail" aria-live="polite">Checking what's available…</span>
     <div class="ae-chips" role="group" aria-label="Part of what's available">${[25, 50, 75].map(p => `<button type="button" class="ae-chip" data-pct="${p}" disabled>${p}%</button>`).join('')}<button type="button" class="ae-chip" data-pct="max" disabled>Max</button></div>
     <span class="ae-fee" id="${id}-fee"></span></div>`;
export const units = (attr, list, on) => `<span class="ae-units" role="radiogroup" aria-label="Unit">${list.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<button type="button" role="radio" ${attr}="${esc(v)}" class="${v === on ? 'on' : ''}" aria-checked="${v === on}">${esc(l)}</button>`; }).join('')}</span>`;
export function noteBox({ id, label = 'Note (optional)', max = 60, placeholder = '', value = '' }) {
  return `<label class="ae-note" for="${id}"><span>${esc(label)}</span><input id="${id}" maxlength="${max}" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(value)}"/></label>`;
}

export function bindAvailable(id, { address, onPick, sourceLabel = '' }) {
  let avail = null, fee = 9000n, seq = 0;
  const chips = () => document.querySelectorAll(`#${id}-ae-pay [data-pct]`);
  async function refresh() {
    const a = address(), show = el(id + '-avail'), feeEl = el(id + '-fee'), my = ++seq; if (!show) return;
    if (!a) { show.textContent = 'Unlock your wallet to see what’s available'; chips().forEach(c => { c.disabled = true; }); return; }
    try {
      const [r, st] = await Promise.all([apiGet('/api/explorer/address?id=' + encodeURIComponent(a), { timeoutMs: 9000 }), apiGet('/api/explorer/status', { timeoutMs: 9000 }).catch(() => null)]);
      if (my !== seq || !el(id + '-avail')) return;
      const f = st?.mempool?.feeFloorMicro; if (Number.isSafeInteger(f) && f > 0) fee = BigInt(Math.max(f, 9000));
      avail = /^\d{1,20}$/.test(r.balanceMicro || '') ? BigInt(r.balanceMicro) : null;
      show.textContent = avail === null ? 'Available: not reported' : `${plain(avail)} NOID available${sourceLabel ? ' · ' + sourceLabel : ''}`;
      if (feeEl) feeEl.textContent = `Network fee ≈ ${plain(fee)} NOID`;
      chips().forEach(c => { c.disabled = avail === null || avail <= fee; });
    } catch { if (my === seq && el(id + '-avail')) { show.textContent = 'Available: our node is unreachable right now'; avail = null; chips().forEach(c => { c.disabled = true; }); } }
  }
  chips().forEach(c => c.onclick = () => {
    if (avail === null || avail <= fee) return;
    const spend = avail - fee, m = c.dataset.pct === 'max' ? spend : (avail * BigInt(c.dataset.pct)) / 100n;
    onPick(m > spend ? spend : m);
    chips().forEach(x => x.classList.toggle('on', x === c));
  });
  const inp = el(id); if (inp) inp.addEventListener('input', () => chips().forEach(x => x.classList.remove('on')));
  const clear = () => chips().forEach(x => x.classList.remove('on'));
  refresh();
  refresh.clear = clear;
  return refresh;
}
