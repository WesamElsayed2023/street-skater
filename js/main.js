/* =========================================================
   Boot — wires all modules together.
   ========================================================= */
(function () {
  function boot() {
    PK.Input.init();
    PK.Game.init();
    PK.UI.init();
    // Warm up background caches so the first level starts instantly
    setTimeout(() => PK.Chapters.forEach((ch) => PK.Env.layers(ch)), 50);
    // Re-draw text on canvases once the Arabic web font is ready
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => PK.UI.cur === 'chapters' && PK.UI.buildChapters());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
