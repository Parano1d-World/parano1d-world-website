import { esc, el, ext } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { setHTML } from '../core/html.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { listAccounts, addAccount, shortAddr } from '../core/accounts.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { gameOriginFor, parseRequest, returnUrl } from '../core/game-link.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import * as V from '../core/vault.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { unlockForm, bindUnlock, confirmWithPin, walletFlow } from './vault-ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const ROLE_LABEL = { main: 'Main', game: 'Game wallet', mining: 'Mining wallet', other: 'Wallet' };
let chosen = null;

export function logoCard(inner) {
  return `<section class="gl" aria-labelledby="gl-title"><div class="gl-card">
   <img src="/parano1d-world-logo.png?v=${ASSET_V}" class="gl-logo" alt="Parano1d World" width="112" height="112"/>${inner}</div></section>`;
}
const errorCard = msg => logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Game</div><h1 id="gl-title">Can't connect</h1><p class="muted" role="alert">${esc(msg)}</p><a class="btn subtle aslink" href="#Wallet">Open my wallets</a>`);

function view(req, game, hasVault = false) {
  const accounts = listAccounts(), hasGame = accounts.some(a => a.role === 'game');
  if (!chosen || !accounts.some(a => a.id === chosen)) chosen = (accounts.find(a => a.role === 'game') || null)?.id ?? null;
  const pick = accounts.find(a => a.id === chosen);
  const list = accounts.length ? `<fieldset class="gl-accounts"><legend>Choose the wallet for your game account</legend>${accounts.map(a => `
    <label class="gl-acct${a.id === chosen ? ' on' : ''}"><input type="radio" name="gl-acct" value="${esc(a.id)}"${a.id === chosen ? ' checked' : ''}/>
     <span class="gl-acct-main"><b>${esc(a.nickname)}</b><span class="mono">${esc(shortAddr(a.address))}</span></span>
     <span class="gl-badge ${a.role}">${a.role === 'game' ? 'Recommended' : ROLE_LABEL[a.role]}</span></label>`).join('')}</fieldset>` : '';
  const recommend = hasGame ? '' : hasVault ? `<div class="gl-recommend"><h2>Use a separate Game wallet</h2>
    <p class="muted">Recommended: a new wallet with its own master key, so game spending stays apart from your main savings. It takes a few seconds; you'll back up its key and confirm with your PIN.</p>
    <button class="btn primary" id="gl-new-game">Create Game wallet</button></div>` : `<div class="gl-recommend"><h2>Use a separate Game wallet</h2>
    <p class="muted">Keep your main savings apart from what you spend in games. Create a new wallet in the official Parano1d wallet, name it “Game”, then add its <b>public</b> o1… address here.</p>
    ${ext('https://web.parano1d.org/', 'Create it in the official wallet', 'btn subtle aslink')}
    <form id="gl-add" class="gl-add" novalidate><label class="input-label" for="gl-nick">NICKNAME</label><input id="gl-nick" maxlength="24" value="Game wallet" autocomplete="off"/>
     <label class="input-label" for="gl-addr">PUBLIC ADDRESS</label><textarea id="gl-addr" rows="2" placeholder="o1…" spellcheck="false" autocomplete="off"></textarea>
     <p class="error" id="gl-add-error" role="alert"></p><button class="btn subtle" type="submit">Add Game wallet</button></form></div>`;
  return logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Connect account</div>
   <h1 id="gl-title">Connect your game account</h1>
   <p class="muted"><b class="mono">${esc(new URL(game).host)}</b> wants to link a wallet${req.player ? ` to <b>${esc(req.player)}</b>` : ''}. It will see only the nickname and public address you pick. It can never move your NOID.</p>
   ${list}${recommend}
   <div class="gl-preview" aria-live="polite">${pick ? `<span>The game will show</span><div class="gl-chip"><img src="/parano1d-world-logo.png?v=${ASSET_V}" alt="" width="28" height="28"/><b>${esc(pick.nickname)}</b><span class="mono">${esc(shortAddr(pick.address))}</span></div>` : '<span>Pick a wallet to continue.</span>'}</div>
   <div class="gl-actions"><button class="btn primary" id="gl-approve"${pick ? '' : ' disabled'}>Connect</button><button class="btn subtle" id="gl-cancel">Cancel</button></div>
   <p class="fine-label">WATCH-ONLY · NO KEYS · NOTHING IS SIGNED</p>`);
}

export default {
  title: 'Connect game',
  render(ctx) {
    const game = gameOriginFor(location); if (!game) return errorCard('This copy of the wallet is not linked to a game site.');
    const req = parseRequest(ctx.query); if (req.error) return errorCard(req.error);
    return view(req, game);
  },
  async attach(ctx) {
    const game = gameOriginFor(location), req = parseRequest(ctx.query); if (!game || req.error) return;
    const go = fields => location.replace(returnUrl(game, { kind: 'connect', state: req.state, ...fields }));
    const hasVault = (await V.wallets()).length > 0;
    const redraw = () => { setHTML(el('page'), view(req, game, hasVault)); this.attach(ctx); };
    if (hasVault) setHTML(el('page'), view(req, game, true));
    if (hasVault && !V.state().unlocked) {
      setHTML(el('page'), logoCard(`<div class="eyebrow brand-eyebrow"><img src="/parano1d-emblem.png" alt="" width="16" height="16"/>Parano1d World · Unlock to play</div><h1 id="gl-title">Unlock your wallet</h1><p class="muted"><b class="mono">${esc(new URL(game).host)}</b> wants to link a wallet${req.player ? ` to <b>${esc(req.player)}</b>` : ''}. Enter your device password to continue.</p>${unlockForm('gl-unlock')}<div class="gl-actions"><button class="btn subtle" id="gl-cancel">Cancel</button></div>`));
      el('gl-cancel').onclick = () => go({ error: 'cancelled' });
      bindUnlock('gl-unlock', redraw); return;
    }
    el('page').querySelectorAll('input[name=gl-acct]').forEach(r => r.onchange = () => { chosen = r.value; redraw(); el('gl-approve')?.focus(); });
    el('gl-cancel').onclick = () => go({ error: 'cancelled' });
    el('gl-approve').onclick = async () => {
      const a = listAccounts().find(x => x.id === chosen); if (!a) return;
      if (hasVault && !(await confirmWithPin({ title: 'Connect game account', action: 'Connect', rows: [['Game', new URL(game).host], ['Player', req.player || '—'], ['Wallet', `${a.nickname} · ${shortAddr(a.address)}`]] }))) return;
      go({ address: a.address, nickname: a.nickname, role: a.role });
    };
    const ng = el('gl-new-game'); if (ng) ng.onclick = () => walletFlow('add-game', w => { chosen = listAccounts().find(a => a.address === w.addresses[0].address)?.id ?? null; redraw(); });
    const f = el('gl-add');
    if (f) f.onsubmit = e => {
      e.preventDefault();
      const r = addAccount({ nickname: el('gl-nick').value, address: el('gl-addr').value, role: 'game' });
      if (!r.ok) { if (r.secret) el('gl-addr').value = ''; el('gl-add-error').textContent = r.error; return; }
      chosen = r.account.id; redraw(); el('gl-approve')?.focus();
    };
  },
};
