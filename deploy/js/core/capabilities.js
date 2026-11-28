const gate = (enabled, reason, phase, blockers) => Object.freeze({ enabled, reason, phase, blockers: Object.freeze(blockers) });

export const CAPABILITIES = Object.freeze({
  watchAddress:   gate(true,  'Public address is stored only in this browser.', 'P0', []),
  receiveQr:      gate(true,  'QR is generated on this device.', 'P0', []),
  explorerRead:   gate(true,  'Balance, receipts and activity from our own node after your consent; NOID Scan is a labelled backup when our node is unreachable.', 'P2-interim', []),
  nodeExplorer:   gate(true,  'Blocks, transactions and balances from the operator\'s own Parano1d node when it is connected; explorer data otherwise, always labelled.', 'P2', []),
  walletCreate:   gate(true,  'Creates a 256-bit master key on this device in the official NOID format; addresses match the official wallets on 16 known-answer vectors. Encrypted with your device password (PBKDF2-SHA256 600k + AES-256-GCM); a 4- or 6-digit PIN confirms actions.', 'P1', []),
  walletRestore:  gate(true,  'Restores from the 64-character master key (official backup format) or from an encrypted backup file. The Key ID is shown so you can check it.', 'P1', []),
  signAndSend:    gate(true,  'Send NOID, tokens and NFTs from a wallet on this device: planned with our node, signed in this browser after your PIN (the key never leaves it), then submitted and checked until confirmed.', 'P2', []),
  swapExecute:    gate(false, 'Trading happens on Noidium. Markets here show live prices and price-impact estimates from our node.', 'P3',
                       ['Trusted pool-state reader', 'Wallet authorization', 'Testnet settlement', 'Audit']),
  crossChainSwap: gate(false, 'Cross-chain atomic settlement is a research milestone, not a product.', 'P3-advanced',
                       ['Proven timelock/refund design', 'Chain-specific proofs', 'External audit']),
  chatSend:       gate(true,  'Post to #parano1d and send end-to-end encrypted private messages with your website wallet\'s chat key (same format and identity as the Parano1d app).', 'P4', []),
  nftOwnership:   gate(true,  'NFT Gallery and NFTs held by any address, checked against the chain.', 'P6', []),
  nftTrade:       gate(false, 'Buy and list NFTs on Noidium; the gallery links there.', 'P6', ['Wallet engine', 'Settlement tests']),
  miningRemote:   gate(true,  'Start/stop your own rig after pairing it with a code from its local dashboard. Commands are signed by this device and can never change payout, pool or binaries.', 'P5', []),
  gameLink:       gate(true,  'Link a watch-only wallet to your Parano1d World game account and see payment instructions for game orders. The game never receives keys; you pay from your own wallet.', 'P0', []),
  miningTelemetry:gate(true,  'Hashrate and shares from your paired rig\'s miner log (miner-reported, not pool or chain verified).', 'P5', []),
});

export const LABELS = Object.freeze({ watchAddress: 'Track a public address', receiveQr: 'Receive QR code', explorerRead: 'Indexed balance & activity', nodeExplorer: 'Node-backed block explorer', walletCreate: 'Create wallet in browser', walletRestore: 'Restore wallet in browser', signAndSend: 'Sign & send', swapExecute: 'Execute native swap', crossChainSwap: 'Cross-chain swap', chatSend: 'Send chat messages', nftOwnership: 'NFT ownership', nftTrade: 'NFT trading', miningRemote: 'Remote mining start/stop', miningTelemetry: 'Live mining telemetry', gameLink: 'Connect game account' });
export function cap(name) {
  const c = CAPABILITIES[name];
  if (!c) throw new Error('Unknown capability: ' + name);
  return c;
}
export const VAULT_FEATURES = ['walletCreate', 'walletRestore'];
export const FUNDED_OR_REMOTE = ['swapExecute', 'crossChainSwap', 'nftTrade'];
export const PAIRED_CONTROL = ['miningRemote'];
