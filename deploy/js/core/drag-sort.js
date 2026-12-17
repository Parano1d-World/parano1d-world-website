export function dragSort(box, itemSel, done) {
  const items = () => [...box.children].filter(x => x.matches(itemSel) && !x.classList.contains('is-main'));
  const order = () => items().map(x => x.dataset.id);
  const shift = (li, over) => { const list = items(); if (list.indexOf(over) < list.indexOf(li)) { let n; do { n = li.previousElementSibling; li.after(n); } while (n && n !== over); } else { let n; do { n = li.nextElementSibling; li.before(n); } while (n && n !== over); } };
  items().forEach(li => { const h = li.querySelector('.wl-drag'); if (!h || h.tagName !== 'BUTTON') return;
    h.onkeydown = e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); const list = items(), sib = list[list.indexOf(li) + (e.key === 'ArrowUp' ? -1 : 1)];
      if (sib) { shift(li, sib); h.focus(); done(order()); } };
    h.onpointerdown = e => { if (e.button > 0) return; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch {} li.classList.add('is-dragging'); const start = order().join();
      h.onpointermove = ev => { const over = items().find(x => { if (x === li) return false; const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }); if (over) shift(li, over); };
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = h.onpointerup = h.onpointercancel = null; li.classList.remove('is-dragging'); if (order().join() !== start) done(order()); }; };
  });
}
