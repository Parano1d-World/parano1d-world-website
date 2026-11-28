import { esc } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { walletFlow } from './vault-ui.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { editAddress } from './shared.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const WALLET_ROUTES = Object.freeze(['Wallet', 'Send', 'Receive', 'Assets', 'Activity']);
export const hasVaultNow = () => { try { return !!localStorage.getItem('parano1d_world_vault_v1'); } catch { return false; } };
export function walletMode(route, ctx) {
  if (!WALLET_ROUTES.includes(route) || ctx.state.hasVault !== false) return 'full';
  if (!ctx.state.address) return 'onboard';
  return route === 'Send' ? 'onboard' : 'view';
}
export function onboardHtml(route, ctx) {
  return `<section class="ob ob-welcome" aria-labelledby="ob-title">
   <img class="ob-logo" src="/parano1d-world-logo.png?v=${ASSET_V}" alt="Parano1d World" width="180" height="180"/>
   <h1 id="ob-title" class="ob-head">Your world.<br/>Your wallet.</h1>
   <p class="muted ob-line">Create your Parano1d wallet or bring back an existing one. Your master key stays on this device.</p>
   ${route === 'Send' && ctx.state.address ? '<p class="ob-note">You are watching a public address. Create or import a wallet to send.</p>' : ''}
   <div class="ob-buttons"><button class="btn primary ob-big" id="vx-create" data-ob="create">Create a new wallet</button>
    <button class="btn ob-big ob-secondary" id="vx-restore" data-ob="restore">Import an existing wallet</button>
    <button class="btn link ob-watch" id="connect-public-address" data-ob="view">${ctx.state.address ? 'Watch a different address' : 'Watch an address'}</button></div>
   <p class="fine-label ob-foot">Never share your master key. We cannot restore it for you.</p></section>`;
}
export function attachOnboard(root, ctx) {
  root.querySelectorAll('[data-ob]').forEach(b => b.onclick = () => {
    const role = b.dataset.role || null, done = () => { ctx.state.hasVault = true; if (ctx.current() === 'Wallet') ctx.rerender(); else ctx.navigate('Wallet'); };
    if (b.dataset.ob === 'view') return editAddress(ctx, { then: () => ctx.navigate('Assets') });
    walletFlow(b.dataset.ob, done, role);
  });
}
export const viewBanner = () => `<div class="ob-banner" role="note"><span><b>Viewing a public wallet.</b> Balance, value and NFTs only; nothing can be sent from here.</span><span class="ob-row"><button class="mini" data-ob="create">Create wallet</button><button class="mini" data-ob="restore">Import wallet</button></span></div>`;
export function startGameWallet(ctx) { walletFlow('create', () => { ctx.state.hasVault = true; ctx.rerender(); }, 'game'); }
