export const MIN_PROTECTION_BPS = 10, MAX_PROTECTION_BPS = 1500, WARN_PROTECTION_BPS = 500;
export const protectionWarning = bps => bps > WARN_PROTECTION_BPS ? `Price protection is ${bps / 100}%: you could get up to ${bps / 100}% less than quoted. Bots look for this gap.` : null;
const UINT = /^[1-9]\d{0,19}$/;
export function checkTrade(req, walletQuote) {
  if (!req || req.action !== 'trade') return { ok: false, error: 'Not a swap.' };
  if (!/^[0-9a-f]{64}$/.test(req.asset_id || '') || typeof req.buy !== 'boolean' || !UINT.test(String(req.gross_input)) || !UINT.test(String(req.minimum_output)))
    return { ok: false, error: "The site's swap is incomplete." };
  if (!Number.isSafeInteger(req.valid_until) || req.valid_until <= 0) return { ok: false, error: 'The swap has no expiry, so it was refused.' };
  const bps = req.slippage_bps === undefined ? 100 : Number(req.slippage_bps);
  if (!Number.isInteger(bps) || bps < MIN_PROTECTION_BPS || bps > MAX_PROTECTION_BPS) return { ok: false, error: 'Price protection must be between 0.1% and 15%, so this swap was refused.' };
  if (!walletQuote || !UINT.test(String(walletQuote.receiveMicro)) || String(walletQuote.payMicro) !== String(req.gross_input))
    return { ok: false, error: 'This wallet could not price the same swap, so nothing was signed.' };
  const expected = BigInt(walletQuote.receiveMicro), floor = expected * BigInt(10000 - bps) / 10000n, site = BigInt(req.minimum_output);
  if (site < floor) return { ok: false, refused: true, error: `Refused: the site's swap doesn't match. It asked for a minimum of ${site} where ${bps / 100}% protection allows at least ${floor}. Nothing was signed.`, walletMinimum: String(floor) };
  const warn = protectionWarning(bps);
  if (site > expected) return { ok: true, updated: true, warn, request: { ...req, slippage_bps: bps, minimum_output: String(floor) }, expected: String(expected), minimum: String(floor) };
  return { ok: true, updated: false, warn, request: { ...req, slippage_bps: bps }, expected: String(expected), minimum: String(site) };
}
