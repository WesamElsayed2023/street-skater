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
  // ---- 3D: the street is 2*HW wide; z runs left(-) to right(+) ----
  const HW = (PK.HW = 230);
  PK.COIN_VALUE = 2; // what a small coin is worth (a big one: five times that)
  const LANES = [-130, 0, 130];
  const lane = (B) => LANES[Math.floor(B.zr() * 3)];

  function ground(B, len, extra) {
    const s = Object.assign({ x: B.x, y: B.gy, w: len, h: GD, kind: 'ground', id: B.L.solids.length }, extra || {});
    if (B.ch.ice && B.rnd() < 0.45 && len >= 260 && !s.noIce) s.ice = true;
    B.L.solids.push(s);
    B.maxGy = Math.max(B.maxGy, B.gy);
    B.x += len;
    return s;
  }
  function coinLine(B, x, y, n, sp = 46, big) {
    // straight in one lane, or weaving across the street
    const z = lane(B), weave = !big && n >= 4 && B.zr() < 0.5, ph = B.zr() * 6;
    for (let i = 0; i < n; i++) B.L.coins.push({ x: x + i * sp, y, z: weave ? Math.sin(ph + i * 0.6) * 140 : z, value: big ? 5 : 1, big: !!big });
  }
  function coinArc(B, x0, x1, y, hgt, n) {
    const z = lane(B);
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      B.L.coins.push({ x: U.lerp(x0, x1, k), y: y - Math.sin(k * Math.PI) * hgt, z, value: 1 });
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
      B.L.decos.push({ kind, x, y: B.gy, s: 0.85 + B.rnd() * 0.35, r: B.rnd(), side: B.zr() < 0.5 ? -1 : 1 });
    }
  }
  // what stands in a grove: [species, height, thickness]
  const GROVE = {
    city: [['tree', 420, 42], ['tree', 420, 42], ['boulder', 70, 70]],
    beach: [['palm', 420, 34], ['palm', 420, 34], ['boulder', 80, 78]],
    desert: [['cactus', 130, 44], ['boulder', 90, 84], ['obelisk', 300, 50], ['cactus', 130, 44]],
    forest: [['tree', 420, 46], ['tree', 420, 46], ['tree', 420, 46], ['boulder', 80, 78]],
    snow: [['pine', 420, 44], ['pine', 420, 44], ['boulder', 90, 80]],
    school: [['desk', 74, 84], ['tree', 420, 42], ['locker', 200, 64], ['hoop', 420, 30], ['globe', 130, 64], ['desk', 74, 84]],
  };
  /** Smooth bump, highest near z = zc and lower on the other side. */
  function hillHeight(h, x, z) {
    const k = (x - h.x) / h.w; if (k <= 0 || k >= 1) return 0;
    const s = Math.sin(k * Math.PI), q = (z - h.zc) / 170;
    return h.h * s * s * (0.35 + 0.65 * Math.exp(-q * q));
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
      // one to three crates side by side: jump over, or steer round if there is a free lane
      const n = 1 + Math.floor(B.zr() * 3), first = Math.floor(B.zr() * (4 - n)), cw = (HW * 2) / 3;
      for (let i = 0; i < n; i++) {
        const z0 = -HW + (first + i) * cw + 4;
        B.L.solids.push({ x: hx, y: B.gy - h, w: 56, h, z0, z1: z0 + cw - 8, kind: 'crate', id: B.L.solids.length });
      }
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
      for (let i = 0; i < n; i++) B.L.coins.push({ x: x0 - 20, y: B.gy + h - 70 - i * 60, z: 0, value: 1 });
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
        const m = { x0: x0 + 30, y0: B.gy, ax: gapW - 60 - pw, ay: 0, w: pw, h: 26, z0: -150, z1: 150, period, phase: B.rnd(), kind: 'mover' };
        B.L.movers.push(m);
        coinLine(B, x0 + gapW / 2 - 46, B.gy - 60, 3);
        B.x += gapW;
      } else {
        const m = { x0: x0 + (gapW - pw) / 2, y0: B.gy + 40, ax: 0, ay: -range, w: pw, h: 26, z0: -150, z1: 150, period, phase: B.rnd(), kind: 'mover' };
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
        const zc = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.round(B.zr() * 55);
        B.L.fallers.push({ x: B.x, y, y0: y, w: 120, h: 30, z0: zc - 120, z1: zc + 120, state: 'idle', t: 0, vy: 0, kind: 'faller' });
        coinLine(B, B.x + 36, y - 46, 2);
        B.x += 120 + gapW;
      }
      B.obstacles += n;
    },
    spinner(B, len = 115, speed = 2.2) {
      const x0 = B.x;
      ground(B, 560);
      // low sweeper: jump over it
      B.L.spinners.push({ cx: x0 + 280, cy: B.gy - 26, len: HW - 6, ang: B.rnd() * 3, speed: speed * 0.8, thick: 18, base: B.gy });
      B.L.solids.push({ x: x0 + 262, y: B.gy - 60, w: 36, h: 60, z0: -18, z1: 18, kind: 'post', id: B.L.solids.length });
      coinLine(B, x0 + 120, B.gy - 46, 2);
      coinLine(B, x0 + 400, B.gy - 46, 2);
      B.obstacles += 2;
    },
    beam(B, len = 200, speed = 1.1) {
      const x0 = B.x;
      ground(B, 660);
      // low sweeper and, a little further, a head-high one to slide under
      B.L.spinners.push({ cx: x0 + 200, cy: B.gy - 26, len: HW - 6, ang: 0, speed, thick: 18, base: B.gy });
      B.L.spinners.push({ cx: x0 + 470, cy: B.gy - 70, len: HW - 6, ang: 1, speed: -speed * 0.9, thick: 24, base: B.gy, beam: true });
      for (const [px, ph] of [[200, 60], [470, 110]]) B.L.solids.push({ x: x0 + px - 18, y: B.gy - ph, w: 36, h: ph, z0: -18, z1: 18, kind: 'post', id: B.L.solids.length });
      coinLine(B, x0 + 300, B.gy - 30, 2);
      B.obstacles += 2;
    },
    pendulum(B, len = 320, amp = 1.0, period = 2.6) {
      const x0 = B.x;
      ground(B, 600);
      B.L.pendulums.push({ px: x0 + 300, py: B.gy - 98 - len, len, amp, period, r: 44, phase: B.rnd() * 2 });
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
      for (let x = x0 + 260; x < x0 + len - 200; x += 320) B.L.pads.push({ x, y: B.gy - 8, w: 90, h: 8, z: lane(B) });
      coinLine(B, x0 + 200, B.gy - 70, Math.floor((len - 300) / 60), 60);
    },
    // ---- moving in 3D instead of jumping ----
    /** Rolling hills: run over the top or steer round the lower side. */
    hills(B, n = 2, h = 110) {
      for (let i = 0; i < n; i++) {
        const hh = Math.round(h * (0.8 + B.zr() * 0.4)), w = Math.round(hh * 5.6), x0 = B.x + 40;
        ground(B, w + 80, { noIce: true, hilly: true });
        const hill = { x: x0, w, h: hh, y: B.gy, zc: (B.zr() - 0.5) * 300 };
        B.L.hills.push(hill);
        const n2 = Math.floor(w / 80), sw = B.zr() * 6;
        for (let k = 0; k < n2; k++) { const cx = x0 + ((k + 0.5) / n2) * w, z = Math.sin(sw + k * 0.55) * 130; B.L.coins.push({ x: cx, y: B.gy - 46 - hillHeight(hill, cx, z), z, value: 1 }); }
      }
    },
    /** Trees, cacti, rocks... standing in the way: weave between them. */
    grove(B, rows = 5, step = 200) {
      const x0 = B.x; ground(B, rows * step + 240, { noIce: true });
      const kinds = GROVE[B.ch.key];
      let pz = null;
      for (let i = 0; i < rows; i++) {
        const x = x0 + 200 + i * step, zs = i % 2 ? [-78, 78] : [-156, 0, 156];
        for (const z of zs) {
          if (i % 2 === 0 && z !== 0 && B.zr() < 0.25) continue;
          const [sp, h, d] = kinds[Math.floor(B.zr() * kinds.length)], zz = z + (B.zr() - 0.5) * 14;
          B.L.solids.push({ x: x - d / 2 + (B.zr() - 0.5) * 24, y: B.gy - h, w: d, h, z0: zz - d / 2, z1: zz + d / 2, kind: 'trunk', sp, id: B.L.solids.length });
        }
        // coins show the way through
        const free = i % 2 ? 0 : B.zr() < 0.5 ? -78 : 78;
        if (pz !== null) B.L.coins.push({ x: x - step / 2, y: B.gy - 46, z: (pz + free) / 2, value: 1 });
        B.L.coins.push({ x, y: B.gy - 46, z: free, value: 1 }); pz = free;
      }
      B.obstacles += 2;
    },
    /** A path that swings from side to side over a drop: steer, no jump needed. */
    trail(B, n = 4, len = 270) {
      ground(B, 200, { noIce: true });
      let sd = B.zr() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const x0 = B.x; ground(B, len, { noIce: true, z0: sd < 0 ? -HW : 50, z1: sd < 0 ? -50 : HW });
        for (let k = 0; k < 4; k++) B.L.coins.push({ x: x0 + 40 + k * (len - 80) / 3, y: B.gy - 46, z: sd * 135, value: 1 });
        ground(B, 210, { noIce: true }); sd = -sd;
      }
      B.obstacles += 2;
    },
    // ---- one or two kinds of parkour that only one chapter has ----
    /** Beach: open sea. A jet ski rides on the water; without one, jump along the rafts on the left. */
    sea(B, len = 3000, gap = 115) {
      const L = B.L, wy = (B.seaWy = B.seaWy || Math.max(B.maxGy, 640) + 95), deck = wy - 35;
      while (deck - B.gy > 240) OPS.down(B, 240, 280, 2);
      B.gy = deck;
      OPS.checkpoint(B);
      const d0 = B.x;
      ground(B, 560, { noIce: true, dock: true });
      L.signs.push({ x: d0 + 60, y: B.gy, text: '🌊 البحر: اركب الجت سكي أو اقفز على العوّامات', ride: true });
      const x0 = B.x, x1 = x0 + len, solid = (o) => L.solids.push(Object.assign({ id: L.solids.length }, o));
      solid({ x: x0, y: wy, w: len, h: 70, kind: 'sea' });
      L.pools.push({ x0, x1, y: wy, sea: true });
      // the way across on foot
      const n = Math.ceil((len - gap) / (150 + gap)), g = (len - n * 150) / (n + 1);
      for (let i = 0; i < n; i++) {
        const x = x0 + g + i * (150 + g);
        solid({ x, y: deck, w: 150, h: 60, z0: -230, z1: -90, kind: 'raft' });
        if (i % 2) L.coins.push({ x: x + 75, y: deck - 46, z: -160, value: 1, free: true });
      }
      // the way across on the water: buoys to weave through, ramps over log booms, boost pads
      const coin = (x, y, z) => L.coins.push({ x, y, z, value: 1 });
      let x = x0 + 320, k = Math.floor(B.zr() * 3);
      while (x < x1 - 760) {
        const kind = k++ % 3;
        if (kind === 0) {
          for (let i = 0; i < 4; i++) {
            const bz = i % 2 ? 165 : 0;
            solid({ x: x + i * 170, y: wy - 64, w: 40, h: 64, z0: bz - 22, z1: bz + 22, kind: 'buoy' });
            coin(x + i * 170 + 20, wy - 46, i % 2 ? 10 : 160);
          }
          x += 800;
        } else if (kind === 1) {
          const z = 20 + B.zr() * 120;
          L.ramps.push({ x, y: wy, w: 130, z0: z - 70, z1: z + 70, power: 900 });
          solid({ x: x + 330, y: wy - 62, w: 46, h: 62, z0: -68, z1: 230, kind: 'boom' });
          for (let i = 0; i < 6; i++) coin(x + 130 + i * 75, wy - 60 - Math.sin(((i + 0.7) / 6.4) * Math.PI) * 165, z);
          x += 900;
        } else {
          const z = 10 + B.zr() * 130;
          L.pads.push({ x, y: wy - 8, w: 90, h: 8, z, afloat: true });
          for (let i = 0; i < 7; i++) coin(x + 150 + i * 60, wy - 46, z + Math.sin(i * 0.7) * 45);
          x += 720;
        }
      }
      B.x = x1;
      ground(B, 460, { noIce: true, dock: true });
      L.docks.push({ x0: d0 + 200, x1: x1 + 150 });
      B.obstacles += 4;
    },
    /** City: a roof fan throws you up to a ledge that is too high for one jump. */
    fans(B, n = 1, h = 270) {
      for (let i = 0; i < n; i++) {
        const x0 = B.x, z = lane(B) * 0.8;
        ground(B, 520, { noIce: true });
        B.L.bouncers.push({ x: x0 + 300, y: B.gy, w: 130, z0: z - 65, z1: z + 65, power: 1290, look: 'fan' });
        for (let k = 0; k < 5; k++) B.L.coins.push({ x: x0 + 365 + k * 22, y: B.gy - 90 - k * 60, z, value: 1 });
        B.gy -= h;
        const x1 = B.x;
        ground(B, 380, { noIce: true });
        coinLine(B, x1 + 150, B.gy - 46, 3);
        B.obstacles += 2;
      }
    },
    /** City: narrow steel girders over a drop, each a little to the side of the last. */
    girders(B, n = 3, gap = 80, depth = 90) {
      let z = 0;
      B.x += gap;
      for (let i = 0; i < n; i++) {
        z = i === 0 ? 0 : U.clamp(z + (B.zr() < 0.5 ? -1 : 1) * (50 + B.zr() * 45), -130, 130);
        B.L.solids.push({ x: B.x, y: B.gy, w: 330, h: 26, z0: z - depth / 2, z1: z + depth / 2, kind: 'girder', id: B.L.solids.length });
        for (let k = 0; k < 4; k++) B.L.coins.push({ x: B.x + 50 + k * 75, y: B.gy - 46, z, value: 1 });
        B.x += 330 + gap;
      }
      B.obstacles += n;
    },
    /** Desert: boulders roll down the road toward you, a lane each. */
    boulders(B, len = 1300, speed = 230, extra = 0) {
      const x0 = B.x;
      ground(B, len, { noIce: true });
      const span = len - 340, ph = B.zr(), period = span / speed;
      for (let i = 0; i < 3 + extra; i++) B.L.rollers.push({ x0: x0 + 170, x1: x0 + len - 170, y: B.gy, z: [-150, 0, 150][i % 3], r: 52, period, phase: ph + (i % 3) * 0.37 + (i > 2 ? 0.5 : 0) });
      for (let k = 0; k < 9; k++) B.L.coins.push({ x: x0 + 220 + (k * (len - 440)) / 8, y: B.gy - 46, z: [-150, 0, 150][Math.floor(k / 3)], value: 1 });
      B.obstacles += 3;
    },
    /** Desert: the tops of old columns, all of different heights. */
    pillars(B, n = 4, gap = 100, size = 110) {
      let z = 0;
      B.x += gap;
      for (let i = 0; i < n; i++) {
        z = i === 0 ? 0 : U.clamp(z + (B.zr() - 0.5) * 150, -120, 120);
        const y = B.gy - (i === 0 ? 0 : Math.round(B.zr() * 70 - 15));
        B.L.solids.push({ x: B.x, y, w: size, h: GD, z0: z - size / 2 - 10, z1: z + size / 2 + 10, kind: 'pillar', id: B.L.solids.length });
        B.L.coins.push({ x: B.x + size / 2, y: y - 46, z, value: 1 });
        B.x += size + gap;
      }
      B.obstacles += n;
    },
    /** Forest: giant mushrooms bounce you across a ravine and up to the far side. */
    mushrooms(B, n = 2, gap = 170, rise = 120) {
      let z = 0, y = B.gy + 60;
      B.x += 110;
      for (let i = 0; i < n; i++) {
        z = i === 0 ? 0 : U.clamp(z + (B.zr() < 0.5 ? -1 : 1) * (40 + B.zr() * 50), -110, 110);
        B.L.solids.push({ x: B.x, y, w: 170, h: 60, z0: z - 90, z1: z + 90, kind: 'cap', id: B.L.solids.length });
        B.L.bouncers.push({ x: B.x, y, w: 170, z0: z - 90, z1: z + 90, power: 1080, look: 'mushroom' });
        for (let k = 0; k < 3; k++) B.L.coins.push({ x: B.x + 85 + k * 45, y: y - 120 - k * 50, z, value: 1 });
        B.x += 170 + gap;
        y -= Math.round(rise / n);
      }
      B.gy -= rise;
      ground(B, 420, { noIce: true });
      B.obstacles += n;
    },
    /** Forest: lily pads on a pond. They sink while you stand on them. */
    lilies(B, n = 5, gap = 85, sink = 70) {
      const x0 = B.x;
      B.x += gap;
      let z = 0;
      for (let i = 0; i < n; i++) {
        z = i === 0 ? 0 : (i % 2 ? 1 : -1) * (25 + B.zr() * 55);
        const w = 140;
        B.L.sinkers.push({ x: B.x, y: B.gy, y0: B.gy, w, h: 26, z0: z - 75, z1: z + 75, sink, kind: 'sinker', dx: 0, dy: 0 });
        B.L.coins.push({ x: B.x + w / 2, y: B.gy - 46, z, value: 1 });
        B.x += w + gap;
      }
      B.L.pools.push({ x0, x1: B.x, y: B.gy + 26, look: 'pond' });
      B.obstacles += n;
    },
    /** Snow: ice floes drift from side to side on freezing water. */
    floes(B, n = 4, gap = 85, period = 5) {
      const x0 = B.x, ph = B.zr();
      B.x += gap;
      for (let i = 0; i < n; i++) {
        const az = (i % 2 ? -1 : 1) * 150, c = -az / 2;
        B.L.movers.push({ x0: B.x, y0: B.gy, ax: 0, ay: 0, az, zc0: c - 95, zc1: c + 95, z0: c - 95, z1: c + 95, w: 170, h: 30, period, phase: ph + i * 0.13, kind: 'mover', look: 'floe' });
        B.L.coins.push({ x: B.x + 85, y: B.gy - 46, z: 0, value: 1 });
        B.x += 170 + gap;
      }
      B.L.pools.push({ x0, x1: B.x, y: B.gy + 22, look: 'icy' });
      B.obstacles += n;
    },
    /** Snow: icicles break off an ice arch. Their shadow glows red just before they fall. */
    icicles(B, rows = 4, period = 2.8) {
      const x0 = B.x;
      ground(B, rows * 190 + 300, { noIce: true });
      for (let i = 0; i < rows; i++) {
        const free = Math.floor(B.zr() * 3), x = x0 + 200 + i * 190;
        [-145, 0, 145].forEach((z, k) => B.L.icicles.push({ x, z, y: B.gy, top: 330, r: 40, period, phase: (k === free ? 0.5 : 0) + i * 0.21 }));
        B.L.coins.push({ x: x + 95, y: B.gy - 46, z: [-145, 0, 145][free], value: 1 }, { x, y: B.gy - 46, z: [-145, 0, 145][free], value: 1 });
      }
      B.obstacles += rows;
    },
    /** School: stacks of giant books of different heights, joined by giant pencils to run along. */
    books(B, n = 4, gap = 90, size = 120) {
      let z = 0;
      B.x += gap;
      for (let i = 0; i < n; i++) {
        const pencil = i % 2 === 1, w = pencil ? 330 : size, half = pencil ? size * 0.36 : size / 2 + 14;
        z = i === 0 ? 0 : U.clamp(z + (B.zr() - 0.5) * 130, -120, 120);
        const y = B.gy - (i === 0 ? 0 : Math.round(B.zr() * 60 - 10));
        B.L.solids.push({ x: B.x, y, w, h: pencil ? 30 : GD, z0: z - half, z1: z + half, kind: pencil ? 'pencil' : 'book', id: B.L.solids.length });
        for (let k = 0, m = pencil ? 4 : 1; k < m; k++) B.L.coins.push({ x: B.x + ((k + 0.5) * w) / m, y: y - 46, z, value: 1 });
        B.x += w + gap;
      }
      B.obstacles += n;
    },
    /** School: basketballs bounce toward you, a lane each. Run under one while it is up, or change lane. */
    balls(B, len = 1300, speed = 240, extra = 0) {
      const x0 = B.x, span = len - 340;
      ground(B, len, { noIce: true });
      const ph = B.zr(), period = span / speed, hops = Math.max(3, Math.round(span / 290));
      for (let i = 0; i < 3 + extra; i++) B.L.rollers.push({ x0: x0 + 170, x1: x0 + len - 170, y: B.gy, z: [-150, 0, 150][i % 3], r: 38, period, phase: ph + (i % 3) * 0.37 + (i > 2 ? 0.5 : 0), bounce: 190, hops });
      for (let k = 0; k < 9; k++) B.L.coins.push({ x: x0 + 220 + (k * (len - 440)) / 8, y: B.gy - 46, z: [-150, 0, 150][Math.floor(k / 3)], value: 1 });
      B.obstacles += 3;
    },
    checkpoint(B) {
      const x0 = B.x;
      ground(B, 240, { noIce: true });
      B.L.checkpoints.push({ x: x0 + 120, y: B.gy, on: false });
    },
    /** The golden gift, off to one side of a safe stretch: steer to it. */
    gift(B) {
      const x0 = B.x;
      ground(B, 340, { noIce: true });
      B.L.gifts.push({ x: x0 + 190, y: B.gy - 34, z: B.zr() < 0.5 ? -120 : 120, gold: true });
    },
    finish(B) {
      const x0 = B.x;
      ground(B, 760, { noIce: true });
      B.L.finish = { x: x0 + 280, y: B.gy };
      coinLine(B, x0 + 60, B.gy - 46, 4);
    },
  };

  /** Where a rolling boulder or a bouncing ball is now. k = how much of it is out of the ground at either end, h = height of the bounce. */
  PK.rollerPos = (r, time) => { const p = (((time / r.period + r.phase) % 1) + 1) % 1; return { x: U.lerp(r.x1, r.x0, p), k: U.clamp(Math.min(p, 1 - p) * 14, 0, 1), h: r.bounce ? r.bounce * Math.abs(Math.sin(p * r.hops * Math.PI)) : 0 }; };
  /** An icicle: hangs, shakes (warn), falls, then grows again. h = height of its tip above the ground. */
  PK.icicleState = (c, time) => {
    const t = ((((time / c.period + c.phase) % 1) + 1) % 1) * c.period, fall = c.period - 0.85, warn = fall - 0.75;
    if (t < fall) return { h: c.top, k: U.clamp(t / 0.6, 0, 1), warn: t > warn, danger: false };
    const d = t - fall, h = c.top - 1500 * d * d;
    return h > 0 ? { h, k: 1, warn: true, danger: true } : { h: 0, k: U.clamp(1 - (d - 0.47) * 6, 0, 1), warn: false, danger: false };
  };

  PK.LevelBuilder = {
    OPS,
    build(def, ch) {
      const L = {
        solids: [], movers: [], fallers: [], spikes: [], zones: [], spinners: [], pendulums: [],
        coins: [], checkpoints: [], signs: [], decos: [], pads: [], gifts: [], hills: [],
        pools: [], docks: [], ramps: [], bouncers: [], rollers: [], sinkers: [], icicles: [], hillBase: { kind: 'hill' },
        spawn: { x: 140, y: BASE_Y - 84 }, finish: null, tint: def.tint || null,
        name: def.name, time: 0,
      };
      const B = { x: 0, gy: BASE_Y, L, ch, rnd: U.rng(def.seed || 7), zr: U.rng((def.seed || 7) * 31 + 11), maxGy: BASE_Y, obstacles: 0 };
      for (const op of def.ops) {
        const f = OPS[op[0]];
        if (f) f(B, ...op.slice(1));
        else console.warn('Unknown level op', op[0]);
      }
      if (!L.finish) OPS.finish(B);
      L.hillAt = (x, z) => { for (const h of L.hills) if (x > h.x && x < h.x + h.w) return hillHeight(h, x, z); return 0; };
      L.surface = (x, z) => { for (const h of L.hills) if (x > h.x && x < h.x + h.w) return h.y - hillHeight(h, x, z); return null; };
      L.slope = (x, z) => (L.hillAt(x + 6, z) - L.hillAt(x - 6, z)) / 12; // > 0 rises along the path
      const gs = L.solids.filter((s) => s.kind === 'ground' || s.kind === 'wall');
      // lost once well below both the last piece of ground and the next one
      L.killY = (x) => { let i = 0; while (i < gs.length - 1 && gs[i + 1].x <= x) i++; return Math.max(gs[i].y, gs[Math.min(gs.length - 1, i + 1)].y) + 270; };
      // how high an airplane may go: well above the highest ground around it
      L.ceiling = (x) => { let y = Infinity; for (const s of gs) { if (s.x > x + 700) break; if (s.x + s.w > x - 300) y = Math.min(y, s.y); } return (y === Infinity ? gs[gs.length - 1].y : y) - 84 - (L.icicles.some((c) => Math.abs(c.x - x) < 600) ? 500 : 360); }; // over the ice arches too
      L.length = B.x;
      L.deathY = B.maxGy + 520;
      for (const m of L.movers) {
        m.x = m.x0;
        m.y = m.y0;
        m.dx = m.dy = m.dz = 0;
        L.deathY = Math.max(L.deathY, m.y0 + 420);
      }
      for (const s of L.solids) if (s.z0 == null) { s.z0 = -HW; s.z1 = HW; }
      L.coins.forEach((c) => {
        c.oz = c.z = c.z || 0;
        c.ox = c.x;
        c.oy = c.y;
      });
      for (const c of L.coins) c.value *= PK.COIN_VALUE;
      // a blue gift (double coins for a while) just after some of the checkpoints
      { const cps = L.checkpoints, n = Math.min(2, cps.length), gr = U.rng((def.seed || 7) * 7 + 3); for (let i = 0; i < n; i++) { const p = cps[Math.floor((i * cps.length) / n)]; L.gifts.push({ x: p.x + 75, y: p.y - 34, z: gr() < 0.5 ? -120 : 120, gold: false }); } }
      L.totalCoins = L.coins.reduce((a, c) => a + (c.free ? 0 : c.value), 0); // free: only on the other way across the sea
      L.par = Math.round((L.finish.x / 300 + B.obstacles * 0.9 + 4) * 1.25); // relaxed target time
      L.startX = L.spawn.x;
      return L;
    },
  };
})();
