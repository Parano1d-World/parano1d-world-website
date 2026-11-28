import { formatMicro } from '../core/validation.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const BAL_KEYS = ['balance_micronoid', 'confirmed_balance_micronoid', 'balance_micro', 'balance_micro_noid', 'balance_microNoid', 'total_micronoid', 'confirmed_micronoid'];
const HEIGHT_KEYS = ['height', 'block_height', 'blockHeight', 'tip_height'];
const LIST_KEYS = ['transactions', 'recent_transactions', 'activity', 'txs', 'history'];
const isUint = v => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) || (typeof v === 'string' && /^(0|[1-9]\d{0,24})$/.test(v));
const unwrap = d => (d && typeof d === 'object' && d.data && typeof d.data === 'object') ? d.data : d;

export function pickHeight(obj) {
  for (const o of [obj, obj?.stats, obj?.transaction, obj?.block]) {
    if (!o || typeof o !== 'object') continue;
    for (const k of HEIGHT_KEYS) if (isUint(o[k])) return Number(o[k]);
  }
  return null;
}
export function normalizeNetwork(payload) {
  return { tipHeight: pickHeight(unwrap(payload)), provenance: 'explorer-indexed' };
}
export function normalizeBalance(payload) {
  const d = unwrap(payload);
  for (const o of [d, d?.balance, d?.address, d?.summary, d?.wallet]) {
    if (!o || typeof o !== 'object') continue;
    for (const k of BAL_KEYS) if (o[k] !== undefined && isUint(o[k])) {
      const micro = String(o[k]);
      return { micro, display: formatMicro(BigInt(micro)), field: k, provenance: 'explorer-indexed', spendability: 'unknown' };
    }
  }
  return null;
}
export function normalizeTx(t) {
  const id = String(t?.txid ?? t?.tx_hash ?? t?.hash ?? '');
  const h = t?.height ?? t?.block_height;
  return { id: /^[a-f0-9]{64}$/.test(id) ? id : null, height: isUint(h) ? Number(h) : null, status: isUint(h) ? 'confirmed' : 'unknown', provenance: 'explorer-indexed' };
}
export function normalizeActivity(payload, limit = 40) {
  const d = unwrap(payload);
  for (const o of [d, d?.data]) {
    if (!o || typeof o !== 'object') continue;
    for (const k of LIST_KEYS) if (Array.isArray(o[k])) {
      const items = o[k].slice(0, limit).map(normalizeTx).sort((a, b) => (b.height ?? -1) - (a.height ?? -1));
      return { items, complete: false, schema: 'recognized' };
    }
  }
  return { items: [], complete: false, schema: 'unrecognized' };
}
