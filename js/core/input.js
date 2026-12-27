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
        this.keyDown[a] = true;
        if (PK.UI) PK.UI.onKey(a);
      });
      window.addEventListener('keyup', (e) => {
        const a = MAP[e.code];
        if (a) { this.keyDown[a] = false; this.down[a] = !!this.touchDown[a]; }
      });
      window.addEventListener('blur', () => this.clear());

      // On-screen buttons. Every finger is tracked on its own, and a finger
      // can slide from one button to the next (e.g. from ◀ to ▶) without lifting.
      const fingers = new Map(); // pointerId -> action
      const btnAt = (x, y) => {
        const el = document.elementFromPoint(x, y);
        const b = el && el.closest && el.closest('#touch [data-act]');
        return b ? b.dataset.act : null;
      };
      const sync = () => {
        const held = new Set(fingers.values());
        document.querySelectorAll('#touch [data-act]').forEach((b) => {
          const a = b.dataset.act;
          const on = held.has(a);
          if (on && !this.touchDown[a]) {
            this.hit[a] = true;
            if (navigator.vibrate && PK.Save && PK.Save.data.settings.shake) { try { navigator.vibrate(8); } catch (_) {} }
          }
          this.touchDown[a] = on;
          this.down[a] = on || !!this.keyDown[a];
          b.classList.toggle('on', on);
        });
      };
      const pad = document.getElementById('touch');
      if (pad) {
        pad.addEventListener('pointerdown', (e) => {
          const a = btnAt(e.clientX, e.clientY);
          if (!a) return;
          e.preventDefault();
          try { e.target.closest('#touch > div').setPointerCapture(e.pointerId); } catch (_) {}
          fingers.set(e.pointerId, a);
          sync();
        });
        pad.addEventListener('pointermove', (e) => {
          if (!fingers.has(e.pointerId)) return;
          const a = btnAt(e.clientX, e.clientY);
          // only movement buttons hand over to each other while sliding
          const cur = fingers.get(e.pointerId);
          if (a && a !== cur && (a === 'left' || a === 'right') && (cur === 'left' || cur === 'right')) {
            fingers.set(e.pointerId, a);
            sync();
          }
        });
        const up = (e) => { if (fingers.delete(e.pointerId)) sync(); };
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => pad.addEventListener(ev, up));
        pad.addEventListener('contextmenu', (e) => e.preventDefault());
        pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
      }
      this._fingers = fingers;
    },
    touchDown: {},
    keyDown: {},
    isDown(a) { return !!this.down[a]; },
    pressed(a) { return !!this.hit[a]; },
    endFrame() { this.hit = {}; },
    clear() {
      this.down = {};
      this.hit = {};
      this.keyDown = {};
      this.touchDown = {};
      if (this._fingers) this._fingers.clear();
      document.querySelectorAll('[data-act].on').forEach((b) => b.classList.remove('on'));
    },
  });
})();
