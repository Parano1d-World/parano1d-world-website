import { loadRaw, save, remove } from './store.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isParanoid, setParanoid } from './theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { paymentBusy } from './payment-busy.js?v=20261122b-v252-cacc9602f-0338806c3f';

const SAVED = 'p1w_paranoid_prev_v1';
export const PARANOID_BUSY = 'Finish the current payment first.';

export function switchParanoid(on) {
  on = !!on; if (on === isParanoid()) return on;
  if (paymentBusy()) throw new Error(PARANOID_BUSY);
  let prev = null; try { prev = JSON.parse(loadRaw(SAVED) || 'null'); } catch {}
  if (prev && typeof prev === 'object') { for (const [k, v] of Object.entries(prev)) { if (!/^(p1w_|parano1d_)[a-z0-9_]+$/.test(k)) continue; if (v === null || v === undefined) remove(k); else save(k, String(v)); } }
  remove(SAVED);
  setParanoid(on);
  return on;
}
