export const THIRD_PARTY = /^\/api\/(address|activity|transaction|network|ecosystem|price\/backup|chat\/[a-z]+|nft\/(?:meta|image)|count)(\?|$)/;
export const PARANOID_BLOCKED = 'Paranoid mode is on: this lookup would go to another site, so it was not sent. Turn Paranoid mode off with the switch in the top bar to allow it.';
export const paranoid = () => { try { return localStorage.getItem('parano1d_world_paranoid_v1') === 'on'; } catch { return false; } };
export async function apiGet(path, { timeoutMs = 12000 } = {}) {
  if (paranoid() && THIRD_PARTY.test(path)) throw new Error(PARANOID_BLOCKED);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { redirect: 'error', method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { accept: 'application/json', ...(paranoid() ? { 'x-p1w-paranoid': 'on' } : {}) }, signal: ctl.signal });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data?.ok) throw new Error(String(data?.error || `HTTP ${r.status}`).slice(0, 360));
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Request timed out; nothing was verified');
    throw e;
  } finally { clearTimeout(t); }
}
