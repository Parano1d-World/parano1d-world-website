const $ = id => document.getElementById(id);
const payload = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
const valid = /^p1wc1\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{87}$/.test(payload);
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent), android = /Android/.test(navigator.userAgent);
const h = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (k === 'onclick') n.onclick = v; else n.setAttribute(k, v); for (const k of kids.flat()) if (k != null) n.append(k); return n; };
const storeOk = (u, host) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === host ? x.href : null; } catch { return null; } };
async function main() {
  let stores = {}; try { const r = await fetch('/app-links/ids.json', { cache: 'no-store' }); stores = (await r.json()).stores || {}; } catch {}
  const live = stores.live || {}, appStore = live.apple === true ? storeOk(stores.apple, 'apps.apple.com') : null, play = live.google === true ? storeOk(stores.google, 'play.google.com') : null;
  const get = [];
  if (appStore && !android) get.push(h('a', { class: 'btn primary', id: 'go-appstore', href: appStore, rel: 'noopener' }, 'Get it on the App Store'));
  if (play && !apple) get.push(h('a', { class: 'btn primary', id: 'go-play', href: play, rel: 'noopener' }, 'Get it on Google Play'));
  const web = valid ? h('a', { class: 'btn subtle', id: 'go-web', href: 'https://parano1dworld.com/walletlink#' + payload }, 'Use the web wallet instead') : null;
  const back = h('button', { class: 'btn subtle', id: 'go-back', type: 'button', onclick: () => { if (history.length > 1) history.back(); else location.href = 'https://parano1dworld.com/'; } }, 'Back to the site');
  $('cx').replaceChildren(
    h('section', { class: 'panel go-panel' },
      h('h2', {}, 'Get the Parano1d World app'),
      h('p', { class: 'muted' }, 'This link opens the Parano1d World app to connect a website. The app isn’t on this phone yet, or it needs updating.'),
      get.length ? h('div', { class: 'action-row' }, get) : h('p', { class: 'muted', id: 'go-soon' }, 'The app with Connect is coming to the App Store and Google Play soon.'),
      h('p', { class: 'muted' }, 'Already have it? Update it to the newest version, then go back and tap Connect again.')),
    h('section', { class: 'panel' },
      h('div', { class: 'card-label' }, 'OR'),
      h('p', { class: 'muted' }, valid ? 'Answer this one request with the web wallet on parano1dworld.com, or go back and scan the QR code from another phone that has the app.' : 'This link was not complete. Go back to the site and tap Connect again.'),
      h('div', { class: 'action-row' }, web, back)));
}
main();
