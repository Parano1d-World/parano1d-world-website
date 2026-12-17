import * as V from './vault.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { canonical } from './move.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { deriveAddress, hexToMaster } from '../engine/noid-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { listAccounts, addAccount } from './accounts.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { KEYS, load, save } from './store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { privacy, setLevel } from './privacy-level.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isPublicAddress, normalizeAddress } from './validation.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { openDmStore, peerOf } from './dm-store.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const APP = '2.5.3', WEB_THEMES = ['system', 'dark', 'light', 'cyber', 'terminal', 'world'];
const HEX64 = /^[0-9a-f]{64}$/;
const b64bytes = s => { if (typeof s !== 'string' || s.length > 4 * 1024 * 1024 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('b64'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const canonicalBytes = v => new TextEncoder().encode(canonical(v));
const nameOk = s => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 40;

export async function buildBundle({ password, passphrase = null, contacts = [], pendingFor = () => ({ count: 0 }) }) {
  const ws = await V.wallets(); if (!ws.length) throw new Error('There is no wallet on this device to move.');
  for (const w of ws) for (const a of w.addresses || []) if (pendingFor(a.address).count) throw new Error('A payment from this device may still settle. Wait until it confirms, then move.');
  const wallets = [];
  for (const w of ws) {
    const { masterHex } = await V.revealBackup(w.id, password, passphrase);
    wallets.push({ master_hex: masterHex, address: w.addresses[0].address, name: w.nickname, verified: true, hidden: false, created_ms: Number(w.created) || Date.now(),
      accounts: w.addresses.map(a => ({ index: a.index, address: a.address, name: a.index === 0 ? w.nickname : `Account ${a.index + 1}`, used: a.index === 0 })), selected_account: 0 });
  }
  const chats = [];
  for (const w of ws) {
    let idn; try { idn = await V.chatIdentityOf(w.id); } catch { continue; }
    const st = await openDmStore(idn.id); let reads = {}; try { reads = JSON.parse(localStorage.getItem('p1w_dm_read_v1_' + idn.id) || '{}') || {}; } catch {}
    const packets = [], read = [];
    for (const [box, list] of [['main', st.box.envelopes], ['older', st.older], ['requests', st.requests]]) for (const e of list) {
      const contact = peerOf(e, idn.id), at = Number(e.data?.created_ms) || 0; if (!contact || !at || !HEX64.test(e.id)) continue;
      packets.push({ id: e.id, contact, received: e.data?.sender?.id !== idn.id, date_ms: at, envelope: b64(canonicalBytes(e)), box });
      if (box !== 'requests' && at <= (Number(reads[contact]) || 0)) read.push(e.id);
    }
    if (!packets.length) continue;
    chats.push({ identity: idn.id, packets, read, accepted: [...st.accepted].slice(0, 5000), order: [], archived: [], cursor: String(Math.max(0, Number(st.box.cursor) || 0)) });
  }
  const own = new Set(wallets.flatMap(w => w.accounts.map(a => a.address)));
  const order = wallets.map(w => w.address), kp = (await V.keyPassphrase()).on;
  return { v: 1, kind: 'p1w-bundle', created_ms: Date.now(), source: { platform: 'web', edition: 'website', app: APP },
    wallets, selected: order[0], default: order[0], order, key_passphrase: kp,
    watch_only: listAccounts().map(a => a.address).filter(a => !own.has(a)),
    contacts: contacts.filter(c => c.invitation).map(c => ({ invitation: c.invitation, approved_ms: Number(c.added) || Date.now() })),
    favorite_contacts: contacts.filter(c => c.favorite && HEX64.test(c.chatId || '')).map(c => c.chatId).slice(0, 250), ...(chats.length ? { chats } : {}),
    address_book: [], profile: {},
    settings: { appearance: String(load(KEYS.theme, 'system') || 'system'), hide_balances: load(KEYS.mask, false) === true, privacy_level: privacy().level, chat_auto_translate: false } };
}

export function checkBundle(b) {
  if (!b || b.v !== 1 || b.kind !== 'p1w-bundle' || !Array.isArray(b.wallets) || b.wallets.length > 64) throw new Error('This is not a Parano1d move.');
  const wallets = b.wallets.map((w, i) => {
    if (!/^[0-9a-f]{64}$/i.test(w?.master_hex || '') || !isPublicAddress(w.address || '')) throw new Error(`Wallet ${i + 1} is malformed. Nothing was saved.`);
    const m = hexToMaster(w.master_hex);
    try {
      if (deriveAddress(m, 0) !== normalizeAddress(w.address)) throw new Error(`Wallet ${i + 1}'s key does not produce its address. Nothing was saved.`);
      for (const a of Array.isArray(w.accounts) ? w.accounts : []) {
        if (!Number.isSafeInteger(a?.index) || a.index < 0 || a.index > 1000 || !isPublicAddress(a.address || '') || deriveAddress(m, a.index) !== normalizeAddress(a.address)) throw new Error(`An account of wallet ${i + 1} does not match its key. Nothing was saved.`);
      }
    } finally { m.fill(0); }
    return { hex: w.master_hex.toLowerCase(), address: normalizeAddress(w.address), name: nameOk(w.name) ? w.name.trim().slice(0, 40) : `Wallet ${i + 1}` };
  });
  const seen = new Set(); for (const w of wallets) { if (seen.has(w.address)) throw new Error('The move lists the same wallet twice. Nothing was saved.'); seen.add(w.address); }
  const watch = (Array.isArray(b.watch_only) ? b.watch_only : []).filter(a => isPublicAddress(a)).map(normalizeAddress).slice(0, 50);
  const contacts = (Array.isArray(b.contacts) ? b.contacts : []).filter(c => typeof c?.invitation === 'string' && c.invitation.length <= 8192).slice(0, 500);
  const s = b.settings && typeof b.settings === 'object' ? b.settings : {};
  const chats = (Array.isArray(b.chats) ? b.chats : []).filter(c => HEX64.test(c?.identity || '') && Array.isArray(c.packets)).slice(0, 64).map(c => ({ identity: c.identity,
    packets: c.packets.slice(0, 20000).map(p => { try { const env = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b64bytes(p.envelope)));
      return env && HEX64.test(env.id || '') && env.id === p.id && env.data && typeof env.data === 'object' && typeof env.signature === 'string' ? { env, box: ['main', 'older', 'requests'].includes(p.box) ? p.box : 'requests' } : null; } catch { return null; } }).filter(Boolean),
    accepted: (Array.isArray(c.accepted) ? c.accepted : []).filter(x => HEX64.test(x || '')),
    read: new Set((Array.isArray(c.read) ? c.read : []).filter(x => typeof x === 'string' && x.length <= 128)) }));
  return { wallets, watch, contacts, chats, keyPassphrase: b.key_passphrase === true, source: String(b.source?.platform || ''),
    settings: { theme: WEB_THEMES.includes(s.appearance) ? s.appearance : null, mask: typeof s.hide_balances === 'boolean' ? s.hide_balances : null, privacy: ['private', 'fast'].includes(s.privacy_level) ? s.privacy_level : null } };
}

export async function planImport(plan) {
  const have = new Set((await V.wallets()).flatMap(w => (w.addresses || []).map(a => a.address)));
  const add = plan.wallets.filter(w => !have.has(w.address)), skip = plan.wallets.length - add.length, room = V.MAX_WALLETS - (await V.wallets()).length;
  return { add, skip, room, fresh: have.size === 0 };
}

export async function importPlan(plan, { password = null, pin, importInvitations = async () => ({ added: 0, refused: 0 }), registerAccount = () => {} }) {
  const { add, skip, room, fresh } = await planImport(plan);
  if (add.length > room) throw new Error(`This device can hold ${V.MAX_WALLETS} wallets; the move has ${add.length} new ones and there is room for ${room}. Nothing was saved.`);
  let made = 0;
  for (const [i, w] of add.entries()) {
    const r = fresh && i === 0 ? await V.setup({ password, pin, nickname: w.name, importHex: w.hex }) : await V.addWallet({ pin, nickname: w.name, role: 'other', importHex: w.hex });
    if (r?.wallet) registerAccount(r.wallet); made++;
  }
  let watched = 0; const known = new Set(listAccounts().map(a => a.address));
  for (const a of plan.watch) { if (known.has(a)) continue; const r = addAccount({ nickname: 'Watched', address: a, role: 'other' }); if (r.ok) { watched++; known.add(a); } }
  const c = await importInvitations(plan.contacts);
  let messages = 0;
  for (const w of await V.wallets()) {
    if (!plan.wallets.some(x => (w.addresses || []).some(a => a.address === x.address))) continue;
    const idn = await V.chatIdentityOf(w.id), mine = plan.chats.filter(c => c.identity === idn.id); if (!mine.length) continue;
    const store = await openDmStore(idn.id); let n = 0;
    for (const c of mine) {
      for (const { env, box } of c.packets) { if (store.known(env.id)) continue; (box === 'main' ? store.box.envelopes : box === 'older' ? store.older : store.requests).push(env); if (box === 'older') store.olderDirty = true; n++; }
      c.accepted.forEach(id => store.accept(id));
      let reads = {}; try { reads = JSON.parse(localStorage.getItem('p1w_dm_read_v1_' + idn.id) || '{}') || {}; } catch {}
      let moved = false; for (const { env } of c.packets) if (c.read.has(env.id)) { const who = peerOf(env, idn.id), at = Number(env.data?.created_ms) || 0; if (who && at > (Number(reads[who]) || 0)) { reads[who] = at; moved = true; } }
      if (moved) try { localStorage.setItem('p1w_dm_read_v1_' + idn.id, JSON.stringify(reads)); } catch {}
    }
    if (n) { await store.save(); messages += n; }
  }
  if (fresh) { if (plan.settings.theme) save(KEYS.theme, plan.settings.theme); if (plan.settings.mask !== null) save(KEYS.mask, plan.settings.mask); if (plan.settings.privacy) setLevel(plan.settings.privacy); }
  return { wallets: made, skipped: skip, watched, contacts: c.added, refusedContacts: c.refused, messages };
}
