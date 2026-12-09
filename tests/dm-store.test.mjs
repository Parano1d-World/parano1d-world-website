// Private chat audit fixes (176/177, R1–R5; plans/website-audit-fixes.md §5): the inbound gate, message requests,
// storage that never jams, and fail-closed payment approvals.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as P from '../deploy/js/core/private-chat.js';
import { openDmStore, pullInbox, PER_CONVO, ROLL_TO, REQ_PER_SENDER, GONE_MS } from '../deploy/js/core/dm-store.js';
import { approvalOk, reviewDigest } from '../deploy/js/core/payment-approval.js';

const id = async n => { const i = await P.chatIdentity(new Uint8Array(32).fill(n)); return { i, c: P.myContact(i, 'P' + n, 'o1' + String.fromCharCode(96 + n).repeat(40)) }; };
const ME = await id(1), FRIEND = await id(2), STRANGER = await id(3), OLDPAL = await id(4), BAD = await id(5);
const seal = (from, text, at = Date.now()) => P.sealText(from.i, from.c, ME.c, text, at);
const memStorage = (limit = Infinity) => { const m = new Map(); const size = () => [...m.values()].reduce((s, v) => s + v.length, 0);
  return { m, getItem: k => m.has(k) ? m.get(k) : null, removeItem: k => m.delete(k),
    setItem(k, v) { v = String(v); const before = m.get(k); m.set(k, v); if (size() > limit) { before === undefined ? m.delete(k) : m.set(k, before); const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } } }; };
const memOlder = () => { let list = []; return { separate: true, get: async () => list, put: async l => { list = [...l]; }, peek: () => list }; };
/** A fake relay inbox: pages of 30 with strictly increasing cursors. */
const relay = envs => { const msgs = envs.map((envelope, k) => ({ cursor: k + 1, envelope })); return {
  push: e => msgs.push({ cursor: msgs.length + 1, envelope: e }),
  fetchPage: async after => { const page = msgs.filter(m => m.cursor > after).slice(0, 30); return { cursor: page.length ? page.at(-1).cursor : after, messages: page }; },
  get tip() { return msgs.length; } }; };
const lists = (contacts = [], blocked = []) => ({ contacts: () => new Set(contacts), blocked: () => new Set(blocked) });

test('blocked sender: not stored or shown, cursor advances, a resend is ignored even after unblocking (inbox)', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  const e = await seal(BAD, 'hi'), r = relay([e]);
  const out = await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([], [BAD.i.id]) });
  assert.equal(out.dropped, 1); assert.equal(st.box.envelopes.length, 0); assert.equal(st.requests.length, 0); assert.equal(st.box.cursor, 1);
  r.push(e); // the same envelope again, after unblocking
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists() });
  assert.equal(st.box.envelopes.length + st.requests.length, 0); assert.equal(st.box.cursor, 2);
});

test('blocking a contact drops new messages but keeps saved history (hidden, restorable) and discards their requests', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  const r = relay([await seal(FRIEND, 'old one')]);
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([FRIEND.i.id]) });
  assert.equal(st.box.envelopes.length, 1);
  r.push(await seal(FRIEND, 'after block'));
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([FRIEND.i.id], [FRIEND.i.id]) });
  assert.equal(st.box.envelopes.length, 1, 'saved history kept (the UI hides it while blocked)'); assert.equal(st.box.cursor, 2);
});

test('a stranger goes to Message requests (no badge); after adding them as a contact it moves into chat', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  const r = relay([await seal(STRANGER, 'hello?')]);
  const o = await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists() });
  assert.equal(o.requests, 1); assert.equal(o.added, 0, 'nothing enters chat, so no unread badge'); assert.equal(st.requests.length, 1);
  const o2 = await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([STRANGER.i.id]) });
  assert.equal(st.requests.length, 0); assert.equal(st.box.envelopes.length, 1); assert.equal(o2.added, 1); assert.ok(st.accepted.has(STRANGER.i.id));
});

test('sending a message accepts that person', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  st.addSent(await P.sealText(ME.i, ME.c, STRANGER.c, 'hi there'), STRANGER.i.id); await st.save();
  const r = relay([await seal(STRANGER, 'reply')]);
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists() });
  assert.equal(st.requests.length, 0); assert.equal(st.box.envelopes.length, 2);
});

test('a flood of 600 from one stranger: a contact still gets through, requests stay ≤ 20, the inbox reaches the end', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  const envs = []; const t0 = Date.now() - 600_000;
  for (let k = 0; k < 600; k++) { envs.push(await seal(STRANGER, 'spam ' + k, t0 + k)); if (k === 300) envs.push(await seal(FRIEND, 'real message', t0 + k)); }
  const r = relay(envs);
  for (let k = 0; k < 10 && st.box.cursor < r.tip; k++) await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([FRIEND.i.id]) });
  assert.equal(st.box.cursor, r.tip, 'reached the end');
  assert.ok(st.requests.length <= REQ_PER_SENDER); assert.equal(st.requests.length, 20);
  const got = await Promise.all(st.box.envelopes.map(e => P.openDirect(ME.i, e))); assert.deepEqual(got.map(m => m.text), ['real message']);
});

test('600 messages in one conversation: older ones roll over (viewable), sending and receiving still work', async () => {
  const older = memOlder(), storage = memStorage(), st = await openDmStore(ME.i.id, { storage, older });
  const t0 = Date.now() - 900_000;
  for (let k = 0; k < 600; k++) st.admit(await seal(FRIEND, 'n' + k, t0 + k), FRIEND.i.id, false, { contacts: new Set([FRIEND.i.id]), blocked: new Set(), accepted: st.accepted });
  assert.equal(await st.save(), true);
  assert.equal(st.box.envelopes.length, ROLL_TO); assert.equal(st.olderCount(FRIEND.i.id), 600 - ROLL_TO); assert.equal(older.peek().length, 200);
  const first = await P.openDirect(ME.i, older.peek().sort((a, b) => a.data.created_ms - b.data.created_ms)[0]); assert.equal(first.text, 'n0', 'the oldest is in Older messages, not deleted');
  const r = relay([await seal(FRIEND, 'new one')]); r.fetchPage; st.box.cursor = 0;
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([FRIEND.i.id]) });
  st.addSent(await P.sealText(ME.i, ME.c, FRIEND.c, 'and mine'), FRIEND.i.id); assert.equal(await st.save(), true);
  assert.ok(st.box.envelopes.length <= PER_CONVO);
  const again = await openDmStore(ME.i.id, { storage, older }); assert.equal(again.box.envelopes.length + again.older.length, 602);
});

test('upgrading existing saved chats keeps everything, including messages from people who are not contacts', async () => {
  const storage = memStorage(), saved = [await seal(OLDPAL, 'from before'), await seal(FRIEND, 'friend before')];
  storage.setItem('p1w_dm_v1_' + ME.i.id, JSON.stringify({ cursor: 7, envelopes: saved }));
  const st = await openDmStore(ME.i.id, { storage, older: memOlder() });
  assert.equal(st.box.envelopes.length, 2); assert.equal(st.box.cursor, 7); assert.ok(st.accepted.has(OLDPAL.i.id), 'already in history = accepted');
  const r = relay([]); for (let k = 0; k < 7; k++) r.push(saved[0]); r.push(await seal(OLDPAL, 'new from old pal'));
  await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists() });
  assert.equal(st.requests.length, 0); assert.equal(st.box.envelopes.length, 3);
  assert.deepEqual(JSON.parse(storage.getItem('p1w_dm_v1_' + ME.i.id)).envelopes.slice(0, 2).map(e => e.id), saved.map(e => e.id), 'saved history never moved or cut');
});

test('a storage-quota error rolls messages over instead of refusing; nothing is refused', async () => {
  const one = JSON.stringify(await seal(FRIEND, 'x')).length;
  const storage = memStorage(one * 60), older = memOlder(), st = await openDmStore(ME.i.id, { storage, older });
  const envs = []; for (let k = 0; k < 120; k++) envs.push(await seal(FRIEND, 'q' + k, Date.now() - 200_000 + k));
  const r = relay(envs);
  for (let k = 0; k < 6 && st.box.cursor < r.tip; k++) await pullInbox(ME.i, st, { fetchPage: r.fetchPage, ...lists([FRIEND.i.id]) });
  assert.equal(st.box.cursor, 120, 'the inbox still advanced'); assert.equal(st.lastError, '');
  assert.equal(st.box.envelopes.length + older.peek().length, 120, 'every message kept: main + Older messages');
  assert.ok(older.peek().length > 0);
  st.addSent(await P.sealText(ME.i, ME.c, FRIEND.c, 'still sending'), FRIEND.i.id); assert.equal(await st.save(), true);
});

test('deleted IDs expire after 8 days; damaged stores are set aside, the main history is kept', async () => {
  let t = Date.now(); const storage = memStorage();
  const st = await openDmStore(ME.i.id, { storage, older: memOlder(), now: () => t });
  const e = await seal(STRANGER, 'later deleted'); st.admit(e, STRANGER.i.id, false, { contacts: new Set(), blocked: new Set(), accepted: st.accepted });
  st.deleteRequests(STRANGER.i.id); assert.equal(st.known(e.id), true); t += GONE_MS + 1000; assert.equal(st.known(e.id), false);
  await st.save(); assert.equal(Object.keys(JSON.parse(storage.getItem('p1w_dm_gone_v1_' + ME.i.id))).length, 0, 'expired IDs pruned on save');
  storage.setItem('p1w_dm_v1_' + ME.i.id, JSON.stringify({ cursor: 3, envelopes: [await seal(FRIEND, 'keep me')] }));
  storage.setItem('p1w_dm_req_v1_' + ME.i.id, '{not json');
  const st2 = await openDmStore(ME.i.id, { storage, older: memOlder() });
  assert.equal(st2.requests.length, 0); assert.equal(storage.getItem('p1w_dm_req_v1_' + ME.i.id + '_damaged'), '{not json'); assert.equal(st2.box.envelopes.length, 1);
});

test('contacts or block list unreadable: nothing is imported and the cursor stays (retry later)', async () => {
  const st = await openDmStore(ME.i.id, { storage: memStorage(), older: memOlder() });
  const r = relay([await seal(FRIEND, 'wait')]);
  await assert.rejects(pullInbox(ME.i, st, { fetchPage: r.fetchPage, contacts: () => { throw new Error('x'); }, blocked: () => new Set() }), /could not be read/);
  assert.equal(st.box.cursor, 0); assert.equal(st.requests.length, 0);
});

test('approvals: a missing or empty recipient, amount, digest or source is refused (nothing signed)', async () => {
  const to = 'o1' + 'q'.repeat(40), amount = '1.5', digest = await reviewDigest({ to, amount });
  const good = { to, amount, digest, source: 'page' }, exp = { to, amount, digest };
  assert.equal(approvalOk(good, exp), true); assert.equal(approvalOk({ ...good, source: 'extension' }, exp), true);
  for (const k of ['to', 'amount', 'digest', 'source']) { assert.equal(approvalOk({ ...good, [k]: undefined }, exp), false, k + ' missing'); assert.equal(approvalOk({ ...good, [k]: '  ' }, exp), false, k + ' empty'); }
  assert.equal(approvalOk({ ...good, source: 'phone' }, exp), false, 'unknown source');
  assert.equal(approvalOk({ ...good, amount: '15' }, exp), false); assert.equal(approvalOk({ ...good, to: 'o1' + 'r'.repeat(40) }, exp), false);
  assert.equal(approvalOk(good, { to, amount }), false, 'nothing expected to compare against');
  assert.equal(approvalOk(null, exp), false); assert.equal(await reviewDigest({ to: '', amount }), null);
  assert.notEqual(await reviewDigest({ to, amount, fee: '0.001 NOID' }), digest, 'the digest covers what was shown');
});
