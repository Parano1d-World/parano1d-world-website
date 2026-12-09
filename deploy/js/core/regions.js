export const REGIONS = Object.freeze({
  A: { countries: ['CU', 'IR', 'KP', 'SY'], regions: ['UA-43', 'UA-40', 'UA-14', 'UA-09'] },
  B: { countries: ['CN', 'DZ', 'BD', 'EG', 'MA', 'IQ', 'NP', 'QA', 'TN', 'AF'], regions: [] },
  C: { countries: [], regions: ['US-NY', 'US-CA', 'US-LA', 'US-IL'] },
});
export function regionList(country, region) {
  const c = String(country || '').toUpperCase(), r = region ? String(region).toUpperCase() : '', full = r.includes('-') ? r : c + '-' + r;
  for (const k of ['A', 'B', 'C']) if (REGIONS[k].countries.includes(c) || (r && REGIONS[k].regions.includes(full))) return k;
  return null;
}
export function settingRegion() {
  try { const loc = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale); const r = loc.maximize().region; return r && /^[A-Z]{2}$/.test(r) ? r : ''; } catch { return ''; }
}
export const tradeBlockedHere = () => regionList(settingRegion()) !== null;
export const TRADE_OFF_TEXT = "Trading isn't available in your region.";
export const TRADE_OFF_STATE_TEXT = "Trading isn't available in your state yet.";
