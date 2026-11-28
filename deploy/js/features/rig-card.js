import { esc } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { isPublicAddress, normalizeAddress } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const isGpu = mode => /^gpu/.test(mode || '');
const modeShort = mode => (mode ? (isGpu(mode) ? 'GPU' : 'CPU') : '—');

export function runningFor(since, now = Date.now()) {
  const t = Date.parse(since || ''); if (!Number.isFinite(t) || t > now) return '—';
  const m = Math.floor((now - t) / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} m` : `${m} m`;
}

export function payoutHtml(addr) {
  if (typeof addr !== 'string' || !isPublicAddress(addr)) return '<dt>Payout address</dt><dd>—</dd>';
  const n = normalizeAddress(addr), mine = listAccounts().some(x => x.address === n);
  return `<dt>${mine ? 'Your payout address' : 'Payout address'}</dt><dd><span class="mono">${esc(n.slice(0, 8))}…${esc(n.slice(-8))}</span>${mine ? '' : ' <span class="rig-pay-warn">Not a wallet in this app</span>'}</dd>`;
}

export function rigCard({ name, state, hashrate, accepted, rejected, startedAt, mode, pool, worker, payout, icon = 'Monitor' }) {
  const pill = { mining: ['on', 'Mining'], idle: ['off', 'Idle'], offline: ['warn', 'Offline'], unpaired: ['warn', 'Not paired'] }[state] || ['off', 'Idle'];
  const running = state === 'mining';
  const shares = Number.isFinite(accepted) ? `${accepted}${rejected ? ` <small>· ${rejected} rejected</small>` : ''}` : '—';
  const tile = (k, v) => `<div class="rc-tile"><span>${k}</span><b>${v}</b></div>`;
  const gpu = isGpu(mode);
  return `<div class="rc-head"><span class="rc-ic">${svgIcon(icon)}</span><b class="rc-name">${esc(name || 'Computer')}</b><span class="rc-pill ${pill[0]}">${running ? '● ' : ''}${pill[1]}</span></div>
   <div class="rc-tiles">${tile('Hashrate', esc(running ? (hashrate || 'waiting…') : '—'))}${tile('Shares', shares)}${tile('Running', esc(running ? runningFor(startedAt) : '—'))}${tile('Mode', modeShort(mode))}</div>
   <dl class="rig-kv">${gpu ? `<dt>Pool</dt><dd>${esc(pool || '—')}</dd><dt>Worker</dt><dd>${esc(worker || '—')}</dd>` : ''}${payout === undefined ? '' : payoutHtml(payout)}</dl>`;
}

export const updatedLine = (at = new Date()) => `<p class="rc-updated muted small">Updated ${esc(at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))} · reported by the computer</p>`;

export const addComputerRow = (id = 'rig-add') => `<button type="button" class="rc-add" id="${id}"><span class="rc-ic">${svgIcon('Plus')}</span><span class="rc-add-txt"><b>Add another computer</b><small>Pair another mining computer with this device</small></span><span class="rc-chev" aria-hidden="true">›</span></button>`;

export const miningHeader = (emblemSrc, paired) => `<div class="rc-header"><img src="${esc(emblemSrc)}" alt="" width="44" height="44"/><span><b>Mining</b><small>Watch and control your own computers${paired ? ` · ${paired} paired` : ''}</small></span></div>`;
