export const BLOCKS_PER_DAY = 2880;
export function termBps(days) { if (!Number.isFinite(days) || days <= 0) return 10000; return days >= 60 ? 20000 : days >= 19 ? 15000 : 10000; }
export function split(walletDailyMicro, stakes, tip) {
  if (walletDailyMicro === null || walletDailyMicro === undefined || BigInt(walletDailyMicro) <= 0n || !stakes?.length) return null;
  const daily = BigInt(walletDailyMicro);
  const ws = stakes.map(s => BigInt(s.units));
  const sum = ws.reduce((a, b) => a + b, 0n); if (sum <= 0n) return null;
  const perStake = stakes.map((s, i) => { const d = daily * ws[i] / sum, left = BigInt(Math.max(0, s.unlockHeight - tip));
    return { dailyMicro: d, byUnlockMicro: d * left / BigInt(BLOCKS_PER_DAY) }; });
  return { perStake, dailyMicro: daily, byLastUnlockMicro: perStake.reduce((a, x) => a + x.byUnlockMicro, 0n) };
}
export function approx(micro, places) {
  const m = BigInt(micro), unit = 10n ** BigInt(6 - places), r = (m + unit / 2n) / unit, s = r.toString().padStart(places + 1, '0');
  const int = s.slice(0, s.length - places), frac = s.slice(s.length - places);
  const f = frac.replace(/0+$/, ''); return '≈ ' + Number(int).toLocaleString('en-US') + (f ? '.' + f : '');
}
