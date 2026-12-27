/* =========================================================
   Boot — wires all modules together.
   ========================================================= */
(function () {
  function boot() {
    PK.Input.init();
    PK.Game.init();
    PK.UI.init();
    startScreen();
    // Warm up background caches so the first level starts instantly
    setTimeout(() => PK.Chapters.forEach((ch) => PK.Env.layers(ch)), 50);
    // Re-draw text on canvases once the Arabic web font is ready
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => PK.UI.cur === 'chapters' && PK.UI.buildChapters());
  }
  // Music starts by itself when the browser allows it; otherwise the
  // start screen waits for one tap and then the music begins.
  function startScreen() {
    const tap = document.getElementById('tap-start');
    const close = () => {
      PK.Audio.init();
      PK.Audio.playMusic('menu');
      tap.classList.add('gone');
      setTimeout(() => tap.remove(), 500);
    };
    PK.Audio.playMusic('menu');
    PK.Audio.tryAutoStart().then((ok) => {
      if (ok) { tap.remove(); return; }
      tap.classList.add('show');
      tap.addEventListener('pointerdown', close, { once: true });
      window.addEventListener('keydown', function k() { window.removeEventListener('keydown', k); if (tap.isConnected) close(); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
