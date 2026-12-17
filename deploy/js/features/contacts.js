import { peerAvatarHTML } from '../core/avatar.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { dragSort } from '../core/drag-sort.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { svgIcon } from '../core/icons.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { heading, panel, esc, el, split, sideCard, checkList } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { modal, closeModal } from '../core/ui.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress, looksLikeSecret } from '../core/validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load, save } from '../core/store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { readInvitation, INVITATION_INVALID } from '../core/courier.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const MAX = 300, MAX_EXTRA = 8, HEX64 = /^[0-9a-f]{64}$/;
const clean = (s, n = 60) => String(s ?? '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, n);
export function contactChatIds() {
  const raw = localStorage.getItem(KEYS.contacts); if (raw === null) return new Set();
  const v = JSON.parse(raw); if (!Array.isArray(v)) throw new Error('Contacts are unreadable');
  return new Set(v.map(c => c?.chatId).filter(x => HEX64.test(x || '')));
}
export function readContacts() {
  const raw = load(KEYS.contacts, []);
  const out = (Array.isArray(raw) ? raw : []).filter(c => c && typeof c.name === 'string' && isPublicAddress(c.address)).slice(0, MAX)
    .map((c, i) => ({ name: clean(c.name) || 'Contact', address: normalizeAddress(c.address), favorite: c.favorite === true, order: Number.isFinite(c.order) ? c.order : i,
      chatId: HEX64.test(c.chatId || '') ? c.chatId : null, boxKey: typeof c.boxKey === 'string' && /^[A-Za-z0-9_+/=-]{1,200}$/.test(c.boxKey) ? c.boxKey : null,
      invitation: typeof c.invitation === 'string' && c.invitation.length <= 8192 ? c.invitation : null, verified: c.verified === true, note: clean(c.note, 120), added: Number(c.added) || 0,
      extra: (Array.isArray(c.extra) ? c.extra : []).filter(x => x && isPublicAddress(x.address)).slice(0, MAX_EXTRA).map(x => ({ label: clean(x.label, 30) || 'Address', address: normalizeAddress(x.address) })) }));
  return sortContacts(out);
}
export const sortContacts = list => list.sort((a, b) => (b.favorite - a.favorite) || (a.order - b.order));
let contacts = readContacts(), filter = 'all', query = '';
const persist = () => { contacts.forEach((c, i) => { c.order = i; }); save(KEYS.contacts, contacts); };

export async function parseInvitation(text) {
  const t = String(text ?? '');
  if (looksLikeSecret(t.replace(/paramo1d:\/\/contact\/[A-Za-z0-9_-]+/gi, ''))) throw new Error('That looks like a secret key. Never paste keys here.');
  const c = await readInvitation(t);
  if (!isPublicAddress(c.address)) throw new Error('This invitation does not contain a valid receiving address.');
  return { chatId: c.id, boxKey: c.box_key, name: clean(c.name, 64) || 'Contact', address: normalizeAddress(c.address), invitation: c.link, verified: true };
}
export const KEY_CHANGED = 'This contact\'s receiving address or encryption key changed. Remove the old contact and independently verify the new invitation before adding it.';

const short = a => `${a.slice(0, 10)}…${a.slice(-6)}`;
const star = on => `<svg class="ct-star${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;
function row(c, i, n) {
  c.extra ||= [];
  return `<li class="ct-row${c.favorite ? ' fav' : ''}" data-id="${i}"><button class="ct-fav" data-fav="${i}" aria-pressed="${c.favorite}" aria-label="${c.favorite ? 'Remove from' : 'Add to'} favorites: ${esc(c.name)}">${star(c.favorite)}</button>
   <div class="ct-avatar av-host" aria-hidden="true">${peerAvatarHTML(c.chatId, c.name, 38)}</div>
   <div class="ct-main"><b><span translate="no">${esc(c.name)}</span></b>${c.chatId ? '<span class="ct-kind chat">Chat contact · signed invitation</span>' : '<span class="ct-kind">Address</span>'}<small class="mono">${esc(short(c.address))}${c.extra.length ? ` · +${c.extra.length} more address${c.extra.length > 1 ? 'es' : ''}` : ''}</small>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>
   <div class="ct-actions"><button class="mini" data-use="${i}">Pay</button><button class="mini" data-edit="${i}">Edit</button><button type="button" class="wl-drag" aria-label="Drag to reorder ${esc(c.name)}" title="Drag to reorder">${svgIcon('Grip')}</button></div></li>`;
}
function list(ctx) {
  const x = el('contact-list'); if (!x) return;
  contacts.forEach(c => { c.extra ||= []; });
  const q = query.toLowerCase(), shown = contacts.map((c, i) => [c, i]).filter(([c]) => (filter === 'all' || (filter === 'fav' ? c.favorite : filter === 'chat' ? c.chatId : !c.chatId)) && (!q || c.name.toLowerCase().includes(q) || c.address.includes(q) || c.extra.some(x => x.address.includes(q) || x.label.toLowerCase().includes(q))));
  setHTML(x, shown.length ? `<ul class="ct-list">${shown.map(([c, i]) => row(c, i, contacts.length)).join('')}</ul>`
    : `<p class="muted">${contacts.length ? 'No contact matches.' : 'No contacts yet. Add a friend from their signed invitation, or save a name for an address.'}</p>`);
  const ul = x.querySelector('.ct-list');
  if (ul) dragSort(ul, 'li.ct-row', ids => { const idx = ids.map(Number), slots = [...idx].sort((a, b) => a - b), picked = idx.map(i => contacts[i]), next = contacts.slice();
    slots.forEach((p, k) => { next[p] = picked[k]; }); contacts = next; contacts.forEach((c, i) => { c.order = i; }); sortContacts(contacts); persist(); list(ctx); });
  x.querySelectorAll('[data-use]').forEach(b => b.onclick = () => payPick(ctx, contacts[+b.dataset.use]));
  x.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const c = contacts[+b.dataset.fav]; c.favorite = !c.favorite; sortContacts(contacts); persist(); list(ctx); });
  x.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(ctx, +b.dataset.edit));
}
function payPick(ctx, c) {
  if (!c.extra.length) return ctx.navigate('Send', { to: c.address });
  const all = [{ label: c.chatId ? 'Receiving address (from invitation)' : 'Main address', address: c.address }, ...c.extra];
  modal(`<div class="eyebrow">PAY ${esc(c.name.toUpperCase())}</div><h2>Which address?</h2><div class="side-list">${all.map((x, k) => `<button type="button" class="side-row" data-pk="${k}"><b>${esc(x.label)}</b><small class="mono">${esc(short(x.address))}</small></button>`).join('')}</div>`, { label: 'Choose address' });
  document.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { closeModal(); ctx.navigate('Send', { to: all[+b.dataset.pk].address }); });
}
function edit(ctx, i) {
  const c = contacts[i];
  modal(`<div class="eyebrow">CONTACT</div><h2>Edit <span translate="no">${esc(c.name)}</span></h2>
   <label class="input-label" for="ce-name">NAME</label><input id="ce-name" maxlength="60" value="${esc(c.name)}" autocomplete="off"/>
   <label class="input-label" for="ce-note">NOTE (ONLY ON THIS DEVICE)</label><input id="ce-note" maxlength="120" value="${esc(c.note)}" autocomplete="off"/>
   <label class="check-row"><input type="checkbox" id="ce-fav"${c.favorite ? ' checked' : ''}/> Favorite</label>
   <label class="input-label">${c.chatId ? 'RECEIVING ADDRESS (FROM THE SIGNED INVITATION)' : 'MAIN ADDRESS'}</label><p class="muted mono xp-break">${esc(c.address)}</p>${c.chatId ? `<p class="muted">Chat identity <span class="mono">${esc(c.chatId.slice(0, 16))}…</span> · invitation signature checked. This address can only change with a new verified invitation.</p>` : ''}
   <label class="input-label">OTHER ADDRESSES</label><ul class="ce-extra" id="ce-extra"></ul>
   <div class="ce-add"><input id="ce-x-label" maxlength="30" placeholder="Label, e.g. Savings" autocomplete="off" aria-label="New address label"/><input id="ce-x-addr" class="mono" placeholder="o1…" spellcheck="false" autocomplete="off" aria-label="New address"/><button class="mini" type="button" id="ce-x-add">Add address</button></div>
   <p class="error" id="ce-error" role="alert"></p><div class="modal-actions"><button class="btn primary" id="ce-save">Save</button><button class="btn subtle danger" id="ce-del">Delete contact</button></div>`, { label: 'Edit contact' });
  const extra = c.extra.map(x => ({ ...x }));
  const drawExtra = () => { setHTML(el('ce-extra'), extra.length ? extra.map((x, k) => `<li><input data-xl="${k}" maxlength="30" value="${esc(x.label)}" aria-label="Label for ${esc(short(x.address))}"/><span class="mono">${esc(short(x.address))}</span><button class="mini" type="button" data-xr="${k}" aria-label="Remove ${esc(x.label)}">Remove</button></li>`).join('') : '<li class="muted">None yet.</li>');
    el('ce-extra').querySelectorAll('[data-xl]').forEach(inp => inp.oninput = () => { extra[+inp.dataset.xl].label = clean(inp.value, 30) || 'Address'; });
    el('ce-extra').querySelectorAll('[data-xr]').forEach(b => b.onclick = () => { extra.splice(+b.dataset.xr, 1); drawExtra(); }); };
  drawExtra();
  el('ce-x-add').onclick = () => {
    const raw = el('ce-x-addr').value, lab = clean(el('ce-x-label').value, 30) || 'Address'; el('ce-error').textContent = '';
    if (looksLikeSecret(raw)) { el('ce-x-addr').value = ''; el('ce-error').textContent = 'That looks like a secret key. It was cleared and not saved.'; return; }
    if (!isPublicAddress(raw)) { el('ce-error').textContent = 'Not a valid public address. Enter an o1… address.'; return; }
    const a = normalizeAddress(raw);
    if (a === c.address || extra.some(x => x.address === a)) { el('ce-error').textContent = 'This contact already has that address.'; return; }
    const other = contacts.find((o, k) => k !== i && (o.address === a || o.extra.some(x => x.address === a)));
    if (other) { el('ce-error').textContent = `That address is already saved for ${other.name}.`; return; }
    if (extra.length >= MAX_EXTRA) { el('ce-error').textContent = `Up to ${MAX_EXTRA} extra addresses per contact.`; return; }
    extra.push({ label: lab, address: a }); el('ce-x-addr').value = ''; el('ce-x-label').value = ''; drawExtra();
  };
  el('ce-save').onclick = () => { const n = clean(el('ce-name').value), note = clean(el('ce-note').value, 120); if (!n) { el('ce-error').textContent = 'Enter a name.'; return; } if (looksLikeSecret(n) || looksLikeSecret(note)) { el('ce-error').textContent = 'That looks like a secret key. It was not saved.'; return; }
    Object.assign(c, { name: n, note, favorite: el('ce-fav').checked, extra }); sortContacts(contacts); persist(); closeModal(); list(ctx); };
  el('ce-del').onclick = () => { if (el('ce-del').dataset.sure !== '1') { el('ce-del').dataset.sure = '1'; el('ce-del').textContent = 'Tap again to delete'; return; } contacts.splice(i, 1); persist(); closeModal(); list(ctx); };
}
export function addContact(ctx, onDone = () => list(ctx), tab = 'invite') {
  modal(`<div class="eyebrow">CONTACTS</div><h2>Add a contact</h2>
   <div class="chat-switch" role="tablist" aria-label="Contact type"><button role="tab" id="ca-t-inv" aria-selected="${tab === 'invite'}" class="${tab === 'invite' ? 'active' : ''}">From an invitation</button><button role="tab" id="ca-t-addr" aria-selected="${tab !== 'invite'}" class="${tab !== 'invite' ? 'active' : ''}">Name an address</button></div>
   <div id="ca-inv"${tab === 'invite' ? '' : ' hidden'}><p class="muted">Exchange signed invitations with a friend. Each person adds the other's invitation on their own device. Paste their whole message here.</p><p class="muted">Phone numbers only deliver an invitation. They do not verify a wallet or identify its owner.</p>
    <label class="input-label" for="ca-invite">SIGNED INVITATION</label><textarea id="ca-invite" rows="4" spellcheck="false" autocomplete="off" placeholder="paramo1d://contact/…"></textarea>
    <div id="ca-preview"></div></div>
   <div id="ca-addr"${tab === 'invite' ? ' hidden' : ''}><label class="input-label" for="contact-name">NAME</label><input id="contact-name" maxlength="60" autocomplete="off"/>
    <label class="input-label" for="contact-address">NOID ADDRESS</label><textarea id="contact-address" rows="2" spellcheck="false" autocomplete="off" placeholder="o1…"></textarea></div>
   <label class="check-row"><input type="checkbox" id="ca-fav"/> Add to favorites</label>
   <p class="muted small">Your friend needs yours too: open <a href="#Chat">Chat</a> → Private → My invitation on this device and let them scan it.</p>
   <p class="error" id="contact-error" role="alert"></p><div class="modal-actions ca-sticky"><button class="btn primary" id="save-contact">Add contact</button></div>`, { label: 'Add contact' });
  let mode = tab === 'invite' ? 'invite' : 'addr', card = null;
  const sw = m => { mode = m; el('ca-inv').hidden = m !== 'invite'; el('ca-addr').hidden = m === 'invite'; for (const [b, on] of [[el('ca-t-inv'), m === 'invite'], [el('ca-t-addr'), m !== 'invite']]) { b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); } };
  el('ca-t-inv').onclick = () => sw('invite'); el('ca-t-addr').onclick = () => sw('addr');
  el('ca-invite').oninput = async () => { card = null; el('contact-error').textContent = ''; const v = el('ca-invite').value; if (!v.trim()) { setHTML(el('ca-preview'), ''); return; }
    try { card = await parseInvitation(v); if (el('ca-invite')?.value !== v) return; confirmInvite(card, el('ca-fav').checked); }
    catch (e) { setHTML(el('ca-preview'), ''); el('contact-error').textContent = e.message; } };
  el('save-contact').onclick = async () => {
    const err = el('contact-error'); err.textContent = ''; let entry;
    if (mode === 'invite') { try { card = card || await parseInvitation(el('ca-invite').value); } catch (e) { err.textContent = e.message; return; } entry = { ...card }; }
    else { const name = clean(el('contact-name').value), a = el('contact-address').value.trim(); if (looksLikeSecret(a) || looksLikeSecret(name)) { el('contact-address').value = ''; err.textContent = 'That looks like a secret key. It was cleared.'; return; }
      if (!name || !isPublicAddress(a)) { err.textContent = 'Enter a name and an o1… address.'; return; } entry = { name, address: normalizeAddress(a), chatId: null, verified: false }; }
    const bad = commit(entry, el('ca-fav').checked); if (bad) { err.textContent = bad; return; }
    closeModal(); onDone();
  };
  function commit(entry, favorite) {
    if (entry.chatId) { const same = contacts.find(c => c.chatId === entry.chatId); if (same && (same.address !== entry.address || (same.boxKey && same.boxKey !== entry.boxKey))) return KEY_CHANGED; }
    const dup = contacts.findIndex(c => c.address === entry.address || (entry.chatId && c.chatId === entry.chatId));
    if (dup >= 0 && !(entry.chatId && !contacts[dup].chatId)) return `Already saved as ${contacts[dup].name}.`;
    if (dup < 0 && contacts.length >= MAX) return 'Contacts are full (300).';
    const full = { note: '', added: Date.now(), order: contacts.length, boxKey: null, invitation: null, ...entry, favorite };
    if (dup >= 0) contacts[dup] = { ...contacts[dup], ...full, name: contacts[dup].name, favorite: contacts[dup].favorite || full.favorite }; else contacts.push(full);
    sortContacts(contacts); persist(); return null;
  }
  function confirmInvite(c, favorite) {
    const short = c.address.slice(0, 10) + '…' + c.address.slice(-8);
    modal(`<div class="ct-confirm ct-preview"><div class="ct-av" aria-hidden="true">${esc((c.name.trim()[0] || '?').toUpperCase())}</div><h2><span translate="no">${esc(c.name)}</span></h2>
      <p class="ct-ok"><span class="ct-kind chat">Signed invitation checked</span></p><p class="mono muted">${esc(short)}</p>
      <p class="muted small">Make sure this is really <span translate="no">${esc(c.name)}</span> another way (call or meet) before paying.</p>
      <p class="error" id="contact-error" role="alert"></p>
      <button class="btn primary ct-add" id="save-contact">Add <span translate="no">${esc(c.name)}</span></button><button class="btn subtle" id="ct-cancel">Cancel</button>
      <details class="ct-more"><summary>Details</summary><small class="input-label">ADDRESS</small><p class="mono small">${esc(c.address)}</p>${c.chatId ? `<small class="input-label">CHAT IDENTITY</small><p class="mono small">${esc(c.chatId)}</p>` : ''}</details></div>`, { label: 'Add ' + c.name });
    el('save-contact').onclick = () => { const bad = commit({ ...c }, favorite); if (bad) { el('contact-error').textContent = bad; return; } closeModal(); onDone(); };
    el('ct-cancel').onclick = () => addContact(ctx, onDone, 'invite');
    el('save-contact').focus({ preventScroll: true });
  }
}
function exportContacts() {
  const blob = new Blob([JSON.stringify({ kind: 'parano1d-address-book', version: 2, contacts: contacts.map(({ name, address, favorite, note, chatId, invitation }) => ({ name, address, favorite, note, chatId, invitation })) }, null, 2)], { type: 'application/json' });
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = 'parano1d-contacts.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
export async function importInvitations(list) {
  contacts = readContacts(); let added = 0, refused = 0;
  for (const it of list) {
    let card; try { card = await parseInvitation(it.invitation); } catch { refused++; continue; }
    if (contacts.length >= MAX) break;
    if (contacts.some(c => c.address === card.address || (card.chatId && c.chatId === card.chatId))) continue;
    contacts.push({ ...card, favorite: false, note: '', extra: [], added: Number(it.approved_ms) || Date.now(), order: contacts.length }); added++;
  }
  if (added) { sortContacts(contacts); persist(); }
  return { added, refused };
}
async function importContacts(ev, ctx) {
  const file = ev.target.files?.[0]; ev.target.value = ''; if (!file) return;
  if (file.size > 100000) { modal('<h2>Import blocked</h2><p class="error">File is over the 100 KB limit.</p>', { label: 'Import blocked' }); return; }
  try {
    const obj = JSON.parse(await file.text());
    if (!['parano1d-public-address-book', 'parano1d-address-book'].includes(obj?.kind) || !Array.isArray(obj.contacts)) throw new Error('Not a Parano1d World contact export');
    let n = 0;
    for (const c of obj.contacts.slice(0, MAX)) {
      if (typeof c?.name !== 'string' || !isPublicAddress(c?.address)) continue;
      const addr = normalizeAddress(c.address), name = clean(c.name);
      if (!name || contacts.some(i => i.address === addr) || contacts.length >= MAX) continue;
      let entry = { name, address: addr, favorite: c.favorite === true, note: clean(c.note, 120), chatId: null, verified: false, invitation: null, boxKey: null, added: Date.now(), order: contacts.length };
      if (typeof c.invitation === 'string') { try { const card = await parseInvitation(c.invitation); if (card.address === addr) entry = { ...entry, ...card, name }; } catch {} }
      contacts.push(entry); n++;
    }
    sortContacts(contacts); persist(); list(ctx);
    modal(`<h2>Contacts imported</h2><p class="muted">Added ${n}. Invalid and duplicate entries were skipped.</p>`, { label: 'Import result' });
  } catch (e) { modal(`<h2>Import failed</h2><p class="error">${esc(String(e.message).slice(0, 120))}</p>`, { label: 'Import failed' }); }
}
export default {
  title: 'Contacts',
  render: () => `${heading('WALLET / CONTACTS', 'Contacts.', 'Friends you pay or chat with, favorites first. Saved only on this device.')}${split(panel(`<div class="ct-bar"><label class="visually-hidden" for="ct-q">Search contacts</label><input id="ct-q" placeholder="Search name or address" autocomplete="off" spellcheck="false"/>
    <div class="xp-seg" role="group" aria-label="Show">${[['all', 'All'], ['fav', 'Favorites'], ['chat', 'Chat'], ['addr', 'Addresses']].map(([k, t]) => `<button class="xp-segbtn${filter === k ? ' on' : ''}" data-filter="${k}" aria-pressed="${filter === k}">${t}</button>`).join('')}</div></div>
    <div id="contact-list"></div><div class="action-row"><button class="btn primary" id="add-contact">+ Add contact</button><button class="btn subtle" id="export-contacts">Export</button><button class="btn subtle" id="import-contacts">Import</button><input type="file" id="import-contacts-file" accept="application/json" hidden/></div>`, 'feature-panel'),
    sideCard('HOW CONTACTS WORK', 'Like the app', checkList(['Add a friend from their signed invitation to get their chat identity and address', 'Star favorites to keep them at the top, here and in Send', 'Rename, add a note and reorder any time', 'Always confirm a new contact another way before paying'])), 'Contacts help')}`,
  attach(ctx) {
    contacts = readContacts(); list(ctx);
    el('ct-q').oninput = e => { query = e.target.value.trim().slice(0, 80); list(ctx); };
    document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { filter = b.dataset.filter; document.querySelectorAll('[data-filter]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); list(ctx); });
    el('add-contact').onclick = () => addContact(ctx);
    el('export-contacts').onclick = exportContacts;
    el('import-contacts').onclick = () => el('import-contacts-file').click();
    el('import-contacts-file').onchange = ev => importContacts(ev, ctx);
  },
};
