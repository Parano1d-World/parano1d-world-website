import * as Sealed from '../core/sealed.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { localVerifyOn, verifyTxLocally } from '../core/local-verifier.js?v=20261122b-v252-cacc9602f-0338806c3f';

const KEY = 'p1w_receipts_v1', FINAL = 18, HEX64 = /^[0-9a-f]{64}$/;
const saved = () => { try { const v = JSON.parse(Sealed.get(KEY) || '[]'); return Array.isArray(v) ? v.filter(x => HEX64.test(x?.txid || '')) : []; } catch { return []; } };
const store = list => { try { Sealed.set(KEY, JSON.stringify(list.slice(0, 50))); } catch {  } };
const RANK = { notfound: 0, mempool: 1, included: 2, final: 3 };
const kept = new Map();
const remember = r => { const prev = kept.get(r.txid) || saved().find(x => x.txid === r.txid); const next = prev && (RANK[prev.state] ?? 0) > (RANK[r.state] ?? 0) ? { ...prev, rechecked: r.checkedAt || Date.now() } : r; kept.set(r.txid, next); store([next, ...saved().filter(x => x.txid !== r.txid)]); return next; };
const short = id => `${id.slice(0, 12)}…${id.slice(-8)}`;
const fmt = m => { if (m == null || !/^\d+$/.test(String(m))) return null; const v = BigInt(m), w = (v / 1000000n).toLocaleString('en-US'), f = (v % 1000000n).toString().padStart(6, '0').replace(/0+$/, ''); return (f ? `${w}.${f}` : w) + ' NOID'; };

export function txidFrom(input) {
  const s = String(input || '').trim().toLowerCase();
  if (HEX64.test(s)) return s;
  const m = s.match(/(?:tx[/=]|txid[=:/]|#explorer\/tx\/)([0-9a-f]{64})/) || s.match(/\b([0-9a-f]{64})\b/);
  return m ? m[1] : null;
}
export async function checkTx(txid) {
  let r;
  try { r = await apiGet('/api/explorer/tx?id=' + txid, { timeoutMs: 15000 }); }
  catch (e) {
    if (/not found/i.test(e.message)) return { txid, state: 'unknown', at: Date.now() };
    throw e;
  }
  const d = r.data || r;
  if (d.pending) return { txid, state: 'mempool', at: Date.now() };
  const t = d.tx; if (!t || !Number.isSafeInteger(t.height)) return { txid, state: 'unknown', at: Date.now() };
  const conf = Number.isSafeInteger(t.confirmations) ? t.confirmations : null;
  return { txid, state: conf !== null && conf >= FINAL ? 'final' : 'included', height: t.height, confirmations: conf, fee: t.feeMicro ?? null,
    total: t.outputSumMicro ?? null, blockHash: d.block?.hash || null, node: t.provenance === 'node-verified', at: Date.now() };
}
const STATE = {
  final: ['ok', 'Final', 'Checked by the Parano1d World node: included and final (18+ confirmations).'],
  included: ['wait', 'Included · awaiting finality', 'Checked by the Parano1d World node: in a block, not yet final.'],
  mempool: ['wait', 'In the mempool · not confirmed', 'Reported waiting in the mempool. Not in a block yet.'],
  unknown: ['warn', 'Not found', 'Not found by our node. This does not mean it failed or was cancelled.'],
};
function resultCard(r) {
  const [cls, title, line] = STATE[r.state];
  return `<article class="rc-card ${cls}"><div class="rc-state"><span class="rc-ic" aria-hidden="true">${cls === 'ok' ? '✓' : cls === 'warn' ? '!' : '◷'}</span><b>${title}</b></div>
   <p>${line}</p>${r.height != null ? `<p class="muted">Block ${Number(r.height).toLocaleString()}${r.confirmations != null ? ` · ${r.confirmations.toLocaleString()} confirmation${r.confirmations === 1 ? '' : 's'}` : ''}${r.node === false ? ' · from the public index (backup)' : ''}</p>` : ''}
   ${fmt(r.fee) ? `<p class="muted">Network fee ${esc(fmt(r.fee))}</p>` : ''}
   <p class="mono small">${esc(short(r.txid))}</p><p class="fine-label">Checked ${new Date(r.at).toLocaleString()} · CHECKED BY THE PARANO1D WORLD NODE${localVerifyOn() ? '' : ', NOT ON THIS DEVICE'}</p>
   <div class="row-actions"><a class="btn subtle" href="#Explorer/tx/${esc(r.txid)}">Open in explorer</a></div></article>`;
}
function listHtml() {
  const l = saved();
  if (!l.length) return '<p class="muted">No saved checks yet. Every transaction you check is kept here on this device.</p>';
  return `<ul class="rc-list">${l.map(r => { const [cls, title] = STATE[r.state] || STATE.unknown; return `<li><button type="button" class="rc-row" data-tx="${esc(r.txid)}"><span class="rc-dot ${cls}" aria-hidden="true"></span><span class="rc-main"><b>${esc(title)}</b><small class="mono">${esc(short(r.txid))}</small></span><small class="muted">${r.height != null ? 'Block ' + Number(r.height).toLocaleString() + ' · ' : ''}${new Date(r.at).toLocaleDateString()}</small></button></li>`; }).join('')}</ul>
   <div class="row-actions"><button class="btn subtle" id="rc-all">Check saved payments again</button><button class="btn link" id="rc-clear">Clear saved checks</button></div>`;
}

export default {
  title: 'Receipts',
  render: () => `<div class="rc-page"><header><div class="eyebrow">WALLET · RECEIPTS</div><h1>Verify a receipt.</h1><p class="muted">Check any NOID transaction by its ID: whether it is in a block, how many confirmations it has, and whether it is final.</p></header>
   <section class="panel rc-new"><h2>Check a new receipt</h2><form id="rc-form" novalidate><label class="input-label" for="rc-id">TRANSACTION ID</label>
    <textarea id="rc-id" rows="2" spellcheck="false" autocomplete="off" placeholder="64-character transaction ID, or an explorer link"></textarea><p class="error" id="rc-err" role="alert"></p>
    <button class="btn primary" type="submit">Check transaction</button></form><div id="rc-out" aria-live="polite"></div>
    <p class="fine-label">Checked by the Parano1d World node. It confirms inclusion and finality; it does not approve a recipient or the safety of every action in the transaction.</p></section>
   <section class="panel"><h2>Saved checks</h2><div id="rc-saved">${listHtml()}</div></section></div>`,
  attach(ctx) {
    const run = async id => {
      const out = el('rc-out'), err = el('rc-err'); err.textContent = '';
      const txid = txidFrom(id); if (!txid) { err.textContent = 'Enter the 64-character transaction ID (letters a–f and digits).'; return; }
      setHTML(out, '<p class="muted">Checking with our node…</p>');
      try { const r = await checkTx(txid); remember(r); setHTML(out, resultCard(r)); setHTML(el('rc-saved'), listHtml()); bind();
        if (localVerifyOn()) { const box = document.createElement('div'); box.className = 'rc-local'; box.textContent = 'Verifying on this device (talking to peers; the first time can take a few minutes)…'; out.append(box);
          try { const v = await verifyTxLocally(txid); box.className = 'rc-local ' + (v.verified ? 'ok' : 'warn');
            box.textContent = v.verified ? `✓ Verified on this device · block ${Number(v.height).toLocaleString()}${v.confirmations != null ? ` · ${v.confirmations} confirmations` : ''} · ${v.finalized ? 'final' : 'awaiting finality'}` : `Not verified on this device: peers didn't return this transaction (${v.stage}). Only recent blocks can be fetched without a receipt.`; }
          catch (e) { box.className = 'rc-local warn'; box.textContent = 'On-device verification failed: ' + e.message; } } }
      catch (e) { setHTML(out, `<p class="error">Could not check right now: ${esc(e.message)}${isParanoid() ? ' (Paranoid mode uses only our node.)' : ''} Nothing was assumed.</p>`); }
    };
    const bind = () => {
      document.querySelectorAll('.rc-row').forEach(b => b.onclick = () => { el('rc-id').value = b.dataset.tx; run(b.dataset.tx); });
      const all = el('rc-all'); if (all) all.onclick = async () => { all.disabled = true; for (const r of saved().slice(0, 20)) { try { remember(await checkTx(r.txid)); } catch { break; } } setHTML(el('rc-saved'), listHtml()); bind(); };
      const clr = el('rc-clear'); if (clr) clr.onclick = () => { store([]); setHTML(el('rc-saved'), listHtml()); };
    };
    el('rc-form').onsubmit = e => { e.preventDefault(); run(el('rc-id').value); };
    bind();
    const pre = (ctx.params || [])[0]; if (pre) { el('rc-id').value = pre; run(pre); }
  },
};
