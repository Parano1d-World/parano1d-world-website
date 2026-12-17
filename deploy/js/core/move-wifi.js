import * as M from './move.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const enc = new TextEncoder(), dec = new TextDecoder();
export const HELLO_MS = 10_000, WAIT_MS = 10 * 60_000;

export function appLink() {
  let id = null, buf = new Uint8Array(0), state = 'idle', error = '';
  const j = async (path, body) => { const r = await fetch('/local/move/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }); return r.json(); };
  return {
    async open() { const r = await j('listen', {}); if (!r.ok) throw new Error(r.error || 'Could not listen on this network.'); id = r.session; return r.endpoints; },
    async pull() { if (!id) return; const r = await j('poll?s=' + id); state = r.state; error = r.error || ''; if (r.data) buf = M.concat(buf, Uint8Array.from(atob(r.data), c => c.charCodeAt(0))); },
    take(n) { const out = buf.slice(0, n); buf = buf.slice(n); return out; },
    peek: () => buf, status: () => ({ state, error }),
    async write(bytes) { for (let i = 0; i < bytes.length; i += 1 << 20) { let s = ''; const part = bytes.subarray(i, i + (1 << 20)); for (let k = 0; k < part.length; k += 0x8000) s += String.fromCharCode(...part.subarray(k, k + 0x8000)); const r = await j('send', { s: id, data: btoa(s) }); if (!r.ok) throw new Error('The connection closed.'); } },
    async close() { if (id) await j('close', { s: id }).catch(() => {}); id = null; },
  };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(link, test, ms, what) {
  const end = Date.now() + ms;
  for (;;) { await link.pull(); const v = test(); if (v) return v; const st = link.status();
    if (['closed', 'refused', 'expired', 'error', 'peer-closed'].includes(st.state) && !test()) throw new Error(st.error || 'The other device closed the connection. Start again.');
    if (Date.now() > end) throw new Error(what); await sleep(150); }
}
async function readLine(link, ms) {
  const b = await until(link, () => { const p = link.peek(), i = p.indexOf(10); return i >= 0 && i <= 200 ? i + 1 : (p.length > 201 ? -1 : 0); }, ms, 'Someone else on this network connected. Start again.');
  if (b < 0) throw new Error('Someone else on this network connected. Start again.');
  return dec.decode(link.take(b)).replace(/\n$/, '');
}
function recordEnd(p, from = 0) { if (p.length < from + 5) return 0; const n = new DataView(p.buffer, p.byteOffset + from).getUint32(0); if (n < 16 || n > 65536 + 16) return -1; return p.length >= from + 5 + n ? from + 5 + n : 0; }
async function readRecord(link, ms, what) { const e = await until(link, () => recordEnd(link.peek()), ms, what); if (e < 0) throw new Error('The other device sent something unreadable. Start again.'); return link.take(e); }
async function readStream(link, ms, onProgress) {
  let pos = 0;
  const e = await until(link, () => { const p = link.peek(); for (;;) { const x = recordEnd(p, pos); if (x <= 0) { onProgress?.(p.length); return x < 0 ? -1 : 0; } const final = p[pos + 4] === 1; pos = x; if (final) return pos; } }, ms, 'The transfer stopped. Start again.');
  if (e < 0) throw new Error('The other device sent something unreadable. Start again.');
  return link.take(e);
}

export async function receive(link, ui) {
  const sid = crypto.getRandomValues(new Uint8Array(16)), k = await M.newKeys(), eps = await link.open();
  try {
    ui.showQr(M.offerText(sid, k.pub, 't', 'desktop', eps));
    await until(link, () => link.status().state === 'connected' || link.peek().length > 0, WAIT_MS, 'Nobody connected within 10 minutes. Start again.');
    const pubS = await M.parseHello(await readLine(link, HELLO_MS), sid); if (!pubS) throw new Error('Someone else on this network connected. Start again.');
    const ks = await M.session(await M.ecdh(k.priv, pubS), sid, k.pub, pubS);
    ui.showMyCode(ks.code);
    for (;;) { const typed = await ui.askTheirCode(); if (M.sameCode(typed, ks.senderCode)) break; ui.wrongCode?.(); }
    ui.codeOk?.('Codes match. Receiving your wallets…');
    await link.write(await M.control(ks.kRS, M.READY, 0));
    const stream = await readStream(link, WAIT_MS, ui.progress);
    const bundle = await M.decompress(await M.openStream(ks.kSR, stream));
    return { bundle, done: async () => { await link.write(await M.control(ks.kRS, M.DONE, 1)); } };
  } catch (e) { await link.close(); throw e; }
}
export async function send(link, ui, makeBundle) {
  const sid = crypto.getRandomValues(new Uint8Array(16)), k = await M.newKeys(), eps = await link.open();
  try {
    ui.showQr(M.senderOfferText(sid, k.pub, eps));
    await until(link, () => link.status().state === 'connected' || link.peek().length > 0, WAIT_MS, 'Nobody connected within 10 minutes. Start again.');
    const pubR = await M.parseHello(await readLine(link, HELLO_MS), sid); if (!pubR) throw new Error('Someone else on this network connected. Start again.');
    const ks = await M.session(await M.ecdh(k.priv, pubR), sid, pubR, k.pub);
    for (;;) { const typed = await ui.askTheirCode(); if (M.sameCode(typed, ks.code)) break; ui.wrongCode?.(); }
    ui.codeOk?.('Code matches.');
    ui.showMyCode(ks.senderCode);
    const ready = await readRecord(link, WAIT_MS, 'The phone did not confirm the code. Start again.');
    if (!(await M.isControl(ks.kRS, ready, M.READY, 0))) throw new Error('The phone did not confirm. Start again.');
    const bytes = await makeBundle(); let packed;
    try { packed = await M.compress(bytes); } finally { bytes.fill(0); }
    await link.write(await M.sealStream(ks.kSR, packed)); packed.fill(0);
    const done = await readRecord(link, WAIT_MS, 'The phone did not say it finished. Check it, then start again.');
    if (!(await M.isControl(ks.kRS, done, M.DONE, 1))) throw new Error('The phone did not say it finished.');
    await link.close(); return true;
  } catch (e) { await link.close(); throw e; }
}
export { enc };
