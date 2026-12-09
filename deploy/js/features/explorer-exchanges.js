import { esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { seriesChart, attachCharts, sparkLine, chartRange, onChartRange } from '../core/chart.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { lastPrice, watchPrice } from '../core/price.js?v=20261122b-v252-cacc9602f-0338806c3f';

const RANGES = [['24h', '24 h'], ['7d', '7 d'], ['30d', '30 d'], ['90d', '90 d'], ['all', 'All']];
const noid = m => (m == null ? null : Number(BigInt(m)) / 1e6);
const fmt = (m, dp = 2) => { const v = noid(m); return v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: dp }); };
const usd = m => { const p = lastPrice(), v = noid(m); return p && v != null ? '≈ ' + (v * Number(p.usd)).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }) : 'USD value unavailable'; };
const signed = m => { if (m == null) return '—'; const v = noid(m); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' NOID'; };
const CONF = { verified: 'Verified', owner: 'Owner-proven', consensus: 'Consensus', high: 'On-chain pattern', 'explorer-tag': 'Explorer tag' };
let state = { range: chartRange('exchanges', RANGES.map(r => r[0]), '30d'), pick: 'all', data: null, circ: null };

export function exchangesShell() {
  return `<section class="xp-panel ex-page" aria-labelledby="ex-title">
   <div class="xp-panel-head"><h2 id="ex-title">Exchanges</h2><span class="fine-label" id="ex-prov"></span></div>
   <p class="muted ex-lead">NOID held in known exchange wallets, live. New exchanges appear here automatically once one of their wallets is verified.</p>
   <div class="ex-kpis" id="ex-kpis"><div class="xp-stat ov-kpi"><span>On exchanges</span><strong>—</strong></div></div>
   <div class="ex-tools"><div class="ex-chips" role="group" aria-label="Exchange" id="ex-pick"></div></div>
   <div id="ex-chart" class="ex-chart"><p class="muted">Loading history…</p></div>
   <div class="ex-cards" id="ex-cards"></div>
   <p class="help ex-note" id="ex-note"></p></section>`;
}

function paint() {
  const d = state.data; if (!d || !el('ex-kpis')) return;
  const t = d.total, circ = state.circ, share = circ && BigInt(circ) > 0n ? Number(BigInt(t.balanceMicro) * 10000n / BigInt(circ)) / 100 : null;
  setHTML(el('ex-prov'), provenanceBadge('node-verified'));
  setHTML(el('ex-kpis'), [
    ['On exchanges', fmt(t.balanceMicro, 0) + ' NOID', usd(t.balanceMicro)],
    ['Share of supply', share == null ? '—' : share.toFixed(2) + '%', 'of circulating NOID'],
    ['24 h change', signed(t.change24hMicro), t.change24hMicro == null ? 'needs 24 h of snapshots' : 'net, all exchanges'],
    ['24 h flows', `in ${fmt(t.inflow24hMicro, 0)} · out ${fmt(t.outflow24hMicro, 0)}`, 'NOID deposited / withdrawn'],
  ].map(([k, v, s]) => `<div class="xp-stat ov-kpi"><span>${esc(k)}</span><strong>${esc(v)}</strong><small>${esc(s)}</small></div>`).join(''));
  setHTML(el('ex-pick'), [['all', 'All exchanges'], ...d.exchanges.map(e => [e.id, e.entity])].map(([k, l]) => `<button type="button" class="sw-chip" data-pick="${esc(k)}" aria-pressed="${k === state.pick}">${esc(l)}</button>`).join(''));
  const sel = state.pick === 'all' ? { entity: 'All exchanges', series: t.series } : d.exchanges.find(e => e.id === state.pick) || { entity: 'All exchanges', series: t.series };
  const s = sel.series || [];
  setHTML(el('ex-chart'), s.length >= 2 ? seriesChart({ key: 'exchanges', label: `${sel.entity}: NOID on exchanges`, unit: ' NOID', digits: 0, values: s.map(x => noid(x[1])), times: s.map(x => x[0]), mode: 'line', caption: sel.entity, target: 48, ranges: RANGES, range: state.range })
    : `${RANGES.length ? `<div class="ch-ranges ex-solo" role="group" aria-label="Timeframe">${RANGES.map(([k, l]) => `<button type="button" data-range="${k}" aria-pressed="${k === state.range}">${l}</button>`).join('')}</div>` : ''}<p class="muted ex-empty">History builds up from snapshots every 10 minutes${d.firstSnapshot ? ` (first one ${new Date(d.firstSnapshot * 1000).toLocaleString()})` : ''}. Check back soon.</p>`);
  attachCharts(el('ex-chart'));
  const total = Number(BigInt(t.balanceMicro || '0')) || 1;
  setHTML(el('ex-cards'), d.exchanges.length ? d.exchanges.map(e => { const pct = Number(BigInt(e.balanceMicro || '0')) / total * 100, ch = e.change24hMicro;
    return `<a class="ex-card" href="#Explorer/entity/${esc(e.id)}"><div class="ex-card-top"><b>${esc(e.entity)}</b><span class="gl-badge">✓ Verified</span></div>
      <strong>${esc(fmt(e.balanceMicro, 0))} <small>NOID</small></strong><span class="muted">${esc(usd(e.balanceMicro))}</span>
      <div class="ex-bar" role="img" aria-label="${pct.toFixed(1)}% of NOID on exchanges"><i style-w="${Math.max(1, Math.round(pct))}"></i></div>
      <div class="ex-meta"><span>${pct.toFixed(1)}% of exchange NOID</span><span class="${ch == null ? '' : BigInt(ch) >= 0n ? 'up' : 'down'}">${esc(signed(ch))} · 24 h</span></div>
      <div class="ex-meta"><span>In ${esc(fmt(e.inflow24hMicro, 0))}</span><span>Out ${esc(fmt(e.outflow24hMicro, 0))}</span><span>${e.addresses} wallet${e.addresses === 1 ? '' : 's'}</span>${e.lastInflowAt ? `<span>Last deposit seen ${esc(new Date(e.lastInflowAt * 1000).toLocaleDateString())}</span>` : ''}</div>
      ${e.quietInflow ? `<p class="ex-quiet" role="note">No deposits have reached ${e.addresses === 1 ? 'this wallet' : 'these wallets'} since ${esc(new Date(e.lastInflowAt * 1000).toLocaleDateString())}. ${esc(e.entity)} likely takes deposits at a wallet not identified yet, so this shows only part of its NOID.</p>` : ''}
      ${sparkLine((e.series || []).map(x => noid(x[1])))}</a>`; }).join('')
    : '<p class="muted">No exchange wallet is proven yet. Exchanges are added when a withdrawal or deposit proves one of their wallets.</p>');
  el('ex-cards').querySelectorAll('[style-w]').forEach(i => { i.classList.add('w' + Math.min(100, Math.round(+i.getAttribute('style-w') / 5) * 5)); i.removeAttribute('style-w'); });
  const quiet = d.exchanges.filter(e => e.quietInflow);
  setHTML(el('ex-note'), `${quiet.length ? `<b>Incomplete:</b> ${quiet.map(e => esc(e.entity)).join(', ')} stopped receiving deposits at ${quiet.length === 1 ? 'its' : 'their'} known wallet${quiet.length === 1 ? '' : 's'}, so the falling line is withdrawals from an old wallet, not necessarily NOID leaving the exchange. A new deposit wallet is added automatically once our node sees the exchange's own depositors paying it. ` : ''}Balances are the sum of each exchange's proven wallets, checked live. Flows count NOID moving into and out of those wallets in the last 24 hours. Updated ${new Date().toLocaleTimeString()}.`);
}
async function load() {
  try {
    const [d, s] = await Promise.allSettled([apiGet('/api/explorer/exchanges?range=' + state.range), apiGet('/api/explorer/status')]);
    if (d.status !== 'fulfilled') throw d.reason;
    state.data = d.value; state.circ = s.status === 'fulfilled' && /^\d+$/.test(s.value.chain?.circulatingMicro || '') ? s.value.chain.circulatingMicro : null; paint();
  } catch (e) { if (el('ex-chart')) setHTML(el('ex-chart'), `<p class="muted">Exchange data unavailable: ${esc(e.message)} ${provenanceBadge('unknown')}</p>`); }
}
export function attachExchanges(ctx) {
  const root = el('xp-body'); if (!root) return;
  root.addEventListener('click', e => {
    const p = e.target.closest('[data-pick]'); if (p) { state.pick = p.dataset.pick; paint(); }
    const r = e.target.closest('.ex-solo [data-range]'); if (r) { state.range = r.dataset.range; try { localStorage.setItem('p1w_chart_range_exchanges', state.range); } catch {} load(); }
  });
  onChartRange(root, 'exchanges', r => { state.range = r; load(); });
  load();
  const stop = watchPrice(() => { if (el('ex-kpis')) paint(); else stop(); });
  const t = setInterval(() => { if (!el('ex-kpis') || ctx.current() !== 'Explorer') { clearInterval(t); stop(); return; } if (document.visibilityState === 'visible') load(); }, 60_000);
}
