import { getTheme, isParanoid } from '../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts, shortAddr } from '../core/accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { logoCard } from './game-connect.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { unlockForm, bindUnlock, confirmWithPin } from './vault-ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { installHtml, extensionInstalled } from '../core/extension-install.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export function publicAccounts(ws) {
  const out = ws.map(w => ({ nickname: w.nickname, role: w.role, keyId: w.keyId, address: w.addresses[0].address, source: 'wallet' }));
  for (const a of listAccounts()) if (!out.some(x => x.address === a.address)) out.push({ nickname: a.nickname, role: a.role, keyId: null, address: a.address, source: 'watch' });
  return out.slice(0, 12);
}
export default {
  title: 'Link extension',
  render: () => logoCard('<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Browser extension</div><h1 id="gl-title">Link the extension</h1><p class="muted">Loading…</p>'),
  async attach(ctx) {
    if (!extensionInstalled()) {
      let hash = ''; try { const m = await (await fetch('/downloads/manifest.json', { redirect: 'error', cache: 'no-store' })).json(); hash = m.files['parano1d-world-extension.zip']?.sha256 || ''; } catch {}
      setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Browser extension</div><h1 id="gl-title">Get the extension</h1>${installHtml({ hash })}
        <div class="gl-actions"><button class="btn subtle" type="button" id="xl-recheck">I've added it</button><a class="btn subtle aslink" href="#Wallet">Back to wallet</a></div>`));
      el('xl-recheck').onclick = () => location.reload();
      return;
    }
    const ws = await V.wallets();
    if (ws.length && !V.state().unlocked) {
      setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Browser extension</div><h1 id="gl-title">Unlock to link the extension</h1>${unlockForm('xl-unlock')}`));
      return bindUnlock('xl-unlock', () => this.attach(ctx));
    }
    const accts = publicAccounts(ws);
    setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Browser extension</div><h1 id="gl-title">Link the extension</h1>
      <p class="muted">The extension will show these wallets' balances, tokens and receive QR codes. It receives <b>public addresses only</b>. Your keys stay encrypted here, and payments are always confirmed here with your PIN.</p>
      ${accts.length ? `<ul class="wl-list">${accts.map(a => `<li><div><b>${esc(a.nickname)}</b><span class="mono">${esc(shortAddr(a.address))}</span></div><span class="gl-badge ${a.role}">${a.source === 'watch' ? 'Watch-only' : a.role === 'game' ? 'Game wallet' : a.role === 'main' ? 'Main' : 'Wallet'}</span></li>`).join('')}</ul>` : '<p class="muted">No wallets yet. Create one on the Wallet page first.</p>'}
      <p class="muted" id="xl-status" role="status"></p>
      <div class="gl-actions"><button class="btn primary" id="xl-send"${accts.length ? '' : ' disabled'}>Send to extension</button><a class="btn subtle aslink" href="#Wallet">Back to wallet</a></div>`));
    let acked = false;
    const onMsg = e => { if (e.source === window && e.origin === location.origin && e.data?.type === 'p1w-extension-linked') { acked = true; el('xl-status').textContent = `Linked: the extension now shows ${e.data.count} wallet${e.data.count === 1 ? '' : 's'}. You can close this tab.`; window.removeEventListener('message', onMsg); } };
    window.addEventListener('message', onMsg);
    el('xl-send').onclick = async () => {
      if (ws.length && !(await confirmWithPin({ title: 'Link browser extension', action: 'Link', rows: [['Shares', `${accts.length} public address${accts.length === 1 ? '' : 'es'}`], ['Never shares', 'Keys, PIN or password']] }))) return;
      window.postMessage({ type: 'p1w-extension-link', v: 1, site: location.origin, accounts: accts, appearance: { theme: getTheme(), paranoid: isParanoid() } }, location.origin);
      setTimeout(() => { if (!acked && el('xl-status')) el('xl-status').textContent = 'The extension did not answer. Is it installed and allowed on this site? Reload this page after installing.'; }, 1500);
    };
  },
};
