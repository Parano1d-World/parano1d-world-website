import { Sponge, tagIv, decodeAddress, encodeAddress } from './noid-keys.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

const PROGRAM_STEPS = 16, OBJECT_VERSION = 3, CLAIM_CLOSE = 2, RECOVERY_CLOSE = 8;
const OPENING_BYTES = 8 + 2 + PROGRAM_STEPS * 32 + 16 + 4 * 32 + 8 + 25;
const TX_BODY_WIRE_SIZE = 323, TX_INPUTS = 8;
const START = 1 << 10, END = 1 << 11, CONTRACT = 1 << 12, TERMINAL = 1 << 13, OUT0 = 1 << TX_INPUTS;
const leU128 = (b, o) => { let v = 0n; for (let i = 15; i >= 0; i--) v = (v << 8n) | BigInt(b[o + i]); return v; };
const fields = a => [leU128(a, 0), leU128(a, 16)];
const le = (v, n) => { const o = new Uint8Array(n); let x = BigInt(v); for (let i = 0; i < n; i++) { o[i] = Number(x & 0xffn); x >>= 8n; } return o; };
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
const u64 = (v, what) => { const n = BigInt(v); if (n < 0n || n >= 1n << 64n) throw new Error('Invalid ' + what); return n; };
const addr = (s, what) => { const b = decodeAddress(String(s || '')); if (!b) throw new Error('Invalid ' + what + ' address'); return b; };

function codeId() { const sp = new Sponge(tagIv('CNTCODE_')); for (let i = 0; i < PROGRAM_STEPS; i++) { sp.absorb(0n); sp.absorb(0n); } return sp.finalizeNoPad(); }
let CODE;

export function escrowOpening({ buyer, seller, deadline, maxFee }) {
  const b = addr(buyer, 'buyer'), s = addr(seller, 'seller'), d = u64(deadline, 'deadline'), f = u64(maxFee, 'fee limit');
  if (hex(b) === hex(s)) throw new Error('Buyer and seller must be different wallets');
  CODE ||= codeId();
  const pol = new Sponge(tagIv('CNTPOL__')), [c0, c1] = fields(CODE), [b0, b1] = fields(b), [s0, s1] = fields(s);
  for (const [x, y] of [[c0, c1], [d, b0], [b1, s0], [s1, s0], [s1, b0], [b1, BigInt(OBJECT_VERSION)], [f, 0n], [0n, BigInt(CLAIM_CLOSE | RECOVERY_CLOSE)]]) { pol.absorb(x); pol.absorb(y); }
  const [p0, p1] = fields(pol.finalizeNoPad()), obj = new Sponge(tagIv('CNTOBJ__'));
  obj.absorb(p0); obj.absorb(p1); obj.absorb(0n); obj.absorb(0n);
  const root = obj.finalizeNoPad();
  const bytes = new Uint8Array(OPENING_BYTES); let o = 0; const put = a => { bytes.set(a, o); o += a.length; };
  put(new TextEncoder().encode('NOIDOBJ3')); put(le(OBJECT_VERSION, 2)); o += PROGRAM_STEPS * 32 + 16;
  put(b); put(s); put(le(d, 8)); put(s); put(b); put(le(f, 8)); put(le(0, 8)); put(le(0, 8)); bytes[o++] = CLAIM_CLOSE | RECOVERY_CLOSE;
  return { address: encodeAddress(root), openingHex: hex(bytes), buyer: encodeAddress(b), seller: encodeAddress(s), deadline: Number(d), maxFee: Number(f) };
}

export function parseEscrow(openingHex) {
  const b = unhex(String(openingHex || '')); if (b.length !== OPENING_BYTES || hex(b.slice(0, 10)) !== hex(new TextEncoder().encode('NOIDOBJ3')) + '0300') throw new Error('Not an escrow');
  if (b.slice(10, 10 + PROGRAM_STEPS * 32 + 16).some(x => x)) throw new Error('Not an escrow');
  let o = 10 + PROGRAM_STEPS * 32 + 16; const take = n => b.slice(o, (o += n)), num = x => Number(leU128([...x, ...new Uint8Array(16 - x.length)], 0));
  const claim = take(32), recovery = take(32), deadline = num(take(8)), cr = take(32), rr = take(32), maxFee = num(take(8)), minRet = num(take(8)), maxPay = num(take(8)), modes = b[o];
  if (hex(cr) !== hex(recovery) || hex(rr) !== hex(claim) || minRet || maxPay || modes !== (CLAIM_CLOSE | RECOVERY_CLOSE)) throw new Error('Not a store escrow');
  const e = escrowOpening({ buyer: encodeAddress(claim), seller: encodeAddress(recovery), deadline, maxFee }); if (e.openingHex !== hex(b)) throw new Error('Not a store escrow'); return e;
}

export function escrowCall(e, { input, outSlot, fee, anchorHex, height }) {
  const f = u64(fee, 'fee'), amount = u64(input.amount, 'amount'); if (f > BigInt(e.maxFee)) throw new Error('The network fee is above this escrow’s limit'); if (amount <= f) throw new Error('The escrow is smaller than the fee');
  const anchor = unhex(String(anchorHex || '')); if (anchor.length !== 32) throw new Error('Invalid epoch anchor');
  const body = new Uint8Array(TX_BODY_WIRE_SIZE); let o = 0; const put = a => { body.set(a, o); o += a.length; };
  put(anchor); put(le(f, 8)); put(decodeAddress(e.address));
  put(le(input.slot_index, 4)); put(le(amount, 8)); put(le(input.creation_id, 8)); o += 7 * 20;
  const release = Number(height) < e.deadline;
  put(le(outSlot, 4)); put(le(amount - f, 8)); put(decodeAddress(release ? e.seller : e.buyer)); o += 44;
  put(le(1 | OUT0 | START | END | CONTRACT | TERMINAL, 2)); body[o++] = 0;
  return { operation: { pages_hex: hex(body), opening_hex: e.openingHex, call_height: String(u64(height, 'height')) }, signer: release ? e.buyer : e.seller, recipient: release ? e.seller : e.buyer, release };
}
