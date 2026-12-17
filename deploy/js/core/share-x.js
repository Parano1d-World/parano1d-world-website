import { esc } from './dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const SITE = 'https://parano1dworld.com';
const clean = s => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
export function xIntent(text, route = '') {
  const url = SITE + '/' + (/^#[A-Za-z]{1,24}(\/[A-Za-z0-9-]{1,80}){0,2}$/.test(route) ? route : '');
  let t = clean(text); const room = 280 - 24 - 1; if (t.length > room) t = t.slice(0, room - 1).trimEnd() + '…';
  return 'https://x.com/intent/post?text=' + encodeURIComponent(t) + '&url=' + encodeURIComponent(url);
}
const X = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>';
export const xShare = (text, route = '', label = 'Share', cls = '') => `<a class="xshare ${cls}" href="${esc(xIntent(text, route))}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" title="Opens X with a post you can edit. Nothing is posted until you press Post.">${X}<span>${esc(label)}</span></a>`;
