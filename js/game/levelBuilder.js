/* =========================================================
   Level builder — turns a compact list of "segment" operations
   into a full level (solids, hazards, coins, checkpoints...).
   The builder walks left→right keeping a cursor (x) and the
   current ground height (gy). Each op appends a piece.
   ========================================================= */
(function () {
  const U = PK.U;
  const GD = 1600; // ground depth (blocks extend far below the screen)
  const BASE_Y = 520;

  function ground(B, len, extra) {
    const s = Object.assign({ x: B.x, y: B.gy, w: len, h: GD, kind: 'ground', id: B.L.solids.length }, extra || {});
    if (B.ch.ice && B.rnd() < 0.45 && len >= 260 && !s.noIce) s.ice = true;
    B.L.solids.push(s);
    B.maxGy = Math.max(B.maxGy, B.gy);
    B.x += len;
    return s;
  }
  function coinLine(B, x, y, n, sp = 46, big) {
    for (let i = 0; i < n; i++) B.L.coins.push({ x: x + i * sp, y, value: big ? 5 : 1, big: !!big });
  }
  function coinArc(B, x0, x1, y, hgt, n) {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      B.L.coins.push({ x: U.lerp(x0, x1, k), y: y - Math.sin(k * Math.PI) * hgt, value: 1 });
    }
  }
  function deco(B, x0, len) {
    if (len < 240) return;
    const kinds = B.ch.deco;
    const n = Math.floor(len / 320);
    for (let i = 0; i < n; i++) {
      if (B.rnd() < 0.35) continue;
      const kind = kinds[Math.floor(B.rnd() * kinds.length)];
      const x = x0 + 80 + (i + 0.5) * ((len - 160) / n) + (B.rnd() - 0.5) * 40;
      B.L.decos.push({ kind, x, y: B.gy, s: 0.85 + B.rnd() * 0.35, r: B.rnd() });
    }
  }
  const auto = (v, d) => (v == null ? d : v);

  const OPS = {
    start(B) {
      const x0 = B.x;
      ground(B, 520, { noIce: true });
      B.L.spawn = { x: x0 + 140, y: B.gy - 84 };
      deco(B, x0 + 200, 320);
    },
    sign(B, text) {
      B.L.signs.push({ x: B.x + 30, y: B.gy, text });
    },
    run(B, len = 400, coins) {
      const x0 = B.x;
      ground(B, len);
      const n = auto(coins, Math.floor(len / 110));
      if (n > 0) coinLine(B, x0 + (len - (n - 1) * 46) / 2, B.gy - 46, n);
      deco(B, x0, len);
    },
    gap(B, w = 160, coins = true) {
      if (coins) coinArc(B, B.x - 30, B.x + w + 30, B.gy - 60, 110 + w * 0.2, Math.max(3, Math.round(w / 45)));
      B.x += w;
      B.obstacles++;
    },
    up(B, h = 100, len = 320, coins) {
      B.gy -= h;
      const x0 = B.x;
      ground(B, len);
      const n = auto(coins, 3);
      coinLine(B, x0 + 60, B.gy - 46, n);
      deco(B, x0, len);
      B.obstacles++;
    },
    down(B, h = 100, len = 320, coins) {
      B.gy += h;
      const x0 = B.x;
      ground(B, len);
      coinLine(B, x0 + 60, B.gy - 46, auto(coins, 3));
      B.obstacles++;
    },
    stairs(B, n = 3, h = 70, len = 170) {
      for (let i = 0; i < n; i++) OPS.up(B, h, len, 2);
    },
    hurdle(B, h = 48, len = 380) {
      const x0 = B.x;
      ground(B, len);
      const hx = x0 + len / 2 - 28;
      B.L.solids.push({ x: hx, y: B.gy - h, w: 56, h, kind: 'crate', id: B.L.solids.length });
      coinArc(B, hx - 60, hx + 116, B.gy - h - 30, 70, 5);
      B.obstacles++;
    },
    slide(B, len = 240, clear = 50) {
      const x0 = B.x;
      ground(B, len + 280);
      const bh = 190;
      B.L.solids.push({ x: x0 + 140, y: B.gy - clear - bh, w: len, h: bh, kind: 'low', id: B.L.solids.length });
      coinLine(B, x0 + 160, B.gy - 22, Math.max(2, Math.floor(len / 50)), 44);
      B.obstacles++;
    },
    wall(B, h = 330, len = 360) {
      ground(B, 90);
      B.gy -= h;
      const x0 = B.x;
      ground(B, len, { kind: 'wall', climb: true, noIce: true, h: GD + h });
      // coins along the climbing path
      const n = Math.floor(h / 60);
      for (let i = 0; i < n; i++) B.L.coins.push({ x: x0 - 20, y: B.gy + h - 70 - i * 60, value: 1 });
      coinLine(B, x0 + 70, B.gy - 46, 3);
      B.obstacles += 2;
    },
    spikes(B, w = 120) {
      const x0 = B.x;
      ground(B, w + 300);
      B.L.spikes.push({ x: x0 + 150, y: B.gy - 22, w, h: 22 });
      coinArc(B, x0 + 110, x0 + 190 + w, B.gy - 60, 100, Math.max(3, Math.round(w / 40) + 2));
      B.obstacles++;
    },
    zone(B, w = 150, period = 2.4, phase = 0) {
      const x0 = B.x;
      ground(B, w + 300);
      B.L.zones.push({ x: x0 + 150, y: B.gy - 180, w, h: 180, period, phase, on: 0.5 });
      coinLine(B, x0 + 150 + w / 2 - 46, B.gy - 46, 3);
      B.obstacles++;
    },
    mover(B, gapW = 380, axis = 'h', range = 200, period = 3.2, pw = 140) {
      const x0 = B.x;
      if (axis === 'h') {
        const m = { x0: x0 + 30, y0: B.gy, ax: gapW - 60 - pw, ay: 0, w: pw, h: 26, period, phase: B.rnd(), kind: 'mover' };
        B.L.movers.push(m);
        coinLine(B, x0 + gapW / 2 - 46, B.gy - 60, 3);
        B.x += gapW;
      } else {
        const m = { x0: x0 + (gapW - pw) / 2, y0: B.gy + 40, ax: 0, ay: -range, w: pw, h: 26, period, phase: B.rnd(), kind: 'mover' };
        B.L.movers.push(m);
        coinLine(B, x0 + gapW / 2 - 23, B.gy + 40 - range - 50, 2);
        B.x += gapW;
        B.gy -= range - 70;
      }
      B.obstacles += 2;
    },
    bridge(B, gapW = 600, period = 4.2) {
      OPS.mover(B, gapW, 'h', 0, period, 210);
    },
    falling(B, n = 3, gapW = 110) {
      B.x += gapW;
      for (let i = 0; i < n; i++) {
        const y = B.gy + (i % 2 ? -30 : 10);
        B.L.fallers.push({ x: B.x, y, y0: y, w: 120, h: 30, state: 'idle', t: 0, vy: 0, kind: 'faller' });
        coinLine(B, B.x + 36, y - 46, 2);
        B.x += 120 + gapW;
      }
      B.obstacles += n;
    },
    spinner(B, len = 115, speed = 2.2) {
      const x0 = B.x;
      ground(B, 560);
      B.L.spinners.push({ cx: x0 + 280, cy: B.gy - 150, len, ang: B.rnd() * 3, speed, thick: 16, base: B.gy });
      coinLine(B, x0 + 120, B.gy - 46, 2);
      coinLine(B, x0 + 400, B.gy - 46, 2);
      B.obstacles += 2;
    },
    beam(B, len = 200, speed = 1.1) {
      const x0 = B.x;
      ground(B, 660);
      B.L.spinners.push({ cx: x0 + 330, cy: B.gy - 205, len, ang: 0, speed, thick: 22, base: B.gy, beam: true });
      coinLine(B, x0 + 300, B.gy - 30, 2);
      B.obstacles += 2;
    },
    pendulum(B, len = 320, amp = 1.0, period = 2.6) {
      const x0 = B.x;
      ground(B, 600);
      B.L.pendulums.push({ px: x0 + 300, py: B.gy - 82 - len, len, amp, period, r: 30, phase: B.rnd() * 2 });
      coinLine(B, x0 + 250, B.gy - 22, 3, 44);
      B.obstacles += 2;
    },
    roofs(B, n = 4, gMin = 110, gMax = 180, vary = 60) {
      for (let i = 0; i < n; i++) {
        const g = gMin + B.rnd() * (gMax - gMin);
        OPS.gap(B, Math.round(g));
        B.gy = U.clamp(B.gy + Math.round((B.rnd() - 0.5) * 2 * vary), 330, 640);
        const len = 240 + Math.round(B.rnd() * 220);
        const x0 = B.x;
        ground(B, len);
        coinLine(B, x0 + 50, B.gy - 46, Math.floor(len / 120));
        deco(B, x0, len);
      }
    },
    high(B, n = 4) {
      const x0 = B.x;
      ground(B, 420);
      coinLine(B, x0 + 140, B.gy - 240, n, 46, true);
      B.obstacles++;
    },
    ride(B, len = 1000) {
      const x0 = B.x;
      ground(B, len, { noIce: true, road: true });
      B.L.signs.push({ x: x0 + 40, y: B.gy, text: 'منطقة الركوب – اضغط E', ride: true });
      for (let x = x0 + 260; x < x0 + len - 200; x += 320) B.L.pads.push({ x, y: B.gy - 8, w: 90, h: 8 });
      coinLine(B, x0 + 200, B.gy - 70, Math.floor((len - 300) / 60), 60);
    },
    checkpoint(B) {
      const x0 = B.x;
      ground(B, 240, { noIce: true });
      B.L.checkpoints.push({ x: x0 + 120, y: B.gy, on: false });
    },
    finish(B) {
      const x0 = B.x;
      ground(B, 760, { noIce: true });
      B.L.finish = { x: x0 + 280, y: B.gy };
      coinLine(B, x0 + 60, B.gy - 46, 4);
    },
  };

  PK.LevelBuilder = {
    OPS,
    build(def, ch) {
      const L = {
        solids: [], movers: [], fallers: [], spikes: [], zones: [], spinners: [], pendulums: [],
        coins: [], checkpoints: [], signs: [], decos: [], pads: [],
        spawn: { x: 140, y: BASE_Y - 84 }, finish: null, tint: def.tint || null,
        name: def.name, time: 0,
      };
      const B = { x: 0, gy: BASE_Y, L, ch, rnd: U.rng(def.seed || 7), maxGy: BASE_Y, obstacles: 0 };
      for (const op of def.ops) {
        const f = OPS[op[0]];
        if (f) f(B, ...op.slice(1));
        else console.warn('Unknown level op', op[0]);
      }
      if (!L.finish) OPS.finish(B);
      L.length = B.x;
      L.deathY = B.maxGy + 520;
      for (const m of L.movers) {
        m.x = m.x0;
        m.y = m.y0;
        m.dx = m.dy = 0;
        L.deathY = Math.max(L.deathY, m.y0 + 420);
      }
      L.coins.forEach((c) => {
        c.ox = c.x;
        c.oy = c.y;
      });
      L.totalCoins = L.coins.reduce((a, c) => a + c.value, 0);
      L.par = Math.round(L.finish.x / 300 + B.obstacles * 0.9 + 4);
      L.startX = L.spawn.x;
      return L;
    },
  };
})();
