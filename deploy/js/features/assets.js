import { unavailable, modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, looksLikeSecret, parseNoidAmount, formatMicro } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { reviewPayment, reviewDigest, approvalOk } from './payment-review.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { planNative, authorizeAndSubmit } from './wallet-send.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, panel, esc, el, ext } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { normalizeBalance } from '../data/chain-reader.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { provenanceBadge } from '../core/provenance.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { localVerifyOn, verifyHoldingsLocally, holdingsAgree, NOT_VERIFIED_HERE } from '../core/local-verifier.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load, save } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { editAddress, maskAddr } from './shared.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { requestConsent, hasConsent } from './consent.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { cachedHoldings, refreshHoldings, tokensOf, collectionsOf, listedOf, inventoryLine, artworkOn, setArtwork } from '../core/holdings.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { art, nameSpan, gridChoice, nftList, collectionRow, paint, shortId, forSaleSection } from './asset-views.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { noidChanges, tokenChanges, tokenSpark, noidSpark } from '../core/portfolio.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { sparkSvg } from '../core/pf-chart.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const CHG = ['1H', '24H', '7D', '30D', '1Y'];
const chips = key => `<div class="ga-chips" data-chg="${esc(key)}">${CHG.map(p => `<span class="ga-c" data-p="${p}"><em>${p}</em><i>…</i></span>`).join('')}</div>`;
async function fillChanges(box) {
  const sel = prefs().chgPeriod || '24H';
  box.querySelectorAll('[data-chg]').forEach(async row => {
    const key = row.dataset.chg, ch = key === 'noid' ? await noidChanges(CHG) : await tokenChanges(key, CHG);
    row.querySelectorAll('[data-p]').forEach(c => { const v = ch[c.dataset.p]; c.classList.toggle('sel', c.dataset.p === sel); c.classList.toggle('up', v != null && v >= 0); c.classList.toggle('down', v != null && v < 0);
      c.querySelector('i').textContent = v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(Math.abs(v) < 10 ? 2 : 1) + '%'; c.title = v == null ? `${c.dataset.p}: the price history doesn't reach back that far` : `${c.dataset.p} change in USD`; });
  });
  box.querySelectorAll('[data-spark]').forEach(async n => { const key = n.dataset.spark; setHTML(n, sparkSvg(key === 'noid' ? await noidSpark() : await tokenSpark(key))); });
}

const DEFAULTS = { tokensHidden: false, nftsHidden: false, grid: false, columns: 2 };
function prefs() { const p = { ...DEFAULTS, ...(load(KEYS.assetPrefs, {}) || {}) }; if (![2, 3, 4].includes(p.columns)) p.columns = 2; return p; }
const fmtM = m => { if (m == null || !/^\d{1,30}$/.test(String(m))) return '—'; const v = BigInt(m), w = (v / 1000000n).toLocaleString('en-US'), f = (v % 1000000n).toString().padStart(6, '0').replace(/0+$/, ''); return f ? `${w}.${f}` : w; };
const sig = v => Number(v).toLocaleString(undefined, { maximumSignificantDigits: 6 });
async function bindAssetSend(ctx) {
  const w = (await V.wallets().catch(() => [])).find(x => x.addresses?.[0]?.address === ctx.state.address);
  if (!w) return;
  document.querySelectorAll('[data-send-token],[data-send-nft]').forEach(b => { b.hidden = false; b.onclick = () => assetSendSheet(ctx, w, b.dataset); });
}
export function assetSendSheet(ctx, w, d) {
  const token = Boolean(d.sendToken), owner = w.addresses[0].address;
  modal(`<div class="eyebrow">SEND ${token ? 'TOKENS' : 'NFT'}</div><h2>${token ? `Token ${esc(d.sendToken.slice(0, 8))}…` : `NFT #${esc(d.serial)}`}</h2>
   <form id="as-form" novalidate><label class="input-label" for="as-to">RECIPIENT PUBLIC ADDRESS</label><textarea id="as-to" rows="2" spellcheck="false" autocomplete="off" placeholder="o1…"></textarea>
   ${token ? `<label class="input-label" for="as-units">AMOUNT (YOU HAVE ${esc(fmtM(d.units))})</label><input id="as-units" inputmode="decimal" autocomplete="off" placeholder="0"/>` : ''}
   <p class="error" id="as-err" role="alert"></p><div class="gl-actions"><button class="btn primary" type="submit">Review</button></div></form>`, { label: 'Send asset' });
  el('as-form').onsubmit = async e => {
    e.preventDefault(); const err = el('as-err'); err.textContent = '';
    const raw = el('as-to').value; if (looksLikeSecret(raw)) { el('as-to').value = ''; err.textContent = 'That looks like a secret key. It was cleared.'; return; }
    if (!isPublicAddress(raw)) { err.textContent = 'Enter a valid o1… address.'; return; }
    const to = normalizeAddress(raw); if (to === owner) { err.textContent = 'That is this wallet. Choose a different recipient.'; return; }
    let units = null; if (token) { try { units = String(parseNoidAmount(el('as-units').value)); } catch (x) { err.textContent = x.message; return; } if (BigInt(units) > BigInt(d.units)) { err.textContent = 'More than this wallet holds.'; return; } }
    const request = token ? { action: 'transfer_token', asset_id: d.sendToken, units, recipient: to } : { action: 'transfer_nft', collection_id: d.sendNft, serial: d.serial, recipient: to };
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Preparing…';
    let plan; try { plan = await planNative(owner, request); } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Review'; return; }
    closeModal();
    const label = token ? `${fmtM(units)} tokens` : `NFT #${d.serial}`;
    const rAmount = token ? fmtM(units) : '#' + d.serial, rUnit = token ? 'tokens' : 'NFT', rFee = formatMicro(plan.fee) + ' NOID', rTotal = formatMicro(plan.fee) + ' NOID fee';
    const ok = await reviewPayment({ title: token ? 'Send tokens' : 'Send NFT', to, amount: rAmount, unit: rUnit, fee: rFee, total: rTotal, extra: [['From', `${w.nickname} · ${owner.slice(0, 6)}…${owner.slice(-4)}`]], action: 'Sign & send' });
    if (!approvalOk(ok, { to, amount: rAmount, digest: await reviewDigest({ to, amount: rAmount, unit: rUnit, fee: rFee, total: rTotal }) })) return;
    const r = await authorizeAndSubmit({ walletId: w.id, owner, to, units: token ? units : '1', plan, kind: token ? 'token' : 'nft', label, noidOut: 0, home: true });
    if (r.ok) setTimeout(() => refreshHoldings(owner).then(() => drawHoldings(ctx)).catch(() => {}), 4000);
  };
}
const collapsed = new Set();
function holdingsHtml(ctx, v) {
  const p = prefs(), toks = tokensOf(v), colls = collectionsOf(v);
  const tokenRows = toks.map(t => `<div class="ga-trow">${art(t.metadataHash, 'T')}<div class="ga-ttext">${nameSpan(t.metadataHash, 'Token ' + shortId(t.assetId), 'ga-name')}<small class="muted">${t.priceNoid == null ? 'Native token · no on-chain price' : `${esc(sig(t.priceNoid))} NOID each · ${esc(t.priceSource || 'on-chain pool')}`}</small></div>
    <div class="ga-spark" data-spark="${esc(t.assetId)}"></div>${chips(t.assetId)}
    <div class="ga-tval"><b class="mono">${esc(fmtM(t.units))}</b><small class="muted">${t.valueNoid == null ? '—' : '≈ ' + esc(sig(t.valueNoid)) + ' NOID'}</small>${/^[1-9]\d{0,29}$/.test(String(t.lockedUnits || '')) ? `<small class="ga-locked">🔒 ${esc(fmtM(t.lockedUnits))} locked${Number.isSafeInteger(t.nextUnlock) ? ' · opens at #' + esc(t.nextUnlock.toLocaleString('en-US')) : ''}</small>` : ''}</div>${t.reserved ? '<span class="ga-lock" title="Some of these tokens are used by a pending transfer">🔒</span>' : ''}
    ${t.assetId === 'd39e112bd3b6fb5bc3d26e9a32676a888850d11de25c8390cd8b5a18e7de4eb8' ? '<a class="mini sk-mini" href="#Staking">Stake</a>' : ''}
    <button class="mini needs-wallet" data-send-token="${esc(t.assetId)}" data-units="${esc(/^[1-9]\d{0,29}$/.test(String(t.lockedUnits || '')) ? (BigInt(t.units) - BigInt(t.lockedUnits)).toString() : t.units)}" hidden>Send</button></div>`).join('');
  const collRows = colls.map(c => { const open = !collapsed.has(c.id); return collectionRow(c, { open, galleryHref: '#NFTs/' + c.id }) + (open ? nftList(c.items, p, x => `#NFTs/${x.collectionId}/${x.serial}`) : ''); }).join('');
  const lb = lastBalance && lastBalance.address === ctx.state.address ? lastBalance : null;
  const noidRow = `<a class="ga-trow ga-noid" href="#Send"><img class="ga-coin ga-coin-img" src="/brand/noid-coin-256.png" alt="" width="46" height="46"/><div class="ga-ttext"><b class="ga-name">NOID</b><small class="muted">Native coin</small></div>
    <div class="ga-spark" data-spark="noid"></div>${chips('noid')}
    <div class="ga-tval"><b class="mono">${lb?.b ? esc(lb.b.display) : '—'}</b><small class="muted">${lb?.b ? (lb.r.own ? 'Our node' : 'Estimate · from the public explorer') : 'Balance not loaded'}</small></div></a>`;
  return `${noidRow}<div class="ga-sec"><button class="ga-sechead" id="token-toggle" aria-expanded="${!p.tokensHidden}"><h2>Tokens</h2><span class="ga-count">${toks.length}</span><span class="ga-chev">${p.tokensHidden ? '▸' : '▾'}</span></button>
    ${p.tokensHidden ? '' : toks.length ? `<div class="ga-tokens">${tokenRows}</div>` : `<p class="muted ga-none">${v ? 'No native tokens at this address.' : 'Not loaded yet.'}</p>`}</div>
   <div class="ga-sec"><div class="ga-sechead-row"><button class="ga-sechead" id="nft-toggle" aria-expanded="${!p.nftsHidden}"><h2>NFT collections</h2><span class="ga-count">${colls.length}</span><span class="ga-chev">${p.nftsHidden ? '▸' : '▾'}</span></button>${p.nftsHidden ? '' : gridChoice(p, 'as')}</div>
    ${p.nftsHidden ? '' : colls.length ? `<div class="ga-collist">${collRows}</div>` : `<p class="muted ga-none">${v ? 'No NFTs at this address.' : 'Not loaded yet.'}</p>`}</div>
   ${forSaleSection(listedOf(v), x => `#NFTs/${x.collectionId}/${x.serial}`)}
   ${v?.unreadable ? `<p class="fine-label">${v.unreadable} record${v.unreadable === 1 ? '' : 's'} couldn't be verified and ${v.unreadable === 1 ? 'is' : 'are'} not shown.</p>` : ''}`;
}
export function drawHoldings(ctx) {
  const box = el('holdings'); if (!box || !ctx.state.address) return;
  const v = cachedHoldings(ctx.state.address);
  setHTML(box, holdingsHtml(ctx, v)); const inv = el('holdings-status'); if (inv) inv.textContent = inventoryLine(v);
  const p = prefs(), upd = ch => { save(KEYS.assetPrefs, { ...p, ...ch }); drawHoldings(ctx); };
  el('token-toggle').onclick = () => upd({ tokensHidden: !p.tokensHidden });
  el('nft-toggle').onclick = () => upd({ nftsHidden: !p.nftsHidden });
  if (el('as-grid')) { el('as-grid').onclick = () => upd({ grid: true }); el('as-list').onclick = () => upd({ grid: false }); el('as-cols').onchange = e => upd({ columns: Number(e.target.value) }); }
  box.querySelectorAll('[data-coll]').forEach(b => b.onclick = () => { const id = b.dataset.coll; collapsed.has(id) ? collapsed.delete(id) : collapsed.add(id); drawHoldings(ctx); });
  bindAssetSend(ctx); paint(box, () => Boolean(el('holdings'))); fillChanges(box);
  el('chg-tabs')?.querySelectorAll('[data-cp]').forEach(b => { b.classList.toggle('on', b.dataset.cp === (p.chgPeriod || '24H')); b.onclick = () => upd({ chgPeriod: b.dataset.cp }); });
}
export async function loadHoldings(ctx) {
  const addr = ctx.state.address; if (!addr) return;
  drawHoldings(ctx);
  const st = el('holdings-status'); if (st && !cachedHoldings(addr)) st.textContent = 'Loading tokens and NFTs…';
  const rb = el('holdings-refresh'); rb?.classList.add('spinning'); rb?.setAttribute('aria-busy', 'true');
  try { await refreshHoldings(addr); if (ctx.current() === 'Assets' && ctx.state.address === addr) drawHoldings(ctx); }
  catch (e) { const s2 = el('holdings-status'); if (s2) s2.textContent = (cachedHoldings(addr) ? inventoryLine(cachedHoldings(addr)) + ' · ' : '') + 'Refresh failed: ' + e.message; }
  finally { const r2 = el('holdings-refresh'); r2?.classList.remove('spinning'); r2?.removeAttribute('aria-busy'); }
  if (localVerifyOn()) verifyHoldingsLocally(addr).then(local => {
    if (ctx.current() !== 'Assets' || ctx.state.address !== addr) return; const s3 = el('holdings-status'), v = cachedHoldings(addr); if (!s3 || !v) return;
    s3.textContent = holdingsAgree(v, local) ? `Tokens and NFTs verified on this computer · block ${local.height.toLocaleString('en-US')}`
      : `${NOT_VERIFIED_HERE} · this computer's check at block ${local.height.toLocaleString('en-US')} differs, so the node's records are shown`;
  }, () => {});
}
let lastBalance = null;

function balanceHtml(ctx, r, b) {
  return panel(`<div class="card-label"><span class="native-noid-ticker" aria-label="NOID native coin"><img class="noid-ico" src="/brand/noid-coin-128.png" alt="" width="16" height="16"/>NOID</span> PUBLIC ADDRESS ${provenanceBadge(r.own ? (['node-verified', 'public-endpoint'].includes(r.prov) ? r.prov : 'unknown') : 'explorer-indexed', r.fetchedAt)}</div><p class="muted mono">${esc(ctx.state.mask ? maskAddr(ctx.state.address) : ctx.state.address)}</p><h2>${b ? esc(b.display + ' NOID') : 'Balance format not recognized'}</h2><p class="muted">${b ? (r.own ? (r.prov === 'public-endpoint' ? 'Our node is offline, so this comes from the official public Parano1d node (backup).' : 'From the Parano1d World node (Paranoid mode: no other sites asked).') : 'Indexed public balance. Not verified by a wallet node; spendability unknown.') : 'The explorer answered, but no known balance field was present. No balance is shown rather than guessing.'}</p>${r.own ? `<a href="#Explorer/address/${esc(ctx.state.address)}">Inspect in Explorer →</a>` : ext('https://parano1d-scan.com/address/' + encodeURIComponent(ctx.state.address), 'Inspect on NOID Scan (backup)')}`, 'settings-panel');
}
export async function loadBalance(ctx, { silent = false } = {}) {
  const status = el('asset-status'), box = el('public-balance'); if (!status || !box) return;
  if (!ctx.state.address) { unavailable(status, 'Add a public address first.', 'Add address', () => editAddress(ctx)); if (!silent) editAddress(ctx); return; }
  if (!silent && !(await requestConsent({ balance: true }))) return unavailable(status, 'Lookup not allowed. Nothing was sent.', 'Allow lookup', () => loadBalance(ctx));
  if (silent && !hasConsent()) return;
  status.textContent = 'Loading…';
  try {
    let r, b;
    try {
      const n = await apiGet('/api/explorer/address?id=' + encodeURIComponent(ctx.state.address));
      const d = n.data || n; r = { fetchedAt: n.fetchedAt || new Date().toISOString(), own: true, prov: d.balanceProvenance };
      b = /^\d{1,30}$/.test(String(d.balanceMicro ?? '')) ? { micro: String(d.balanceMicro), display: fmtM(d.balanceMicro) } : null;
      if (!b && !isParanoid()) throw new Error('our node reported no balance');
    } catch (nodeErr) {
      if (isParanoid()) throw new Error('our node is not reachable, and Paranoid mode allows only our node');
      if (!V.state().unlocked && (await V.wallets().catch(() => [])).some(w => w.addresses?.[0]?.address === ctx.state.address)) throw new Error('waiting for verification: the explorer estimate is not used while the wallet is locked');
      r = await apiGet('/api/address?address=' + encodeURIComponent(ctx.state.address)); b = normalizeBalance(r.data); r.backup = true;
    }
    if (ctx.current() !== 'Assets') return;
    lastBalance = { address: ctx.state.address, r, b };
    status.textContent = 'Updated ' + new Date(r.fetchedAt).toLocaleString() + (r.own ? (r.prov === 'public-endpoint' ? ' · our node offline, from the public Parano1d node (backup)' : ' · live') : ' · our node unreachable, from NOID Scan (backup)');
    setHTML(box, balanceHtml(ctx, r, b));
    loadHoldings(ctx);
  } catch (e) {
    unavailable(status, 'Lookup unavailable.', 'Try again', () => loadBalance(ctx));
    setHTML(box, panel(`<p class="error">${esc(e.message)}</p><p class="muted">No balance was verified.${lastBalance ? ' The last result above is no longer current.' : ''}</p>`, 'settings-panel'));
  }
}
export default {
  title: 'Assets',
  render(ctx) {
    const cached = lastBalance && lastBalance.address === ctx.state.address ? balanceHtml(ctx, lastBalance.r, lastBalance.b) : '';
    return `${heading('WALLET / ASSETS', 'Wallet assets.', 'Your NOID balance, tokens with their on-chain price, and NFTs with collection floors. Nothing is invented.')}
    <div class="asset-toolbar">${provenanceBadge('explorer-indexed')}<button class="mini" id="asset-refresh">↻ ${cached ? 'Refresh' : 'Fetch'} public balance</button><span id="asset-status" class="muted" role="status">${cached ? 'Showing last result from this visit' : 'Not requested'}</span></div>
    <div id="public-balance" aria-live="polite">${cached}</div>
    ${panel(`<div class="ga-assethead"><h2>Your assets</h2><div class="pf-tabs" role="group" aria-label="Highlight period" id="chg-tabs">${CHG.map(p => `<button type="button" data-cp="${p}">${p}</button>`).join('')}</div><div class="ga-tools"><button class="mini rf" id="holdings-refresh" aria-label="Refresh verified assets"><span class="rf-ic" aria-hidden="true">↻</span> Refresh</button><a class="mini" href="#NFTs">NFT gallery ↗</a></div></div>
     <p class="fine-label" id="holdings-status" role="status">${esc(inventoryLine(cachedHoldings(ctx.state.address)))}</p><div id="holdings" aria-live="polite"></div>`, 'settings-panel ga-assets')}`;
  },
  attach(ctx) {
    el('asset-refresh').onclick = () => loadBalance(ctx);
    el('holdings-refresh').onclick = async () => { if (!hasConsent() && !(await requestConsent())) return; loadBalance(ctx, { silent: true }); loadHoldings(ctx); };
    drawHoldings(ctx);
    if (hasConsent()) { loadBalance(ctx, { silent: true }); loadHoldings(ctx); }
  },
  poll: ctx => loadBalance(ctx, { silent: true }),
};
