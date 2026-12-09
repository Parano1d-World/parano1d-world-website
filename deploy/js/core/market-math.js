export const MARKET_FEE_BPS = 30n;
export const MICRO = 1_000_000n;

const ceilDiv = (a, b) => (a + b - 1n) / b;

export function curveCash(S, sold) {
  if (sold < 0n || sold > S / 5n * 3n) throw new QuoteError('Quantity');
  return ceilDiv(3n * S * sold + 5n * sold * sold, 900n * S);
}
export const saleUnits = S => S / 5n * 3n;
export const dexUnits = S => S - saleUnits(S);
export const graduationCash = S => S / 250n;

export class QuoteError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

export function quotePool({ base, quote }, noidIn, gross) {
  if (gross <= 0n) throw new QuoteError('Quantity', 'Amount must be above zero');
  const fee = ceilDiv(gross * MARKET_FEE_BPS, 10_000n);
  const effective = gross - fee;
  if (effective <= 0n) throw new QuoteError('Quantity', 'Amount is too small to cover the pool fee');
  const [rin, rout] = noidIn ? [base, quote] : [quote, base];
  const output = rout * effective / (rin + effective);
  if (output <= 0n || rout - output <= 0n) throw new QuoteError('Quantity', 'Amount is too small or empties the pool');
  const after = noidIn ? { base: base + gross, quote: quote - output } : { base: base - output, quote: quote + gross };
  return { gross, spent: gross, fee, effective, output, after };
}

export function quoteCurve({ S, sold, marketNoid }, buy, gross) {
  if (gross <= 0n) throw new QuoteError('Quantity', 'Amount must be above zero');
  const sale = saleUnits(S);
  let nextSold, curveSpent, curveOut;
  if (buy) {
    let lo = 0n, hi = sale - sold; const limit = marketNoid + gross;
    while (lo < hi) { const mid = lo + ceilDiv(hi - lo, 2n); if (curveCash(S, sold + mid) <= limit) lo = mid; else hi = mid - 1n; }
    if (lo === 0n) throw new QuoteError('Quantity', 'Amount is too small to buy one base unit');
    nextSold = sold + lo; curveSpent = curveCash(S, nextSold) - marketNoid; curveOut = lo;
  } else {
    if (gross > sold) throw new QuoteError('Quantity', 'More than the curve has sold');
    nextSold = sold - gross; curveSpent = gross; curveOut = marketNoid - curveCash(S, nextSold);
  }
  let spent = curveSpent, output = curveOut, fee = 0n, graduated = false, poolOutput = 0n;
  if (buy && nextSold === sale) {
    graduated = true;
    const remaining = gross - curveSpent;
    if (remaining > 0n) {
      try { const q = quotePool({ base: graduationCash(S), quote: dexUnits(S) }, true, remaining); spent += q.spent; output += q.output; fee = q.fee; poolOutput = q.output; } catch {  }
    }
  }
  return { gross, spent, refund: gross - spent, fee, output, curveSpent, curveOutput: curveOut, poolOutput, graduated };
}

export function stateOf(meta) {
  if (!meta || !meta.ready) throw new QuoteError('Phase', 'This market is settling a round; try again in a block');
  if (meta.stage === 'pool') {
    if (meta.poolNoidMicro == null || meta.poolUnits == null) throw new QuoteError('Pool', 'Pool reserves not reported');
    return { stage: 'pool', base: BigInt(meta.poolNoidMicro), quote: BigInt(meta.poolUnits) };
  }
  if (meta.stage === 'curve') {
    if (meta.supplyUnits == null || meta.soldUnits == null || meta.liquidityMicro == null) throw new QuoteError('Curve', 'Curve state not reported');
    return { stage: 'curve', S: BigInt(meta.supplyUnits), sold: BigInt(meta.soldUnits), marketNoid: BigInt(meta.liquidityMicro) };
  }
  throw new QuoteError('Stage', 'Unknown market stage');
}

export function quoteExactIn(state, buy, gross) {
  if (state.stage === 'pool') return { ...quotePool(state, buy, gross), refund: 0n, route: 'pool' };
  const q = quoteCurve(state, buy, gross); return { ...q, route: q.graduated ? 'curve+pool' : 'curve' };
}

export function quoteExactOut(state, buy, want, maxIn = 10n ** 17n) {
  if (want <= 0n) throw new QuoteError('Quantity', 'Amount must be above zero');
  let lo = 1n, hi = state.stage === 'curve' && !buy ? state.sold : maxIn, best = null;
  if (hi < 1n) throw new QuoteError('Liquidity', 'Nothing has been sold on this curve yet');
  let top = null; try { top = quoteExactIn(state, buy, hi); } catch { top = null; }
  if (!top || top.output < want) throw new QuoteError('Liquidity', 'Not enough liquidity for that amount');
  while (lo <= hi) {
    const mid = (lo + hi) / 2n; let q = null;
    try { q = quoteExactIn(state, buy, mid); } catch { q = null; }
    if (q && q.output >= want) { best = q; hi = mid - 1n; } else lo = mid + 1n;
  }
  if (!best) throw new QuoteError('Liquidity', 'Not enough liquidity for that amount');
  return best;
}

export function spotPrice(state) {
  if (state.stage === 'pool') return Number(state.base) / Number(state.quote);
  return Number(3n * state.S + 10n * state.sold) / Number(900n * state.S);
}

export function toMicro(text) {
  if (typeof text !== 'string' || !/^\d{1,12}(\.\d{1,6})?$/.test(text)) throw new QuoteError('Amount', 'Enter an amount with up to 6 decimals');
  const [w, f = ''] = text.split('.'); return BigInt(w) * MICRO + BigInt((f + '000000').slice(0, 6));
}
export const fmtMicro = v => { const s = (v < 0n ? -v : v).toString().padStart(7, '0'); return (v < 0n ? '-' : '') + s.slice(0, -6) + '.' + s.slice(-6); };

export function fullQuote(meta, { side, amount, mode = 'in', slippageBps = 100 }) {
  const buy = side === 'buy'; if (!buy && side !== 'sell') throw new QuoteError('Side', 'side must be buy or sell');
  const slip = BigInt(slippageBps); if (slip < 1n || slip > 5000n) throw new QuoteError('Slippage', 'Slippage must be 0.01% to 50%');
  const state = stateOf(meta), want = toMicro(amount);
  const q = mode === 'out' ? quoteExactOut(state, buy, want) : quoteExactIn(state, buy, want);
  const minimum = q.output * (10_000n - slip) / 10_000n;
  const spot = spotPrice(state);
  const exec = buy ? Number(q.spent) / Number(q.output) : Number(q.output) / Number(q.spent);
  const impact = spot > 0 ? (buy ? exec / spot - 1 : 1 - exec / spot) : null;
  return {
    side, mode, stage: state.stage, route: q.route,
    pay: fmtMicro(q.spent), payAsset: buy ? 'NOID' : 'TOKEN', receive: fmtMicro(q.output), receiveAsset: buy ? 'TOKEN' : 'NOID',
    minimumReceived: fmtMicro(minimum), slippageBps: Number(slip), refund: fmtMicro(q.refund ?? 0n), poolFee: fmtMicro(q.fee ?? 0n), feeAsset: buy ? 'NOID' : 'TOKEN',
    spotPrice: spot, executionPrice: exec, priceImpact: impact, graduates: Boolean(q.graduated),
    payMicro: q.spent.toString(), receiveMicro: q.output.toString(), minimumMicro: minimum.toString(),
  };
}
