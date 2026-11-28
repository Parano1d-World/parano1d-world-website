import { openDirect } from './private-chat.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const PER_CONVO = 500, ROLL_TO = 400, REQ_PER_SENDER = 20, REQ_TOTAL = 200;
export const GONE_MS = 8 * 86400_000, GONE_MAX = 20000;
const HEX64 = /^[0-9a-f]{64}$/;
const K = {
  box: id => 'p1w_dm_v1_' + id,
  req: id => 'p1w_dm_req_v1_' + id,
  acc: id => 'p1w_dm_accepted_v1_' + id,
  gone: id => 'p1w_dm_gone_v1_' + id,
  older: id => 'p1w_dm_older_v1_' + id,
};
export const isQuota = e => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);

export function peerOf(env, meId) {
  const s = env?.data?.sender?.id, d = env?.data?.destination?.contact?.id;
  return s === meId ? d : s;
}
const created = e => Number(e?.data?.created_ms) || 0;
const validEnv = e => e && typeof e === 'object' && HEX64.test(e.id || '') && e.data && typeof e.data === 'object';

export function gate(senderId, { contacts, blocked, accepted }) {
  if (blocked.has(senderId)) return 'blocked';
  if (contacts.has(senderId) || accepted.has(senderId)) return 'chat';
  return 'request';
}

export function idbOlder(meId, storage = globalThis.localStorage) {
  const idb = globalThis.indexedDB;
  const lsFallback = {
    separate: false,
    async get() { const raw = storage.getItem(K.older(meId)); if (raw === null) return []; const v = JSON.parse(raw); if (!Array.isArray(v?.envelopes)) throw new Error('damaged'); return v.envelopes; },
    async put(list) { storage.setItem(K.older(meId), JSON.stringify({ envelopes: list })); },
  };
  if (!idb) return lsFallback;
  const db = () => new Promise((res, rej) => { const r = idb.open('p1w-chat-older', 1); r.onupgradeneeded = () => r.result.createObjectStore('older'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('older', mode), s = t.objectStore('older'); const out = fn(s); t.oncomplete = () => { d.close(); res(out?.result); }; t.onerror = t.onabort = () => { d.close(); rej(t.error); }; }); };
  return {
    separate: true,
    async get() { try { const v = await tx('readonly', s => s.get(meId)); return Array.isArray(v) ? v : []; } catch { return lsFallback.get(); } },
    async put(list) { await tx('readwrite', s => s.put(list, meId)); },
  };
}

export async function openDmStore(meId, { storage = globalThis.localStorage, older = idbOlder(meId, storage), now = () => Date.now() } = {}) {
  const notes = [];
  const read = (key, check, fallback) => {
    let raw; try { raw = storage.getItem(key); } catch { return { v: fallback(), missing: true }; }
    if (raw === null) return { v: fallback(), missing: true };
    try { const v = JSON.parse(raw); if (check(v)) return { v, missing: false }; } catch {}
    try { storage.setItem(key + '_damaged', raw); } catch {}
    notes.push(key); return { v: fallback(), missing: true, damaged: true };
  };
  const boxR = read(K.box(meId), v => v && Array.isArray(v.envelopes) && Number.isSafeInteger(v.cursor), () => ({ cursor: 0, envelopes: [] }));
  if (boxR.damaged) { try { storage.removeItem(K.box(meId)); } catch {} }
  const reqR = read(K.req(meId), v => v && Array.isArray(v.envelopes), () => ({ envelopes: [] }));
  const accR = read(K.acc(meId), v => v && Array.isArray(v.ids), () => ({ ids: [] }));
  const goneR = read(K.gone(meId), v => v && typeof v === 'object' && !Array.isArray(v), () => ({}));
  let olderList = [];
  try { olderList = await older.get(); } catch { try { const raw = storage.getItem(K.older(meId)); if (raw !== null) storage.setItem(K.older(meId) + '_damaged', raw); } catch {} notes.push('older'); olderList = []; }

  const s = {
    id: meId, notes, lastError: '',
    box: { cursor: boxR.v.cursor, envelopes: boxR.v.envelopes.filter(validEnv) },
    requests: reqR.v.envelopes.filter(validEnv),
    accepted: new Set(accR.v.ids.filter(x => HEX64.test(x))),
    gone: Object.fromEntries(Object.entries(goneR.v).filter(([k, t]) => HEX64.test(k) && Number.isFinite(t))),
    older: olderList.filter(validEnv),
    olderDirty: false,
  };
  if (accR.missing) for (const e of [...s.box.envelopes, ...s.older]) { const p = peerOf(e, meId); if (HEX64.test(p || '')) s.accepted.add(p); }

  const known = id => s.gone[id] > now() || s.box.envelopes.some(e => e.id === id) || s.requests.some(e => e.id === id) || s.older.some(e => e.id === id);
  const remember = id => { if (HEX64.test(id)) s.gone[id] = now() + GONE_MS; };
  const pruneGone = () => {
    const t = now(); for (const [k, v] of Object.entries(s.gone)) if (!(v > t)) delete s.gone[k];
    const ks = Object.keys(s.gone); if (ks.length > GONE_MAX) ks.sort((a, b) => s.gone[a] - s.gone[b]).slice(0, ks.length - GONE_MAX).forEach(k => delete s.gone[k]);
  };
  const rollover = () => {
    const by = new Map(); for (const e of s.box.envelopes) { const p = peerOf(e, meId); if (!by.has(p)) by.set(p, []); by.get(p).push(e); }
    const move = new Set();
    for (const list of by.values()) if (list.length > PER_CONVO) list.sort((a, b) => created(a) - created(b)).slice(0, list.length - ROLL_TO).forEach(e => move.add(e.id));
    if (!move.size) return 0;
    s.older.push(...s.box.envelopes.filter(e => move.has(e.id))); s.box.envelopes = s.box.envelopes.filter(e => !move.has(e.id)); s.olderDirty = true;
    return move.size;
  };
  const writeLocal = () => {
    storage.setItem(K.gone(meId), JSON.stringify(s.gone));
    storage.setItem(K.acc(meId), JSON.stringify({ ids: [...s.accepted].sort() }));
    storage.setItem(K.req(meId), JSON.stringify({ envelopes: s.requests }));
    storage.setItem(K.box(meId), JSON.stringify({ cursor: s.box.cursor, envelopes: s.box.envelopes }));
  };
  const writeOlder = async () => { if (!s.olderDirty) return; await older.put(s.older); s.olderDirty = false; };

  Object.assign(s, {
    known, remember,
    olderCount: peer => s.older.filter(e => peerOf(e, meId) === peer).length,
    accept(peer) { if (HEX64.test(peer || '')) s.accepted.add(peer); },
    admit(env, senderId, outgoing, lists) {
      if (known(env.id)) return 'known';
      if (outgoing) return 'own';
      const d = gate(senderId, lists);
      if (d === 'blocked') { remember(env.id); return d; }
      if (d === 'chat') { s.box.envelopes.push(env); s.accepted.add(senderId); return d; }
      s.requests.push(env);
      const mine = s.requests.filter(e => e.data.sender.id === senderId).sort((a, b) => created(a) - created(b));
      const over = new Set(mine.slice(0, Math.max(0, mine.length - REQ_PER_SENDER)).map(e => e.id));
      if (s.requests.length - over.size > REQ_TOTAL) s.requests.filter(e => !over.has(e.id)).sort((a, b) => created(a) - created(b)).slice(0, s.requests.length - over.size - REQ_TOTAL).forEach(e => over.add(e.id));
      if (over.size) { over.forEach(remember); s.requests = s.requests.filter(e => !over.has(e.id)); }
      return d;
    },
    promote({ contacts, blocked }) {
      let moved = 0; const keep = [];
      for (const e of s.requests) {
        const id = e.data.sender.id;
        if (blocked.has(id)) { remember(e.id); continue; }
        if (contacts.has(id) || s.accepted.has(id)) { s.accepted.add(id); if (!s.box.envelopes.some(x => x.id === e.id)) s.box.envelopes.push(e); moved++; continue; }
        keep.push(e);
      }
      s.requests = keep; return moved;
    },
    deleteRequests(senderId) { for (const e of s.requests) if (e.data.sender.id === senderId) remember(e.id); s.requests = s.requests.filter(e => e.data.sender.id !== senderId); },
    addSent(env, peer) { if (!s.box.envelopes.some(e => e.id === env.id)) s.box.envelopes.push(env); s.accept(peer); },
    rollover,
    async save() {
      pruneGone(); rollover(); s.lastError = '';
      try { await writeOlder(); } catch (e) { if (!isQuota(e)) s.lastError = 'Older messages could not be saved.'; }
      for (let i = 0; i < 40; i++) {
        try { writeLocal(); return true; } catch (e) {
          if (!isQuota(e)) { s.lastError = 'This browser did not save the chat (' + (e?.message || 'storage error') + '). It stays open in this tab.'; return false; }
          if (older.separate && s.box.envelopes.length) {
            const oldest = new Set([...s.box.envelopes].sort((a, b) => created(a) - created(b)).slice(0, 50).map(e => e.id));
            s.older.push(...s.box.envelopes.filter(e => oldest.has(e.id))); s.box.envelopes = s.box.envelopes.filter(e => !oldest.has(e.id)); s.olderDirty = true;
            try { await writeOlder(); continue; } catch {  }
          }
          if (!older.separate && s.older.length) { const drop = [...s.older].sort((a, b) => created(a) - created(b)).slice(0, 50); drop.forEach(x => remember(x.id)); const d = new Set(drop.map(x => x.id)); s.older = s.older.filter(x => !d.has(x.id)); try { await older.put(s.older); } catch {} continue; }
          if (s.requests.length) { const drop = [...s.requests].sort((a, b) => created(a) - created(b)).slice(0, 20); drop.forEach(x => remember(x.id)); const d = new Set(drop.map(x => x.id)); s.requests = s.requests.filter(x => !d.has(x.id)); continue; }
          const ks = Object.keys(s.gone); if (ks.length > 100) { ks.sort((a, b) => s.gone[a] - s.gone[b]).slice(0, Math.ceil(ks.length / 4)).forEach(k => delete s.gone[k]); continue; }
          break;
        }
      }
      s.lastError = 'This browser\'s storage is full, so the chat could not be saved. It stays open in this tab; free some space in the browser to keep it.';
      return false;
    },
  });
  return s;
}

export async function pullInbox(idn, store, { fetchPage, contacts, blocked, pages = 10, now = () => Date.now() }) {
  let lists;
  try { lists = { contacts: contacts(), blocked: blocked(), accepted: store.accepted }; }
  catch { throw new Error('Contacts or the block list could not be read, so no messages were imported. Trying again shortly.'); }
  const out = { added: 0, requests: 0, dropped: 0, done: false };
  out.added += store.promote(lists);
  for (let i = 0; i < pages; i++) {
    const page = await fetchPage(store.box.cursor);
    let prev = store.box.cursor;
    for (const m of page.messages) {
      if (!Number.isSafeInteger(m.cursor) || m.cursor <= prev || m.cursor > page.cursor || !m.envelope) throw new Error('Inbox ordering is invalid; nothing was skipped.');
      prev = m.cursor;
      const env = m.envelope; if (!validEnv(env) || store.known(env.id)) continue;
      let o; try { o = await openDirect(idn, env, now()); } catch { continue; }
      const d = store.admit(env, o.from.id, o.outgoing, lists);
      if (d === 'chat') out.added++; else if (d === 'request') out.requests++; else if (d === 'blocked') out.dropped++;
    }
    if (prev !== page.cursor && page.messages.length) throw new Error('Inbox cursor does not match its messages.');
    store.box.cursor = page.cursor;
    if (page.messages.length < 30) { out.done = true; break; }
  }
  await store.save();
  return out;
}
