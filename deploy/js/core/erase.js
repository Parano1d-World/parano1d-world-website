import { signBytes, forgetIdentity } from './chat-keys.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
const te = new TextEncoder();

export async function forgetRequest(identity, nowMs = Date.now()) {
  const ts = Math.floor(nowMs);
  return { identity: identity.id, ts, sig: await signBytes(identity, te.encode(`Paramo1d/Courier/inbox/1\0/v1/chat/forget/${identity.id}\0${ts}`)) };
}

export function unsettledPayments(list, busy, now = Date.now()) {
  if (busy) return 1;
  return (list || []).filter(p => p && !['confirmed', 'completed', 'failed'].includes(p.state) && now - (p.at || 0) < 6 * 3600_000).length;
}

export async function hidePosts(identities, fetchImpl = fetch) {
  let sent = 0, failed = 0; const seen = new Set();
  for (const idn of identities) {
    if (!idn || seen.has(idn.id)) { forgetIdentity(idn); continue; } seen.add(idn.id);
    try {
      const body = JSON.stringify(await forgetRequest(idn));
      const r = await fetchImpl('/api/chat/forget', { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({}));
      if (j.ok === true || r.status === 409) sent++; else failed++;
    } catch { failed++; } finally { forgetIdentity(idn); }
  }
  return { sent, failed };
}

export async function wipeBrowserData(extraDbs = []) {
  try { localStorage.clear(); } catch {}
  try { sessionStorage.clear(); } catch {}
  const names = new Set(extraDbs);
  try { if (indexedDB.databases) for (const d of await indexedDB.databases()) if (d?.name) names.add(d.name); } catch {}
  await Promise.all([...names].map(n => new Promise(res => { try { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = () => res(); q.onblocked = () => setTimeout(res, 3000); } catch { res(); } })));
  try { if (self.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k))); } catch {}
  try { if (navigator.serviceWorker) await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister())); } catch {}
}
