import * as Sealed from '../core/sealed.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { chatTextHTML } from '../core/chat-text.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { attachComposer, closeKeyboard } from '../core/chat-keyboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { esc, el } from '../core/dom.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { setHTML } from '../core/html.js?v=20261122b-v252-cacc9602f-0338806c3f';
import * as V from '../core/vault.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { readInvitation } from '../core/courier.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { myContact, makeInvitation, sealText, openDirect, inboxAuth } from '../core/private-chat.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { openDmStore, pullInbox } from '../core/dm-store.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { blocked, blockedStrict, setBlocked, contentReason } from '../core/public-room.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { readContacts, addContact, contactChatIds } from './contacts.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { unlockForm, bindUnlock } from './vault-ui.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { copyText } from '../core/clipboard.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { qrSvg } from './receive.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { chatSetUp, onlineDelivery, completeChatSetup, SETUP_NOTE, SETUP_HINT } from '../core/chat-delivery.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { looksLikeSecret } from '../core/validation.js?v=20261122b-v252-cacc9602f-0338806c3f';
import { rememberRoot, peerAvatarHTML, parse as parseAvatar, accept as acceptAvatar, displayText as avatarText, selected as selectedAvatar, message as avatarMessage } from '../core/avatar.js?v=20261122b-v252-cacc9602f-0338806c3f';

const NAME_KEY = 'p1w_dm_name_v1', REQ = '__requests__';
const rail = () => el('private-rail');
const railNote = html => { const r = rail(); if (r) setHTML(r, html); };
const openPane = () => el('mx')?.dispatchEvent(new CustomEvent('mx-private'));
let state = null, poll = null;

async function api(path, init) { const r = await fetch(path, { ...init, credentials: 'same-origin', cache: 'no-store' }); const j = await r.json().catch(() => ({ ok: false, error: 'Bad response' })); if (!r.ok || j.ok === false) throw new Error(j.error || 'Chat relay unavailable'); return j; }
async function pull(idn, store) {
  return pullInbox(idn, store, {
    contacts: contactChatIds, blocked: blockedStrict,
    fetchPage: async after => { const a = await inboxAuth(idn, after, 30); return api(`/api/chat/inbox?id=${idn.id}&after=${after}&limit=30`, { headers: { 'x-paramo1d-time': a.time, 'x-paramo1d-signature': a.signature } }); },
  });
}
const peerCard = async c => { try { if (c.invitation) { const x = await readInvitation(c.invitation); if (x.id === c.chatId) return { id: x.id, box_key: x.box_key, name: x.name, address: x.address }; } } catch {} return { id: c.chatId, box_key: c.boxKey, name: c.name, address: c.address }; };

const READ = id => 'p1w_dm_read_v1_' + id;
const readMap = id => { try { return JSON.parse(localStorage.getItem(READ(id)) || '{}') || {}; } catch { return {}; } };
const markRead = (id, peer, ms) => { const m = readMap(id); if ((m[peer] || 0) >= ms) return; m[peer] = ms; try { localStorage.setItem(READ(id), JSON.stringify(m)); } catch {} };
let search = '';
const avRoot = () => state?.wallet?.addresses?.[0]?.address || '';
const av = (c, size = 38) => `<div class="ct-avatar av-host" aria-hidden="true">${peerAvatarHTML(c.chatId, c.name, size, { root: avRoot() })}</div>`;

export async function privateChat(box, ctx) {
  clearInterval(poll);
  const ws = await V.wallets().catch(() => []);
  if (!ws.length) { railNote('<p class="mx-railnote">Set up a wallet on this device to chat privately.</p>'); setHTML(box, `<div class="chat-column pc pc-setup"><h2>Messages</h2><div class="pc-panel"><b>Set up your wallet for chat</b><p class="muted">Your chat identity comes from your wallet and never leaves this device. Using the same master key in the Parano1d app gives the same chat identity.</p><button class="btn primary" data-go="Wallet">Create or import a wallet</button></div></div>`); return; }
  if (!V.state().unlocked) { railNote('<p class="mx-railnote">Unlock your wallet to see your private chats.</p>'); setHTML(box, `<div class="chat-column pc pc-setup"><h2>Messages</h2><div class="pc-panel"><b>Unlock to read private chats</b><p class="muted">Messages are encrypted. Unlocking opens them in this browser only.</p>${unlockForm('pc-unlock')}</div></div>`); bindUnlock('pc-unlock', () => privateChat(box, ctx)); return; }
  const w = ws.find(x => x.role === 'main') || ws[0];
  if (!chatSetUp()) { railNote('<p class="mx-railnote">Open Private messages to set up chat.</p>'); return setupPanel(box, ctx, w); }
  const idn = await V.chatIdentityOf(w.id), name = (Sealed.get(NAME_KEY) || w.nickname || 'Parano1d World').slice(0, 64);
  const me = myContact(idn, name, w.addresses[0].address);
  rememberRoot(w.addresses[0].address);
  state = { idn, me, store: await openDmStore(idn.id), peer: state?.peer || null, wallet: w, showOlder: false };
  await render(box, ctx);
  if (!onlineDelivery()) { el('pc-status').textContent = isParanoid() ? 'Paranoid mode: online delivery is off, so messages are not sent or fetched. Turn it on in Settings → Chat.' : 'Online delivery is off on this device, so messages are not sent or fetched. Turn it on in Settings → Chat.'; return; }
  const tick = async () => { if (!document.contains(box) || !V.state().unlocked) return clearInterval(poll); if (document.visibilityState !== 'visible') return;
    try { const r = await pull(state.idn, state.store); if (r.added || r.requests) { await drawList(ctx); await drawThread(ctx); }
      el('pc-status') && (el('pc-status').textContent = (state.store.lastError ? state.store.lastError + ' ' : '') + (r.done ? 'Up to date · ' : 'Catching up · ') + new Date().toLocaleTimeString()); }
    catch (x) { el('pc-status') && (el('pc-status').textContent = 'Could not check for messages: ' + x.message + ' Trying again shortly.'); } };
  tick(); poll = setInterval(tick, 15000);
}

function setupPanel(box, ctx, w) {
  setHTML(box, `<div class="chat-column pc pc-setup"><h2>Messages</h2><div class="pc-panel"><b>Set up chat.</b><p class="muted">${esc(SETUP_HINT)}</p>
    <label class="input-label" for="pc-setup-name">DISPLAY NAME</label><input id="pc-setup-name" maxlength="64" autocomplete="off" value="${esc((Sealed.get(NAME_KEY) || w.nickname || '').slice(0, 64))}"/>
    <p class="error" id="pc-setup-err" role="alert"></p><button class="btn primary" id="pc-enable">Enable my chat identity</button>
    <p class="muted small pc-note">${esc(isParanoid() ? 'Paranoid mode is on: online delivery stays off, so messages are not sent until you turn it on in Settings → Chat.' : SETUP_NOTE)}</p></div></div>`);
  el('pc-enable').onclick = () => { const n = el('pc-setup-name').value.trim(); if (!n) { el('pc-setup-err').textContent = 'Enter a display name.'; return; }
    try { Sealed.set(NAME_KEY, n.slice(0, 64)); } catch {} completeChatSetup(); privateChat(box, ctx); };
}

async function openAll(list) {
  const out = [];
  for (const e of list) { try { out.push(await openDirect(state.idn, e, Math.min(Date.now(), e.data.expires_ms - 1))); } catch {} }
  return out.sort((a, b) => a.createdMs - b.createdMs);
}
async function opened() {
  const bl = blocked(), msgs = (await openAll(state.store.box.envelopes)).filter(m => !bl.has(m.outgoing ? m.to.id : m.from.id));
  for (const m of msgs) { if (m.outgoing || typeof m.text !== 'string') continue; const a = parseAvatar(m.text); if (a) acceptAvatar(a, m.from.id, m.createdMs, m.id, 'private:' + avRoot()); }
  return msgs;
}
async function render(box, ctx) {
  const side = `<div class="pc-railtop"><div class="ga-search"><span aria-hidden="true">⌕</span><label class="visually-hidden" for="pc-search">Search conversations</label><input id="pc-search" placeholder="Search chats" autocomplete="off" spellcheck="false" value="${esc(search)}"/></div>
    <div class="pc-top"><button class="btn subtle mini" id="pc-invite">My invitation</button><button class="btn primary mini" id="pc-add">+ Add contact</button></div></div>
    <p class="fine-label" id="pc-count">CONVERSATIONS</p><ul class="pc-list" id="pc-list"></ul>
    <p class="muted small pc-me">Chatting as <b>${esc(state.me.name)}</b> · id <span class="mono">${esc(state.idn.id.slice(0, 8))}…${esc(state.idn.id.slice(-6))}</span>. The same master key in the Parano1d app gives the same chat identity.</p>`;
  const foot = `<p class="muted small" id="pc-status" role="status">Checking for messages…</p>
   <p class="fine-label">THE RELAY KEEPS UNDELIVERED MESSAGES FOR UP TO 7 DAYS · ONLY ENCRYPTED COPIES ARE KEPT ON THIS DEVICE</p>`;
  if (rail()) {
    setHTML(rail(), side);
    setHTML(box, `<div class="chat-column pc pc-live mx-ppane${state.peer ? ' has-peer' : ''}"><h2 class="visually-hidden">Messages</h2><div class="mx-pgrid"><section class="pc-thread" id="pc-thread" aria-live="polite"></section><aside class="mx-info" id="pc-info" aria-label="Contact details"></aside></div>${foot}</div>`);
  } else {
    setHTML(box, `<div class="chat-column pc pc-live${state.peer ? ' has-peer' : ''}"><div class="pc-titlebar"><h2>Messages</h2></div>
     <div class="pc-split"><aside class="pc-side">${side}</aside><section class="pc-thread" id="pc-thread" aria-live="polite"></section></div>${foot}</div>`);
  }
  el('pc-add').onclick = () => addContact(ctx, () => privateChat(box, ctx));
  el('pc-invite').onclick = () => inviteSheet();
  el('pc-search').oninput = e => { search = e.target.value.trim().slice(0, 64); drawList(ctx); };
  await drawList(ctx); await drawThread(ctx);
}
const when = ms => { const d = new Date(ms), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
async function drawList(ctx) {
  const list = el('pc-list'); if (!list) return;
  const msgs = await opened(), reads = readMap(state.idn.id), q = search.toLowerCase();
  const rows = readContacts().filter(c => c.chatId && c.boxKey).map(c => {
    const mine = msgs.filter(m => m.from.id === c.chatId || m.to.id === c.chatId), last = mine.at(-1);
    const unread = mine.filter(m => !m.outgoing && m.createdMs > (reads[c.chatId] || 0)).length;
    return { c, last, unread };
  }).filter(r => !q || r.c.name.toLowerCase().includes(q) || (r.last?.text || '').toLowerCase().includes(q))
    .sort((a, b) => (b.c.favorite ? 1 : 0) - (a.c.favorite ? 1 : 0) || (b.last?.createdMs || 0) - (a.last?.createdMs || 0));
  const bl = blocked(); rows.forEach(r => { r.blocked = bl.has(r.c.chatId); if (r.blocked) { r.unread = 0; r.last = null; } });
  const totalUnread = rows.reduce((s, r) => s + (r.unread ? 1 : 0), 0);
  const nReq = state.store.requests.length;
  const reqRow = nReq ? `<li><button type="button" class="pc-row pc-req${state.peer === REQ ? ' on' : ''}" data-peer="${REQ}" aria-label="Message requests, ${nReq}"><div class="ct-avatar ct-ic" aria-hidden="true">${svgIcon('Mail')}</div><div class="ct-main"><b>Message requests (${nReq})</b><small>From people who are not your contacts</small></div></button></li>` : '';
  el('pc-count').textContent = `CONVERSATIONS${totalUnread ? ` · ${totalUnread} UNREAD` : ''}`;
  setHTML(list, reqRow + (rows.length ? rows.map(({ c, last, unread, blocked: isB }) => `<li><button type="button" class="pc-row${state.peer === c.chatId ? ' on' : ''}${unread ? ' unread' : ''}" data-peer="${esc(c.chatId)}" aria-label="${esc(c.name)}${unread ? `, ${unread} unread` : ''}">
     ${av(c)}<div class="ct-main"><b>${c.favorite ? '★ ' : ''}<span translate="no">${esc(c.name)}</span></b><small>${isB ? 'Blocked' : last ? esc(((last.outgoing ? 'You: ' : '') + (last.text !== null && last.text !== undefined ? avatarText(last.text) : (last.pay?.kind === 'invoice' ? `Payment request · ${last.pay.amount} NOID` : 'Payment message'))).slice(0, 70)) : 'No messages yet'}</small></div>
     <div class="pc-meta">${last ? `<time>${esc(when(last.createdMs))}</time>` : ''}${unread ? `<span class="pc-dot">${unread}</span>` : ''}</div></button></li>`).join('')
    : `<li class="pc-empty"><b>${q ? 'No conversations match.' : 'No conversations yet.'}</b><span class="muted">${q ? '' : 'Add a friend from their signed invitation with + Add contact, and share yours with My invitation.'}</span></li>`));
  list.querySelectorAll('[data-peer]').forEach(b => b.onclick = async () => { state.peer = b.dataset.peer; state.showOlder = false; el('pc-list')?.closest('.pc')?.classList.add('has-peer'); el('pc-thread')?.closest('.pc')?.classList.add('has-peer'); openPane(); await drawList(ctx); await drawThread(ctx); });
}
async function drawThread(ctx) {
  const t = el('pc-thread'); if (!t) return;
  if (state.peer === REQ) { info(null); return drawRequests(ctx, t); }
  const c = readContacts().find(x => x.chatId === state.peer);
  if (!c) { info(null); setHTML(t, '<div class="pc-placeholder"><b>Select a conversation</b><p class="muted">Choose a contact on the left, or add one with + Add contact.</p></div>'); return; }
  const isBlocked = blocked().has(c.chatId);
  info(c, isBlocked);
  const head = `<div class="pc-head"><button class="btn link pc-back" id="pc-back" data-mx-back aria-label="Back to conversations">‹</button>${av(c)}<div><b><span translate="no">${esc(c.name)}</span></b><span class="mono small">${c.verified ? 'VERIFIED · ' : ''}END-TO-END ENCRYPTED</span></div>${isBlocked ? '' : `<a class="btn subtle mini pc-pay-btn" href="#Send?to=${encodeURIComponent(c.address)}">Pay</a>`}${isBlocked ? '' : `<button class="btn subtle pc-share" id="pc-share" title="Share my selected avatar with ${esc(c.name)}">Share avatar</button>`}<button class="btn subtle pc-block" id="pc-block">${isBlocked ? 'Unblock' : 'Block'}</button></div>`;
  const bindHead = () => {
    el('pc-back').onclick = async () => { state.peer = null; el('pc-list')?.closest('.pc')?.classList.remove('has-peer'); await drawList(ctx); await drawThread(ctx); };
    const sh = el('pc-share'); if (sh) sh.onclick = async () => {
      const err = el('pc-err'); if (err) err.textContent = '';
      if (!onlineDelivery()) { if (err) err.textContent = 'Online delivery is off (Settings → Chat), so nothing was sent.'; return; }
      sh.disabled = true; sh.textContent = 'Sharing…';
      try {
        const text = avatarMessage(selectedAvatar(avRoot()));
        const env = await sealText(state.idn, state.me, await peerCard(c), text);
        await api('/api/chat/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(env) });
        state.store.addSent(env, c.chatId); await state.store.save(); await drawList(ctx); await drawThread(ctx);
      } catch (x) { if (el('pc-err')) el('pc-err').textContent = x.message; if (sh.isConnected) { sh.disabled = false; sh.textContent = 'Share avatar'; } }
    };
    el('pc-block').onclick = async () => { setBlocked(c.chatId, !isBlocked); if (!isBlocked) { state.store.deleteRequests(c.chatId); await state.store.save(); } await drawList(ctx); await drawThread(ctx); };
  };
  if (isBlocked) { setHTML(t, head + `<div class="pc-placeholder"><b>You blocked <span translate="no">${esc(c.name)}</span></b><p class="muted">New messages from them are dropped without being saved. Your saved conversation is hidden, not deleted: Unblock shows it again.</p></div>`); bindHead(); return; }
  const msgs = (await opened()).filter(m => m.from.id === c.chatId || m.to.id === c.chatId);
  const nOlder = state.store.olderCount(c.chatId);
  const olderMsgs = state.showOlder && nOlder ? (await openAll(state.store.older)).filter(m => m.from.id === c.chatId || m.to.id === c.chatId) : [];
  if (msgs.length) markRead(state.idn.id, c.chatId, msgs.at(-1).createdMs);
  const keep = el('pc-text')?.value || '', online = onlineDelivery();
  const bubble = m => `<li class="${m.outgoing ? 'out' : 'in'}">${m.text !== null ? chatTextHTML(avatarText(m.text)) : paymentBubble(m, [...olderMsgs, ...msgs])}<small>${esc(when(m.createdMs))} · ${new Date(m.createdMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></li>`;
  const olderHtml = nOlder ? (state.showOlder ? `<li class="pc-older"><button type="button" class="btn link" id="pc-older">Hide older messages</button></li>${olderMsgs.map(bubble).join('')}<li class="pc-older muted small">· Recent messages ·</li>` : `<li class="pc-older"><button type="button" class="btn link" id="pc-older">Show older messages (${nOlder})</button></li>`) : '';
  setHTML(t, `${head}
   <ol class="pc-msgs">${olderHtml}${msgs.length ? msgs.map(m => `<li class="${m.outgoing ? 'out' : 'in'}">${m.text !== null ? chatTextHTML(avatarText(m.text)) : paymentBubble(m, msgs)}<small>${esc(when(m.createdMs))} · ${new Date(m.createdMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></li>`).join('') : '<li class="pc-first muted">No messages yet. Say hello — it is end-to-end encrypted.</li>'}</ol>
   <form id="pc-form" class="pc-form" novalidate><label class="visually-hidden" for="pc-text">Message to <span translate="no">${esc(c.name)}</span></label><textarea id="pc-text" rows="2" maxlength="4096" placeholder="${online ? `Message ${esc(c.name)}…` : 'Online delivery is off (Settings → Chat)'}" ${online ? '' : 'disabled'}></textarea><button class="btn primary" type="submit" ${online ? '' : 'disabled'}>Send</button></form><p class="error" id="pc-err" role="alert"></p>`);
  el('pc-text').value = keep; const ol = t.querySelector('.pc-msgs'); ol.scrollTop = ol.scrollHeight; fillTxChecks(t);
  bindHead();
  const ob = el('pc-older'); if (ob) ob.onclick = async () => { state.showOlder = !state.showOlder; await drawThread(ctx); };
  attachComposer(el('pc-text'), el('pc-form'));
  el('pc-text').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el('pc-form').requestSubmit(); } };
  el('pc-form').onsubmit = async e => {
    e.preventDefault(); const text = el('pc-text').value.trim(), err = el('pc-err'); err.textContent = ''; if (!text || !onlineDelivery()) return;
    if (looksLikeSecret(text)) { el('pc-text').value = ''; err.textContent = 'That looks like a secret key and was cleared. It was not sent.'; return; }
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Sending…';
    try { const env = await sealText(state.idn, state.me, await peerCard(c), text);
      await api('/api/chat/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(env) });
      state.store.addSent(env, c.chatId); await state.store.save();  el('pc-text').value = ''; await drawList(ctx); await drawThread(ctx); closeKeyboard();
    } catch (x) { err.textContent = x.message + ' The message was not confirmed as delivered.'; } finally { if (b.isConnected) { b.disabled = false; b.textContent = 'Send'; } }
  };
}
function info(c, isBlocked = false) {
  const box = el('pc-info'); if (!box) return;
  if (!c) { setHTML(box, '<p class="muted small">Pick a conversation to see who you are talking to.</p>'); return; }
  setHTML(box, `<div class="mx-info-av">${peerAvatarHTML(c.chatId, c.name, 72, { root: avRoot() })}</div><b class="mx-info-name"><span translate="no">${esc(c.name)}</span></b>
    <span class="mono small mx-info-addr">${esc(c.address.slice(0, 10))}…${esc(c.address.slice(-8))}</span>
    <span class="mx-info-ok">${c.verified ? '✓ Signed invitation, checked here' : 'Contact you added by hand'}</span>
    ${isBlocked ? '<span class="muted small">Blocked. Unblock from the conversation header.</span>' : `<a class="btn primary" href="#Send?to=${encodeURIComponent(c.address)}">Pay <span translate="no">${esc(c.name)}</span></a><p class="muted small">Pay opens Send with this address. You still review it and approve with your PIN.</p>`}
    <p class="muted small">Messages are encrypted on this device and only <span translate="no">${esc(c.name)}</span> can open them.</p>`);
}
async function drawRequests(ctx, t) {
  const msgs = await openAll(state.store.requests), by = new Map();
  for (const m of msgs) { if (!by.has(m.from.id)) by.set(m.from.id, []); by.get(m.from.id).push(m); }
  const body = m => {
    if (m.text === null) return '<p class="muted">Contains a payment or payment request. Add this person as a contact to view it.</p>';
    const why = contentReason(m.text); return why ? `<p class="muted">Message hidden: ${esc(why)}</p>` : chatTextHTML(avatarText(m.text));
  };
  setHTML(t, `<div class="pc-head"><button class="btn link pc-back" id="pc-back" data-mx-back aria-label="Back to conversations">‹</button><div class="ct-avatar ct-ic" aria-hidden="true">${svgIcon('Mail')}</div><div><b>Message requests</b><span class="small muted">People who are not your contacts</span></div></div>
   <p class="muted small">Names here are what the sender claims and are not verified. To accept someone, add them from their own signed invitation with + Add contact; their requests then move into your chats.</p>
   ${by.size ? [...by.entries()].map(([id, list]) => `<section class="pc-reqs"><div class="pc-reqhead"><b>${esc(list[0].from.name)}</b> <span class="pc-unverified">Unverified</span> <span class="mono small">${esc(id.slice(0, 8))}…${esc(id.slice(-6))}</span></div>
     <ol class="pc-msgs">${list.map(m => `<li class="in">${body(m)}<small>${esc(when(m.createdMs))}</small></li>`).join('')}</ol>
     <div class="gl-actions"><button class="btn subtle" data-rdel="${esc(id)}">Delete</button><button class="btn subtle danger-btn" data-rblock="${esc(id)}">Block and delete</button></div></section>`).join('') : '<div class="pc-placeholder"><b>No message requests</b></div>'}`);
  el('pc-back').onclick = async () => { state.peer = null; el('pc-list')?.closest('.pc')?.classList.remove('has-peer'); await drawList(ctx); await drawThread(ctx); };
  t.querySelectorAll('[data-rdel],[data-rblock]').forEach(b => b.onclick = async () => {
    const id = b.dataset.rdel || b.dataset.rblock; if (b.dataset.rblock) setBlocked(id, true);
    state.store.deleteRequests(id); await state.store.save(); await drawList(ctx); await drawThread(ctx);
  });
}
function paymentBubble(m, all = []) {
  const p = m.pay;
  if (!p) return `<div class="pc-pay"><b>Payment message</b><span class="pc-paystate">pending · not yet verified</span><small>Open it in the Parano1d app to view it.</small></div>`;
  if (p.kind === 'invoice') {
    const paid = all.find(x => x.pay?.kind === 'receipt' && x.pay.invoiceId === p.invoiceId);
    return `<div class="pc-pay"><b>${m.outgoing ? 'You requested' : 'Payment request'} · ${esc(p.amount)} NOID</b>${p.memo ? `<span>${esc(p.memo)}</span>` : ''}<small class="mono">To ${esc(p.address.slice(0, 10))}…${esc(p.address.slice(-6))}</small>
      <span class="pc-paystate">${paid ? 'receipt received · not verified on this device' : 'pending · not yet paid'}</span>
      ${!m.outgoing && !paid ? `<a class="btn primary pc-paybtn" href="#Send?to=${encodeURIComponent(p.address)}&amount=${encodeURIComponent(p.amount)}">Pay ${esc(p.amount)} NOID</a><small>Opens Send with this request filled in. You still review it and approve with your PIN.</small>` : ''}</div>`;
  }
  if (p.kind === 'receipt') return `<div class="pc-pay"><b>Payment receipt</b><span class="pc-paystate">received · not verified on this device</span><small>Checking a receipt's proof needs the on-device verifier (Parano1d app). Ask for the transaction ID to check it in Verify receipt.</small></div>`;
  if (p.kind === 'update') return `<div class="pc-pay"><b>Payment update · ${esc(p.stage.replace(/_/g, ' '))}</b><small class="mono">${esc(p.txid.slice(0, 12))}…${esc(p.txid.slice(-8))}</small>
      <span class="pc-paystate" data-txcheck="${esc(p.txid)}">checking with our node…</span><a class="btn subtle" href="#Receipts/${esc(p.txid)}">Verify receipt</a></div>`;
  return `<div class="pc-pay"><b>Signed payment</b><span class="pc-paystate">pending · not yet verified</span><small>Sent from the Parano1d app; it settles once it is in a block.</small></div>`;
}
const txCache = new Map();
async function fillTxChecks(root) {
  const { checkTx } = await import('./receipts.js?v=20261122b-v252-cacc9602f-0338806c3f');
  const lv = await import('../core/local-verifier.js?v=20261122b-v252-cacc9602f-0338806c3f');
  if (lv.localVerifyOn()) {
    for (const n of root.querySelectorAll('[data-txcheck]')) {
      const id = n.dataset.txcheck; n.textContent = 'verifying on this device…';
      try { if (!txCache.has('L' + id)) txCache.set('L' + id, lv.verifyTxLocally(id)); const v = await txCache.get('L' + id); if (!n.isConnected) continue;
        n.textContent = v.verified ? `verified on this device · block ${Number(v.height).toLocaleString()} · ${v.finalized ? 'final' : 'awaiting finality'}` : 'pending · not yet verified'; n.classList.toggle('ok', v.verified);
      } catch { txCache.delete('L' + id); n.textContent = 'pending · not yet verified'; }
    }
    return;
  }
  for (const n of root.querySelectorAll('[data-txcheck]')) {
    const id = n.dataset.txcheck;
    try { if (!txCache.has(id)) txCache.set(id, checkTx(id)); const r = await txCache.get(id); if (!n.isConnected) continue;
      n.textContent = r.state === 'final' ? 'final · checked by our node (not verified on this device)' : r.state === 'included' ? `in block ${Number(r.height).toLocaleString()} · ${r.confirmations ?? '—'} confirmations · pending finality` : r.state === 'mempool' ? 'in the mempool · not confirmed' : 'not found by our node · not verified';
      n.classList.toggle('ok', r.state === 'final');
    } catch { txCache.delete(id); n.textContent = 'could not check right now · not verified'; }
  }
}
async function inviteSheet() {
  const { modal } = await import('../core/ui.js?v=20261122b-v252-cacc9602f-0338806c3f');
  const link = await makeInvitation(state.idn, state.me);
  modal(`<div class="eyebrow">MY CHAT INVITATION</div><h2>Share privately</h2><p class="muted">Send this to a friend directly (message or QR), never in a public room. They add it, and you add theirs.</p>
   <label class="input-label" for="pc-name">NAME SHOWN TO CONTACTS</label><input id="pc-name" maxlength="64" value="${esc(state.me.name)}"/>
   <div class="qr-box" id="pc-qr"></div><textarea readonly rows="4" class="mono" id="pc-link">${esc(link)}</textarea>
   <div class="gl-actions"><button class="btn primary" id="pc-copy">Copy invitation</button><button class="btn subtle" id="pc-rename">Save name</button></div><p class="muted" id="pc-copied" role="status"></p>
   <p class="muted small">Phone numbers only deliver an invitation. They do not verify a wallet or identify its owner.</p>`, { label: 'My chat invitation' });
  try { setHTML(el('pc-qr'), qrSvg(link)); } catch { el('pc-qr').hidden = true; }
  el('pc-copy').onclick = async () => { try { await copyText(el('pc-link').value); el('pc-copied').textContent = 'Copied.'; } catch { el('pc-copied').textContent = 'Copy blocked: select the text instead.'; } };
  el('pc-rename').onclick = async () => { const n = el('pc-name').value.trim().slice(0, 64); if (!n) return; try { Sealed.set(NAME_KEY, n); } catch {} state.me = myContact(state.idn, n, state.wallet.addresses[0].address); el('pc-link').value = await makeInvitation(state.idn, state.me); try { setHTML(el('pc-qr'), qrSvg(el('pc-link').value)); } catch {} el('pc-copied').textContent = 'Saved. Share the new invitation.'; };
}
