/* =========================================================
   Live character previews for menus (hero, shop, wardrobe).
   Each preview canvas is redrawn every frame while visible.
   ========================================================= */
(function () {
  const U = PK.U;
  const CYCLE = [
    ['idle', 'وقوف', 1.6], ['run', 'جري', 1.6], ['jump', 'قفز', 0.7], ['djump', 'قفزة مزدوجة', 0.6],
    ['fall', 'سقوط', 0.6], ['land', 'هبوط', 0.4], ['slide', 'انزلاق', 1.0], ['climb', 'تسلق', 1.4], ['win', 'فوز', 1.6],
  ];

  const Pv = (PK.Preview = {
    list: [],
    add(cv, opts) {
      const h = Object.assign({ cv, t: 0, mode: 'hero', i: 0, st: 0 }, opts);
      this.list.push(h);
      return h;
    },
    tick(dt) {
      for (const h of this.list) {
        if (!h.cv.offsetParent) continue; // hidden
        h.t += dt;
        h.st += dt;
        this.draw(h);
      }
    },
    draw(h) {
      const { ctx, w, hgt } = (() => { const r = U.fitCanvas(h.cv); return { ctx: r.ctx, w: r.w, hgt: r.h }; })();
      ctx.clearRect(0, 0, w, hgt);
      const outfit = PK.Items.outfit(h.getEquip());
      const veh = h.getVehicle ? h.getVehicle() : null;
      let state = 'idle', label = '';
      if (veh) state = 'run';
      else if (h.mode === 'cycle') {
        const c = CYCLE[h.i % CYCLE.length];
        if (h.st > c[2]) { h.i++; h.st = 0; }
        const cur = CYCLE[h.i % CYCLE.length];
        state = cur[0]; label = cur[1];
      } else {
        const cyc = h.t % 9;
        state = cyc < 5 ? 'idle' : cyc < 7.5 ? 'run' : 'win';
      }
      if (h.onLabel) h.onLabel(veh ? 'على ' + veh.name : label);
      let lift = 0;
      if (state === 'jump' || state === 'fall') lift = 0.3;
      if (state === 'djump') lift = 0.45;
      // hero faces the player and sways; the shop turntable makes full turns to show the back
      const yaw = h.mode === 'cycle' ? h.t * 0.7 : -0.38 + Math.sin(h.t * 0.6) * 0.35;
      PK.Stage.preview(ctx, w, hgt, {
        outfit, veh, state, t: h.st, lift, yaw,
        p: { phase: h.t * 11, speed: veh ? 1.2 : 1, flip: Math.min(1, h.st / 0.45) * Math.PI * 2, wheel: h.t * 40 },
      });
    },
  });
})();
