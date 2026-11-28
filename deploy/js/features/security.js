import { heading, panel } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { capabilityTable } from './settings.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
const CARDS = [
  ['◈', 'No secret key collection', 'Never enter a master key, recovery material or wallet password here. Inputs that look like secrets are cleared, not saved.'],
  ['◉', 'Public data only', 'Your tracked address, contacts and layout choices stay in this browser. Address lookups go to our own node after you allow them; a public explorer is used only as a backup when our node is unreachable, and never in Paranoid mode.'],
  ['♧', 'No signing or broadcasting', 'This version cannot sign, send, reverse or confirm a transfer. Payment drafts are unsigned notes.'],
  ['⛏', 'Miner stays on your machine', 'This public site never sends commands to a miner. The rig companion only listens on 127.0.0.1.'],
  ['▤', 'Labeled data sources', 'Every figure is tagged: node-verified, explorer-indexed, pool-reported, miner-reported, manual or unknown. Unknown is never zero.'],
  ['◎', 'Independent project', 'Not the official Parano1d network website, protocol developer or official web wallet.'],
];
export default {
  title: 'Security',
  render: () => `${heading('SECURITY / TRUST', 'Privacy by design.', 'Exactly what this website can and cannot do.')}<div class="privacy-grid">${CARDS.map(c => panel(`<div class="feature-icon small" aria-hidden="true">${c[0]}</div><h3>${c[1]}</h3><p class="muted">${c[2]}</p>`, 'privacy-card')).join('')}</div>
  ${panel(`<div class="card-label">⚠ SAFETY NOTICE</div><p class="muted">NOID addresses and transactions are public. Sharing an address can expose its activity. Verify any wallet site's domain before entering a key.</p>`, 'notice')}
  ${panel(`<h3>Feature status</h3>${capabilityTable()}`, 'settings-panel')}`,
  attach() {},
};
