import { esc, el } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { setHTML } from '../core/html.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { ROADMAP } from '../data/roadmap.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const R = ROADMAP, ST = R.stages;
const fmtDate = d => { try { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return d; } };
const segs = s => ST.map((_, i) => `<span class="rm-seg${i <= s ? ' on rm-s' + s : ''}"></span>`).join('');
const aboutLink = it => (it.about ? `<a class="rm-how" href="#About?s=${esc(it.about)}">How it works</a>` : '');
const card = it => `<article class="rm-card"><div class="rm-card-top"><div class="rm-card-name"><span class="rm-area">${esc(R.areas[it.area])}</span><h3>${esc(it.name)}</h3></div><span class="rm-chip rm-s${it.stage}">${esc(ST[it.stage][0])}</span></div>
  <div class="rm-bar" role="img" aria-label="Stage ${it.stage + 1} of 6: ${esc(ST[it.stage][0])}">${segs(it.stage)}</div>
  <p class="rm-note">${esc(it.note)}</p>
  <div class="rm-foot"><span><b>Next:</b> ${esc(it.next)}</span>${aboutLink(it)}</div></article>`;
const liveCard = it => `<article class="rm-live"><div class="rm-live-top"><h3>${esc(it.name)}</h3><span class="rm-area">${esc(R.areas[it.area])}</span></div><p class="rm-note">${esc(it.note)}</p><span class="rm-next"><b>Next:</b> ${esc(it.next)}</span></article>`;

function body(area) {
  const list = R.items.filter(x => area === 'all' || x.area === area), work = list.filter(x => x.stage < 5), live = list.filter(x => x.stage === 5);
  return `${work.length ? `<div class="rm-h"><h2>In the works</h2><span class="rm-count">${work.length}</span></div><div class="rm-grid">${work.map(card).join('')}</div>` : ''}
    ${area === 'all' ? `<div class="rm-h"><h2>Recently moved</h2></div><ol class="rm-moves">${R.moves.map(([when, what, from, to]) => { const s = ST.findIndex(x => x[0] === to);
      return `<li><span class="rm-when">${esc(when)}</span><b>${esc(what)}</b><span class="rm-move">${esc(from)} → <span class="rm-to rm-t${s}">${esc(to)}</span></span></li>`; }).join('')}</ol>` : ''}
    ${live.length ? `<div class="rm-h"><h2>Launched</h2><span class="rm-count rm-t5">${live.length} LIVE</span></div><div class="rm-live-grid">${live.map(liveCard).join('')}</div>` : ''}`;
}

export default {
  title: 'Roadmap',
  render: () => {
    const counts = ST.map((_, i) => R.items.filter(x => x.stage === i).length);
    const areas = [['all', 'All', R.items.length], ...Object.entries(R.areas).map(([k, v]) => [k, v, R.items.filter(x => x.area === k).length])];
    return `<div class="rm">
  <div class="page-heading rm-head"><div><div class="eyebrow">PARANO1D WORLD · ROADMAP</div><h1>Where every build stands.</h1><p>Every app, page and feature we are working on, from first idea to official launch. Nothing moves to Live until it has passed its tests and been approved in a private test copy.</p></div>
    <div class="rm-meta"><span class="rm-updated">Updated ${esc(fmtDate(R.updated))}</span><a class="btn subtle" href="#About">How it all works →</a></div></div>
  <section class="panel rm-stages" aria-label="Stages">${ST.map(([n, , means], i) => `<div class="rm-stage"><span class="rm-stage-bar rm-s${i}"></span><span class="rm-stage-name rm-t${i}">${esc(n)}</span><span class="rm-stage-count">${counts[i]} <small>${counts[i] === 1 ? 'build' : 'builds'}</small></span><span class="rm-stage-means">${esc(means)}</span></div>`).join('')}</section>
  <nav class="rm-filters" aria-label="Filter by area">${areas.map(([k, label, n]) => `<button type="button" class="rm-filter${k === 'all' ? ' on' : ''}" data-area="${k}" aria-pressed="${k === 'all'}">${esc(label)} <span>${n}</span></button>`).join('')}</nav>
  <div id="rm-body">${body('all')}</div>
  <p class="muted rm-foot-note">Dates are aims, not promises. A build only moves forward when its checks pass.</p></div>`;
  },
  attach() {
    document.querySelectorAll('.rm-filter').forEach(b => { b.onclick = () => {
      document.querySelectorAll('.rm-filter').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      setHTML(el('rm-body'), body(b.dataset.area));
    }; });
  },
};
