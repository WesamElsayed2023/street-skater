/* =========================================================
   Input — keyboard + on-screen touch controls
   Actions: right, left, jump, slide, sprint, interact, pause
   ========================================================= */
(function () {
  // f/b/l/r are screen directions; axes() turns them into street directions
  // (right = forward along the street, sideL/sideR = across it) for the current camera.
  const MAP = {
    ArrowUp: 'f', KeyW: 'f',
    ArrowDown: 'b', KeyS: 'b',
    ArrowLeft: 'l', KeyA: 'l',
    ArrowRight: 'r', KeyD: 'r',
    Space: 'jump',
    KeyC: 'slide', KeyX: 'slide',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyE: 'interact',
    KeyV: 'view',
    KeyQ: 'swap',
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

      // joystick: 4-way movement for touch screens
      const base = document.getElementById('stick'), knob = document.getElementById('stick-knob');
      if (base) {
        let id = null;
        const move = (e) => {
          const r = base.getBoundingClientRect(), R = r.width / 2;
          let x = (e.clientX - r.left - R) / R, y = -(e.clientY - r.top - R) / R;
          const l = Math.hypot(x, y);
          if (l > 1) { x /= l; y /= l; }
          this.stick.x = x; this.stick.y = y;
          knob.style.transform = `translate(${x * R * 0.55}px,${-y * R * 0.55}px)`;
        };
        base.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { base.setPointerCapture(id); } catch (_) {} move(e); });
        base.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
        const end = (e) => { if (e.pointerId !== id) return; id = null; this.stick.x = this.stick.y = 0; knob.style.transform = ''; };
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => base.addEventListener(ev, end));
      }
    },
    touchDown: {},
    keyDown: {},
    stick: { x: 0, y: 0 }, // on-screen joystick, -1..1
    /** view 0 = from behind, 1 = from the front, 2 = from the side */
    axes(view) {
      const D = this.down, s = this.stick;
      const v = (D.f ? 1 : 0) - (D.b ? 1 : 0) || (s.y > 0.3 ? 1 : s.y < -0.45 ? -1 : 0);
      const h = (D.r ? 1 : 0) - (D.l ? 1 : 0) || (s.x > 0.32 ? 1 : s.x < -0.32 ? -1 : 0);
      let fwd = v, side = h;
      if (view === 1) side = -h;
      if (view === 2) { fwd = h; side = -v; }
      D.right = fwd > 0; D.left = fwd < 0; D.sideR = side > 0; D.sideL = side < 0;
    },
    isDown(a) { return !!this.down[a]; },
    pressed(a) { return !!this.hit[a]; },
    endFrame() { this.hit = {}; },
    clear() {
      this.down = {};
      this.hit = {};
      this.keyDown = {};
      this.touchDown = {};
      this.stick.x = this.stick.y = 0;
      const kn = document.getElementById('stick-knob');
      if (kn) kn.style.transform = '';
      if (this._fingers) this._fingers.clear();
      document.querySelectorAll('[data-act].on').forEach((b) => b.classList.remove('on'));
    },
  });
})();
