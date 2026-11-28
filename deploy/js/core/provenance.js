export const PROVENANCE = Object.freeze({
  'node-verified':    { label: 'Node-verified',    tone: 'good' },
  'explorer-indexed': { label: 'Explorer-indexed', tone: 'warn' },
  'public-endpoint':  { label: 'Public node (backup)', tone: 'warn' },
  'pool-reported':    { label: 'Pool-reported',    tone: 'warn' },
  'miner-reported':   { label: 'Miner-reported',   tone: 'warn' },
  'manual':           { label: 'Manual entry',     tone: 'neutral' },
  'local':            { label: 'This device',      tone: 'neutral' },
  'unknown':          { label: 'Unknown',          tone: 'muted' },
});
export function provenanceBadge(kind, fetchedAt) {
  const p = PROVENANCE[kind] || PROVENANCE.unknown;
  const k = PROVENANCE[kind] ? kind : 'unknown';
  let when = '';
  if (fetchedAt) {
    const d = new Date(fetchedAt);
    if (!Number.isNaN(d.getTime())) when = ` · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `<span class="prov prov-${p.tone}" data-provenance="${k}" title="Data source: ${p.label}">${p.label}${when}</span>`;
}
export function show(value, suffix = '') {
  return value === null || value === undefined || value === '' ? '—' : String(value) + suffix;
}
