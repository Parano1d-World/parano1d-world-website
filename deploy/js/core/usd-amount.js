const NUM = /^\d{1,14}(\.\d{1,6})?$/;
const clean = v => String(v ?? '').trim().replace(/,/g, '');
const okPrice = p => { const n = Number(p); return Number.isFinite(n) && n > 0 ? n : null; };
export function noidFromUsd(usd, priceUsd) {
  const u = clean(usd), p = okPrice(priceUsd); if (!p || !/^\d{1,10}(\.\d{1,2})?$/.test(u) || !(Number(u) > 0)) return null;
  const micro = Math.round((Number(u) / p) * 1e6); if (!(micro > 0) || !Number.isSafeInteger(micro)) return null;
  const s = String(micro).padStart(7, '0'); return (s.slice(0, -6) + '.' + s.slice(-6)).replace(/\.?0+$/, '');
}
export function usdOfNoid(noid, priceUsd) {
  const n = clean(noid), p = okPrice(priceUsd); if (!p || !NUM.test(n) || !(Number(n) > 0)) return null;
  const v = Number(n) * p; return v < 0.01 ? '<0.01' : v.toFixed(2);
}
