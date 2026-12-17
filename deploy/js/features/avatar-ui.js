import * as Sealed from '../core/sealed.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import * as V from '../core/vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { OPTIONS, PRESETS, DEFAULT, preset, decode, encode, characterSVG, isPixel, isNonHuman, removeHumanLayers } from '../core/avatar-art.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { rememberRoot, loadMine, saveMine, myAvatarHTML, cleanMonogram, COLORS, SYMBOLS, SYMBOL_NAMES, symbolSVG } from '../core/avatar.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const NAME_KEY = 'p1w_dm_name_v1';
let rootCache = '';
export async function avatarRoot() {
  let ws = []; try { ws = await V.wallets(); } catch {}
  const w = ws.find(x => x.role === 'main') || ws[0];
  rootCache = w?.addresses?.[0]?.address || ''; rememberRoot(rootCache);
  return { root: rootCache, wallet: w || null, name: (Sealed.get(NAME_KEY) || w?.nickname || '').slice(0, 64) };
}
export const lastRoot = () => rootCache;

const ic = key => `<span class="st-ic" aria-hidden="true">${svgIcon(key)}</span>`;
const sec = (title, rows) => `<h2 class="st-sec">${esc(title)}</h2><div class="panel st-list">${rows.join('')}</div>`;
const select = (id, label, values, current, key = 'Palette', names = null) => `<div class="st-row av-opt">${ic(key)}<label class="st-txt" for="${id}"><b>${esc(label)}</b></label>
  <select id="${id}" class="av-select">${values.map(v => `<option value="${esc(v)}"${v === current ? ' selected' : ''}>${esc(names?.[v] || v)}</option>`).join('')}</select></div>`;

export function avatarPage() {
  return '<div id="av-page" class="av-page"><p class="muted">Loading…</p></div>';
}
export async function attachAvatarPage() {
  const box = el('av-page'); if (!box) return;
  const { root, name } = await avatarRoot();
  if (!root) { setHTML(box, `<div class="panel st-list"><div class="st-row">${ic('Wallet')}<span class="st-txt"><b>Set up a wallet first</b><small>Your avatar is saved for your main wallet on this device.</small></span></div></div>`); return; }
  const draw = () => {
    const s = loadMine(root), mode = s.picked ? s.mode : 'initials';
    setHTML(box, `<div class="panel av-hero"><div class="av-preview" id="av-prev">${myAvatarHTML(root, 110, name)}</div></div>
     ${sec('Avatar', [
       select('av-mode', 'Avatar source', ['initials', 'symbol', 'character', 'monogram'], mode, 'Contacts', { initials: 'Name initials (default)', symbol: 'Symbol', character: 'Character / Pixel', monogram: 'Monogram' }),
       mode === 'character' ? `<a class="st-row st-link" href="#Settings/AvatarEdit">${ic('Palette')}<span class="st-txt"><b>Edit character and pixel style</b><small>Presets, face, hair, clothing and accessories</small></span><span class="st-chev" aria-hidden="true">›</span></a>` : '',
       mode === 'monogram' ? `<div class="st-row av-opt">${ic('Doc')}<label class="st-txt" for="av-mono"><b>Initials</b><small>Up to 3 letters or numbers</small></label><input id="av-mono" class="av-mono-in" autocomplete="off" spellcheck="false" value="${esc(s.monogram)}" placeholder="ABC"/></div>` : '',
       mode === 'symbol' ? `<div class="st-row av-symrow">${ic('Grid')}<span class="st-txt"><b>Symbol</b></span><div class="av-syms" role="radiogroup" aria-label="Symbol">${SYMBOLS.map(v => `<button type="button" class="av-sym-btn" role="radio" aria-checked="${v === s.symbol}" data-sym="${v}" aria-label="${esc(SYMBOL_NAMES[v])}">${symbolSVG(v, s.color, 40)}</button>`).join('')}</div></div>
         <a class="st-row st-link" href="#Settings/AvatarEdit">${ic('Palette')}<span class="st-txt"><b>Create a character avatar</b></span><span class="st-chev" aria-hidden="true">›</span></a>` : '',
       mode !== 'character' ? select('av-color', 'Color', COLORS, s.color, 'Palette') : '',
     ].filter(Boolean))}
     <p class="muted small av-note">Saved for this wallet on this device and shown in your wallet and chat. It remains saved after locking or reloading. Use Share my selected avatar in a private conversation, or Share my selected avatar publicly in the community. Contacts using a compatible version receive the selection after verifying the message. Local edits are not automatically published.</p>`);
    el('av-mode').onchange = e => { saveMine(root, { mode: e.target.value }); draw(); };
    const mono = el('av-mono'); if (mono) mono.oninput = () => { const v = cleanMonogram(mono.value); if (v !== mono.value) mono.value = v; saveMine(root, { monogram: v, mode: 'monogram' }); setHTML(el('av-prev'), myAvatarHTML(root, 110, name)); };
    const col = el('av-color'); if (col) col.onchange = () => { saveMine(root, { color: col.value }); draw(); };
    box.querySelectorAll('[data-sym]').forEach(b => b.onclick = () => { saveMine(root, { symbol: b.dataset.sym, mode: 'symbol' }); draw(); });
  };
  draw();
}

let selectedPreset = 'Custom';
export function editorPage() {
  return '<div id="av-edit" class="av-page"><p class="muted">Loading…</p></div>';
}
export async function attachEditor() {
  const box = el('av-edit'); if (!box) return;
  const { root, name } = await avatarRoot();
  if (!root) { setHTML(box, `<div class="panel st-list"><div class="st-row">${ic('Wallet')}<span class="st-txt"><b>Set up a wallet first</b><small>Your avatar is saved for your main wallet on this device.</small></span></div></div>`); return; }
  const config = () => decode(loadMine(root).character);
  const store = (c, keepPreset = false) => { saveMine(root, { character: encode(c), mode: 'character' }); if (!keepPreset) selectedPreset = 'Custom'; };
  const set = (key, value) => {
    const u = config();
    if (u.style === 'Pixel' && u.rendering == null) u.rendering = 'Pixel';
    u[key] = value;
    if (key === 'face' && isNonHuman(u)) removeHumanLayers(u);
    if (key === 'style' && value === 'Anonymous' && isNonHuman(u)) u.face = 'Oval';
    if (key === 'accessory' && value === 'Mask' && isNonHuman(u)) u.face = 'Oval';
    if (((key === 'hair' && value !== 'Bald') || (key === 'facialHair' && value !== 'None')) && isNonHuman(u)) u.face = 'Oval';
    store(u);
  };
  const draw = () => {
    const c = config(), mine = loadMine(root), picked = mine.picked && mine.mode === 'character';
    const scrollX = box.querySelector('.av-presets')?.scrollLeft || 0;
    setHTML(box, `<div class="panel av-hero"><div class="av-preview">${myAvatarHTML(root, 180, name)}</div>
       <p class="muted small">Changes appear instantly</p>
       <button class="btn ${picked ? 'subtle' : 'primary'}" id="av-use" ${picked ? 'disabled' : ''}>${picked ? 'Character avatar selected' : 'Use this character avatar'}</button></div>
     <h2 class="st-sec">Start with a character</h2>
     <div class="panel av-presets-panel"><div class="av-presets" role="list">${PRESETS.filter(n => n !== 'Custom').map(n => `<button type="button" role="listitem" class="av-preset${selectedPreset === n ? ' on' : ''}" data-preset="${esc(n)}" aria-label="Use ${esc(n)} avatar">${characterSVG(preset(n, c), 66, n)}<span>${esc(n)}</span></button>`).join('')}</div>
      <button class="btn subtle" id="av-reset">Reset to classic</button></div>
     ${sec('Artwork', [select('av-rendering', 'Rendering', ['Vector', 'Pixel'], isPixel(c) ? 'Pixel' : 'Vector', 'Image'), isPixel(c) ? select('av-palette', 'Pixel palette', OPTIONS.pixelThemes, c.pixelTheme ?? 'Neon', 'Grid') : ''].filter(Boolean))}
     ${sec('Style and face', [select('o-style', 'Style', OPTIONS.styles, c.style), select('o-presentation', 'Presentation', OPTIONS.presentations, c.presentation, 'Contacts'), select('o-face', 'Face shape', OPTIONS.faces, c.face, 'Contacts'), select('o-skin', 'Skin tone', OPTIONS.skins, c.skin), select('o-eyes', 'Expression', OPTIONS.expressions, c.eyes, 'Eye')])}
     ${sec('Hair', [select('o-hair', 'Hairstyle', OPTIONS.hairstyles, c.hair), select('o-hairColor', 'Hair color', OPTIONS.hairColors, c.hairColor), select('o-facialHair', 'Facial hair', OPTIONS.facialHair, c.facialHair)])}
     ${sec('Clothing and accessories', [select('o-clothing', 'Clothing', OPTIONS.clothing, c.clothing), select('o-accessory', 'Head, face or eyewear', OPTIONS.accessories, c.accessory), select('av-jewelry', 'Jewelry', OPTIONS.jewelry, c.jewelry ?? 'None'), select('o-accent', 'Accent', OPTIONS.accents, c.accent), select('o-background', 'Background', OPTIONS.backgrounds, c.background, 'Image')])}
     <p class="muted small av-note">Edits save and select this character automatically on this device. Share your selected avatar in chat when you want others to receive it. People using older versions see newer options as the default avatar. These options describe the artwork, not verified identity or personal information.</p>`);
    const strip = box.querySelector('.av-presets'); if (strip) strip.scrollLeft = scrollX;
    el('av-use').onclick = () => { saveMine(root, { mode: 'character', character: encode(config()) }); draw(); };
    box.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { store(preset(b.dataset.preset, config()), true); selectedPreset = b.dataset.preset; draw(); });
    el('av-reset').onclick = () => { store({ ...DEFAULT }); draw(); };
    el('av-rendering').onchange = e => { const u = config(); u.rendering = e.target.value; if (u.style === 'Pixel') u.style = 'Classic'; saveMine(root, { character: encode(u), mode: 'character' }); draw(); };
    const pal = el('av-palette'); if (pal) pal.onchange = () => { const u = config(); u.pixelTheme = pal.value; saveMine(root, { character: encode(u), mode: 'character' }); draw(); };
    el('av-jewelry').onchange = e => { const u = config(); if (e.target.value === 'None') delete u.jewelry; else u.jewelry = e.target.value; store(u); draw(); };
    box.querySelectorAll('select[id^="o-"]').forEach(s => s.onchange = () => { set(s.id.slice(2), s.value); draw(); });
  };
  draw();
}
