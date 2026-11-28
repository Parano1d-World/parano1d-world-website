import { apiGet } from './api.js?v=20261122b-v252-cd9f3263c-4c2e42335e';
import { openGroupEnvelope } from './courier.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const WINDOW = 200;
export const RULES = [
  ['No threats, harassment or hate', 'Abusive messages can be reported and their senders blocked.'],
  ['No scams or impersonation', 'Never ask for or share master keys, passwords or private information.'],
  ['No sexual or violent content', 'Messages with known abusive phrases are hidden until you choose to view them.'],
  ['Report concerns', 'Reports go to support@koajent.com. They are reviewed, and accounts that break these rules are acted on.'],
];

export const normalized = text => String(text).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
const PHRASES = ['kill yourself', 'i will kill you', 'i am going to kill you', 'you should kill yourself', 'i will rape you', 'send nudes', 'suck my dick'];
export function contentReason(text) {
  const padded = ' ' + normalized(text) + ' ';
  return PHRASES.some(p => padded.includes(' ' + p + ' ')) ? 'Potentially abusive or sexually explicit public text' : null;
}
export function createScreening() {
  const recent = new Map();
  return (sender, name, text, dateMs, screenSpam = true) => {
    const r = contentReason(name) || contentReason(text); if (r) return r;
    if (!screenSpam) return null;
    const key = normalized(text);
    const win = (recent.get(sender) || []).filter(x => Math.abs(dateMs - x.d) < 60_000);
    const dup = win.some(x => x.t === key), flood = win.length >= 5;
    win.push({ t: key, d: dateMs }); recent.set(sender, win.slice(-6));
    return dup ? 'Repeated public message' : flood ? 'High-frequency public posting' : null;
  };
}

const AVATAR = 'Parano1d avatar v1: ';
export function displayText(text) {
  if (!text.startsWith(AVATAR)) return text;
  try { const a = JSON.parse(text.slice(AVATAR.length)); return a?.kind === 'nft' ? `Shared an NFT avatar · #${Number(a.serial) || '?'}. This image is not proof of current ownership.` : 'Shared a selected avatar.'; }
  catch { return text; }
}

const BLOCK_KEY = 'parano1d_world_public_blocked_v1';
export const blocked = () => { try { const v = JSON.parse(localStorage.getItem(BLOCK_KEY) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => /^[0-9a-f]{64}$/.test(x)).slice(0, 2048) : []); } catch { return new Set(); } };
export function blockedStrict() { const raw = localStorage.getItem(BLOCK_KEY); if (raw === null) return new Set(); const v = JSON.parse(raw); if (!Array.isArray(v)) throw new Error('Block list unreadable'); return new Set(v.filter(x => /^[0-9a-f]{64}$/.test(x))); }
export function setBlocked(id, on) { const s = blocked(); on ? s.add(id) : s.delete(id); try { localStorage.setItem(BLOCK_KEY, JSON.stringify([...s].sort())); } catch {} }
const RULES_KEY = 'parano1d_world_chat_rules_v1';
export const rulesAccepted = () => { try { return localStorage.getItem(RULES_KEY) === '1'; } catch { return false; } };
export const acceptRules = () => { try { localStorage.setItem(RULES_KEY, '1'); } catch {} };

export const REPORT_TO = 'support@koajent.com';
export const REPORT_REASONS = ['Harassment or threats', 'Scam or impersonation', 'Hateful or sexual content', 'Spam', 'Other'];
export function reportMail(post, target, reason) {
  const subject = 'Parano1d public chat — report ' + target;
  const body = ['Public chat report', 'Room: #parano1d', 'Target: ' + target, 'Reason: ' + reason, 'Message ID: ' + post.id, 'Sender identity: ' + post.sender.id,
    'Display name (unverified): ' + post.sender.name, 'Message timestamp: ' + new Date(post.createdMs).toISOString(), '',
    'Selected message shared by the reporter (user-provided evidence; independently verify):', '--- BEGIN MESSAGE ---', post.text ?? 'Payment update ' + (post.update?.txid || ''), '--- END MESSAGE ---', '',
    'Please review this report. It is not proof of misconduct.'].join('\n');
  return { subject, body, href: `mailto:${REPORT_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

export async function loadRoom({ get = apiGet, now = () => Date.now(), isBlocked = id => blocked().has(id) } = {}) {
  const tip = await get('/api/chat/tip').then(r => r.cursor);
  if (!Number.isSafeInteger(tip) || tip < 0) throw new Error('Community room is unavailable.');
  const after = tip > WINDOW ? tip - WINDOW : 0;
  let cursor = after; const entries = [];
  for (let i = 0; i < 8 && cursor < tip; i++) {
    const page = await get('/api/chat/room?after=' + cursor);
    const batch = page.messages, next = page.cursor;
    if (!Array.isArray(batch) || batch.length > 30 || !Number.isSafeInteger(next)) throw new Error('Invalid community page.');
    if (next < cursor) throw new Error('Community cursor moved backwards.');
    if (!batch.length) break;
    let prev = cursor;
    for (const e of batch) {
      if (!Number.isSafeInteger(e?.cursor) || e.cursor <= prev || e.cursor > next) throw new Error('Invalid community message ordering.');
      prev = e.cursor; entries.push(e);
    }
    if (next !== prev) throw new Error('Community cursor skipped unseen messages.');
    cursor = next;
    if (i === 7 && cursor < tip) throw new Error('The recent room window could not be fully refreshed. Retry shortly.');
  }
  const screen = createScreening(); const posts = []; let rejected = 0, hiddenBlocked = 0;
  for (const e of entries) {
    let p; try { p = await openGroupEnvelope(e.envelope, now()); } catch { rejected++; continue; }
    if (isBlocked(p.sender.id)) { hiddenBlocked++; continue; }
    if (p.text === null && !p.update) continue;
    const text = p.text ?? 'Payment update';
    p.safetyReason = screen(p.sender.id, p.sender.name, text, p.createdMs, !p.update);
    posts.push(p);
  }
  return { posts: posts.reverse(), rejected, tip, hiddenBlocked };
}
