export function createBackoff({ base = 30_000, max = 300_000, now = () => Date.now() } = {}) {
  let failures = 0, nextAt = 0;
  return {
    fail() { failures++; nextAt = now() + Math.min(max, base * 2 ** Math.min(failures - 1, 16)); return nextAt; },
    ok() { failures = 0; nextAt = 0; },
    due: () => now() >= nextAt,
    remainingMs: () => Math.max(0, nextAt - now()),
    failures: () => failures,
  };
}
export const retryLabel = ms => ms <= 0 ? 'Retrying…' : `Automatic retry in ${ms >= 60_000 ? `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s` : `${Math.ceil(ms / 1000)} s`}`;
