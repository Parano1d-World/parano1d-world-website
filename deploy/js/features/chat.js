import * as Sealed from '../core/sealed.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { attachComposer, closeKeyboard } from '../core/chat-keyboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { apiGet } from '../core/api.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { el, esc } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { modal, closeModal, gatedButton } from '../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { utf8Bytes, CHAT_MAX_BYTES, looksLikeSecret } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { ed25519Supported } from '../core/courier.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { createModeration, reasonLabel } from '../core/moderation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { readContacts, addContact } from './contacts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { privateChat } from './private-chat-ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as Vault from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { myContact, sealGroupText } from '../core/private-chat.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { contentReason } from '../core/public-room.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { peerAvatarHTML, parse as parseAvatar, accept as acceptAvatar, setPublicFilter, selected as selectedAvatar, message as avatarMessage } from '../core/avatar.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { chatTextHTML, parseChatText } from '../core/chat-text.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { loadRoom, displayText, blocked, setBlocked, rulesAccepted, acceptRules, RULES, reportMail, REPORT_REASONS, REPORT_TO } from '../core/public-room.js?v=20261122b-v252-cacc9602f-0338806c3f';

export const composeReply = (quote, body) => (quote ? '↪ ' + quote + '\n\n' : '') + body;
const moderation = createModeration();
setPublicFilter((messageId, identity) => Boolean(moderation.restriction(messageId, identity)));
let room = null;
const time = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const when = ms => { const d = new Date(ms), t = new Date(); return d.toDateString() === t.toDateString() ? time(ms) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + time(ms); };
const short = id => id.slice(0, 12) + '…';

const LANG_KEY = 'p1w_chat_lang', AUTO_KEY = 'p1w_chat_translate';
export const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['pt', 'Português'], ['it', 'Italiano'], ['nl', 'Nederlands'], ['ru', 'Русский'], ['uk', 'Українська'], ['tr', 'Türkçe'], ['pl', 'Polski'], ['ar', 'العربية'], ['hi', 'हिन्दी'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어'], ['vi', 'Tiếng Việt'], ['id', 'Bahasa Indonesia']];
const getLang = () => { try { const v = localStorage.getItem(LANG_KEY); if (LANGS.some(l => l[0] === v)) return v; } catch {} const n = (navigator.language || 'en').slice(0, 2); return LANGS.some(l => l[0] === n) ? n : 'en'; };
const autoOn = () => { try { return localStorage.getItem(AUTO_KEY) !== 'off'; } catch { return true; } };
export const translatorAvailable = () => typeof self !== 'undefined' && 'Translator' in self && 'LanguageDetector' in self;
const tcache = new Map(); let detector = null; const translators = new Map();
async function translate(text, target) {
  const k = target + '|' + text; if (tcache.has(k)) return tcache.get(k);
  let out = null;
  if (!translatorAvailable()) { tcache.set(k, null); return null; }
  try {
    detector ||= await self.LanguageDetector.create();
    const [best] = await detector.detect(text); const src = best?.detectedLanguage;
    if (src && best.confidence >= 0.6 && src.slice(0, 2) !== target && src !== 'und') {
      const tk = src + '>' + target; let tr = translators.get(tk);
      if (!tr) { const a = await self.Translator.availability({ sourceLanguage: src, targetLanguage: target }); if (a === 'unavailable') { tcache.set(k, null); return null; } tr = await self.Translator.create({ sourceLanguage: src, targetLanguage: target }); translators.set(tk, tr); }
      out = { text: await tr.translate(text), from: src };
    }
  } catch { out = null; }
  tcache.set(k, out); return out;
}

export default {
  title: 'Chat',
  render: () => `<section class="mx" id="mx">
   <aside class="mx-rail" aria-label="Chats">
    <div class="mx-rail-top"><h1 class="mx-title">Chat</h1><span class="mx-kicker">SIGNED · END-TO-END ENCRYPTED</span></div>
    <div class="mx-sec">ROOMS</div>
    <div class="mx-tabs" role="tablist" aria-label="Conversation type">
     <button role="tab" class="mx-room active" id="chat-public-tab" aria-selected="true" aria-controls="room-pane"><span class="mx-hash" aria-hidden="true">#</span><span class="mx-rt"><b>#parano1d</b><small id="mx-room-last">Public room · every post signed</small></span><span class="mx-badge" id="mx-room-new" hidden></span></button>
     <div class="mx-sec">PRIVATE</div>
     <button role="tab" class="mx-room" id="chat-private-tab" aria-selected="false" aria-controls="private-pane"><span class="mx-hash mx-lock" aria-hidden="true">${svgIcon('Lock')}</span><span class="mx-rt"><b>Private messages</b><small id="mx-priv-sub">End-to-end encrypted</small></span></button>
    </div>
    <div class="mx-plist" id="private-rail"></div>
   </aside>
   <main class="mx-main">
    <section class="mx-pane" id="room-pane" aria-label="#parano1d">
     <header class="mx-head"><button type="button" class="mx-back" data-mx-back aria-label="Back to chats">‹</button><span class="mx-hash mx-big" aria-hidden="true">#</span>
      <div class="mx-who"><b>#parano1d</b><small>PUBLIC · EVERY POST SIGNED</small></div>
      <div class="mx-tools"><span class="small-chip" id="room-chip">Not loaded</span><button class="btn subtle mini" id="room-refresh">Load the room</button><button class="btn subtle mini" id="chat-tr-toggle" aria-expanded="false" aria-controls="mx-tr">Translate</button><button class="btn subtle mini" id="chat-settings">Rules</button></div></header>
     <div class="mx-tr" id="mx-tr" hidden><label class="chat-lang"><span>Translate to</span><select id="chat-lang">${LANGS.map(([k, l]) => `<option value="${k}"${k === getLang() ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <button type="button" class="btn subtle mini chat-auto" id="chat-auto" aria-pressed="${autoOn()}">Auto-translate: ${autoOn() ? 'On' : 'Off'}</button><span class="muted small">On this device only. Posts are never sent to an outside translator.</span></div>
     <p class="muted room-note" id="room-status">Signed public posts from the Parano1d chat relay. Each one is checked here before it is shown.</p>
     <p class="muted room-note" id="chat-tr-note" hidden></p>
     <div class="room-feed mx-feed" id="room-feed" aria-live="polite"></div>
     <div class="mx-compose chat-post"><label class="visually-hidden" for="chat-draft">Your post</label><textarea id="chat-draft" rows="1" maxlength="4096" placeholder="Post to #parano1d…"></textarea>
      <button class="btn primary" id="chat-post">Post</button>
      <div class="mx-compose-bar"><span class="mx-hint">PUBLIC · SIGNED WITH YOUR WALLET · NEVER PASTE A KEY</span><span class="byte-meter"><span id="chat-bytes">0</span> / ${CHAT_MAX_BYTES}</span><button class="btn link" id="chat-share-avatar">Share my avatar</button><button class="btn link" id="chat-clear-draft">Clear</button></div>
      <p class="muted small" role="status" aria-live="polite" id="chat-draft-status"></p></div>
    </section>
    <section class="mx-pane" id="private-pane" hidden aria-label="Private messages"></section>
   </main>
  </section>
  <p class="chat-safety">Never paste a wallet master key, seed or chat recovery secret into this site.</p>`,
  attach(ctx) {
    const draft = el('chat-draft'), status = el('chat-draft-status');
    attachComposer(draft, draft.closest('.chat-post'));
    const meter = () => { const n = utf8Bytes(draft.value.trim()); el('chat-bytes').textContent = n; el('chat-bytes').parentElement.classList.toggle('over', n > CHAT_MAX_BYTES); };
    const mx = el('mx');
    const choose = (priv, { load: reload = true } = {}) => {
      for (const [b, on] of [[el('chat-public-tab'), !priv], [el('chat-private-tab'), priv]]) { b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); }
      el('room-pane').hidden = priv; el('private-pane').hidden = !priv; mx.classList.add('mx-open'); mx.dataset.view = priv ? 'private' : 'room';
      if (priv && reload) privateChat(el('private-pane'), ctx);
      if (!priv) scrollFeed();
    };
    el('chat-public-tab').onclick = () => choose(false); el('chat-private-tab').onclick = () => choose(true);
    mx.addEventListener('mx-private', () => choose(true, { load: false }));
    mx.addEventListener('click', e => { if (e.target.closest('[data-mx-back]')) { mx.classList.remove('mx-open'); } });
    el('chat-tr-toggle').onclick = () => { const p = el('mx-tr'), open = p.hidden; p.hidden = !open; el('chat-tr-toggle').setAttribute('aria-expanded', String(open)); };
    const scrollFeed = () => { const f = el('room-feed'); if (f) f.scrollTop = f.scrollHeight; };
    privateChat(el('private-pane'), ctx);
    el('chat-settings').onclick = () => { modal(`<div class="eyebrow">#PARANO1D / HOW IT WORKS</div><h2>The public room</h2><p class="muted">Anyone can read it and it is not encrypted. Every post is signed by its author's chat identity; this page checks each signature, its message ID and its time before showing it. Posts that fail are dropped and counted.</p><p class="muted">Like the app, posts with known abusive phrases, repeats and floods are hidden; you can block an author (this browser only) and report posts to ${REPORT_TO}. The owner's signed moderation list hides reported posts and authors for everyone.</p><p class="muted" id="mod-status-line">${esc(moderation.state.status)}</p><p class="muted">Display names are chosen by their authors and are not verified. A payment update in the room is a claim, not proof: check the transaction in Explorer.</p>${blocked().size ? `<div class="modal-actions"><button class="btn subtle" id="room-unblock">Unblock ${blocked().size} author${blocked().size === 1 ? '' : 's'}</button></div>` : ''}`, { label: 'Public room' });
      const ub = el('room-unblock'); if (ub) ub.onclick = () => { for (const id of blocked()) setBlocked(id, false); closeModal(); draw(); load(); };  };
    const quoteFrom = post => {
      const quote = post.sender.name + ':\n' + displayText(post.text);
      modal(`<div class="eyebrow">#PARANO1D · REPLY</div><h2>Reply to ${esc(post.sender.name)}</h2>
        <div class="chat-reply-preview" id="chat-reply-preview"><div><strong>↳ Replying to</strong><span><button id="chat-toggle-full" aria-expanded="false">Full</button></span></div><p id="chat-reply-text"></p></div>
        <label class="visually-hidden" for="chat-reply-draft">Your reply</label><textarea id="chat-reply-draft" rows="4" maxlength="4096" placeholder="Write a reply…"></textarea>
        <div class="byte-meter"><span id="chat-reply-bytes">0</span> / ${CHAT_MAX_BYTES} bytes (with quote)</div>
        <div class="modal-actions"><button class="btn primary" id="chat-reply-copy">Copy reply</button><button class="btn subtle" id="chat-reply-cancel">Cancel</button></div>
        <p class="muted" role="status" id="chat-reply-status">Copy your reply and post it from the Parano1d app. Nothing is sent by this website.</p>`, { label: 'Reply to post' });
      const txt = el('chat-reply-text'), rd = el('chat-reply-draft'), rs = el('chat-reply-status');
      txt.textContent = quote;
      const rm = () => { const n = utf8Bytes(composeReply(quote, rd.value.trim())); el('chat-reply-bytes').textContent = n; el('chat-reply-bytes').parentElement.classList.toggle('over', n > CHAT_MAX_BYTES); };
      rd.oninput = rm; rm(); rd.focus();
      el('chat-reply-cancel').onclick = () => closeModal();
      el('chat-reply-copy').onclick = async () => { const v = rd.value.trim(); if (!v) { rs.textContent = 'Write a reply first.'; return; } if (looksLikeSecret(v)) { rd.value = ''; rs.textContent = 'That looks like a secret and was cleared.'; return; }
        const c = composeReply(quote, v), n = utf8Bytes(c); if (n > CHAT_MAX_BYTES) { rs.textContent = `Too long for in-app chat: ${n} bytes (limit ${CHAT_MAX_BYTES}). Shorten it.`; return; }
        try { await copyText(c); rs.textContent = 'Reply copied. Post it from the Parano1d app.'; } catch { rs.textContent = 'Copy failed; your browser may need clipboard permission.'; } };
    };
    const report = post => {
      modal(`<div class="eyebrow">REPORT</div><h2>Report this post</h2><label class="input-label" for="rp-target">WHAT</label><select id="rp-target"><option value="message">This message</option><option value="user">This author</option></select>
        <label class="input-label" for="rp-reason">REASON</label><select id="rp-reason">${REPORT_REASONS.map(r => `<option>${esc(r)}</option>`).join('')}</select>
        <p class="muted">Opens an email to ${REPORT_TO} in your mail app with this post's message ID, author identity and text. You choose whether to send it; your email address identifies you to support. Nothing else is attached.</p>
        <div class="modal-actions"><a class="btn primary" id="rp-send" href="mailto:${REPORT_TO}">Write email</a><button class="btn subtle" id="rp-block">Report and block author</button></div>`, { label: 'Report post' });
      const upd = () => el('rp-send').setAttribute('href', reportMail(post, el('rp-target').value, el('rp-reason').value).href);
      el('rp-target').onchange = upd; el('rp-reason').onchange = upd; upd();
      el('rp-block').onclick = () => { setBlocked(post.sender.id, true); room.posts = room.posts.filter(x => x.sender.id !== post.sender.id); location.href = reportMail(post, el('rp-target').value, el('rp-reason').value).href; closeModal(); draw(); };
    };
    function postHtml(p, i) {
      const r = moderation.restriction(p.id, p.sender.id);
      if (r) return `<article class="room-post hidden-post"><b>Hidden by community moderator</b><span>${esc(reasonLabel(r.reason))} · decision ${esc(r.id)}</span><span>Appeal: ${REPORT_TO}</span></article>`;
      if (p.safetyReason) return `<article class="room-post hidden-post"><b>Public post hidden</b><span>${esc(p.safetyReason)}</span><div class="room-actions"><button class="mini" data-act="report" data-i="${i}">Report</button><button class="mini" data-act="block" data-i="${i}">Block author</button></div></article>`;
      const body = p.update
        ? `<div class="room-update"><b>Payment update · unverified</b><span>Author reports: ${esc(p.update.claimedStage)}</span><code>${esc(p.update.txid)}</code><a class="mini" href="#Explorer/tx/${esc(p.update.txid)}">Check in Explorer</a></div>`
        : chatTextHTML(displayText(p.text), ` class="room-text" data-tr="${i}"`);
      return `<article class="room-post"><header><span class="room-av" aria-hidden="true">${peerAvatarHTML(p.sender.id, p.sender.name, 32, { publicOnly: true })}</span><b class="room-name">${esc(p.sender.name)}</b><time>${esc(when(p.createdMs))}</time></header>${body}
        <footer><span class="room-id" title="Author identity">${esc(short(p.sender.id))}</span><span class="room-actions">${p.update ? '' : `<button class="mini" data-act="reply" data-i="${i}">Reply</button><button class="mini" data-act="copy" data-i="${i}">Copy</button>`}<button class="mini" data-act="report" data-i="${i}">Report</button><button class="mini" data-act="block" data-i="${i}">Block</button></span></footer></article>`;
    }
    function draw() {
      const feed = el('room-feed'); if (!feed || !room) return;
      const bl = blocked(); const shown = room.posts.map((p, i) => [p, i]).filter(([p]) => !bl.has(p.sender.id)).sort((a, b) => a[0].createdMs - b[0].createdMs);
      setHTML(feed, shown.length ? shown.map(([p, i]) => postHtml(p, i)).join('') : '<p class="muted">No recent messages.</p>'); scrollFeed();
      const lastP = shown.at(-1)?.[0]; if (lastP && el('mx-room-last')) el('mx-room-last').textContent = `${lastP.sender.name}: ${displayText(lastP.text || '').slice(0, 60) || 'payment update'}`;
      const notes = [`${room.posts.length} recent post${room.posts.length === 1 ? '' : 's'}, every signature checked`];
      if (room.rejected) notes.push(`${room.rejected} packet${room.rejected === 1 ? '' : 's'} failed the check and ${room.rejected === 1 ? 'was' : 'were'} dropped`);
      if (bl.size) notes.push(`${bl.size} author${bl.size === 1 ? '' : 's'} blocked in this browser`);
      el('room-status').textContent = notes.join(' · ') + '. ' + moderation.state.status;
      el('room-chip').textContent = 'Verified ' + time(room.at);
      translateFeed(feed);
      feed.onclick = async e => {
        const b = e.target.closest('button[data-act]'); if (!b) return; const p = room.posts[Number(b.dataset.i)]; if (!p) return;
        if (b.dataset.act === 'reply') quoteFrom(p);
        if (b.dataset.act === 'copy') copy(displayText(p.text));
        if (b.dataset.act === 'report') report(p);
        if (b.dataset.act === 'block') { setBlocked(p.sender.id, true); room.posts = room.posts.filter(x => x.sender.id !== p.sender.id); draw(); status.textContent = 'Author blocked in this browser. Unblock all in How the room works.'; }
      };
    }
    async function translateFeed(feed) {
      const note = el('chat-tr-note'); if (!note) return;
      if (!autoOn()) { note.hidden = true; return; }
      if (!translatorAvailable()) { note.hidden = false; note.textContent = 'This browser has no built-in translator, so posts show as written. Use your browser’s own Translate page option if you need one. Posts are never sent to an outside translator.'; return; }
      note.hidden = false; note.textContent = 'Translating on this device…'; const target = getLang(); let n = 0;
      for (const node of feed.querySelectorAll('[data-tr]')) {
        const p = room?.posts[Number(node.dataset.tr)]; if (!p || node.dataset.done === target) continue;
        const original = parseChatText(displayText(p.text)).body || displayText(p.text), r = await translate(original, target); if (!node.isConnected) return;
        node.dataset.done = target; if (!r) continue; n++;
        node.textContent = r.text; const t = document.createElement('button'); t.type = 'button'; t.className = 'mini chat-orig'; t.textContent = `Translated from ${r.from.toUpperCase()} · Show original`;
        let orig = false; t.onclick = () => { orig = !orig; node.textContent = orig ? original : r.text; node.append(t); t.textContent = orig ? 'Show translation' : `Translated from ${r.from.toUpperCase()} · Show original`; };
        node.append(t);
      }
      note.textContent = n ? `${n} post${n === 1 ? '' : 's'} translated on this device. Tap “Show original” to see the author's words.` : 'All posts are already in your language.';
    }
    el('chat-lang').onchange = e => { try { localStorage.setItem(LANG_KEY, e.target.value); } catch {} draw(); };
    el('chat-auto').onclick = e => { const on = !autoOn(); try { localStorage.setItem(AUTO_KEY, on ? 'on' : 'off'); } catch {} e.target.setAttribute('aria-pressed', String(on)); e.target.textContent = 'Auto-translate: ' + (on ? 'On' : 'Off'); if (on) draw(); else { const n = el('chat-tr-note'); if (n) n.hidden = true; draw(); } };
    let gen = 0;
    async function load({ retryEmpty = false } = {}) {
      const btn = el('room-refresh'); if (!btn) return; const mine = ++gen;
      if (isParanoid()) { el('room-status').textContent = 'Paranoid mode is on: the public room is on another site (chat.parano1d.org), so it was not loaded. Turn Paranoid mode off with the switch in the top bar to read it.'; el('room-chip').textContent = 'Paranoid'; return; }
      if (!rulesAccepted()) {
        modal(`<div class="eyebrow">#PARANO1D</div><h2>Chat rules</h2><p class="muted">#parano1d is a public room: anyone can read it and it is not encrypted. To keep it safe, you agree to these rules.</p><ul class="rules-list">${RULES.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul><p class="muted">There is no tolerance for objectionable content or abusive users.</p><div class="modal-actions"><button class="btn primary" id="rules-ok">I agree</button></div>`, { label: 'Chat rules' });
        el('rules-ok').onclick = () => { acceptRules(); closeModal(); load(); };
        return;
      }
      if (!(await ed25519Supported())) { el('room-status').textContent = 'This browser cannot check Ed25519 signatures, so no post can be shown. Update your browser (Chrome 137+, Safari 17+, Firefox 129+).'; return; }
      btn.disabled = true; btn.textContent = 'Checking posts…'; el('room-chip').textContent = 'Loading';
      try {
        const [r] = await Promise.all([loadRoom(), moderation.refresh()]);
        if (mine !== gen || !el('room-refresh')) return;
        for (const p of r.posts) { if (typeof p.text !== 'string' || p.safetyReason) continue; const a = parseAvatar(p.text); if (a) acceptAvatar(a, p.sender.id, p.createdMs, p.id, 'public'); }
        room = { ...r, at: Date.now() }; draw();
        if (retryEmpty && !r.posts.length) setTimeout(() => { if (mine === gen && el('room-refresh') && navigator.onLine !== false) load(); }, 2500);
      } catch (e) { if (mine !== gen) return; el('room-status').textContent = (e?.message || 'The room could not be loaded.') + ' Nothing unverified is shown.'; el('room-chip').textContent = 'Not loaded'; }
      finally { if (mine === gen && el('room-refresh')) { btn.disabled = false; btn.textContent = 'Refresh room'; } }
    }
    el('room-refresh').onclick = load;
    const sendPost = async (v, btn, idle, done) => {
      const ws = await Vault.wallets().catch(() => []);
      if (!ws.length) { status.textContent = 'Create or import a wallet on this device to post. Or copy the post and send it from the Parano1d app.'; return; }
      if (!Vault.state().unlocked) { status.textContent = 'Unlock your wallet (Wallet page) to post.'; return; }
      btn.disabled = true; btn.textContent = 'Posting…';
      try {
        const w = ws.find(x => x.role === 'main') || ws[0], idn = await Vault.chatIdentityOf(w.id);
        let name = w.nickname; try { name = Sealed.get('p1w_dm_name_v1') || name; } catch {}
        const text = typeof v === 'function' ? v(w.addresses[0].address) : v;
        const env = await sealGroupText(idn, myContact(idn, name, w.addresses[0].address), text);
        const r = await fetch('/api/chat/send', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(env) });
        const j = await r.json().catch(() => ({})); if (!r.ok || !j.accepted) throw new Error(j.error || 'The relay did not accept the post.');
        done(); load();
      } catch (e) { status.textContent = e.message + ' The post was not confirmed.'; } finally { btn.disabled = false; btn.textContent = idle; }
    };
    el('chat-post').onclick = async () => {
      const v = draft.value.trim(); status.textContent = '';
      if (!v) { status.textContent = 'Write a post first.'; return; }
      if (looksLikeSecret(v)) { draft.value = ''; status.textContent = 'That looks like a secret and was cleared. It was not posted.'; return; }
      if (utf8Bytes(v) > CHAT_MAX_BYTES) { status.textContent = `Posts can be up to ${CHAT_MAX_BYTES} bytes.`; return; }
      if (isParanoid()) { status.textContent = 'Paranoid mode is on: posting would contact chat.parano1d.org. Turn it off to post.'; return; }
      if (!rulesAccepted()) { load(); return; }
      if (contentReason(v)) { status.textContent = 'This post looks abusive or explicit and was not sent. Please rephrase.'; return; }
      await sendPost(v, el('chat-post'), 'Post', () => { draft.value = ''; meter(); status.textContent = 'Posted to #parano1d. Anyone can read it.'; closeKeyboard(); });
    };

    el('chat-share-avatar').onclick = () => {
      status.textContent = '';
      if (isParanoid()) { status.textContent = 'Paranoid mode is on: sharing would contact chat.parano1d.org. Turn it off to share.'; return; }
      if (!rulesAccepted()) { load(); return; }
      modal(`<div class="eyebrow">#PARANO1D</div><h2>Share your avatar publicly?</h2><p class="muted">Your selected avatar is posted to #parano1d, where anyone can read it, and shows next to your posts. It describes artwork only, not who you are.</p><div class="modal-actions"><button class="btn primary" id="av-share-yes">Share publicly</button><button class="btn subtle" id="av-share-no">Cancel</button></div>`, { label: 'Share avatar' });
      el('av-share-no').onclick = () => closeModal();
      el('av-share-yes').onclick = async () => {
        closeModal();
        let ok = true;
        await sendPost(root => { try { return avatarMessage(selectedAvatar(root)); } catch (e) { ok = false; throw e; } }, el('chat-share-avatar'), 'Share my avatar', () => { status.textContent = 'Your avatar was shared in #parano1d.'; });
        if (!ok && !status.textContent) status.textContent = 'Choose an avatar in Settings → Chat → Personalize avatar first.';
      };
    };
    if (room) { draw(); el('room-refresh').textContent = 'Refresh room'; }
    else if (!isParanoid()) load();
    { const again = () => { if (!el('room-refresh')) { off(); return; } if (navigator.onLine === false || document.visibilityState === 'hidden' || isParanoid() || !rulesAccepted()) return; load({ retryEmpty: true }); };
      const vis = () => { if (document.visibilityState === 'visible') again(); }, off = () => { window.removeEventListener('online', again); document.removeEventListener('visibilitychange', vis); };
      window.addEventListener('online', again); document.addEventListener('visibilitychange', vis); }
    el('chat-clear-draft').onclick = () => { draft.value = ''; meter(); status.textContent = 'Draft cleared.'; };
    draft.oninput = meter;
    const copy = async v => { try { await copyText(v); status.textContent = 'Copied. Nothing was transmitted.'; } catch { status.textContent = 'Copy failed; your browser may need clipboard permission.'; } };
  },
};
