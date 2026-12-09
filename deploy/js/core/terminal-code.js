const GLYPHS = '0123456789ABCDEF<>/{}[]=+*#:;$%&';
const FPS = 15, CELL = 16;
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.hidden || navigator.connection?.saveData === true;
let running = null;

function start(host) {
  const c = document.createElement('canvas'); c.className = 'term-code'; c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1;
  host.prepend(c);
  const ctx = c.getContext('2d'); if (!ctx) return null;
  let cols = [], w = 0, h = 0, last = 0, raf = 0, dpr = 1;
  const color = () => getComputedStyle(document.documentElement).getPropertyValue('--mint').trim() || '#72f0a8';
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1); w = host.clientWidth; h = host.clientHeight;
    c.width = Math.max(1, w * dpr); c.height = Math.max(1, h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.ceil(w / CELL);
    cols = Array.from({ length: n }, (_, i) => cols[i] || { y: Math.random() * h / CELL, speed: 0.25 + Math.random() * 0.75, trail: 6 + Math.floor(Math.random() * 16), glyphs: [] });
  };
  const draw = () => {
    ctx.clearRect(0, 0, w, h); const acc = color(); ctx.font = `${CELL - 3}px ui-monospace, Menlo, Consolas, monospace`; ctx.textBaseline = 'top';
    cols.forEach((col, i) => {
      for (let k = 0; k < col.trail; k++) {
        const row = Math.floor(col.y) - k; if (row < 0) continue;
        const g = col.glyphs[row % 64] || (col.glyphs[row % 64] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
        ctx.globalAlpha = k === 0 ? 0.95 : Math.max(0, 0.55 * (1 - k / col.trail));
        ctx.fillStyle = k === 0 ? '#eef5f0' : acc;
        ctx.fillText(g, i * CELL + 2, row * CELL);
      }
    });
    ctx.globalAlpha = 1;
  };
  const step = t => {
    raf = requestAnimationFrame(step);
    if (still()) return;
    if (t - last < 1000 / FPS) return; last = t;
    for (const col of cols) {
      col.y += col.speed;
      if (Math.random() < 0.04) col.glyphs[Math.floor(Math.random() * 64)] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      if ((Math.floor(col.y) - col.trail) * CELL > h) { col.y = -Math.random() * 10; col.speed = 0.25 + Math.random() * 0.75; col.trail = 6 + Math.floor(Math.random() * 16); }
    }
    draw();
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { size(); draw(); }) : null; ro?.observe(host);
  size(); draw(); raf = requestAnimationFrame(step);
  return { host, stop() { cancelAnimationFrame(raf); ro?.disconnect(); c.remove(); } };
}

function sync() {
  const on = document.documentElement.dataset.look === 'terminal';
  const host = on ? document.querySelector('.vx-panel.locked') : null;
  if (running && running.host !== host) { running.stop(); running = null; }
  if (host && !running) running = start(host);
}
export function initTerminalCode() {
  if (typeof document === 'undefined' || initTerminalCode.done) return; initTerminalCode.done = true;
  document.addEventListener('p1w-theme', sync);
  new MutationObserver(() => sync()).observe(document.body, { childList: true, subtree: true });
  sync();
}
