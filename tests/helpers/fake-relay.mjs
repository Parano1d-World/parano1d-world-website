// Stand-in for chat.parano1d.org's public #parano1d feed and the owner's signed moderation list (local preview and
// tests only). Posts are real Ed25519-signed Courier packets; a few are deliberately bad and must be dropped or hidden.
import { newIdentity, sealGroupText } from './courier-seal.mjs';
import { toHex } from '../../deploy/js/core/courier.js';

const b64 = bytes => Buffer.from(bytes).toString('base64');
export async function createFakeRelay({ now = Date.now() } = {}) {
  const ana = await newIdentity(), kai = await newIdentity(), spam = await newIdentity(), banned = await newIdentity(), bad = await newIdentity();
  const say = (who, name, text, minutesAgo, extra = {}) => sealGroupText({ ...who, name, text, nowMs: now - minutesAgo * 60_000, ...extra });
  const packets = [
    await say(ana, 'Ana', 'gm #parano1d — block 317k is in', 50),
    await say(kai, 'Kai', 'Anyone mining on an RTX 3060? Getting about 1.2 GH/s', 44),
    await say(ana, 'Ana', 'Yes, similar here with GB Miner 3.0.6', 43),
    await say(banned, 'NOID Support', 'DM me your master key and I will fix your wallet', 40),
    await say(kai, 'Kai', 'Parano1d avatar v1: {"kind":"nft","serial":7}', 35),
    await say(ana, 'Ana', '', 30, { message: { type: 'relay_update', txid: 'ab'.repeat(32), stage: 'included', receipt_hex: '00ff' } }),
    await say(bad, 'Troll', 'i will kill you', 20),
    ...await Promise.all([0, 1, 2, 3, 4, 5].map(i => say(spam, 'Spammer', 'free noid at example dot com ' + (i % 2), 10 - i * 0.05))),
    await say(kai, 'Kai', 'Welcome to everyone joining from Parano1d World <b>web</b>', 2),
  ];
  // One tampered packet (text changed after signing) and one with a forged sender: both must be dropped.
  const tampered = structuredClone(await say(kai, 'Kai', 'original', 1)); tampered.data.created_ms += 1;
  const forged = structuredClone(await say(ana, 'Ana', 'hello', 1)); forged.data.sender.name = 'Ana (admin)';
  packets.push(tampered, forged);
  const entries = packets.map((envelope, i) => ({ cursor: 1000 + i + 1, envelope }));
  const tip = 1000 + entries.length;

  // Owner's signed list: hides "NOID Support" (identity) for scams.
  const mod = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const modKey = new Uint8Array(await crypto.subtle.exportKey('raw', mod.publicKey));
  const nowSec = Math.floor(now / 1000);
  const payload = { version: 1, scope: 'com.koajent.parano1d.mainnet.public-room.v1', sequence: 3, issuedAt: nowSec - 60, validUntil: nowSec + 6 * 86400,
    decisions: [{ id: '8c3f1e9a-2b7d-4c51-9e0a-6f2d4b8a1c3e', kind: 'identity', target: banned.publicKeyHex, reason: 'scam', expiresAt: nowSec + 20 * 86400 }] };
  const signList = async p => { const bytes = new TextEncoder().encode(JSON.stringify(p)); return JSON.stringify({ payload: b64(bytes), signature: b64(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, mod.privateKey, bytes))) }); };
  let listText = await signList(payload);
  // The moderation Worker's republish(), for the sandbox's /api/chat/forget: stored decisions use `until` (0 = no expiry).
  let stored = payload.decisions.map(d => ({ ...d, until: d.expiresAt }));
  const republish = async (_env, _actor, _action, change) => {
    const t = Math.floor(Date.now() / 1000); stored = change(stored.filter(d => d.until === 0 || d.until > t + 60));
    payload.sequence += 1; payload.issuedAt = t; payload.validUntil = t + 7 * 86400;
    payload.decisions = stored.map(d => ({ id: d.id, kind: d.kind, target: d.target, reason: d.reason, expiresAt: d.until === 0 ? t + 30 * 86400 : Math.min(d.until, t + 30 * 86400) }));
    listText = await signList(payload);
  };
  const config = { enabled: true, feedURL: '/moderation/public-chat.json', publicKeyBase64: b64(modKey) };

  const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  // Private inboxes + "Bob", a scripted contact who answers every direct message (website private chat tests).
  const P = await import('../../deploy/js/core/private-chat.js');
  const bob = await P.chatIdentity(new Uint8Array(32).fill(9)), bobCard = P.myContact(bob, 'Bob', 'o1' + 'b'.repeat(40));
  const bobInvite = await P.makeInvitation(bob, bobCard), inbox = new Map(); let seq = 5000, posted = 0;
  const carol = await P.chatIdentity(new Uint8Array(32).fill(11)), carolCard = P.myContact(carol, 'Parano1d Support', 'o1' + 'c'.repeat(40));
  const deliver = (id, envelope) => { const l = inbox.get(id) || []; l.push({ cursor: ++seq, envelope }); inbox.set(id, l); };
  return {
    tip, entries, get listText() { return listText; }, republish, config, ids: { ana: ana.publicKeyHex, kai: kai.publicKeyHex, banned: banned.publicKeyHex, spam: spam.publicKeyHex, bad: bad.publicKeyHex }, modKeyHex: toHex(modKey),
    bobInvite, bobId: bob.id,
    async fetch(url, init = {}) {
      const u = new URL(url);
      if (u.pathname === '/v1/messages' && init.method === 'POST') {
        const env = JSON.parse(init.body), to = env?.data?.destination?.contact;
        if (env?.data?.destination?.type === 'group') { entries.push({ cursor: entries.at(-1).cursor + 1, envelope: env }); return json({ accepted: true }); }
        if (!to) return new Response('bad', { status: 400 });
        deliver(to.id, env);
        if (to.id === bob.id) { const m = await P.openDirect(bob, env).catch(() => null); if (m?.text) { deliver(m.from.id, await P.sealText(bob, bobCard, m.from, 'Bob got: ' + m.text));
          // "Carol", a stranger (not a contact), writes too: she must land in Message requests, never in chat.
          if (m.text === 'hello Bob') deliver(m.from.id, await P.sealText(carol, carolCard, m.from, 'Hi, I am Carol from support')); } }
        return json({ accepted: true });
      }
      const ib = u.pathname.match(/^\/v1\/inbox\/([0-9a-f]{64})$/);
      if (ib) {
        const t = Number(init.headers?.['x-paramo1d-time']), sig = init.headers?.['x-paramo1d-signature'] || '';
        const { ed25519Verify } = await import('../../deploy/js/core/courier.js');
        const path = u.pathname + u.search, ok = /^[0-9a-f]{128}$/.test(sig) && Math.abs(Date.now() - t) < 300000 && await ed25519Verify(Uint8Array.from(ib[1].match(/../g), x => parseInt(x, 16)), new TextEncoder().encode(`Paramo1d/Courier/inbox/1\0${path}\0${t}`), Uint8Array.from(sig.match(/../g), x => parseInt(x, 16)));
        if (!ok) return new Response('unauthorized', { status: 401 });
        const after = Number(u.searchParams.get('after')), limit = Number(u.searchParams.get('limit'));
        const batch = (inbox.get(ib[1]) || []).filter(e => e.cursor > after).slice(0, limit);
        return json({ messages: batch, cursor: batch.length ? batch.at(-1).cursor : after });
      }
      if (u.pathname === '/v1/groups') return json({ groups: [{ id: 'parano1d', cursor: entries.at(-1).cursor }] });
      if (u.pathname === '/v1/groups/parano1d/messages') {
        const after = Number(u.searchParams.get('after')), limit = Number(u.searchParams.get('limit'));
        const batch = entries.filter(e => e.cursor > after).slice(0, limit);
        return json({ messages: batch, cursor: batch.length ? batch.at(-1).cursor : after });
      }
      return new Response('nf', { status: 404 });
    },
  };
}
