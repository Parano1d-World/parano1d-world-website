
export const FINAL = 18;
export const CHIPS = Object.freeze([['all', 'All'], ['sent', 'Sent'], ['received', 'Received'], ['swaps', 'Swaps'], ['stakes', 'Stakes']]);
const DIG = /^-?\d{1,30}$/;
const big = v => { try { return v === null || v === undefined || v === '' ? null : typeof v === 'bigint' ? v : DIG.test(String(v)) ? BigInt(String(v)) : null; } catch { return null; } };

export function normalize(row, own = null) {
  const received = big(row.receivedMicro ?? row.received) ?? 0n, spent = big(row.spentMicro ?? row.spent) ?? 0n, fee = big(row.feeMicro ?? row.fee);
  const net = received - spent, coinbase = row.coinbase === true;
  let kind = coinbase ? 'reward' : own?.kind === 'swap' ? 'swap' : (own?.kind === 'stake' || row.kind === 'stake') ? 'stake' : row.kind === 'token' ? 'token' : net >= 0n ? 'in' : 'out';
  const conf = Number.isSafeInteger(row.confirmations) ? row.confirmations : null;
  const ts = Number.isSafeInteger(row.ts) && row.ts > 0 ? row.ts : null;
  const sent = kind === 'out' && fee !== null && fee >= 0n && fee <= -net ? -net - fee : null;
  return { txid: row.txid, height: Number.isSafeInteger(row.height) ? row.height : null, ts, conf, pending: row.pending === true || (conf !== null && conf < 1), failed: row.failed === true,
    kind, net, fee, sent, stake: row.stake || (own?.kind === 'stake' ? own : null), swap: own?.kind === 'swap' ? own : null };
}

export function chipOf(r) { return r.kind === 'in' || r.kind === 'reward' ? 'received' : r.kind === 'out' ? 'sent' : r.kind === 'swap' ? 'swaps' : r.kind === 'stake' ? 'stakes' : 'other'; }
export const matches = (r, chip) => chip === 'all' || chipOf(r) === chip;

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export function dayLabel(ts, now = Date.now()) {
  if (!ts) return 'Earlier';
  const d = new Date(ts * 1000), n = new Date(now), y = new Date(now - 86_400_000);
  if (sameDay(d, n)) return 'Today'; if (sameDay(d, y)) return 'Yesterday';
  return d.toLocaleDateString([], d.getFullYear() === n.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
export const timeOf = ts => (ts ? new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');

export function groupByDay(rows, now = Date.now()) {
  const out = []; let cur = null;
  for (const r of rows) { const k = dayLabel(r.ts, now); if (!cur || cur[0] !== k) { cur = [k, []]; out.push(cur); } cur[1].push(r); }
  return out;
}

const trim = s => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
export function units(v, dp = 6) {
  const x = big(v); if (x === null) return '—'; const neg = x < 0n, a = neg ? -x : x, w = a / 1_000_000n, f = (a % 1_000_000n).toString().padStart(6, '0').slice(0, dp);
  return (neg ? '−' : '') + trim(w.toLocaleString('en-US') + (dp ? '.' + f : ''));
}

export function rowText(r, names = {}) {
  const nm = id => (id && names[id]) || (id ? 'token' : 'NOID');
  if (r.kind === 'swap' && r.swap) {
    const s = r.swap;
    if (s.gotVerified && s.got) return { title: `${units(s.paid)} ${s.paidName || nm(s.paidAsset)} → ${units(s.got)} ${s.gotName || nm(s.gotAsset)}`, amount: '', tone: '' };
    return { title: s.paidAsset ? `Selling ${s.paidName || nm(s.paidAsset)}` : `Buying ${s.gotName || nm(s.gotAsset)}`, amount: '', tone: '' };
  }
  if (r.kind === 'stake') { const st = r.stake || {}; return { title: `Staked ${st.units ? units(st.units) : ''} ${st.name || 'ONE'}`.replace('  ', ' '), amount: '', tone: '' }; }
  if (r.kind === 'reward') return { title: 'Mining reward', amount: '+' + units(r.net) + ' NOID', tone: 'in' };
  if (r.kind === 'in') return { title: 'Received', amount: '+' + units(r.net) + ' NOID', tone: 'in' };
  if (r.kind === 'out') return { title: 'Sent', amount: '−' + units(r.sent ?? -r.net) + ' NOID', tone: 'out' };
  return { title: r.net < 0n ? 'Token activity' : 'Token received', amount: r.net < 0n && r.fee !== null ? '−' + units(r.fee) + ' NOID fee' : '', tone: '' };
}

export const EXACT_AFTER_MS = 2 * 3_600_000;
export function exactBuy(entry, row, rows, held, now = Date.now()) {
  if (!entry || entry.kind !== 'swap' || entry.paidAsset || !entry.gotAsset || entry.gotVerified) return null;
  const prior = big(entry.priorUnits), at = Number(entry.at), h = row?.height;
  if (prior === null || prior < 0n || !Number.isSafeInteger(at) || now - at < EXACT_AFTER_MS) return null;
  if (!row || row.failed || row.pending || !Number.isSafeInteger(h) || !Number.isSafeInteger(entry.priorHeight) || entry.priorHeight >= h) return null;
  if (!held || !Array.isArray(held.assets) || held.more || held.unreadable || !Number.isSafeInteger(held.height) || held.height < h) return null;
  const t = held.assets.find(x => x && x.assetId === entry.gotAsset);
  if (!t && held.assets.length >= 40) return null;
  const now_ = t ? big(t.units) : 0n; if (now_ === null) return null;
  for (const o of rows || []) {
    if (!o || o.txid === row.txid) continue;
    if (o.height !== null && o.height < h) continue;
    if (o.kind === 'token') return null;
    if (o.kind === 'swap' && o.swap && (o.swap.gotAsset === entry.gotAsset || o.swap.paidAsset === entry.gotAsset)) return null;
  }
  const got = now_ - prior; return got > 0n ? got.toString() : null;
}

export function pillOf(r) { if (r.failed) return 'Failed'; if (r.pending) return 'Pending'; if (r.conf !== null && r.conf < FINAL) return `Confirming ${r.conf} of ${FINAL}`; return ''; }

export function lockProgress(lockHeight, unlockHeight, tip) {
  if (!Number.isSafeInteger(lockHeight) || !Number.isSafeInteger(unlockHeight) || !Number.isSafeInteger(tip) || unlockHeight <= lockHeight) return null;
  return Math.max(0, Math.min(100, ((tip - lockHeight) / (unlockHeight - lockHeight)) * 100));
}
