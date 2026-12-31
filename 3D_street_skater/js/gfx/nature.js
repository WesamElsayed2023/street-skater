/* =========================================================
   Nature — the landscape of each chapter: sand dunes, jungle,
   coast, snowy mountains and city parks. Adds methods to
   PK.World (js/gfx/world.js); heights are in metres.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, W = PK.World.prototype;
  const { S, X, Y, HW, WALK } = PK.WorldUnits;
  const ss = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const h2 = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return U.lerp(U.lerp(h2(i, j), h2(i + 1, j), f), U.lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
  const ridge = (x, y) => Math.pow(1 - Math.abs(2 * noise(x, y) - 1), 1.4);
  const col = (h, s, l) => new T.Color().setHSL(h, s, l);

  // relief(a, x, z): how high the land rises, a = distance from the path
  const LAND = {
    desert: { mat: 'sand', relief: (a, x, z) => ss(1, 20, a) * (11 * ridge(x / 44, z / 27 + x / 90) + 2.5 * noise(x / 13, z / 11)) + ss(40, 90, a) * 6 },
    forest: { mat: 'forestfloor', relief: (a, x, z) => ss(1, 18, a) * (9 * noise(x / 34, z / 26) + 2 * noise(x / 9, z / 9)) + a * 0.08 },
    snow: { mat: 'snowfield', relief: (a, x, z) => ss(1, 16, a) * 5 * noise(x / 20, z / 16) + ss(14, 80, a) * (5 + 13 * noise(x / 47, z / 40) + 5 * ridge(x / 31, z / 27)) }, // foothills; the range behind them is js/gfx/winter.js
    beach: { mat: 'sand', relief: (a, x, z) => ss(3, 14, a) * 3 * noise(x / 17, z / 13) + ss(12, 60, a) * (4 + 14 * noise(x / 40, z / 34)) },
    school: { mat: 'grass', relief: (a, x, z) => ss(3, 14, a) * 0.6 * noise(x / 18, z / 14) + ss(34, 90, a) * (3 + 12 * noise(x / 45, z / 38)) }, // level lawns, hills behind the buildings
  };

  const terrainMats = {};
  function terrainMat(R, name, shore) {
    const id = name + (shore ? '-shore' : '');
    if (!terrainMats[id]) {
      const m = (terrainMats[id] = PK.Tex.material(R, name, { top: true, scale: name === 'snowfield' ? 1 : 0.6 }));
      if (name === 'snowfield') PK.Winter.ground(m);
      if (shore) wetSand(m);
      if (name === 'forestfloor') PK.Forest.ground(m, R, false);
      m.vertexColors = true;
    }
    return terrainMats[id];
  }
  /** Sand near the sea: dark and shiny where the last wave reached, drying slowly above it. */
  function wetSand(m) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s) => {
      prev(s); Object.assign(s.uniforms, PK.Ocean.uni);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uOT,uSeaY; float gWet=0.;\n' + PK.Ocean.SWASH)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float up=vWP.y-uSeaY, n=nN(vWP.xz*1.7)*.09, now=swash(vWP.x,uOT), last=max(now,swash(vWP.x,uOT-1.6)-.03);
            gWet=(1.-smoothstep(.17,.42,up-n))*.6+(1.-smoothstep(last,last+.09,up-n*.6))*.4; diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.47,.44),gWet);
            float rim=smoothstep(.055,.0,abs(up-n*.6-last-.015))*step(now+.02,last)*smoothstep(.35,.7,nN(vWP.xz*5.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),rim*.5); } // foam left behind`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.28,gWet*.85);');
    };
    m.customProgramCacheKey = () => key + '|shore';
  }

  Object.assign(W, {
    /** Extra height (m) of the walkable hills at a point of the path. */
    hillY(x, z) { return this.L.hillAt(x / S, U.clamp(z, -HW, HW) / S) * S; },

    // ---- walkable hills: one smooth mesh each ----
    hillMeshes() {
      const { L, th, B } = this;
      for (const h of L.hills) {
        const n = Math.max(12, Math.round((h.w * S) / 0.45)), zs = [-WALK, -WALK + 0.02];
        for (let i = 0; i <= 16; i++) zs.push(-WALK + 0.1 + (i / 16) * (WALK * 2 - 0.2));
        zs.push(WALK - 0.02, WALK);
        const pos = [], idx = [], m = zs.length, y0 = Y(h.y);
        for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) {
          const x = X(h.x) + (i / n) * h.w * S, skirt = j === 0 || j === m - 1;
          pos.push(x, y0 + (skirt ? -0.5 : this.hillY(x, zs[j]) + 0.012), zs[j]);
          if (i < n && j < m - 1) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
        this.own.push(g);
        const o = new T.Mesh(g, this.M((th.hill || th.top) + '@w')); o.receiveShadow = true; this.group.add(o);
        void B;
      }
    },

    // ---- things standing in the path that you steer around ----
    trunks() {
      const { B, L, r, ch } = this;
      for (const s of L.solids) {
        if (s.kind !== 'trunk') continue;
        const x = X(s.x + s.w / 2), z = ((s.z0 + s.z1) / 2) * S, y = Y(s.y + s.h), h = s.h * S, d = (s.z1 - s.z0) * S;
        if (s.sp === 'boulder') B.add('rock2', ch.key === 'snow' ? 'concrete@s' : ch.key === 'forest' ? 'moss' : ch.key === 'city' ? 'concrete' : 'sandstone', x, y + h * 0.42, z, d * 1.25, h * 1.3, d * 1.25, '#e6ddd0', r() * 6);
        else if (this.campusProp(s.sp, x, y, z, h, d)) continue;
        else if (s.sp === 'cactus') B.add('cactus', 'leaf', x, y, z, 1.5, h / 2.05, 1.5, col(0.33, 0.45, 0.2), (r() < 0.5 ? 0 : Math.PI) + Math.PI / 2 + (r() - 0.5) * 0.5);
        else if (s.sp === 'obelisk') B.add('obelisk', 'sandstone', x, y, z, d * 1.05, h, d * 1.05, '#ffe2b8');
        else if (s.sp === 'palm') this.palm(x, y, z, 5.6 + r() * 1.4, true);
        else if (s.sp === 'pine') this.pineAt(x, y, z, 8 + r() * 2.5, 2.7);
        else { if (ch.key === 'city') B.add('stone', 'concrete', x, y + 0.2, z, 1.15, 0.45, 1.15, '#d8d4cc'); this.leafTree(x, y, z, 7 + r() * 2, 1, 0.75); }
      }
    },
    /** Trunk + one leafy crown (cheap enough for whole jungles). */
    leafTree(x, y, z, h, k = 1, thick = 0) {
      if (this.ch.key === 'forest') return this.forestTree(x, y, z, h, k, thick);
      const { B, r } = this, t = thick || h * 0.07 * k;
      B.add('trunk', 'bark@m', x, y + h * 0.36, z, t, h * 0.76, t, '#ffffff', r() * 6);
      const c = h * 0.25 * k; B.add(Math.abs(z) > WALK + 13 ? 'treeFar' : 'treeTop', 'leaf', x, y + h * 0.84, z, c, c * 0.95, c, col(0.24 + r() * 0.09, 0.62, 0.17 + r() * 0.12), r() * 6);
    },
    /** Forest tree (js/gfx/forest.js): wood and leaves share one matrix. */
    forestTree(x, y, z, h, k, thick) {
      const { B, r } = this, ry = r() * 6.283, a = r(), b = r(), c = r(), s = h / PK.Forest.H; // four random numbers, as before: every tree keeps its place
      const lt = Math.abs(z) > WALK + 8 ? 'far' : '', pickV = Math.floor(((c * 97) % 1) * PK.Forest.TREES);
      const v = thick ? 0 : lt ? 1 + (pickV % 2) * 2 : pickV, w = s * (thick ? 1.22 : (0.85 + 0.35 * b) * Math.min(1.15, k)), sh = 0.82 + 0.3 * a;
      B.add('treeW' + v + lt, 'oak@m', x, y, z, w, s, w, new T.Color(sh, sh * (0.95 + 0.05 * c), sh * (0.88 + 0.12 * b)), ry);
      B.add('treeL' + v + lt, 'foliage', x, y, z, w, s, w, col(0.215 + a * 0.1, 0.42 + 0.16 * c, 0.3 + b * 0.13), ry);
      const g = this.shade || (this.shade = new Map()), R = 2.6 * w; // soft shade on the ground below
      for (let i = Math.floor((x - R) / 2); i <= (x + R) / 2; i++) for (let j = Math.floor((z - R) / 2); j <= (z + R) / 2; j++) { const d = Math.hypot(i * 2 + 1 - x, j * 2 + 1 - z) / (R + 1); if (d < 1) { const q = i + ',' + j; g.set(q, Math.min(1, (g.get(q) || 0) + 0.7 * (1 - d))); } }
    },
    shadeAt(x, z) {
      const g = this.shade; if (!g) return 0;
      const f = x / 2 - 0.5, h = z / 2 - 0.5, i = Math.floor(f), j = Math.floor(h), q = (a, b) => g.get(a + ',' + b) || 0;
      return U.lerp(U.lerp(q(i, j), q(i + 1, j), f - i), U.lerp(q(i, j + 1), q(i + 1, j + 1), f - i), h - j);
    },
    /** Undergrowth of the forest: grass, small plants at trees and rocks, fallen leaves. Uses its own random numbers. */
    undergrowth() {
      const { B, L } = this, r = U.rng(this.L.solids.length * 71 + 13), x0 = -30, x1 = this.len + 90, n = (k) => (x1 - x0) * k;
      for (let i = 0; i < n(7); i++) { const x = x0 + r() * (x1 - x0), a = 0.1 + 15 * Math.pow(r(), 1.7), z = (r() < 0.5 ? -1 : 1) * (WALK + a), k = 0.8 + r() * 0.9; if (noise(x / 5 + 7, z / 5) < 0.34) continue; B.add('blades', 'bladesW', x, this.landY(x, z) - 0.05, z, k, k * (0.7 + 0.5 * r()), k, col(0.21 + r() * 0.08, 0.45, 0.27 + r() * 0.13), r() * 6); }
      for (let i = 0; i < n(1.1); i++) { const x = x0 + r() * (x1 - x0), z = (r() < 0.5 ? -1 : 1) * (WALK + 0.5 + 12 * Math.pow(r(), 1.4)), k = 0.22 + r() * 0.3; B.add('bushF', 'foliage', x, this.landY(x, z), z, k, k * 0.9, k, col(0.22 + r() * 0.1, 0.5, 0.32 + r() * 0.12), r() * 6); }
      for (let i = 0; i < n(2.6); i++) { const x = x0 + r() * (x1 - x0), z = (r() < 0.5 ? -1 : 1) * (WALK + 9 * Math.pow(r(), 1.3)), k = 0.8 + r() * 0.7; B.add('litter', 'litter', x, this.landY(x, z) + 0.03, z, k, 1, k, '#ffffff', r() * 6); }
      for (const s of L.solids) if (s.kind === 'ground' && !s.hilly && !s.ice && !s.road) for (let i = 0; i < s.w * S * 0.9; i++) { // thin on the path itself
        const e = r() < 0.7, w = (s.z1 - s.z0) * S, m = ((s.z0 + s.z1) / 2) * S, z = m + (e ? (r() < 0.5 ? -1 : 1) * (w / 2 - 0.9 - r() * 0.8) : (r() - 0.5) * (w - 2)), x = X(s.x) + 0.9 + r() * Math.max(0, s.w * S - 1.8); B.add('litter', 'litter', x, Y(s.y) + 0.004, z, 0.9, 1, 0.9, '#ffffff', r() * 6); }
      for (const s of L.solids) if (s.kind === 'trunk') for (let i = 0; i < 4; i++) { // plants around the trees and rocks on the path
        const a = i * 1.7 + r(), d = ((s.z1 - s.z0) / 2) * S + 0.12, k = 0.32 + r() * 0.25; B.add('blades', 'bladesW', X(s.x + s.w / 2) + Math.cos(a) * d, Y(s.y + s.h) - 0.02, ((s.z0 + s.z1) / 2) * S + Math.sin(a) * d, k, k, k, col(0.24, 0.45, 0.28 + r() * 0.1), r() * 6); }
    },
    /** Swaying palm: trunk and crown share one matrix (js/gfx/wind.js). */
    beachPalm(x, y, z, h, straight) {
      const { B, r } = this, ry = r() * 6.283, a = r(), b = r(), c = r(); // always four random numbers, so nothing else on the beach moves
      const v = straight ? 0 : Math.abs(z) > WALK + 20 ? 2 : a < 0.45 ? 0 : 1, s = h / PK.Wind.H, w = s * (0.9 + 0.2 * b);
      B.add('palmT' + v, 'palmbark@m', x, y, z, w, s, w, new T.Color().setHSL(0.075 + 0.02 * c, 0.42 + 0.2 * a, 0.56 + 0.12 * b), ry);
      B.add('palmF' + v, 'frond', x, y, z, w, s, w, new T.Color(0.85 + 0.4 * c, 0.9 + 0.25 * b, 0.8 + 0.4 * a), ry);
    },
    /** Pine of the snow chapter (js/gfx/winter.js): trunk and branches share one matrix. */
    firTree(x, y, z, h, v) {
      const { B, r } = this, ry = r() * 6.283, a = r(), q = (k) => U.hash(a * 91.7 + k * 13.3), far = Math.abs(z) > WALK + 7 ? 'far' : ''; // two random numbers, as before
      const s = h / PK.Winter.H, w = v === 2 ? 1.25 : Math.min(1.25, s * (0.88 + 0.26 * q(1)), (Math.abs(z) - HW + 0.25) / 1.45); // branches never reach over the path
      if (v !== 2) v = q(2) < 0.55 ? 0 : 1;
      const t = 0.86 + 0.34 * q(3), sh = 0.8 + 0.35 * q(4);
      B.add('firW' + v + far, 'oak@m', x, y, z, w, s, w, new T.Color(sh * 0.95, sh * 0.86, sh * 0.8), ry);
      B.add('firL' + v + far, 'needles', x, y, z, w, s, w, new T.Color(t * (0.86 + 0.3 * q(5)), t, t * (0.88 + 0.26 * q(6))), ry);
      if (!far) B.add('drift', 'snowfield', x, y + (v === 2 ? 0 : 0.12), z, (v === 2 ? 0.62 : 0.85) * (0.9 + 0.3 * q(7)), 0.55, (v === 2 ? 0.62 : 0.85) * (0.9 + 0.3 * q(8)), '#ffffff', ry); // snow gathered around the roots
    },
    /** Shrubs, drifts and footprints. Uses its own random numbers. */
    winterGround() {
      const { B, L } = this, r = U.rng(L.solids.length * 53 + 29), x0 = -30, x1 = this.len + 90, n = (k) => (x1 - x0) * k, at = (near, far, pow) => { const x = x0 + r() * (x1 - x0), z = (r() < 0.5 ? -1 : 1) * (WALK + near + (far - near) * Math.pow(r(), pow)); return [x, this.landY(x, z), z]; };
      for (let i = 0; i < n(0.5); i++) { const [x, y, z] = at(0.9, 15, 1.4), k = 0.6 + r() * 0.7, t = 0.9 + 0.4 * r(); B.add('shrubS', 'needles', x, y - 0.05, z, k, k * 0.85, k, new T.Color(t * 1.05, t, t * 0.85), r() * 6); B.add('drift', 'snowfield', x, y - 0.03, z, k * 0.75, 0.5, k * 0.7, '#ffffff', r() * 6); }
      for (let i = 0; i < n(0.45); i++) { const [x, y, z] = at(1, 18, 1.2), k = 0.9 + r() * 1.6; B.add('drift', 'snowfield', x, y - 0.08, z, k * 1.5, 0.5 + r() * 0.8, k, '#ffffff', r() * 6); }
      for (const s of L.solids) if (s.kind === 'ground' && !s.hilly && !s.ice && !s.road && s.w * S > 9) for (let i = 0; i < s.w * S / 11; i++) { const x = X(s.x) + 2.5 + r() * (s.w * S - 9), m = ((s.z0 + s.z1) / 2) * S, w = (s.z1 - s.z0) * S * 0.5 - 1.6; if (w > 0) B.add('steps', 'steps', x, Y(s.y) + 0.012, m + (r() - 0.5) * 2 * w, 1, 1, 1, '#ffffff', (r() - 0.5) * 0.12); }
      for (const s of L.solids) if (s.kind === 'trunk' && s.sp === 'boulder') { const d = (s.z1 - s.z0) * S; B.add('drift', 'snowfield', X(s.x + s.w / 2), Y(s.y + s.h), ((s.z0 + s.z1) / 2) * S, d * 0.8, 0.7, d * 0.8, '#ffffff', r() * 6); }
    },
    pineAt(x, y, z, h, bare = 0.8) {
      if (this.ch.key === 'snow') return this.firTree(x, y, z, h, bare > 1 ? 2 : 0);
      const { B, r } = this, s = (h - bare) / 4.4, ry = r() * 6;
      B.add('trunk', 'bark@m', x, y + h * 0.35, z, 0.1 * h, h * 0.7, 0.1 * h);
      B.add('pine', 'leaf', x, y + bare - 0.4 * s, z, s, s, s, col(0.4, 0.4, 0.11 + r() * 0.05), ry); B.add('pineSnow', 'snow', x, y + bare - 0.4 * s + 0.06, z, s * 1.03, s, s * 1.03, '#ffffff', ry);
    },

    // ---- the land itself ----
    landInit() {
      const gr = this.L.solids.filter((s) => s.kind === 'ground' || s.kind === 'wall').map((s) => ({ a: X(s.x), b: X(s.x + s.w), y: Y(s.y), full: s.z1 - s.z0 > PK.HW * 1.9 }));
      this.gr = gr;
      this.seaY = Math.min(...gr.map((g) => g.y)) - 2.2;
      // a sea crossing sets the level of the sea; the land opens up around it
      this.bays = this.L.pools.filter((p) => p.sea).map((p) => [X(p.x0), X(p.x1)]);
      for (const p of this.L.pools) if (p.sea) this.seaY = Math.min(this.seaY, Y(p.y));
      // samples every metre: path edge height, and height of the ground hidden below the path
      const N = Math.ceil(this.len) + 420, x0 = -110; this.gx = x0;
      const at = (x) => { let k = 0; while (k < gr.length - 1 && gr[k + 1].a <= x) k++; return k; };
      const edge = new Float32Array(N), raw = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const x = x0 + i, g = gr[at(x)], n = gr[Math.min(gr.length - 1, at(x) + 1)];
        const gap = x > g.b + 0.01 && x < this.len, low = Math.min(g.y, n.y) - 5.2;
        edge[i] = gap ? low : g.y - 0.12; raw[i] = gap || !g.full ? (gap ? low : g.y - 5.2) : g.y - 1.4;
      }
      const under = raw.map((_, i) => Math.min(raw[i], raw[Math.max(0, i - 1)], raw[Math.min(N - 1, i + 1)], raw[Math.max(0, i - 2)], raw[Math.min(N - 1, i + 2)]));
      const sum = new Float64Array(N + 1); for (let i = 0; i < N; i++) sum[i + 1] = sum[i] + edge[i];
      const smooth = edge.map((_, i) => { const a = Math.max(0, i - 9), b = Math.min(N, i + 10); return (sum[b] - sum[a]) / (b - a); });
      const get = (arr) => (x) => { const f = U.clamp(x - x0, 0, N - 1.001), i = Math.floor(f); return U.lerp(arr[i], arr[i + 1], f - i); };
      this.edgeY = get(edge); this.underY = get(under); this.wideY = get(smooth);
    },
    landY(x, z) {
      const a = Math.abs(z) - WALK;
      if (a < -0.05) return this.underY(x);
      const key = this.ch.key, D = LAND[key];
      let y = U.lerp(this.edgeY(x) + (this.L.hills.length ? this.hillY(x, z) : 0), this.wideY(x), ss(0.5, 12, a));
      if (key === 'beach' && z > 0) { const bay = this.bays.some(([b0, b1]) => x > b0 - 1 && x < b1 + 1); if (bay) return this.seaY - 3; return U.lerp(y, this.seaY - 3, ss(1, 14 + (y - this.seaY) * 1.6, a)) + noise(x / 7, z / 6) * 0.5 * ss(1, 5, a); }
      y += D.relief(a, x, z);
      for (const [b0, b1] of this.bays) { // open water between the docks, with a sandy shore on the far left
        const k = ss(b0 - 5, b0 + 3, x) * (1 - ss(b1 - 3, b1 + 5, x));
        if (k > 0) y = U.lerp(y, U.lerp(this.seaY - 3, Math.min(y, this.seaY + 7), ss(3.5, 13, a)), k);
      }
      return y;
    },
    land() {
      const key = this.ch.key, D = LAND[key], half = [0, WALK - 0.35, WALK, WALK + 0.7, WALK + 1.6, WALK + 3];
      for (let a = 5; a < 125; a *= 1.17) half.push(WALK + a);
      const zs = [...half.slice(1).reverse().map((v) => -v), ...half], m = zs.length;
      const xs = []; for (let x = -70; x < this.len + 60; x += 1.25) xs.push(x); for (let x = xs[xs.length - 1] + 3; x < this.len + 290; x += 5) xs.push(x);
      const pos = new Float32Array(xs.length * m * 3), cl = new Float32Array(pos.length), idx = [], c = new T.Color(), c2 = new T.Color();
      let k = 0;
      xs.forEach((x, i) => zs.forEach((z, j) => {
        const y = this.landY(x, z), a = Math.abs(z) - WALK, n = noise(x / 16 + 40, z / 12);
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        if (key === 'desert') c.setRGB(1.25, 1.12, 0.92).multiplyScalar(0.9 + 0.25 * n);
        else if (key === 'forest') c.setRGB(0.95 + 0.25 * n, 1.05, 0.9 + 0.1 * n).multiplyScalar((0.85 + 0.5 * n) * (1 - 0.5 * this.shadeAt(x, z))).lerp(c2.setRGB(1, 1, 1), 1 - ss(0, 2.5, a));
        else if (key === 'snow') c.setRGB(1.05, 1.05, 1.05).lerp(c2.setRGB(0.42, 0.44, 0.5), ss(0.7, 0.88, noise(x / 9, z / 7)) * ss(26, 50, a) * 0.6);
        else if (key === 'school') c.setRGB(0.95 + 0.3 * n, 1.6 + 0.3 * n, 0.75);
        else c.setRGB(1.12, 1.17, 1.02).lerp(c2.setRGB(0.42, 0.72, 0.2), z < 0 ? ss(7, 17, a + 7 * (n - 0.5)) : 0);
        cl[k] = c.r; cl[k + 1] = c.g; cl[k + 2] = c.b; k += 3;
        if (i < xs.length - 1 && j < m - 1) { const p = i * m + j, q = p + m; idx.push(p, p + 1, q, q, p + 1, q + 1); }
      }));
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); this.own.push(g);
      const o = new T.Mesh(g, terrainMat(this.R3, D.mat, key === 'beach')); o.receiveShadow = true; this.group.add(o);
    },

    // ---- plants, rocks and landmarks on the land ----
    scatter() {
      if (this.ch.key === 'school') return this.campus(); // js/gfx/school.js
      const { B, r } = this, key = this.ch.key, x0 = -40, x1 = this.len + 130;
      const put = (perM, near, far, pow, f) => { for (let i = 0; i < (x1 - x0) * perM; i++) { const x = x0 + r() * (x1 - x0), sd = r() < 0.5 ? -1 : 1, a = near + (far - near) * Math.pow(r(), pow), z = sd * (WALK + a), y = this.landY(x, z); if (key === 'beach' && y < this.seaY + 0.35) continue; f(x, y - 0.15, z, a, sd); } };
      const rockMat = { desert: 'sandstone', beach: 'sandstone', forest: 'moss', snow: 'concrete@s' }[key];
      put(0.35, 0.6, 45, 1.6, (x, y, z, a) => { const k = 0.4 + r() * (a > 6 ? 2.6 : 0.6); B.add('rock2', rockMat, x, y + k * 0.15, z, k * 1.4, k, k * 1.2, '#e0d6c8', r() * 6); });
      if (key === 'forest') {
        put(2.0, 3.6, 62, 1.35, (x, y, z, a) => this.leafTree(x, y, z, 7 + r() * 6 + a * 0.06, 1 + r() * 0.35));
        put(1.5, 0.5, 16, 1.4, (x, y, z) => { const k = 0.6 + r() * 1.1; B.add('bushF', 'foliage', x, y + 0.1 * k, z, k * 1.05, k * 0.95, k * 1.05, col(0.22 + r() * 0.1, 0.5, 0.3 + r() * 0.12), r() * 6); });
        put(0.5, 1.5, 14, 1.2, (x, y, z) => { const k = 0.7 + r() * 0.5; { const q = 0.95 + r() * 0.5; B.add('fern', 'frond', x, y + 0.12, z, k * 0.42, k * 0.45, k * 0.42, new T.Color(q, q * 1.1, q), r() * 6); } }); // ferns
        put(2.5, 0.1, 6, 1.2, (x, y, z) => { const k = 1 + r() * 1.3; B.add('tuft', 'leaf', x, y + 0.08, z, k, k, k, col(0.23 + r() * 0.06, 0.5, 0.33), r() * 6); });
        this.undergrowth();
      } else if (key === 'desert') {
        put(0.22, 1.5, 34, 1.3, (x, y, z) => { const k = 1 + r() * 0.9; B.add('cactus', 'leaf', x, y, z, k, k * 1.15, k, col(0.33, 0.42, 0.19), r() * 6); });
        put(0.2, 3, 24, 1.2, (x, y, z) => this.palm(x, y, z, 4.5 + r() * 3.5));
        put(0.1, 5, 40, 1.2, (x, y, z) => { const h = 4 + r() * 2.5; B.add('trunk', 'bark@m', x, y + h * 0.4, z, 0.35, h * 0.85, 0.35, '#d8b890'); B.add('treeTop', 'leaf', x, y + h * 0.92, z, h * 0.5, h * 0.15, h * 0.5, col(0.2, 0.4, 0.2), r() * 6); }); // acacia
        put(0.9, 0.2, 18, 1.2, (x, y, z) => { const k = 0.8 + r(); B.add('tuft', 'leaf', x, y + 0.12, z, k, k, k, col(0.13, 0.45, 0.3), r() * 6); });
        for (let x = 45 + r() * 30; x < x1 + 60; x += 70 + r() * 50) { const sd = r() < 0.5 ? -1 : 1, k = 26 + r() * 20, z = sd * (WALK + 48 + r() * 20); B.add('pyramid', 'sandstone', x, this.wideY(x) + k * 0.36, z, k, k * 0.72, k, '#ffe9c4'); }
        for (let x = 20 + r() * 20; x < x1; x += 34 + r() * 30) { const sd = r() < 0.5 ? -1 : 1; for (let i = 0; i < 4; i++) { const px = x + i * 2.4, z = sd * (WALK + 4.5), h = 2 + r() * 4; const y = this.landY(px, z) - 0.6; B.add('cyl', 'sandstone@m', px, y + h / 2, z, 0.85, h, 0.85, '#f0d8b0'); B.add('box', 'sandstone', px, y + h, z, 1.2, 0.35, 1.2, '#f0d8b0'); } } // ruins
      } else if (key === 'beach') {
        put(1.0, 1.4, 40, 1.4, (x, y, z) => this.palm(x, y, z, 4.5 + r() * 3.5));
        put(0.7, 9, 60, 1, (x, y, z, a, sd) => { if (sd < 0) this.leafTree(x, y, z, 5 + r() * 4, 1.1); });
        put(1.2, 0.2, 14, 1.2, (x, y, z) => { const k = 0.8 + r(); B.add('tuft', 'leaf', x, y + 0.12, z, k, k, k, col(0.2, 0.5, 0.24), r() * 6); });
        put(0.09, 2, 7, 1, (x, y, z) => { B.add('pipe', 'steel@m', x, y + 1.3, z, 0.07, 2.6, 0.07); B.add('cone', 'flat', x, y + 2.6, z, 2.6, 0.7, 2.6, this.pick(['#ff5a4a', '#ffd23a', '#28b8d8', '#ffffff'])); B.add('box', 'flat', x + 1, y + 0.35, z, 1.9, 0.1, 0.7, '#ffffff'); });
      } else if (key === 'snow') {
        const taken = []; // room between the crowns; farther trees are smaller
        put(1.7, 1.8, 58, 1.4, (x, y, z, a, sd) => { const h = (4.4 + r() * 5) * (1 - 0.004 * a), R = 0.17 * h, zz = sd * Math.max(Math.abs(z), WALK + R + 0.7); if (taken.some((t) => Math.abs(t[0] - x) < 6 && Math.hypot(t[0] - x, t[1] - zz) < (t[2] + R) * 1.05)) { r(); r(); return; } taken.push([x, zz, R]); this.pineAt(x, zz === z ? y : this.landY(x, zz) - 0.15, zz, h); });
        this.winterGround();
        for (let x = 30 + r() * 20; x < x1; x += 45 + r() * 35) { // mountain huts
          const sd = r() < 0.5 ? -1 : 1, z = sd * (WALK + 9), y = this.landY(x, z) - 0.6;
          B.add('box', 'wood', x, y + 1.6, z, 5, 3.4, 4.4, '#c89468'); for (const k of [-1, 1]) B.add('box', 'snow', x, y + 4, z + k * 1.35, 5.8, 0.3, 3.4, '#ffffff', 0, k * 0.6); B.add('box', 'dark', x, y + 1.2, z - sd * 2.22, 1, 2, 0.06, '#5a3a24');
        }
      }
    },
  });
})();
