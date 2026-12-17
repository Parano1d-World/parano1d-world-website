export const MARKS = [5000, 7500, 9000];
export function space(activeSlots, logSlots) {
  if (!Number.isSafeInteger(activeSlots) || !Number.isSafeInteger(logSlots) || logSlots < 1 || logSlots > 40 || activeSlots < 0) return null;
  const capacity = 2 ** logSlots, bps = Math.min(10000, Math.floor(activeSlots * 10000 / capacity));
  return { taken: activeSlots, capacity, available: Math.max(0, capacity - activeSlots), bps, multiplier: bps >= 9000 ? 8 : bps >= 7500 ? 4 : bps >= 5000 ? 2 : 1 };
}
export function sections(liveCounts, activeSlots, cells = 256) {
  if (!Array.isArray(liveCounts) || !liveCounts.length || !Number.isSafeInteger(activeSlots)) return null;
  const sum = liveCounts.reduce((t, x) => t + (Number.isSafeInteger(x) && x >= 0 ? x : NaN), 0); if (sum !== activeSlots) return null;
  const per = Math.max(1, Math.ceil(liveCounts.length / cells)), out = [];
  for (let i = 0; i < liveCounts.length; i += per) out.push(liveCounts.slice(i, i + per).reduce((t, x) => t + x, 0));
  return { counts: out, per, segmentSize: null };
}
export function coinStates(slots, owner, reserved, maxInputs) {
  const held = new Set(reserved || []);
  const mine = (slots || []).filter(x => x && !x.empty && x.owner === owner && /^\d{1,20}$/.test(String(x.value)) && BigInt(x.value) > 0n);
  const free = mine.filter(x => !held.has(x.slot_index)).sort((a, b) => (BigInt(a.value) < BigInt(b.value) ? -1 : BigInt(a.value) > BigInt(b.value) ? 1 : 0));
  const used = new Set(free.slice(0, Math.max(0, maxInputs)).map(x => x.slot_index));
  return mine.map(x => ({ amount: String(x.value), slot: x.slot_index, state: held.has(x.slot_index) ? 'confirming' : used.has(x.slot_index) ? 'used' : 'not_used' }))
    .sort((a, b) => (BigInt(b.amount) > BigInt(a.amount) ? 1 : BigInt(b.amount) < BigInt(a.amount) ? -1 : 0)).slice(0, 1000);
}
export const segmentOf = (slot, logSlots) => slot >> Math.min(logSlots, 16);
export function sectionList(segs) {
  const s = [...new Set(segs)].sort((a, b) => a - b); if (!s.length) return '';
  return s.length === 1 ? `section ${s[0]}` : `sections ${s.slice(0, -1).join(', ')} and ${s.at(-1)}`;
}
