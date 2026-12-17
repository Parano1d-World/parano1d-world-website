import { IS_DESKTOP_APP } from './flags.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const KEY = 'p1w_privacy_v1', ART = 'parano1d_asset_artwork_v1', LV = 'p1w_local_verify_v1';
export const PRESETS = Object.freeze({
  private: Object.freeze({ walletViaNodes: false, serverLookups: false, livePrices: true, externalMedia: false }),
  fast: Object.freeze({ walletViaNodes: true, serverLookups: true, livePrices: true, externalMedia: true }),
});
export const SWITCHES = Object.freeze([
  ['walletViaNodes', 'Wallet data through our node', 'Faster. Our node sees your IP address and your wallet addresses. Off: this computer gets it from peers and checks it itself.'],
  ['serverLookups', 'Address and asset lookups', 'Activity history and token or NFT details from our servers. They see the addresses you look up.'],
  ['livePrices', 'Live USD prices', 'Price only. No address is ever sent.'],
  ['externalMedia', 'Token and NFT pictures', 'Pictures come through our server and are checked against the blockchain.'],
]);
let store = null; export const setStoreForTests = s => { store = s; };
const ls = () => store || globalThis.localStorage;
const read = () => { try { const j = JSON.parse(ls().getItem(KEY) || 'null'); return j && PRESETS[j.level] && j.switches ? j : null; } catch { return null; } };
const write = v => { try { ls().setItem(KEY, JSON.stringify(v)); } catch {} };
export function ensureLevel() {
  const cur = read(); if (cur) return cur;
  const USED = /^(parano1d_world_vault_v1|parano1d_companion_watch_address_v1|parano1d_public_contacts_v2|parano1d_world_mining_settings_17|parano1d_world_mask_v18|parano1d_world_unlock_method_v1|parano1d_world_paranoid_v1)/;
  let existing = false; try { const s = ls(); for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k !== KEY && USED.test(k)) { existing = true; break; } } } catch {}
  const v = existing ? { level: 'fast', switches: { ...PRESETS.fast, externalMedia: (() => { try { return ls().getItem(ART) !== 'off'; } catch { return true; } })(), walletViaNodes: (() => { try { return ls().getItem(LV) === 'off'; } catch { return true; } })() } }
    : { level: 'private', switches: { ...PRESETS.private } };
  write(v); apply(v); return v;
}
function apply(v) { try { ls().setItem(ART, v.switches.externalMedia ? 'on' : 'off'); ls().setItem(LV, v.switches.walletViaNodes ? 'off' : 'on'); } catch {} }
export const privacy = () => read() || { level: 'fast', switches: { ...PRESETS.fast } };
export const isCustom = (v = privacy()) => Object.keys(PRESETS[v.level]).some(k => PRESETS[v.level][k] !== v.switches[k]);
export function setLevel(level) { if (!PRESETS[level]) return privacy(); const v = { level, switches: { ...PRESETS[level] } }; write(v); apply(v); return v; }
export function setSwitch(k, on) { const v = privacy(); if (!(k in PRESETS.fast)) return v; v.switches = { ...v.switches, [k]: !!on }; write(v); apply(v); return v; }
export const resetSwitches = () => setLevel(privacy().level);
export const serverLookupsOn = () => privacy().switches.serverLookups !== false;
export const livePricesOn = () => privacy().switches.livePrices !== false;
export const switchesHere = () => SWITCHES.filter(([k]) => IS_DESKTOP_APP || k !== 'walletViaNodes');
export const levelText = () => IS_DESKTOP_APP ? LEVEL_TEXT : WEB_LEVEL_TEXT;
export const WEB_LEVEL_TEXT = Object.freeze({
  private: { title: 'Private', line: 'Our node sees an address only when you fetch its balance or send, and only after you allow it. Activity history, token and NFT lookups and pictures stay off. A VPN hides your IP address.' },
  fast: { title: 'Fast', line: 'Activity history, tokens, NFTs and pictures load from our node. It sees your IP address and the addresses you look up. A VPN hides your IP.' },
});
export const LEVEL_TEXT = Object.freeze({
  private: { title: 'Private', line: 'Our servers don\'t see your addresses. Wallet data comes from blockchain peers and is checked on this computer. Peers can see your IP address; a VPN hides it.' },
  fast: { title: 'Fast', line: 'Our Parano1d World node answers quickly. It sees your IP address and the addresses you look up. A VPN hides your IP from our nodes and from peers.' },
});
