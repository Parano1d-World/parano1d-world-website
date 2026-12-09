export const GITHUB_MANIFEST = 'https://raw.githubusercontent.com/Parano1d-World/parano1d-world-website/main/GITHUB-SOURCE-MANIFEST.json';
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
export async function pageFingerprint(fetchFn = fetch) {
  const r = await fetchFn('/index.html', { cache: 'no-store', credentials: 'omit' }); if (!r.ok) throw new Error('This page could not be read.');
  return hex(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()));
}
export async function compareWithGithub(fetchFn = fetch) {
  const mine = await pageFingerprint(fetchFn);
  try {
    const r = await fetchFn(GITHUB_MANIFEST, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw 0;
    const t = await r.text(); if (t.length > 200_000) throw 0; const gh = JSON.parse(t)['deploy/index.html'];
    if (!/^[0-9a-f]{64}$/.test(gh || '')) return { state: 'unreachable', mine };
    return { state: gh === mine ? 'match' : 'differs', mine, github: gh };
  } catch { return { state: 'unreachable', mine }; }
}
export const FINGERPRINT_TEXT = Object.freeze({
  match: 'Matches the copy published on GitHub. The code your browser runs is the published code.',
  differs: 'Doesn’t match the copy on GitHub. Either GitHub doesn’t have this release yet (it is published after each release), or this page was changed. Don’t approve large payments until it matches.',
  unreachable: 'GitHub could not be reached, so nothing was compared.',
});
