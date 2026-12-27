/* =========================================================
   Input — keyboard + on-screen touch controls
   Actions: right, left, jump, slide, sprint, interact, pause
   ========================================================= */
(function () {
  const MAP = {
    ArrowRight: 'right', KeyD: 'right',
    ArrowLeft: 'left', KeyA: 'left',
    Space: 'jump', ArrowUp: 'jump', KeyW: 'jump',
    ArrowDown: 'slide', KeyS: 'slide',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyE: 'interact',
    Escape: 'pause', KeyP: 'pause',
    Enter: 'confirm',
  };

  const I = (PK.Input = {
    down: {},
    hit: {},

    init() {
      window.addEventListener('keydown', (e) => {
        const a = MAP[e.code];
        if (!a) return;
        const tag = (e.target && e.target.tagName) || '';
        if (PK.Game && PK.Game.state !== 'menu' && tag !== 'INPUT') e.preventDefault();
        if (!this.down[a]) this.hit[a] = true;
        this.down[a] = true;
        if (PK.UI) PK.UI.onKey(a);
      });
      window.addEventListener('keyup', (e) => {
        const a = MAP[e.code];
        if (a) this.down[a] = false;
      });
      window.addEventListener('blur', () => this.clear());

      document.querySelectorAll('[data-act]').forEach((b) => {
        const a = b.dataset.act;
        const on = (e) => {
          e.preventDefault();
          if (!this.down[a]) this.hit[a] = true;
          this.down[a] = true;
          b.classList.add('on');
          try { b.setPointerCapture(e.pointerId); } catch (_) {}
        };
        const off = () => {
          this.down[a] = false;
          b.classList.remove('on');
        };
        b.addEventListener('pointerdown', on);
        b.addEventListener('pointerup', off);
        b.addEventListener('pointercancel', off);
        b.addEventListener('lostpointercapture', off);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      });
    },
    isDown(a) { return !!this.down[a]; },
    pressed(a) { return !!this.hit[a]; },
    endFrame() { this.hit = {}; },
    clear() {
      this.down = {};
      this.hit = {};
      document.querySelectorAll('[data-act].on').forEach((b) => b.classList.remove('on'));
    },
  });
})();
