(() => {
  const LOOKS = ['dark', 'light', 'cyber', 'world'], q = new URLSearchParams(location.search), root = document.documentElement;
  let look = q.get('look'), para = q.get('p');
  try {
    if (LOOKS.includes(look)) localStorage.setItem('p1w_play_look', look); else look = localStorage.getItem('p1w_play_look');
    if (para === '1' || para === '0') localStorage.setItem('p1w_play_paranoid', para); else para = localStorage.getItem('p1w_play_paranoid');
  } catch {}
  if (!LOOKS.includes(look)) look = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  root.dataset.look = look; if (para === '1') root.dataset.paranoid = 'on';
  const logo = document.querySelector('.soon-logo'); if (logo && look === 'light') logo.src = '/parano1d-world-logo-light.png';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = { light: '#f4f7f5', dark: '#020706', cyber: '#060f0c', world: '#0b1519' }[look];
  if (q.has('look') || q.has('p')) history.replaceState(null, '', location.pathname);
})();
