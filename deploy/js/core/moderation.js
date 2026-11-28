import { ed25519Verify, toHex } from './courier.js?v=20261122b-v252-cd9f3263c-4c2e42335e';

export const SCOPE = 'com.koajent.parano1d.mainnet.public-room.v1';
export const MAX_BYTES = 512_000;
export const REASONS = ['harassment', 'threats', 'hateful-content', 'sexual-content', 'scam', 'spam', 'privacy'];
const LABELS = { harassment: 'Harassment', threats: 'Threats', 'hateful-content': 'Hateful content', 'sexual-content': 'Sexually explicit content', scam: 'Scam or impersonation', spam: 'Spam', privacy: 'Exposure of private information' };
export const reasonLabel = code => LABELS[code] || 'Community rules';
const DAY = 86400;
const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const ID64 = /^[0-9a-f]{64}$/;
const fail = m => { throw new Error(m); };

function b64(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4) fail('Invalid moderation envelope.');
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
const sha256hex = async bytes => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
const int = v => Number.isSafeInteger(v);

export function validate(p) {
  if (!p || p.version !== 1 || p.scope !== SCOPE || !(int(p.sequence) && p.sequence > 0) || !(int(p.issuedAt) && p.issuedAt > 0) ||
      !(int(p.validUntil) && p.validUntil > p.issuedAt) || p.validUntil - p.issuedAt > 7 * DAY || !Array.isArray(p.decisions) || p.decisions.length > 1000) fail('Invalid moderation snapshot.');
  const ids = new Set(), targets = new Set();
  for (const d of p.decisions) {
    const key = d?.kind + ':' + d?.target;
    if (!d || typeof d.id !== 'string' || !UUID.test(d.id) || ids.has(d.id.toLowerCase()) || !['message', 'identity'].includes(d.kind) || typeof d.target !== 'string' || !ID64.test(d.target) ||
        !REASONS.includes(d.reason) || !int(d.expiresAt) || !(d.expiresAt > p.issuedAt) || d.expiresAt - p.issuedAt > 30 * DAY || targets.has(key)) fail('Invalid or duplicate moderation decision.');
    ids.add(d.id.toLowerCase()); targets.add(key);
  }
}

export async function verifyList(text, publicKey, nowSec, { allowExpired = false } = {}) {
  if (typeof text !== 'string' || text.length > MAX_BYTES || publicKey?.length !== 32) fail('Invalid moderation data size or key.');
  let env; try { env = JSON.parse(text); } catch { fail('Invalid moderation envelope.'); }
  const payloadBytes = b64(env?.payload), signature = b64(env?.signature);
  if (payloadBytes.length > 350_000 || signature.length !== 64) fail('Invalid moderation envelope.');
  if (!(await ed25519Verify(publicKey, payloadBytes, signature).catch(() => false))) fail('Moderation signature rejected.');
  let p; try { p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payloadBytes)); } catch { fail('Invalid moderation snapshot.'); }
  validate(p);
  if (!(p.issuedAt <= nowSec + 300) || (!allowExpired && !(nowSec < p.validUntil))) fail('Moderation snapshot is expired or from the future.');
  return { payload: p, digest: await sha256hex(payloadBytes) };
}
export function accept(candidate, marker) {
  if (candidate.payload.sequence < marker.sequence) fail('Older moderation snapshot rejected.');
  if (candidate.payload.sequence === marker.sequence && marker.digest && candidate.digest !== marker.digest) fail('Conflicting moderation snapshot rejected.');
}

const CACHE = k => 'parano1d_world_moderation_' + k;
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

export async function loadConfig(fetchFn = fetch) {
  const r = await fetchFn('/moderation-config.json', { cache: 'no-store', credentials: 'omit' });
  const c = await r.json();
  if (!c || c.enabled !== true) return null;
  if (typeof c.feedURL !== 'string' || !/^\/[a-z0-9/_-]{1,120}\.json$/.test(c.feedURL)) fail('Moderation configuration needs attention.');
  const key = b64(String(c.publicKeyBase64 || ''));
  if (key.length !== 32) fail('Moderation configuration needs attention.');
  return { feedURL: c.feedURL, key };
}

export function createModeration({ fetchFn = (...a) => fetch(...a), now = () => Math.floor(Date.now() / 1000) } = {}) {
  let decisions = [], config, keyId = '', loaded = false, lastAttempt = -Infinity;
  const state = { status: 'Moderator updates are not configured. Local filtering and reporting remain available.', configured: false };
  const marker = () => { try { const m = JSON.parse(ls.get(CACHE('marker_' + keyId)) || 'null'); return m && int(m.sequence) ? m : { sequence: 0, digest: '' }; } catch { return { sequence: 0, digest: '' }; } };
  async function adopt(text, { cached }) {
    const v = await verifyList(text, config.key, now(), { allowExpired: cached });
    accept(v, marker());
    if (!cached) ls.set(CACHE('list_' + keyId), text);
    ls.set(CACHE('marker_' + keyId), JSON.stringify({ sequence: v.payload.sequence, digest: v.digest }));
    decisions = v.payload.decisions;
    return v;
  }
  return {
    state,
    restriction(messageId, identity) {
      const t = now();
      return decisions.find(d => d.expiresAt > t && ((d.kind === 'identity' && d.target === identity) || (d.kind === 'message' && d.target === messageId))) || null;
    },
    async refresh({ force = false } = {}) {
      try {
        if (!loaded) {
          loaded = true;
          config = await loadConfig(fetchFn).catch(e => { state.status = e.message === 'Moderation configuration needs attention.' ? e.message : state.status; return null; });
          if (!config) return state;
          state.configured = true; keyId = (await crypto.subtle.digest('SHA-256', config.key).then(b => toHex(new Uint8Array(b)))).slice(0, 16);
          const cached = ls.get(CACHE('list_' + keyId));
          if (cached) { try { await adopt(cached, { cached: true }); } catch { state.status = 'Cached moderator decisions could not be loaded. Fetching a verified replacement.'; } }
        }
        if (!config) return state;
        if (!force && Date.now() - lastAttempt < 300_000) return state;
        lastAttempt = Date.now();
        const r = await fetchFn(config.feedURL, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', headers: { accept: 'application/json' } });
        if (!r.ok) fail('Moderator updates unavailable.');
        const text = await r.text();
        if (text.length > MAX_BYTES) fail('Moderator response exceeds size limit.');
        await adopt(text, { cached: false });
        state.status = 'Moderator updates verified. Decisions apply to the public room on this site.';
      } catch (e) { state.status = 'Moderator updates unavailable or rejected. Cached decisions keep their expiration. ' + (e?.message || ''); }
      return state;
    },
  };
}
