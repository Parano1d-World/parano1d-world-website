import { copyText } from '../core/clipboard.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { heading, panel, esc, el, split, sideCard, checkList } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { modal } from '../core/ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { editAddress } from './shared.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export function qrSvg(text) {
  const q = new window.LocalQRCode(0, window.LocalQRErrorLevel.M); q.addData(text); q.make();
  const n = q.getModuleCount(), pad = 4, cell = 4, sz = (n + 2 * pad) * cell; let rects = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) rects += `<rect x="${(x + pad) * cell}" y="${(y + pad) * cell}" width="${cell}" height="${cell}"/>`;
  return `<svg viewBox="0 0 ${sz} ${sz}" role="img" aria-label="QR code of the public address" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/><g fill="#101b15">${rects}</g></svg>`;
}
export function showReceive(address) {
  modal(`<div class="eyebrow">RECEIVE / NOID</div><h2>Your public address</h2><p class="muted">Confirm the full address in your primary wallet before sharing.</p><div class="qr-box" id="qr-modal"></div><div class="address-display">${esc(address)}</div><button class="btn primary full" id="copy-address-m">Copy public address</button><p class="muted" id="copy-status-m" role="status"></p>`, { label: 'Receive NOID' });
  try { setHTML(el('qr-modal'), qrSvg(address)); } catch { setHTML(el('qr-modal'), '<p class="qr-fallback">QR unavailable. Copy the address text below.</p>'); }
  el('copy-address-m').onclick = async () => { try { await copyText(address); el('copy-status-m').textContent = 'Copied.'; } catch { el('copy-status-m').textContent = 'Your browser blocked copying. Select the address above manually.'; } };
}
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { listAccounts } from '../core/accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
const ROLE = { main: 'Main', game: 'Gaming', mining: 'Mining', other: 'Wallet' };
async function receiveChoices(ctx) {
  const out = [];
  try { for (const w of await V.wallets()) out.push({ address: w.addresses[0].address, label: w.nickname, kind: w.category || ROLE[w.role] || 'Wallet' }); } catch {}
  for (const a of listAccounts()) if (!out.some(x => x.address === a.address)) out.push({ address: a.address, label: a.nickname, kind: 'Watch-only' });
  if (ctx.state.address && !out.some(x => x.address === ctx.state.address)) out.push({ address: ctx.state.address, label: 'Public wallet', kind: 'Watch-only' });
  return out;
}
let chosen = null;
export default {
  title: 'Receive',
  render: () => `${heading('WALLET / RECEIVE', 'Receive NOID.', 'Show the QR or copy your public address. Generated on this device; nothing is uploaded.')}${split(panel('<div id="rx-box"><p class="muted">Loading your addresses…</p></div>', 'feature-panel rx-panel'), sideCard('SHARE SAFELY', 'Only your public address', checkList(['It starts with o1', 'Share the QR or the full address, never a screenshot of your keys', 'Check the first and last characters before sharing'])) + sideCard('PAYMENTS', 'Getting paid', '<p class="muted">Payments show up after they confirm on the network. Check them in Activity.</p><button class="mini" type="button" data-go="Activity">Open Activity →</button>'), 'Receive help')}`,
  async attach(ctx) {
    const box = el('rx-box'); if (!box) return;
    const list = await receiveChoices(ctx);
    if (!list.length) { setHTML(box, `<div class="feature-icon" aria-hidden="true">↙</div><h2>Add a wallet first</h2><p class="muted">Create or import a wallet, or view a public o1… address.</p><button class="btn primary" id="receive-screen">Add public address</button>`); el('receive-screen').onclick = () => editAddress(ctx, { then: () => ctx.rerender() }); return; }
    if (!chosen || !list.some(x => x.address === chosen)) chosen = list[0].address;
    const a = list.find(x => x.address === chosen), masked = ctx.state.mask;
    setHTML(box, `${list.length > 1 ? `<label class="input-label" for="rx-pick">RECEIVE TO</label><select id="rx-pick">${list.map(x => `<option value="${esc(x.address)}"${x.address === chosen ? ' selected' : ''}>${esc(x.label)} · ${esc(x.kind)} · ${esc(x.address.slice(0, 6))}…${esc(x.address.slice(-4))}</option>`).join('')}</select>` : `<div class="card-label">${esc(a.label)} · ${esc(a.kind)}</div>`}
     <div class="qr-box rx-qr" id="qr-container"></div>
     <div class="address-display mono" id="rx-addr">${masked ? '••••••••••' : esc(a.address)}</div>
     <div class="rx-actions"><button class="btn primary" id="copy-address">Copy address</button><button class="btn subtle" id="receive-screen">Show larger</button></div>
     <p class="muted" id="copy-status" role="status"></p>`);
    try { setHTML(el('qr-container'), qrSvg(a.address)); } catch { setHTML(el('qr-container'), '<p class="qr-fallback">QR unavailable. Copy the address text below.</p>'); }
    if (el('rx-pick')) el('rx-pick').onchange = e => { chosen = e.target.value; this.attach(ctx); };
    el('copy-address').onclick = async () => { try { await copyText(a.address); el('copy-status').textContent = 'Copied. It clears from the clipboard after 2 minutes.'; } catch { el('copy-status').textContent = 'Your browser blocked copying. Select the address above manually.'; } };
    el('receive-screen').onclick = () => showReceive(a.address);
  },
};
