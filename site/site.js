// Showcase site: scales the phone frame, demo toggle, mic banner, pending links.
(() => {
  const frame = document.getElementById('appFrame');
  const wrap = document.querySelector('.phone-wrap');
  const toggle = document.getElementById('demoToggle');
  const banner = document.getElementById('micBanner');

  // Fill these in when the video and deck are ready.
  const LINKS = { video: '', deck: '' };

  // Scale the 414×868 device to fit the column / screen.
  function fit() {
    const col = wrap.parentElement.clientWidth;
    // as big as the screen allows: full size on tall screens, never wider than the column
    const maxH = window.innerWidth > 980 ? window.innerHeight - 70 : Infinity;
    const s = Math.max(0.5, Math.min(1, (col - 4) / 414, maxH / 868));
    wrap.parentElement.style.setProperty('--s', s.toFixed(3));
  }
  fit();
  window.addEventListener('resize', fit);

  // The app remembers demo mode in its own storage (same origin), so mirror it here.
  try { toggle.checked = !!JSON.parse(localStorage.getItem('naapbolo.v1') || '{}').settings?.demo; } catch (e) { /* ignore */ }

  // Demo toggle reloads the app inside the frame with ?demo=1 / ?demo=0.
  toggle.addEventListener('change', () => {
    frame.src = `app/?demo=${toggle.checked ? 1 : 0}`;
    banner.hidden = true;
  });

  // The app posts a message if the mic is blocked inside the frame.
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'naapbolo-mic') return;
    if (['not-allowed', 'service-not-allowed', 'unsupported'].includes(e.data.reason)) banner.hidden = false;
  });

  // Video / deck links: real URL if set, otherwise a friendly "coming soon".
  [['videoLink', LINKS.video], ['deckLink', LINKS.deck]].forEach(([id, url]) => {
    const a = document.getElementById(id);
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
    a.classList.add('pending');
    a.querySelector('small').textContent = a.dataset.pending;
    a.addEventListener('click', (e) => e.preventDefault());
  });
  document.querySelectorAll('[data-video]').forEach((b) => {
    if (LINKS.video) { b.href = LINKS.video; b.target = '_blank'; b.rel = 'noopener'; }
  });
})();
