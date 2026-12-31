/* =========================================================
   Chapter parkour — how the special obstacles look: the sea
   crossing (rafts, buoys, booms, ramps, docks), roof fans and
   girders, boulders and columns, mushrooms and lily pads, ice
   floes and icicles, books, pencils and basketballs. Rules are in js/game/levelBuilder.js and
   js/game/engine.js. Adds methods to PK.World (js/gfx/world.js).
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, W = PK.World.prototype;
  const { S, X, Y, HW, WALK } = PK.WorldUnits;
  const mid = (s) => ((s.z0 + s.z1) / 2) * S;
  const std = (o) => new T.MeshStandardMaterial(o);

  Object.assign(W, {
    // ---- parts that never move: instanced with the rest of the street ----
    specials() {
      const { B, L, r } = this;
      for (const s of L.solids) {
        const x = X(s.x + s.w / 2), w = s.w * S, h = s.h * S, y = Y(s.y), z = s.z0 == null ? 0 : mid(s), d = (s.z1 - s.z0) * S;
        if (s.kind === 'girder') { // an I-beam with rivets and hazard ends
          for (const e of [-0.04, -h + 0.04]) B.add('box', 'rust', x, y + e, z, w, 0.09, d, '#e08a4a');
          B.add('box', 'rust', x, y - h / 2, z, w, h, 0.16, '#b86a38');
          for (let i = 0; i < w / 0.8; i++) for (const a of [-1, 1]) B.add('bulb', 'steel@m', x - w / 2 + 0.4 + i * 0.8, y + 0.01, z + a * (d / 2 - 0.12), 0.09, 0.06, 0.09);
          for (const e of [-1, 1]) for (let i = 0; i < 4; i++) B.add('box', 'paint', x + e * (w / 2 - 0.12), y + 0.012, z - d / 2 + (i + 0.5) * d / 4, 0.24, 0.02, d / 4, i % 2 ? '#15151a' : '#ffc400');
          for (const a of [-1, 1]) B.add('pipe', 'dark', x + a * w * 0.4, y + 9, z, 0.05, 18, 0.05); // crane cables
        } else if (s.kind === 'book') { // a stack down to the ground below; only the top one is stood on
          const cols = ['#d84a3a', '#2f80c8', '#e8a020', '#3f9a5a', '#8a4ab0'];
          for (let i = 0, t = y; t > y - 7; i++) { const th = i ? 0.42 + r() * 0.3 : 0.5; this.book(x, t, z, w * (i ? 0.86 + r() * 0.12 : 1), th, d * (i ? 0.86 + r() * 0.12 : 1), cols[(i + s.id) % 5], i ? (r() - 0.5) * 0.25 : 0); t -= th; }
        } else if (s.kind === 'pencil') { // eraser, metal ring, painted wood, and a point that reaches over the gap
          const c = ['#ffc21a', '#e53935', '#2f80c8', '#43a047'][s.id % 4], x0 = x - w / 2, x1 = x + w / 2, cy = y - h / 2, tip = 0.95;
          B.add('box', 'flat', x0 + 0.25, cy, z, 0.5, h, d, '#ff8fa0'); B.add('box', 'steel', x0 + 0.68, cy, z, 0.36, h + 0.02, d + 0.02);
          B.add('box', 'paint', (x0 + 0.86 + x1) / 2, cy, z, x1 - x0 - 0.86, h, d, c); for (const a of [-1, 1]) B.add('box', 'flat', (x0 + 0.86 + x1) / 2, y + 0.006, z + a * d * 0.3, x1 - x0 - 0.86, 0.012, 0.05, '#ffffff');
          B.add('cone', 'flat', x1 + tip / 2, cy, z, h, tip, d, '#f0cfa0', 0, 0, -Math.PI / 2); B.add('cone', 'flat', x1 + tip * 0.85, cy, z, h * 0.32, tip * 0.32, d * 0.32, '#26262a', 0, 0, -Math.PI / 2);
        } else if (s.kind === 'pillar') {
          const bot = this.floorY - 0.5, R = Math.max(w, d);
          B.add('cyl', 'sandstone@m', x, (y - 0.5 + bot) / 2, z, R * 0.82, y - 0.5 - bot, R * 0.82, '#f0d8b0');
          B.add('stone', 'sandstone', x, y - 0.18, z, w, 0.36, d, '#ffe9c4'); B.add('stone', 'sandstone', x, y - 0.5, z, w * 0.88, 0.3, d * 0.88, '#e0c090');
          for (let k = 0; k < 3; k++) B.add('ring', 'sandstone@m', x, y - 1.4 - k * 2.1, z, R * 0.86, R * 0.86, 1.4, '#d8b480', 0, Math.PI / 2);
        } else if (s.kind === 'ground' && s.dock) { // planks and posts of a wooden pier
          const n = Math.round(w / 0.42);
          for (let i = 0; i < n; i++) { const k = 0.8 + r() * 0.35; B.add('box', 'wood', x - w / 2 + (i + 0.5) * w / n, y + 0.02, 0, w / n - 0.03, 0.06, WALK * 2 + 0.3, new T.Color(k, k * 0.92, k * 0.82)); }
          for (const sd of [-1, 1]) for (let i = 0; i <= w / 2.6; i++) { const px = x - w / 2 + 0.2 + i * 2.6; B.add('cyl', 'wood@m', px, y - 0.6, sd * (WALK + 0.1), 0.34, 3.4, 0.34, '#b08a64'); B.add('cyl', 'flat', px, y + 1.12, sd * (WALK + 0.1), 0.37, 0.09, 0.37, '#f4f4f0'); }
        }
      }
      for (const p of L.pads) if (p.afloat) B.add('stone', 'flat', X(p.x + p.w / 2), Y(p.y + p.h) - 0.1, p.z * S, 2.1, 0.3, 2, '#f4f4f0');
      for (const c of L.icicles) { // the arch they hang from, once per row
        if (c.z !== 0) continue;
        const x = X(c.x), y = Y(c.y), top = y + c.top * S + 1.1;
        for (const sd of [-1, 1]) B.add('stone', 'ice', x, (y - 1 + top) / 2, sd * (WALK + 0.35), 0.8, top - y + 1, 0.8, '#d8f0ff');
        B.add('stone', 'ice', x, top + 0.2, 0, 0.9, 0.75, WALK * 2 + 1.6, '#d8f0ff');
        for (let i = 0; i < 16; i++) { const hh = 0.25 + r() * 0.5; B.add('cone', 'ice@m', x + (r() - 0.5) * 0.6, top - 0.15 - hh / 2, (r() - 0.5) * HW * 2, 0.14, hh, 0.14, '#eaf8ff', 0, Math.PI); }
        B.add('box', 'snow', x, top + 0.62, 0, 1, 0.16, WALK * 2 + 1.7, '#ffffff');
      }
    },

    // ---- parts that move ----
    specialsDyn() {
      const { L } = this, ice = () => (this._ice = this._ice || this.keep(std({ color: '#d4eefa', roughness: 0.16, emissive: '#5aa8cc', emissiveIntensity: 0.18 })));
      const M = (o) => this.keep(std(o)), geo = (g) => { this.own.push(g); return g; };
      this.afloat = []; // everything that bobs on the sea
      const float = (x, y, z, tilt = 0.5) => { const g = new T.Group(); g.position.set(x, y, z); this.dyn.add(g); this.afloat.push({ g, x, y, z, tilt }); return g; };
      if (L.docks.length) {
        const wood = 'wood@m', red = M({ color: '#e8392b', roughness: 0.4 }), white = M({ color: '#f6f6f2', roughness: 0.5 }), drum = M({ color: '#1f7fc4', roughness: 0.45 }), lamp = this.glow('#ffb52a', 4), arrow = this.glow('#ffd23a', 2.4);
        const wedge = geo(new T.BoxGeometry(1, 1, 1)); { const p = wedge.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) < 0 && p.getY(i) > 0) p.setY(i, -0.45); wedge.computeVertexNormals(); }
        for (const s of L.solids) {
          const x = X(s.x + s.w / 2), w = s.w * S, h = s.h * S, y = Y(s.y), z = mid(s), d = (s.z1 - s.z0) * S;
          if (s.kind === 'raft') {
            const g = float(x, y, z, 0.35), n = 6;
            for (let i = 0; i < n; i++) this.mesh('box', wood, g, 0, -0.08, -d / 2 + (i + 0.5) * d / n, w, 0.16, d / n - 0.05);
            for (const a of [-1, 1]) for (const b of [-1, 1]) this.mesh('cyl', drum, g, a * w * 0.3, -0.48, b * d * 0.25, 0.62, 1.1, 0.62).rotation.x = Math.PI / 2;
            for (const a of [-1, 1]) this.mesh('box', white, g, a * (w / 2 - 0.06), 0.02, 0, 0.1, 0.05, d);
          } else if (s.kind === 'buoy') {
            const g = float(x, y - h, z, 1.2);
            this.mesh('ball', red, g, 0, 0.12, 0, 0.98, 0.8, 0.98); this.mesh('cone', red, g, 0, 0.75, 0, 0.7, 0.95, 0.7); this.mesh('cyl', white, g, 0, 0.62, 0, 0.56, 0.2, 0.56); this.mesh('ball', lamp, g, 0, 1.28, 0, 0.18, 0.18, 0.18);
          } else if (s.kind === 'boom') {
            const g = float(x, y - h, z, 0.15);
            for (let i = 0; i < 6; i++) this.mesh('cyl', i % 2 ? white : red, g, 0, 0.62, -d / 2 + (i + 0.5) * d / 6, 0.86, d / 6, 0.86).rotation.x = Math.PI / 2;
            for (const b of [-1, 0, 1]) this.mesh('cyl', drum, g, 0, 0.1, b * d * 0.42, 0.7, 0.7, 0.7);
          }
        }
        for (const p of L.ramps) {
          const w = p.w * S, d = (p.z1 - p.z0) * S, g = float(X(p.x) + w / 2, Y(p.y), mid(p), 0.15);
          this.mesh(wedge, white, g, 0, 0.38, 0, w, 0.85, d);
          const a = Math.atan2(0.8, w); for (const e of [-0.6, 0.1, 0.8]) for (const sd of [-1, 1]) { const o = this.mesh('box', arrow, g, e, 0.44 + e * Math.tan(a), sd * 0.36, 0.16, 0.05, 0.9); o.rotation.set(0, sd * 0.7, 0); }
          for (const sd of [-1, 1]) this.mesh('box', red, g, 0.1, 0.2, sd * d / 2, w * 0.9, 0.3, 0.12);
        }
      }
      // roof fans and mushrooms
      this.fans = L.bouncers.map((b) => {
        const g = new T.Group(), w = b.w * S; g.position.set(X(b.x + b.w / 2), Y(b.y), mid(b)); this.dyn.add(g);
        if (b.look === 'fan') {
          this.mesh('cyl', 'dark', g, 0, 0.03, 0, w, 0.08, w); this.mesh('ring', 'steel@m', g, 0, 0.08, 0, w, w, 1.6).rotation.x = Math.PI / 2;
          const rot = new T.Group(); rot.position.y = 0.1; g.add(rot);
          for (let i = 0; i < 5; i++) { const q = new T.Group(); q.rotation.y = i * Math.PI * 0.4; rot.add(q); this.mesh('box', 'steel@m', q, w * 0.24, 0, 0, w * 0.4, 0.03, 0.36).rotation.x = 0.45; }
          this.mesh('cyl', 'paint', g, 0, 0.12, 0, 0.42, 0.14, 0.42); this.mesh('ring', this.glow('#28e0ff', 5), g, 0, 0.1, 0, w * 1.06, w * 1.06, 0.5).rotation.x = Math.PI / 2;
          const wind = []; const m = this.keep(new T.MeshBasicMaterial({ color: '#c8f4ff', transparent: true, opacity: 0.3, depthWrite: false }));
          for (let i = 0; i < 9; i++) wind.push(this.mesh('box', m, g, Math.cos(i * 2.4) * w * 0.3 * ((i % 3) / 3 + 0.35), 0, Math.sin(i * 2.4) * w * 0.3 * ((i % 3) / 3 + 0.35), 0.035, 0.9, 0.035));
          for (const o of wind) o.castShadow = false;
          return { b, g, rot, wind };
        }
        const cap = M({ color: '#e0392c', roughness: 0.45, emissive: '#6a0f08', emissiveIntensity: 0.3 }), dots = M({ color: '#fff6e6', roughness: 0.7 }), stem = M({ color: '#f0e2c4', roughness: 0.8 });
        const top = new T.Group(); g.add(top); const R = w * 1.06;
        this.mesh('mushCap', cap, top, 0, -1.0, 0, R, 2.7, R); this.mesh('cyl', stem, top, 0, -1.02, 0, R * 0.92, 0.08, R * 0.92);
        for (let i = 0; i < 11; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / 12) * 0.86; this.mesh('ball', dots, top, Math.cos(a) * q * R / 2, -1.0 + Math.sqrt(1 - q * q) * 1.0, Math.sin(a) * q * R / 2, 0.42, 0.12, 0.42); }
        const h = Y(b.y) - this.floorY; this.mesh('cyl', stem, g, 0, -1 - h / 2, 0, w * 0.3, h, w * 0.3);
        return { b, g, top };
      });
      // boulders and basketballs
      const hide = L.rollers.some((q) => q.bounce) && M({ color: '#e8681c', roughness: 0.7 }), seam = hide && M({ color: '#1c1410', roughness: 0.8 });
      this.rollers = L.rollers.map((q) => {
        if (q.bounce) { const o = this.mesh('ball', hide, null, 0, 0, q.z * S); o.castShadow = true; for (const [a, b] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) this.mesh('ring', seam, o, 0, 0, 0, 0.965, 0.965, 0.5).rotation.set(a, b, 0); o.userData.k = q.r * S * 2; return o; }
        const o = this.mesh('rock2', 'sandstone@l', null, 0, 0, q.z * S, 1, 1, 1); o.geometry.computeBoundingSphere(); o.userData.k = (q.r * S) / o.geometry.boundingSphere.radius * 1.06; return o; });
      // lily pads
      const leaf = L.sinkers.length && M({ color: '#3f9a35', roughness: 0.55, side: T.DoubleSide }), rib = leaf && M({ color: '#8fd06a', roughness: 0.6 }), petal = leaf && M({ color: '#ff9ac8', roughness: 0.5, emissive: '#a02a60', emissiveIntensity: 0.25 });
      const pad = leaf && geo(new T.CylinderGeometry(0.5, 0.46, 1, 30, 1, false, 0.22, Math.PI * 2 - 0.44));
      this.lilies = L.sinkers.map((s, i) => {
        const g = new T.Group(), w = s.w * S, d = (s.z1 - s.z0) * S; g.position.set(X(s.x + s.w / 2), 0, mid(s)); this.dyn.add(g);
        const q = new T.Group(); q.rotation.y = i * 1.9; g.add(q); g.scale.set(w * 1.06, 1, d * 1.06);
        this.mesh(pad, leaf, q, 0, -0.07, 0, 1, 0.14, 1); for (let k = 0; k < 7; k++) { const a = 0.75 + k * 0.8, o = this.mesh('box', rib, q, Math.sin(a) * 0.22, 0.004, Math.cos(a) * 0.22, 0.012, 0.012, 0.4); o.rotation.y = a; }
        if (i % 2 === 0) for (let k = 0; k < 8; k++) { const a = k * 0.785, o = this.mesh('ball', petal, g, 0.38 + Math.cos(a) * 0.05, 0.13, 0.36 + Math.sin(a) * 0.05, 0.075, 0.26, 0.05); o.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
        return g;
      });
      // icicles and the warning on the ground below them
      this.spears = L.icicles.map((c) => { const o = this.mesh('cone', ice(), null, X(c.x), 0, c.z * S, c.r * S * 1.5, 2.2, c.r * S * 1.5); o.rotation.x = Math.PI; const m = this.keep(new T.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0, depthWrite: false })), w = this.mesh('cyl', m, null, X(c.x), Y(c.y) + 0.03, c.z * S, c.r * S * 2, 0.02, c.r * S * 2); w.castShadow = w.receiveShadow = false; return { c, o, m, w }; });
      // still water: forest ponds and freezing pools
      for (const p of L.pools) if (!p.sea) {
        const icy = p.look === 'icy', m = M({ color: icy ? '#1d6f92' : '#1f6b52', roughness: 0.07, metalness: 0.15, transparent: true, opacity: icy ? 0.9 : 0.84, envMapIntensity: 1.3 });
        const w = (p.x1 - p.x0) * S, o = this.mesh('plane', m, null, X((p.x0 + p.x1) / 2), Y(p.y) - 0.1, 0, w, WALK * 2 + 26, 1); o.rotation.set(-Math.PI / 2, 0, 0); o.castShadow = false; o.receiveShadow = true;
        if (icy) for (let i = 0; i < w * 0.9; i++) { const k = 0.4 + (i * 0.37) % 1.1; const q = this.mesh('drift', ice(), null, X(p.x0) + ((i * 7.31) % w), Y(p.y) - 0.16, (i % 2 ? -1 : 1) * (WALK + 0.8 + (i * 2.17) % 8), k * 1.5, 0.25, k); q.rotation.y = i; q.castShadow = false; }
      }
    },
    keep(m) { this.own.push(m); return m; },
    /** An ice floe, in place of the metal platform. */
    floe(m) {
      const g = new T.Group(), w = m.w * S, d = (m.z1 - m.z0) * S; this.dyn.add(g);
      const side = (this._floe = this._floe || this.keep(std({ color: '#9fdcf2', roughness: 0.18, emissive: '#2a86a8', emissiveIntensity: 0.25 }))), top = (this._floeT = this._floeT || this.keep(std({ color: '#f4fbff', roughness: 0.6 })));
      this.mesh('stone', side, g, 0, -0.4, 0, w, 0.72, d); this.mesh('stone', top, g, 0, -0.07, 0, w * 0.98, 0.14, d * 0.98);
      for (const a of [-1, 1]) this.mesh('drift', top, g, a * w * 0.36, -0.02, -a * d * 0.36, 0.9, 0.22, 0.7);
      return g;
    },

    specialsUpdate(dt, time, t, cam) {
      const L = this.L, near = (x, d = 80) => Math.abs(x - cam.x) < d;
      if (this.kids) this.studentsUpdate(t, cam); // js/gfx/school.js
      if (this.sea) for (const f of this.afloat) {
        if (!(f.g.visible = near(f.x, 110))) continue;
        const h = PK.Ocean.height(f.x, f.z), a = PK.Ocean.height(f.x + 1, f.z), b = PK.Ocean.height(f.x, f.z + 1);
        f.g.position.y = f.y + h * 0.55; f.g.rotation.set((h - b) * f.tilt * -1, 0, (a - h) * f.tilt);
      }
      for (const f of this.fans) {
        if (!(f.g.visible = near(f.g.position.x))) continue;
        const k = f.b.hit == null ? 9 : time - f.b.hit;
        if (f.rot) { f.rot.rotation.y = t * 14; f.wind.forEach((o, i) => { o.position.y = 0.4 + ((t * (3.5 + (i % 3)) + i * 1.3) % 5); }); }
        else f.top.scale.y = 1 - 0.32 * Math.exp(-k * 6) * Math.cos(k * 22);
      }
      L.rollers.forEach((q, i) => { const o = this.rollers[i], p = PK.rollerPos(q, time), k = o.userData.k * Math.max(0.01, p.k); o.visible = p.k > 0.02 && near(X(p.x)); o.scale.setScalar(k); o.position.set(X(p.x), Y(q.y) + q.r * S * p.k * 0.96 + p.h * S, q.z * S); o.rotation.z = -X(p.x) / (q.r * S) ; });
      L.sinkers.forEach((s, i) => { this.lilies[i].position.y = Y(s.y) + Math.sin(t * 1.3 + i) * 0.03; });
      for (const q of this.spears) {
        const st = PK.icicleState(q.c, time), sh = st.warn && !st.danger ? Math.sin(t * 60) * 0.05 : 0;
        q.o.visible = st.k > 0.02 && near(q.o.position.x); q.o.scale.y = 2.2 * Math.max(0.01, st.k); q.o.position.y = Y(q.c.y) + st.h * S + 1.1 * (st.h > 0 ? 2 - st.k : st.k); q.o.position.x = X(q.c.x) + sh;
        q.m.opacity = st.danger ? 0.75 : st.warn ? 0.35 + 0.3 * Math.sin(t * 24) : 0; q.w.visible = q.m.opacity > 0;
      }
    },
  });
  void U;
})();
