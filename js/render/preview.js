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
      // podium
      const cx = w / 2, base = hgt * 0.86;
      const g = ctx.createRadialGradient(cx, base, 4, cx, base, w * 0.4);
      g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, base - 60, w, 120);
      ctx.fillStyle = 'rgba(229,57,53,0.85)';
      ctx.beginPath(); ctx.ellipse(cx, base, w * 0.26, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(cx, base, w * 0.15, 7, 0, 0, Math.PI * 2); ctx.fill();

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
      const s = Math.min((hgt * 0.68) / 105, w / 90);
      let lift = 0;
      if (state === 'jump' || state === 'fall') lift = 20;
      if (state === 'djump') lift = 40;
      if (state === 'climb') {
        ctx.fillStyle = 'rgba(255,202,40,0.25)';
        ctx.fillRect(cx + 17 * s, base - 130 * s, 12 * s, 130 * s);
      }
      PK.Character.draw(ctx, cx, base - lift * s, s, 1, state, h.st, {
        phase: h.t * 11, speed: veh ? 1.2 : 1, flip: Math.min(1, h.st / 0.45) * Math.PI * 2, wheel: h.t * 6,
      }, outfit, veh);
    },
  });
})();
