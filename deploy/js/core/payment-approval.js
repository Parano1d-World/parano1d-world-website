export const SOURCES = Object.freeze(['page', 'extension']);
const filled = v => typeof v === 'string' && v.trim() !== '';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

export async function reviewDigest({ to, amount, unit = 'NOID', fee = null, total = null }) {
  if (![to, amount, unit].every(filled)) return null;
  const canon = JSON.stringify(['parano1d-world/review/1', to, amount, unit, fee == null ? '' : String(fee), total == null ? '' : String(total)]);
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon)));
}

export function approvalOk(approval, expected) {
  if (!approval || typeof approval !== 'object' || !expected || typeof expected !== 'object') return false;
  const { to, amount, digest, source } = approval;
  if (![to, amount, digest, source].every(filled) || ![expected.to, expected.amount, expected.digest].every(filled)) return false;
  if (!SOURCES.includes(source)) return false;
  return to === expected.to && amount === expected.amount && digest === expected.digest;
}
