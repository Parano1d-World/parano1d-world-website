import { esc } from './dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { EXTENSION_STORE } from './flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const STORE_OK = u => typeof u === 'string' && /^https:\/\/chromewebstore\.google\.com\/detail\/[a-z0-9-]+\/[a-p]{32}$/.test(u);
export const storeUrl = () => (STORE_OK(EXTENSION_STORE) ? EXTENSION_STORE : null);
export const extensionInstalled = () => !!(typeof window !== 'undefined' && window.parano1d && window.parano1d.isParano1dWorld);

export function installHtml({ hash = '' } = {}) {
  const store = storeUrl();
  if (store) return `<a class="btn primary aslink xi-store" id="xi-store" href="${esc(store)}" target="_blank" rel="noopener noreferrer">Add to Chrome</a>
    <ol class="gl-steps"><li>Press <b>Add to Chrome</b>, then <b>Add extension</b> on the store page.</li><li>Pin it: click the puzzle icon in Chrome's toolbar and pin <b>Parano1d World</b> (Chrome lets only you pin).</li><li>Come back here and reload: this page then links your wallet to it.</li></ol>
    <p class="muted small">Works in Chrome, Edge, Brave and Opera. It updates itself.</p>`;
  return `<p class="muted">The extension is coming to the Chrome Web Store (then it's one click). Until then it installs from our download in four steps:</p>
    <ol class="gl-steps"><li><a class="btn primary aslink" href="/downloads/parano1d-world-extension.zip" download>Download the extension</a></li><li>Open the download to unzip it.</li><li>In Chrome open <b class="mono">chrome://extensions</b>, turn on <b>Developer mode</b> (top right), click <b>Load unpacked</b> and choose the unzipped folder.</li><li>Pin it (puzzle icon → pin <b>Parano1d World</b>), then come back here and reload.</li></ol>
    ${hash ? `<p class="help">SHA-256 <span class="mono">${esc(hash)}</span></p>` : ''}`;
}
