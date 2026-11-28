import { KEYS, loadRaw, save } from './store.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { ASSET_V } from './version.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const THEMES = ['system', 'dark', 'light', 'cyber', 'world'];
export const THEME_LABELS = { system: 'System', dark: 'Dark', light: 'Light', cyber: 'Cyber', world: 'Parano1d World' };
export const isMono = t => t === 'cyber' || t === 'world';
(() => { try { if (loadRaw(KEYS.theme) === 'cyber' && loadRaw(KEYS.themeMigrated) !== '1') save(KEYS.theme, 'world'); save(KEYS.themeMigrated, '1'); } catch {} })();
export const getTheme = () => { const t = loadRaw(KEYS.theme); return THEMES.includes(t) ? t : 'system'; };
export const isParanoid = () => loadRaw(KEYS.paranoid) === 'on';
const resolved = () => { const t = getTheme(); return t === 'system' ? (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t; };
const META = { light: '#f4f7f5', dark: '#020706', cyber: '#060f0c', world: '#0b1519' };
export function applyTheme() {
  const mode = resolved(), root = document.documentElement;
  root.dataset.theme = mode;
  if (isMono(mode)) root.dataset.mono = ''; else delete root.dataset.mono;
  if (isParanoid()) root.dataset.paranoid = 'on'; else delete root.dataset.paranoid;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', META[mode] || META.dark);
  for (const img of document.querySelectorAll('img[src*="/parano1d-world-logo"]')) {
    const want = `/parano1d-world-logo${mode === 'light' ? '-light' : ''}.png?v=${ASSET_V}`;
    if (!img.getAttribute('src').startsWith(want.split('?')[0] + '?')) img.setAttribute('src', want);
  }
  document.dispatchEvent(new CustomEvent('p1w-theme', { detail: { mode, paranoid: isParanoid() } }));
}
export function setTheme(t) { if (THEMES.includes(t)) { save(KEYS.theme, t); applyTheme(); } }
export function setParanoid(on) { save(KEYS.paranoid, on ? 'on' : 'off'); applyTheme(); }
if (typeof window !== 'undefined') window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (getTheme() === 'system') applyTheme(); });
