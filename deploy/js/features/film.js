import { esc } from '../core/dom.js?v=20261122b-v252-c9951b958-05b0ba3e2c';
import { FILM_CHAPTERS } from '../data/film.js?v=20261122b-v252-c9951b958-05b0ba3e2c';

const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default {
  title: 'How Parano1d works',
  render: () => `<div class="fm">
  <div class="page-heading fm-head"><div><div class="eyebrow">PARANO1D WORLD · FILM</div><h1>How Parano1d works</h1>
    <p>Follow one 7 NOID payment from your wallet to a verified block, then to a phone that checks the receipt for itself. 3 minutes 20 seconds, 20 chapters, with original music.</p></div>
    <div class="fm-meta"><a class="btn subtle" href="#About">Read how our apps work →</a></div></div>
  <section class="fm-player" id="fm-player" aria-label="Film player"></section>
  <p class="muted fm-tip">Sound starts off: press the speaker to hear the score. Chapters + opens notes and sources for each chapter.</p>
  <section class="panel fm-chapters" aria-labelledby="fm-ch-h"><h2 id="fm-ch-h">Chapters</h2>
    <ol class="fm-list">${FILM_CHAPTERS.map((c, i) => `<li><button type="button" class="fm-go" data-i="${i}" aria-label="Play from ${esc(c.title)}"><span class="fm-at">${mmss(c.at)}</span><b>${esc(c.title)}</b></button>
      <p>${esc(c.say)}</p><details><summary>More detail and source</summary><p>${esc(c.note)}</p><a href="${esc(c.source)}" target="_blank" rel="noopener noreferrer">Source: ${/github\.com/.test(c.source) ? 'Paramo1d source' : 'Parano1d documentation'} ↗</a></details>${i === 17 ? '<a class="fm-ours" href="#About?s=bluetooth">How Bluetooth works in our apps →</a>' : ''}</li>`).join('')}</ol></section>
  <p class="muted fm-foot">The pictures are illustrations: the lights, nonce counter, peer layout and timing are examples, and no live wallet, balance or transaction is shown. Figures were checked against the Parano1d documentation and source code on 10 December 2026.</p></div>`,
  attach() {
    const box = document.getElementById('fm-player'); if (!box) return;
    const frame = document.createElement('iframe');
    Object.assign(frame, { id: 'fm-frame', src: '/film/index.html', title: 'How Parano1d works, from a NOID payment to a verified block', loading: 'lazy' });
    frame.setAttribute('allow', 'fullscreen'); box.replaceChildren(frame);
    document.querySelectorAll('.fm-go').forEach(b => {
      b.onclick = () => {
        frame?.contentWindow?.postMessage({ type: 'p1w-film-chapter', i: Number(b.dataset.i) }, location.origin);
        frame?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      };
    });
  },
};
