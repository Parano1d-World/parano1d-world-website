import { apiGet } from './api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const KEY = 'p1w_crosscheck_v1', EVERY_MS = 10 * 60_000;
const paranoid = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
const saved = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const mem = new Map();
export async function crossCheck(address, { now = Date.now(), force = false } = {}) {
  if (paranoid() || !/^o1[a-z0-9]{20,140}$/.test(address || '')) return null;
  const last = mem.get(address) || saved()[address];
  if (!force && last && now - last.at < EVERY_MS) return typeof last.match === 'boolean' ? last : null;
  try {
    const r = await apiGet('/api/wallet/crosscheck?address=' + encodeURIComponent(address), { timeoutMs: 50_000 });
    if (typeof r.match !== 'boolean') { mem.set(address, { match: null, at: now }); return null; }
    const out = { match: r.match, ours: r.ours, public: r.public, at: now };
    mem.set(address, out);
    try { const all = saved(); all[address] = out; const keys = Object.keys(all); if (keys.length > 20) delete all[keys[0]]; localStorage.setItem(KEY, JSON.stringify(all)); } catch {  }
    return out;
  } catch { return null; }
}
export function crossCheckText(r) {
  if (!r) return '';
  return r.match ? 'Cross-check: matches the public node'
    : 'Cross-check: the public node reports different coins (checked twice). One of the nodes may be behind; wait before sending a large amount.';
}
