import { esc } from './dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const LINK = /^\[([^\]\n]{1,60})\]\(paramo1d:\/\/message\/[0-9a-f]{64}\)\s*$/i;
export function parseChatText(text) {
  if (typeof text !== 'string') return { body: '' };
  const r = /^Reaction: (\S[^\n]{0,7})\s*$/u.exec(text); if (r && [...r[1]].length <= 8) return { reaction: r[1], body: '' };
  if (text.startsWith('↪ ')) { const cut = text.indexOf('\n\n'); if (cut > 0) { const q = text.slice(2, cut), nl = q.indexOf(':\n'); if (nl > 0 && nl <= 60) return { quote: { name: q.slice(0, nl), text: q.slice(nl + 2) }, body: text.slice(cut + 2) }; } return { body: text }; }
  if (text.startsWith('>')) { const lines = text.split('\n'); let i = 0; const q = []; while (i < lines.length && lines[i].startsWith('>')) q.push(lines[i++].replace(/^> ?/, ''));
    const m = LINK.exec(q[0] || ''); if (m) { while (i < lines.length && !lines[i].trim()) i++; return { quote: { name: m[1], text: q.slice(1).join('\n').trim() }, body: lines.slice(i).join('\n') }; } }
  return { body: text };
}
export function chatTextHTML(text, attrs = '') {
  const p = parseChatText(text);
  if (p.reaction) return `<p class="ch-react room-text"><span aria-hidden="true">${esc(p.reaction)}</span><span class="visually-hidden">Reacted ${esc(p.reaction)}</span></p>`;
  const q = p.quote ? `<blockquote class="ch-quote" translate="no"><b>${esc(p.quote.name)}</b>${p.quote.text ? `<span>${esc(p.quote.text.slice(0, 280))}</span>` : ''}</blockquote>` : '';
  return q + `<p${attrs} translate="no">${esc(p.body)}</p>`;
}
