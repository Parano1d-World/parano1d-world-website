export const el = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const panel = (inner, cls = '') => `<section class="panel ${cls}">${inner}</section>`;
export const split = (main, side, label = 'Related') => `<div class="page-split"><div class="split-main">${main}</div><aside class="split-side" aria-label="${label}">${side}</aside></div>`;
export const sideCard = (label, title, body) => `<section class="panel side-card"><div class="card-label">${label}</div>${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
export const checkList = items => `<ul class="side-checks">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
export const heading = (eyebrow, title, intro) => `<div class="page-heading"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${intro ? `<p>${intro}</p>` : ''}</div>`;
export const ext = (href, label, cls = 'mini') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span><span class="visually-hidden"> (opens external site)</span></a>`;
export function on(id, event, fn) { const n = el(id); if (n) n[`on${event}`] = fn; return n; }
