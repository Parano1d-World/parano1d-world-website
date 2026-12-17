import { heading, panel, esc, el, ext } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { apiGet, PARANOID_BLOCKED } from '../core/api.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { isParanoid } from '../core/theme.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ASSET_V } from '../core/version.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

export const OFFICIAL = Object.freeze([
  ['Parano1d', 'https://parano1d.org/', 'The protocol, node releases and project news.'],
  ['Documentation', 'https://docs.parano1d.org/', 'Wallet, node, mining and protocol guides.'],
  ['Lab', 'https://lab.parano1d.org/', 'Research and experiments from the Parano1d team.'],
  ['NO ONE', 'https://noone.parano1d.org/', 'Third-party game.'],
]);
const OURS = `<div class="links-grid eco-grid eco-logos"><a class="link-card eco-logo-card" href="#Mining" aria-label="Parano1d World Mining"><img src="/brand/mining-wordmark.webp" alt="Parano1d World Mining" loading="lazy"/></a>
  <a class="link-card eco-logo-card" href="#Home" aria-label="Parano1d World"><img src="/parano1d-world-logo.png?v=${ASSET_V}" alt="Parano1d World" loading="lazy"/></a>
  <a class="link-card eco-logo-card eco-text-card" href="https://github.com/Parano1d-World" target="_blank" rel="noopener noreferrer"><b>Source code on GitHub</b><small>github.com/Parano1d-World</small></a></div>`;
const PROJECT = [['parano1d', 'Parano1d', 'parano1d.org', 'The protocol, node releases and project news.'], ['docs', 'Documentation', 'docs.parano1d.org', 'Wallet, node, mining and protocol guides.'], ['lab', 'Lab', 'lab.parano1d.org', 'Research and experiments from the Parano1d team.'],
  ['web', 'Web Wallet', 'web.parano1d.org', 'The official Parano1d web wallet.', 'https://web.parano1d.org/'],
  ['android', 'Paramo1d for Android', 'github.com/ignotusnemo/paramo1d', 'The official Android app, v1.0.0 (ARM64).', 'https://github.com/ignotusnemo/paramo1d/releases/tag/v1.0.0'],
  ['source', 'Source code', 'git.parano1d.org', 'Node, core tools and release downloads with checksums.', 'https://git.parano1d.org/ignotusnemo/parano1d'],
  ['research', 'AutoResearch', 'noid.network', 'Research network listed on parano1d.org.', 'https://noid.network/'],
  ['discord', 'Discord', 'discord.gg', 'The official Parano1d community server.', 'https://discord.gg/MxtdCBm2S9'],
  ['x', 'Dev on X', 'x.com/ignotus_nemo', 'Updates from the Parano1d developer.', 'https://x.com/ignotus_nemo']];
const pcard = (id, name, h, summary, url) => `<a class="link-card eco-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-partner="${id}"><div class="eco-top"><span class="link-title">${esc(name)}</span></div><p>${esc(summary)}</p><small>${esc(h)} <span aria-hidden="true">↗</span></small></a>`;
const INDEPENDENT = `<div class="links-grid eco-grid eco-logos"><a class="link-card eco-logo-card" href="https://noidium.com" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-noidium data-partner="noidium" aria-label="Noidium, opens a new tab"><img class="logo-dark" src="/brand/noidium-logo.png" alt="Noidium" loading="lazy"/><img class="logo-light" src="/brand/noidium-logo-light.png" alt="" loading="lazy"/></a>
  <a class="link-card eco-logo-card" href="https://noone.parano1d.org/play/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" data-partner="noone" aria-label="NO ONE, opens a new tab"><img src="/brand/noone-logo.png" alt="NO ONE" loading="lazy"/></a></div>`;
const PARTNERS = INDEPENDENT.replace('eco-logos"', 'eco-logos eco-apps-top"');
const APPS_FALLBACK = `<h3 class="eco-cat">Apps &amp; trading</h3>${PARTNERS}`;
const host = u => { try { return new URL(u).hostname; } catch { return ''; } };
const card = (name, url, summary, badge) => `<a class="link-card eco-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><div class="eco-top"><span class="link-title">${esc(name)}</span><span class="fine-label">${esc(badge)}</span></div><p>${esc(summary || '')}</p><small>${esc(host(url))} <span aria-hidden="true">↗</span><span class="visually-hidden"> (opens external site)</span></small></a>`;

let cached = null;
async function loadDirectory() {
  const box = el('eco-dir'); if (!box) return;
  try {
    if (isParanoid()) throw new Error(PARANOID_BLOCKED.replace(/\.$/, ''));
    const d = cached || (cached = await apiGet('/api/ecosystem', { timeoutMs: 16000 }));
    const official = new Set([...OFFICIAL.map(([, u]) => host(u)), ...PROJECT.map(p => host(p[4] || `https://${p[2]}/`)).filter(h => !['github.com', 'x.com', 'discord.gg'].includes(h)), 'noidium.com', 'www.noidium.com']);
    const cats = d.categories.some(c => c.id === 'apps') ? d.categories : [{ id: 'apps', label: 'Apps & trading' }, ...d.categories];
    const groups = cats.map(c => [c, d.sites.filter(s => s.category === c.id && !official.has(s.host))]).filter(([c, l]) => l.length || c.id === 'apps');
    groups.sort((a, b) => (b[0].id === 'apps') - (a[0].id === 'apps'));
    if (!el('eco-dir')) return;
    setHTML(box, groups.map(([c, list]) => `<h3 class="eco-cat">${esc(c.label)}</h3>${c.id === 'apps' ? PARTNERS : ''}${list.length ? `<div class="links-grid eco-grid">${list.map(s => card(s.name, s.url, s.summary, 'COMMUNITY')).join('')}</div>` : ''}`).join('')
      + `<p class="fine-label">FROM PARANO1D.ORG/ECOSYSTEM.JSON · ${esc(new Date(d.fetchedAt).toLocaleString())}</p>`);
  } catch (e) {
    cached = null;
    if (el('eco-dir')) setHTML(box, `${APPS_FALLBACK}<div class="xp-empty"><b>Directory unavailable</b><p class="muted">${esc(e.message)}. The official links above still work.</p><button class="mini" type="button" id="eco-retry">Try again</button></div>`);
    const b = el('eco-retry'); if (b) b.onclick = () => { setHTML(box, '<p class="muted">Loading…</p>'); loadDirectory(); };
  }
}

export default {
  title: 'Ecosystem',
  render: () => `${heading('OFFICIAL LINKS / DIRECTORY', 'Ecosystem.', 'Our own sites, the Parano1d project and the community directory. Outside sites open in a new tab after a short notice.')}
  ${panel(`<h3>Parano1d World</h3>${OURS}`)}
  ${panel(`<h3>Parano1d project</h3><p class="muted">Run by the Parano1d team. Parano1d World Wallet is a separate wallet and isn't run by them.</p><div class="links-grid eco-grid">${PROJECT.map(([id, n, h, sm, u]) => pcard(id, n, h, sm, u || `https://${h}/`)).join('')}</div>`)}
  ${panel(`<h3>Community directory</h3><p class="muted">Listed by parano1d.org. Community projects are run by their own teams, not by Parano1d World. Never type your master key into a website; use a separate Game wallet with small amounts.</p><div id="eco-dir" aria-live="polite">${APPS_FALLBACK}<p class="muted">Loading…</p></div>`)}`,
  attach() { loadDirectory(); },
};
