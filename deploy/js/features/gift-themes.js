import { esc } from '../core/dom.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const THEMES = Object.freeze({
  shield:     { name: 'Classic Shield',          group: 'Plain' },
  gold:       { name: 'Gold',            group: 'Plain',     light: true },
  neon:       { name: 'Cyber',           group: 'Plain' },
  midnight:   { name: 'Midnight',        group: 'Plain' },
  paper:      { name: 'Printer-friendly', group: 'Plain',    light: true },
  noidblack:  { name: 'NOID Black',      group: 'Plain' },
  noidglow:   { name: 'NOID Glow',       group: 'Plain' },
  christmas:  { name: 'Christmas tree & snowman',       group: 'Occasions', ribbon: 'Merry Christmas', msg: 'Wishing you a wonderful year ahead.' },
  holidays:   { name: 'Snowy holidays',  group: 'Occasions', ribbon: 'Happy Holidays', msg: 'Warm wishes this season.' },
  newyear:    { name: 'New Year fireworks',        group: 'Occasions', ribbon: 'Happy New Year', msg: 'Here\u2019s to a great year.' },
  birthday:   { name: 'Birthday cake & balloons',        group: 'Occasions', ribbon: 'Happy Birthday', msg: 'Hope it\u2019s your best one yet.' },
  thanks:     { name: 'Thank-you bouquet',       group: 'Occasions', ribbon: 'Thank You', msg: 'I really appreciate you.', light: true },
  congrats:   { name: 'Congrats confetti',        group: 'Occasions', ribbon: 'Congratulations', msg: 'You earned it.' },
  love:       { name: 'Love letter',       group: 'Occasions', ribbon: 'With Love', msg: 'Thinking of you.' },
  present:    { name: 'Gift box',            group: 'Occasions', ribbon: 'A Gift For You', msg: 'A little something for you!' },
  halloween:  { name: 'Halloween night',       group: 'Occasions', ribbon: 'Happy Halloween', msg: 'Treat yourself.' },
  graduation: { name: 'Graduation',      group: 'Occasions', ribbon: 'Congrats, Grad', msg: 'So proud of you, grad!' },
  arcade:     { name: 'Parano1d World game', group: 'Game',  ribbon: 'Parano1d World', msg: 'Coins for your next upgrade!' },
});
export const DESIGNS = Object.freeze(Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.name])));
export const themeOf = k => (THEMES[k] ? k : 'shield');

const rnd = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const flake = (x, y, r, o = .55) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-opacity="${o}" stroke-width="${r / 7}" stroke-linecap="round">${[0, 60, 120].map(a => `<path transform="rotate(${a})" d="M0 ${-r}V${r}M${-r * .3} ${-r * .7}L0 ${-r * .45}L${r * .3} ${-r * .7}M${-r * .3} ${r * .7}L0 ${r * .45}L${r * .3} ${r * .7}"/>`).join('')}</g>`;
const heart = (x, y, s, fill, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" fill="${fill}" fill-opacity="${o}" d="M0 6C-6-2-14 2-10 9L0 18L10 9C14 2 6-2 0 6Z"/>`;
const star = (x, y, r, fill, o = 1) => `<path transform="translate(${x} ${y})" fill="${fill}" fill-opacity="${o}" d="${[...Array(10)].map((_, i) => { const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1); }).join('')}Z"/>`;
const confetti = (n, colors, r) => [...Array(n)].map(() => { const x = 235 + r() * 160, y = 6 + r() * 196, c = colors[Math.floor(r() * colors.length)]; return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(4 + r() * 5).toFixed(1)}" height="${(8 + r() * 6).toFixed(1)}" rx="1.5" fill="${c}" fill-opacity=".85" transform="rotate(${(r() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`; }).join('');
const burst = (x, y, r, color) => `<g transform="translate(${x} ${y})" stroke="${color}" stroke-width="2.2" stroke-linecap="round">${[...Array(12)].map((_, i) => `<path transform="rotate(${i * 30})" d="M0 ${-r * .35}V${-r}"/>`).join('')}<circle r="2.5" fill="${color}" stroke="none"/></g>`;

const ART = {
  christmas: r => {
    const snow = [...Array(26)].map(() => `<circle cx="${(205 + r() * 195).toFixed(0)}" cy="${(r() * 200).toFixed(0)}" r="${(1 + r() * 2).toFixed(1)}" fill="#fff" fill-opacity="${(.4 + r() * .5).toFixed(2)}"/>`).join('');
    const tier = (y, w, h, c1, c2) => `<path d="M340 ${y}L${340 - w} ${y + h}Q340 ${y + h + 10} ${340 + w} ${y + h}Z" fill="${c1}"/><path d="M340 ${y}L${340 + w} ${y + h}Q${340 + w * .4} ${y + h + 7} 340 ${y + h + 6}Z" fill="${c2}"/>`;
    const baubles = [[318, 92, '#e63946'], [356, 98, '#f4c542'], [336, 120, '#4aa3ff'], [304, 140, '#f4c542'], [372, 144, '#e63946'], [326, 160, '#ffffff'], [352, 168, '#ff7ab8'], [292, 182, '#4aa3ff'], [386, 186, '#f4c542'], [338, 192, '#e63946']]
      .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="5.2" fill="${c}"/><circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.5" fill="#fff" fill-opacity=".75"/>`).join('');
    const lights = [...Array(14)].map((_, i) => { const t = i / 13, x = 300 + t * 82, y = 106 + Math.sin(t * Math.PI) * 10 + t * 64; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" fill="#ffe9a8"/>`; }).join('');
    return `<path d="M0 230Q140 214 250 212T400 202V252H0Z" fill="#ffffff" fill-opacity=".1"/>
      <rect x="333" y="200" width="14" height="18" rx="2" fill="#6b3f1d"/>
      ${tier(118, 56, 84, '#1f7a3a', '#165c2c')}${tier(84, 44, 66, '#24893f', '#1a6a31')}${tier(52, 32, 50, '#2a9a48', '#1f7a3a')}
      <path d="M298 120Q340 134 376 116M290 158Q340 176 388 154M286 196Q340 210 394 192" stroke="#f4c542" stroke-width="2" fill="none" stroke-opacity=".9" stroke-dasharray="1 4" stroke-linecap="round"/>
      ${lights}${baubles}${star(340, 46, 13, '#ffd84d')}<circle cx="340" cy="46" r="18" fill="#ffd84d" fill-opacity=".18"/>
      <g transform="translate(262 154)"><ellipse cx="0" cy="44" rx="22" ry="20" fill="#f4f8ff"/><ellipse cx="0" cy="12" rx="16" ry="15" fill="#ffffff"/><circle cx="0" cy="-12" r="11" fill="#ffffff"/>
        <path d="M-12-22h24v3h-24z" fill="#1b1b1b"/><rect x="-8" y="-38" width="16" height="17" rx="2" fill="#1b1b1b"/><rect x="-8" y="-27" width="16" height="3" fill="#e63946"/>
        <circle cx="-4" cy="-14" r="1.4" fill="#111"/><circle cx="4" cy="-14" r="1.4" fill="#111"/><path d="M0-10l9 2.5-9 1.5z" fill="#ff8c2a"/>
        <path d="M-6-5q6 4 12 0" stroke="#333" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <path d="M-13-1q13 7 26 0v6q-13 6-26 0z" fill="#e63946"/><path d="M6 3l4 14h5l-3-14z" fill="#c1121f"/>
        <circle cx="0" cy="8" r="1.6" fill="#222"/><circle cx="0" cy="16" r="1.6" fill="#222"/><circle cx="0" cy="38" r="1.8" fill="#222"/>
        <path d="M-15 8l-17-12M-26-1l-4-6M15 8l17-12M26-1l3-7" stroke="#6b3f1d" stroke-width="2.2" stroke-linecap="round" fill="none"/></g>
      ${snow}`;
  },
  holidays: r => {
    const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="0" width="6" height="10" fill="#3b2a1f"/><path d="M0-62L-22-24H-12L-28 0H28L12-24H22Z" fill="#14532d"/><path d="M0-62L-10-46H10ZM-22-24H-12L-16-18H-6ZM12-24H22L16-18H6Z" fill="#ffffff" fill-opacity=".85"/><path d="M-28 0H28L22-4H-22Z" fill="#ffffff" fill-opacity=".8"/></g>`;
    return `<circle cx="352" cy="44" r="18" fill="#fff8dc" fill-opacity=".9"/><circle cx="352" cy="44" r="30" fill="#fff8dc" fill-opacity=".12"/>
      <path d="M0 226Q200 200 400 190V252H0Z" fill="#dbeafe" fill-opacity=".22"/><path d="M180 232Q300 200 400 206V252H180Z" fill="#ffffff" fill-opacity=".3"/>
      <g transform="translate(272 168)"><path d="M-22 0L0-20L22 0Z" fill="#7f1d1d"/><path d="M-24 1L0-21L24 1" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round"/><rect x="-18" y="0" width="36" height="26" fill="#5b3a29"/><rect x="-12" y="6" width="10" height="9" fill="#ffd27a"/><rect x="4" y="8" width="8" height="18" fill="#3b2a1f"/><rect x="8" y="-18" width="6" height="10" fill="#5b3a29"/></g>
      ${pine(318, 196, .95)}${pine(352, 204, 1.15)}${pine(388, 198, .85)}${pine(232, 206, .7)}
      ${[...Array(8)].map(() => flake((240 + r() * 150).toFixed(0), (10 + r() * 120).toFixed(0), 4 + r() * 8, (.35 + r() * .45).toFixed(2))).join('')}
      ${[...Array(20)].map(() => `<circle cx="${(200 + r() * 200).toFixed(0)}" cy="${(r() * 190).toFixed(0)}" r="${(1 + r() * 1.6).toFixed(1)}" fill="#fff" fill-opacity=".7"/>`).join('')}`;
  },
  newyear: r => {
    const glass = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-12-40H12L8-6Q0 2-8-6Z" fill="#ffffff" fill-opacity=".25" stroke="#fff" stroke-opacity=".8" stroke-width="1.5"/><path d="M-10-28H10L7-7Q0 0-7-7Z" fill="#f4c542"/><circle cx="-3" cy="-18" r="1.3" fill="#fff"/><circle cx="3" cy="-12" r="1" fill="#fff"/><circle cx="0" cy="-23" r="1" fill="#fff"/><path d="M0-2V22M-10 24H10" stroke="#fff" stroke-opacity=".85" stroke-width="2.2" stroke-linecap="round"/></g>`;
    return `${burst(300, 62, 44, '#f4c542')}${burst(366, 104, 30, '#ff7ab8')}${burst(250, 120, 20, '#7ad7ff')}${burst(388, 30, 16, '#ffffff')}
      ${glass(322, 176, -14)}${glass(354, 174, 14)}<path d="M336 130l2-8M338 126l6-4M334 126l-6-4" stroke="#ffe9a8" stroke-width="1.6" stroke-linecap="round"/>
      ${[...Array(18)].map(() => `<circle cx="${(235 + r() * 160).toFixed(0)}" cy="${(r() * 200).toFixed(0)}" r="1.5" fill="#f4c542" fill-opacity=".7"/>`).join('')}`;
  },
  birthday: r => `${[[312, 46, '#ff6fae'], [352, 30, '#ffd84d'], [384, 58, '#6fd3ff']].map(([x, y, c]) => `<path d="M${x} ${y + 26}q-6 24 2 46" stroke="#ffffff80" stroke-width="1.3" fill="none"/><ellipse cx="${x}" cy="${y}" rx="19" ry="23" fill="${c}"/><path d="M${x - 4} ${y + 23}h8l-4 5z" fill="${c}"/><ellipse cx="${x - 7}" cy="${y - 8}" rx="4" ry="7" fill="#ffffff55"/>`).join('')}
    <g transform="translate(330 150)"><rect x="-46" y="22" width="92" height="30" rx="5" fill="#fff4f8"/><path d="M-46 30q11 8 23 0t23 0 23 0 23 0v-3h-92z" fill="#ff9ec7"/><rect x="-36" y="-2" width="72" height="26" rx="5" fill="#ffd9e8"/><path d="M-36 6q9 7 18 0t18 0 18 0 18 0v-4h-72z" fill="#ffffff"/>
      ${[-24, -8, 8, 24].map((x, i) => `<rect x="${x - 2.5}" y="-20" width="5" height="18" rx="1.5" fill="${['#6fd3ff', '#ffd84d', '#7af0c9', '#ff6fae'][i]}"/><path d="M${x} -31q5 6 0 10q-5-4 0-10z" fill="#ffb02e"/><path d="M${x} -27q2 3 0 5q-2-2 0-5z" fill="#fff6a8"/>`).join('')}
      ${[-30, -12, 6, 24, 38].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 40 : 36}" r="2.2" fill="${['#ff6fae', '#6fd3ff', '#ffd84d'][i % 3]}"/>`).join('')}<ellipse cx="0" cy="55" rx="54" ry="5" fill="#00000026"/></g>
    ${confetti(8, ['#ffd84d', '#6fd3ff', '#ff6fae', '#fff'], r).replace(/y="(\d+)"/g, (m, y) => `y="${Math.min(+y, 110)}"`)}`,
  thanks: r => {
    const flower = (x, y, c, k) => `<g transform="translate(${x} ${y})">${[...Array(k)].map((_, i) => `<ellipse rx="7" ry="13" transform="rotate(${(360 / k) * i}) translate(0 -11)" fill="${c}"/>`).join('')}<circle r="7" fill="#f4b400"/><circle r="3" fill="#c07a00"/></g>`;
    return `<g transform="translate(0 -18)"><path d="M330 214L318 128M330 214L350 120M330 214L292 140M330 214L372 146" stroke="#4f7d3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M318 168q-24-6-30-24q22 2 30 24zM344 172q24-10 34-28q-24 4-34 28z" fill="#6c9a4a"/>
      ${flower(318, 118, '#ffffff', 8)}${flower(352, 108, '#f28fa8', 6)}${flower(290, 138, '#f7c35f', 7)}${flower(374, 140, '#ffffff', 8)}
      <path d="M318 196q12 10 24 0l-4 10q-8 6-16 0z" fill="#c96b3b"/><path d="M330 200l-16 22M330 200l14 22" stroke="#c96b3b" stroke-width="4" stroke-linecap="round"/>
      </g>${star(256, 52, 8, '#c96b3b', .55)}${star(392, 70, 6, '#c96b3b', .5)}${star(262, 176, 5, '#c96b3b', .45)}`;
  },
  congrats: r => `${star(310, 64, 26, '#ffd84d')}${star(364, 120, 16, '#fff', .9)}${star(262, 150, 12, '#ffd84d', .8)}${confetti(26, ['#ffd84d', '#ffffff', '#7af0c9', '#ff8fd1'], r)}`,
  love: r => {
    return `<g transform="translate(330 150)"><rect x="-56" y="-38" width="112" height="76" rx="6" fill="#fff1f4"/><path d="M-50-30H50V10H-50Z" fill="#ffffff"/><path d="M-40-22H30M-40-12H40M-40-2H20" stroke="#f4a3b7" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-56-38L0 6L56-38V38H-56Z" fill="#ffd6df"/><path d="M-56 38L-6 0M56 38L6 0" stroke="#f4a3b7" stroke-width="1.5"/>${heart(0, -6, 1.3, '#e11d48')}</g>
      ${[...Array(7)].map(() => heart((240 + r() * 150).toFixed(0), (10 + r() * 90).toFixed(0), (.6 + r() * 1.1).toFixed(2), r() > .4 ? '#ff8fb1' : '#fff', (.4 + r() * .5).toFixed(2))).join('')}`;
  },
  present: r => {
    const box = (x, y, w, h, body, shade, rib) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${body}"/><rect x="${x + w * .55}" y="${y}" width="${w * .45}" height="${h}" rx="4" fill="${shade}" fill-opacity=".5"/>
      <rect x="${x - 5}" y="${y - 16}" width="${w + 10}" height="20" rx="4" fill="${body}"/><rect x="${x - 5}" y="${y - 2}" width="${w + 10}" height="4" fill="#00000022"/>
      <rect x="${x + w / 2 - 6}" y="${y - 16}" width="12" height="${h + 16}" fill="${rib}"/><rect x="${x}" y="${y + h / 2 - 5}" width="${w}" height="10" fill="${rib}" fill-opacity=".9"/>`;
    const bow = (x, y, s, c, d) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C-10-22-38-26-34-6C-31 6-12 4 0 0Z" fill="${c}"/><path d="M0 0C10-22 38-26 34-6C31 6 12 4 0 0Z" fill="${c}"/>
      <path d="M-4 0C-8 6-14 16-20 22L-12 22L-4 6ZM4 0C8 6 14 16 20 22L12 22L4 6Z" fill="${d}"/><ellipse rx="7" ry="6" fill="${d}"/><path d="M-26-10C-20-16-12-14-6-6" stroke="#ffffff66" stroke-width="2" fill="none"/></g>`;
    return `<g transform="translate(-14 0)">${box(258, 150, 54, 46, '#3a86ff', '#1d4ed8', '#ffd84d')}${bow(285, 134, .55, '#ffd84d', '#e0b020')}
      ${box(304, 106, 84, 92, '#ff4d6d', '#c9184a', '#fff1f2')}${bow(346, 90, 1, '#fff1f2', '#ffd6dc')}
      <path d="M380 150l14 4-6 14-14-4z" fill="#fff6d8"/><circle cx="386" cy="156" r="1.6" fill="#c9184a"/><path d="M384 151q-6-10-16-6" stroke="#fff6d8" stroke-width="1.2" fill="none"/>
      </g>${star(262, 66, 9, '#ffd84d')}${star(388, 40, 7, '#ffffff', .9)}${star(296, 34, 5, '#ffd84d', .8)}${star(240, 112, 5, '#ffffff', .7)}
      ${[...Array(12)].map(() => `<circle cx="${(230 + r() * 170).toFixed(0)}" cy="${(r() * 210).toFixed(0)}" r="1.4" fill="#fff" fill-opacity=".6"/>`).join('')}`;
  },
  halloween: r => `<circle cx="340" cy="70" r="40" fill="#ffd27a" fill-opacity=".9"/><circle cx="356" cy="60" r="36" fill="#1c0f28" fill-opacity=".55"/>
    ${[[268, 48], [300, 112], [230, 90]].map(([x, y]) => `<path transform="translate(${x} ${y})" fill="#000" fill-opacity=".75" d="M0 0q-8-8-18-4q6 2 6 8q-6-2-10 2q8 0 12 6q4-6 10-6q6 0 10 6q4-6 12-6q-4-4-10-2q0-6 6-8q-10-4-18 4z"/>`).join('')}
    <g transform="translate(250 170) scale(.85)"><ellipse rx="30" ry="24" fill="#ff7a1a"/><ellipse rx="12" ry="24" fill="#ff8f3a"/><path d="M-2-24q2-10 8-12" stroke="#3b6b2a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-14-4l6-6 6 6zM2-4l6-6 6 6zM-14 8q14 10 28 0q-6 2-8-2q-4 4-6 0q-4 4-6 0q-2 4-8 2z" fill="#3a1600"/></g>`,
  graduation: r => `<g transform="translate(302 72) rotate(-8)"><path d="M0-26L48 0L0 26L-48 0Z" fill="#111827"/><path d="M0-26L48 0L0 4Z" fill="#1f2937"/><path d="M-28 10v20q28 14 56 0v-20L0 26Z" fill="#1f2937"/><path d="M36 4v32" stroke="#f4c542" stroke-width="3"/><path d="M32 36h8l-2 12h-4z" fill="#f4c542"/><circle r="4" fill="#f4c542"/></g>
    <g transform="translate(344 176) rotate(-14)"><rect x="-44" y="-12" width="88" height="24" rx="12" fill="#f8f1dc"/><ellipse cx="-44" cy="0" rx="6" ry="12" fill="#e9dcb5"/><ellipse cx="44" cy="0" rx="6" ry="12" fill="#efe4c4"/><rect x="-6" y="-12" width="12" height="24" fill="#b91c1c"/><path d="M0 12l-8 16 8-5 8 5z" fill="#b91c1c"/></g>
    ${star(250, 150, 8, '#f4c542', .8)}${star(388, 104, 11, '#f4c542')}${star(236, 64, 6, '#fff', .7)}${confetti(10, ['#f4c542', '#ffffff'], r)}`,
  arcade: r => {
    const hex = (x, y, c, o) => `<path transform="translate(${x} ${y})" d="M0-14L12-7V7L0 14L-12 7V-7Z" fill="${c}" fill-opacity="${o}" stroke="#3ee07f" stroke-opacity=".18"/>`;
    const tiles = []; for (let row = 0; row < 7; row++) for (let col = 0; col < 8; col++) { const x = 216 + col * 24 + (row % 2) * 12, y = 18 + row * 21; tiles.push(hex(x, y, r() > .78 ? '#155e3a' : '#0a2416', (.3 + r() * .35).toFixed(2))); }
    const tower = (x, h) => `<rect x="${x - 7}" y="${-h}" width="14" height="${h}" fill="#334155"/><rect x="${x - 7}" y="${-h}" width="14" height="4" fill="#475569"/>${[-6, -1, 4].map(d => `<rect x="${x + d - 1}" y="${-h - 5}" width="4" height="5" fill="#334155"/>`).join('')}<rect x="${x - 2}" y="${-h + 8}" width="4" height="6" rx="1" fill="#fde68a"/>`;
    return `${tiles.join('')}
      <g transform="translate(318 186)"><ellipse cx="0" cy="4" rx="78" ry="13" fill="#000" fill-opacity=".45"/>
        <path d="M-58 2L-52-22H52L58 2Z" fill="#1e293b"/><rect x="-52" y="-30" width="104" height="10" fill="#475569"/>${[-46, -30, -14, 2, 18, 34].map(d => `<rect x="${d}" y="-36" width="8" height="6" fill="#475569"/>`).join('')}
        ${tower(-50, 52)}${tower(50, 52)}<rect x="-22" y="-62" width="44" height="34" fill="#3b4a60"/><path d="M-26-62H26L0-80Z" fill="#1f7a4a"/><rect x="-7" y="-44" width="14" height="16" rx="7" fill="#0b1410"/>
        <path d="M0-80V-96" stroke="#cbd5e1" stroke-width="2"/><path d="M0-96L16-91L0-86Z" fill="#3ee07f"/>
        <path d="M-80 2A80 92 0 0 1 80 2" fill="#22d3ee" fill-opacity=".12" stroke="#67e8f9" stroke-width="2.5"/>
        <g stroke="#67e8f9" stroke-opacity=".28" fill="none">${[-60, -30, 0, 30, 60].map(x => `<path d="M${x} 2Q${x * .9} -60 ${x * .3} -88"/>`).join('')}<path d="M-74-30Q0-50 74-30M-56-62Q0-78 56-62"/></g></g>
      ${goldCoin(240, 196, 13)}${goldCoin(258, 204, 13)}${goldCoin(372, 46, 15)}${goldCoin(352, 70, 11)}${goldCoin(236, 60, 9)}`;
  },
  neon: r => {
    const traces = [...Array(9)].map((_, i) => { const y = 24 + i * 24, x = 210 + r() * 60; return `<path d="M${x.toFixed(0)} ${y}H${(x + 40 + r() * 40).toFixed(0)}l14 14H400" stroke="#22d3ee" stroke-opacity="${(.25 + r() * .45).toFixed(2)}" stroke-width="1.6" fill="none"/><circle cx="${x.toFixed(0)}" cy="${y}" r="3" fill="#67e8f9"/>`; }).join('');
    return `<circle cx="340" cy="110" r="90" fill="#22d3ee" fill-opacity=".08"/>${traces}${noidMark(338, 112, 46, .95)}<circle cx="338" cy="112" r="54" fill="none" stroke="#67e8f9" stroke-opacity=".5" stroke-width="2" stroke-dasharray="3 6"/>`;
  },
  noidblack: () => `<circle cx="296" cy="118" r="120" fill="#3ee07f" fill-opacity=".06"/>${noidMark(296, 118, 98, .95)}`,
  noidglow: () => `<circle cx="200" cy="126" r="150" fill="#3ee07f" fill-opacity=".07"/>${noidMark(200, 126, 118, .22)}<circle cx="200" cy="126" r="124" fill="none" stroke="#3ee07f" stroke-opacity=".35" stroke-width="3"/>`,

};
let markN = 0;
const noidMark = (x, y, r, o = 1) => { const id = 'nm' + (++markN); return `<g transform="translate(${x} ${y}) scale(${r / 100})" opacity="${o}"><defs><linearGradient id="${id}" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#3ff08a"/><stop offset="1" stop-color="#22d36b"/></linearGradient></defs><circle r="100" fill="url(#${id})"/><circle r="77" fill="#08110e"/><path d="M-24-29L7.3-47.5V50.3" stroke="#33ea79" stroke-width="24.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`; };
const goldCoin = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 100})"><circle r="100" fill="#b7791f"/><circle r="92" fill="#f6c343"/><circle r="74" fill="#e0a526"/><path d="M-24-29L7.3-47.5V50.3" stroke="#fff3c4" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" fill="none"/><ellipse cx="-40" cy="-58" rx="22" ry="10" fill="#fff" fill-opacity=".35" transform="rotate(-30)"/></g>`;
export function themeArt(key, seed = 7) {
  const f = ART[key]; if (!f) return '';
  return `<svg class="gc-art" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${f(rnd(seed))}</svg>`;
}
export const ribbon = key => (THEMES[key]?.ribbon ? `<div class="gc-ribbon">${esc(THEMES[key].ribbon)}</div>` : '');

export function themePicker(selected = 'shield', label = 'Card design') {
  const groups = ['Occasions', 'Plain', 'Game'];
  return `<div class="gc-themes"><label class="gc-tselect-row"><span class="input-label">DESIGN</span>
      <select class="gc-tselect" aria-label="${esc(label)}">${groups.map(g => `<optgroup label="${esc(g)}">${Object.entries(THEMES).filter(([, t]) => t.group === g).map(([k, t]) => `<option value="${k}"${k === selected ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="gc-tpreview" data-preview aria-live="polite"></div>
    <div class="gc-tlabel">OR TAP A SAMPLE</div>
    <div class="gc-designs" role="radiogroup" aria-label="${esc(label)}">${groups.flatMap(g => Object.entries(THEMES).filter(([, t]) => t.group === g)).map(([k, t]) => `<button type="button" role="radio" class="gc-design gc-${k}${k === selected ? ' on' : ''}" data-d="${k}" aria-checked="${k === selected}" title="${esc(t.name)}">${themeArt(k, 3)}<span>${esc(t.name)}</span></button>`).join('')}</div></div>`;
}
export function bindPicker(root, onPick) {
  const sel = root.querySelector('.gc-tselect'), btns = [...root.querySelectorAll('.gc-themes [data-d]')];
  const pick = k => { if (!THEMES[k]) return; if (sel) sel.value = k; btns.forEach(x => { const on = x.dataset.d === k; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); onPick(k); };
  btns.forEach(b => b.onclick = () => pick(b.dataset.d));
  if (sel) sel.onchange = () => pick(sel.value);
  return pick;
}

export const USD_AMOUNTS = Object.freeze([5, 10, 15, 25, 50, 75, 100, 150, 200, 250]);
export const isEmail = s => /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,24}$/i.test(String(s || '').trim());
export const cleanPhone = s => { const t = String(s || '').replace(/[^\d+]/g, ''); return /^\+?\d{7,15}$/.test(t) ? t : ''; };
export function openEmail(to, subject, body) {
  location.href = `mailto:${isEmail(to) ? encodeURIComponent(String(to).trim()) : ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export function openText(phone, body) { location.href = `sms:${cleanPhone(phone)}?&body=${encodeURIComponent(body)}`; }
export async function shareSheet(title, text) {
  if (!navigator.share) return false;
  try { await navigator.share({ title, text }); return true; } catch (x) { if (x?.name === 'AbortError') return true; return false; }
}
const WORDS = 'apple arrow autumn badge baker bamboo banjo basil beach beacon berry bison blossom bonfire breeze brick bridge brook bubble buffalo butter cabin cactus camel candle canyon canoe carrot castle cedar cello cherry chess circle citrus clover cobalt comet copper coral cotton cowboy crane crayon cricket crystal cupcake daisy dawn delta desert diamond dolphin dragon drum eagle echo ember emerald falcon feather fern fiddle flame flint forest fossil fox galaxy garden garnet gecko ginger glacier globe goose granite grape gravel guitar hammer harbor harvest hazel helmet heron hickory honey horizon hornet iceberg igloo indigo iris island ivory jacket jaguar jasmine jelly jewel jungle kayak kettle kitten koala lagoon lantern laser lemon lilac lily lime llama lobster lotus magnet mango maple marble meadow melon meteor mint mitten moose mosaic motor muffin nectar nickel noodle nutmeg oasis ocean olive onyx orbit orchid otter owl paddle panda papaya parrot peach pearl pebble pecan pepper piano pickle pilot pine planet plum pony poppy prairie prism pumpkin puzzle quartz quill rabbit radar raven reef ribbon river robin rocket rose ruby saddle saffron sailor salmon sapphire satin scarf shadow shell sierra silver sketch sky sled snow socket sonar spark sparrow spice spruce squash star stone storm sugar summit sun swan tango thunder tiger timber toffee topaz tractor trail tulip tundra turtle velvet violet volcano waffle walnut walrus wave willow window winter wizard wolf yarn zebra zephyr zinc acorn anchor banner basket beetle blanket bluebird bobcat'.split(' ');
export function giftWord() {
  const n = crypto.getRandomValues(new Uint32Array(5));
  return [0, 1, 2, 3].map(i => WORDS[n[i] % WORDS.length]).join('-') + '-' + String(10 + (n[4] % 90));
}
