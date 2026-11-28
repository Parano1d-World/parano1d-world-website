export const ADDRESS_RE = /^o1[a-z0-9]{20,140}$/;
export const TXID_RE = /^[a-f0-9]{64}$/;
export const WORKER_RE = /^[a-zA-Z0-9_-]{1,24}$/;
export const MICRO_DECIMALS = 6;

export function normalizeAddress(value) {
  return String(value ?? '').trim().toLowerCase();
}
export function isPublicAddress(value) {
  const v = normalizeAddress(value);
  return v.length < 150 && ADDRESS_RE.test(v);
}
export function looksLikeSecret(value) {
  const v = String(value ?? '').trim();
  if (/^(?:0x)?[a-f0-9]{64}$/i.test(v)) return true;
  const words = v.split(/\s+/).filter(Boolean);
  return words.length >= 12 && words.every(w => /^[a-z]+$/i.test(w));
}
export function isTxid(value) { return TXID_RE.test(String(value ?? '')); }

export function parseNoidAmount(value) {
  const raw = String(value ?? '').trim();
  if (!/^(?:0|[1-9]\d{0,13})(?:\.\d{1,6})?$/.test(raw)) throw new Error('Enter a positive NOID amount with at most six decimal places');
  const [whole, frac = ''] = raw.split('.');
  const units = BigInt(whole) * 1000000n + BigInt((frac + '000000').slice(0, 6));
  if (units <= 0n) throw new Error('Amount must be greater than zero');
  return units;
}
export function formatMicro(units, { grouping = true } = {}) {
  const v = BigInt(units);
  const neg = v < 0n; const a = neg ? -v : v;
  let whole = (a / 1000000n).toString();
  if (grouping) whole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + whole + '.' + (a % 1000000n).toString().padStart(6, '0');
}
export function isWorkerLabel(v) { return WORKER_RE.test(String(v ?? '')); }
export function isGpuIdList(v) {
  const s = String(v ?? '');
  return /^\d{1,2}(?:,\d{1,2})*$/.test(s) && s.split(',').every(n => Number(n) <= 31);
}
export function utf8Bytes(s) { return new TextEncoder().encode(String(s)).length; }
export const CHAT_MAX_BYTES = 4096;
