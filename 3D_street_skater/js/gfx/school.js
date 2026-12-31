/* =========================================================
   School — the campus of the school chapter: classroom blocks,
   yellow buses, a fence of coloured pencils, bunting over the
   path, the desks, lockers, globes and hoops on it, and the
   students who wave and cheer beside it.
   Adds methods to PK.World (js/gfx/world.js); sizes in metres.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, W = PK.World.prototype;
  const { WALK } = PK.WorldUnits;
  const hdr = (hex, k) => new T.Color(hex).multiplyScalar(k);
  const BRIGHT = ['#e53935', '#1e88e5', '#ffb300', '#43a047', '#8e24aa', '#ff7043'];
  const _m = new T.Matrix4(), _a = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  const SIGN0 = 16; // the school words start here in the sign atlas (js/gfx/world.js)

  // ---- a student, 1.3 m tall, facing +z. One shape for each colour; the waving arm turns on its own ----
  let KID = null;
  function kidParts() {
    if (KID) return KID;
    const join = (l) => T.mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)));
    const ball = (x, y, z, a, b, c) => new T.SphereGeometry(0.5, 14, 10).scale(a, b, c).translate(x, y, z);
    const tube = (r, h, x, y, z) => new T.CapsuleGeometry(r, h, 3, 8).translate(x, y, z);
    const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
    const cap = () => new T.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.37, 0.4, 0.37).rotateX(-0.35).translate(0, 1.13, -0.015);
    return (KID = {
      skin: join([ball(0, 1.12, 0, 0.33, 0.36, 0.33), tube(0.045, 0.06, 0, 0.93, 0), ball(-0.2, 0.5, 0.02, 0.09, 0.1, 0.09), ball(0, 1.09, 0.165, 0.05, 0.05, 0.05)]),
      face: join([ball(-0.065, 1.14, 0.15, 0.045, 0.06, 0.03), ball(0.065, 1.14, 0.15, 0.045, 0.06, 0.03), box(0.09, 0.018, 0.02, 0, 1.03, 0.146)]),
      short: cap(),
      long: join([cap(), box(0.3, 0.3, 0.09, 0, 1.0, -0.14), ball(-0.16, 1.02, -0.03, 0.08, 0.3, 0.14), ball(0.16, 1.02, -0.03, 0.08, 0.3, 0.14)]),
      shirt: join([box(0.3, 0.36, 0.18, 0, 0.72, 0), ball(0, 0.88, 0, 0.36, 0.12, 0.2), tube(0.05, 0.28, -0.2, 0.7, 0)]),
      legs: join([box(0.3, 0.12, 0.19, 0, 0.52, 0), tube(0.065, 0.32, -0.08, 0.3, 0), tube(0.065, 0.32, 0.08, 0.3, 0), box(0.11, 0.08, 0.2, -0.08, 0.04, 0.03), box(0.11, 0.08, 0.2, 0.08, 0.04, 0.03)]),
      bag: join([new T.RoundedBoxGeometry(0.28, 0.34, 0.14, 2, 0.04).toNonIndexed().translate(0, 0.74, -0.16), box(0.04, 0.32, 0.02, -0.09, 0.74, 0.095), box(0.04, 0.32, 0.02, 0.09, 0.74, 0.095)]),
      arm: tube(0.05, 0.3, 0, 0.2, 0), // from the shoulder up
      hand: ball(0, 0.44, 0, 0.1, 0.11, 0.09),
    });
  }

  Object.assign(W, {
    /** Groups of students on the grass behind the pencil fence. Uses its own random numbers. */
    students() {
      const r = U.rng(this.L.solids.length * 97 + 41), pick = (a) => a[Math.floor(r() * a.length)], list = [];
      for (const sd of [-1, 1]) for (let x = sd < 0 ? 5 : 8; x < this.len + 6; x += 9 + r() * 9) {
        const n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const px = x + i * 0.85 + r() * 0.25, z = sd * (WALK + 1.25 + r() * 0.9), y = this.landY(px, z);
          if (Math.abs(y - this.pathY(px)) > 0.7) continue; // no one stands at a gap
          const skin = pick(['#f2c9a0', '#e0a877', '#c68850', '#9a6238']);
          list.push({ x: px, y, z, ry: Math.atan2(-0.35 - r() * 0.5, -sd), k: 0.92 + r() * 0.22, ph: r() * 6.28, sp: 0.85 + r() * 0.4, wave: r() < 0.65, long: r() < 0.5, skin, hair: pick(['#17110d', '#2b1a10', '#4a2c18']), shirt: pick(['#ffffff', '#ffffff', '#8ec5f2', '#ffd66b']), bag: pick(BRIGHT) });
        }
      }
      if (!list.length) return;
      const P = kidParts(), mk = (geo, color) => {
        const m = new T.MeshStandardMaterial({ color: color || '#ffffff', roughness: 0.75 }), o = new T.InstancedMesh(P[geo], m, list.length);
        if (!color) o.setColorAt(0, new T.Color()); // makes room for one colour each
        o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.dyn.add(o); this.own.push(m); return o;
      };
      this.kids = { list, skin: mk('skin'), face: mk('face', '#241812'), short: mk('short'), long: mk('long'), shirt: mk('shirt'), legs: mk('legs', '#24365c'), bag: mk('bag'), arm: mk('arm'), hand: mk('hand') };
      this.kids.face.castShadow = false;
      for (const q of list) for (const k of ['skin', 'hair', 'shirt', 'bag']) q[k] = new T.Color(q[k]);
    },
    /** They sway and wave, and jump for joy while the runner passes. */
    studentsUpdate(t, cam) {
      const K = this.kids, n = { short: 0, long: 0 }; let i = 0;
      const put = (o, j, m, c) => { o.setMatrixAt(j, m); if (c) o.setColorAt(j, c); };
      for (const q of K.list) {
        const dx = q.x - cam.x; if (dx < -12 || dx > 75) { if (Math.abs(dx) > 75 || PK.Stage.view === 0) continue; }
        const joy = U.clamp(1 - Math.abs(dx - 7) / 13, 0, 1), s = t * q.sp * 6 + q.ph;
        _p.set(q.x, q.y + Math.abs(Math.sin(s)) * 0.2 * joy, q.z); _e.set(0, q.ry + Math.sin(s * 0.25) * 0.12, Math.sin(s * 0.5) * 0.035);
        _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(q.k));
        put(K.skin, i, _m, q.skin); put(K.face, i, _m); put(K.shirt, i, _m, q.shirt); put(K.legs, i, _m); put(K.bag, i, _m, q.bag);
        const h = q.long ? 'long' : 'short'; put(K[h], n[h]++, _m, q.hair);
        // the free arm: waving above the shoulder, or hanging down until the runner is near
        const up = q.wave ? 1 : joy; _e.set(0, 0, -U.lerp(3.0, 0.35 + Math.sin(s * 1.5) * 0.35, up));
        _a.compose(_p.set(0.2, 0.86, 0), _q.setFromEuler(_e), _s.setScalar(1)).premultiply(_m);
        put(K.arm, i, _a, q.shirt); put(K.hand, i, _a, q.skin); i++;
      }
      for (const k in K) if (K[k].isInstancedMesh) { const o = K[k]; o.count = n[k] == null ? i : n[k]; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    },

    /** One closed book lying flat: covers, pages and spine. y = its upper face. */
    book(x, y, z, w, h, d, color, ry = 0) {
      const { B } = this, c = Math.min(0.08, h * 0.18), s = Math.sin(ry), k = Math.cos(ry), e = -d / 2 + 0.05;
      B.add('box', 'flat', x, y - c / 2, z, w, c, d, color, ry);
      B.add('box', 'flat', x, y - h + c / 2, z, w, c, d, color, ry);
      B.add('box', 'flat', x, y - h / 2, z, w - 0.14, h - c * 2, d - 0.14, '#f4ecd6', ry);
      B.add('box', 'flat', x + s * e, y - h / 2, z + k * e, w, h, 0.1, color, ry);
    },

    /** Things of the school, on the path and beside it. Returns false for anything else. */
    campusProp(kind, x, y, z, h, d) {
      const { B, r } = this;
      switch (kind) {
        case 'desk': { // with a drawer, a book and a pencil on it
          B.add('box', 'wood', x, y + h - 0.05, z, d, 0.1, d, '#ffd9a0'); B.add('box', 'flat', x, y + h - 0.2, z, d * 0.86, 0.2, d * 0.86, '#2f80c8');
          for (const a of [-1, 1]) for (const b of [-1, 1]) B.add('box', 'steel', x + a * (d / 2 - 0.08), y + (h - 0.1) / 2, z + b * (d / 2 - 0.08), 0.08, h - 0.1, 0.08, '#aeb6c0');
          return true;
        }
        case 'locker': {
          const c = this.pick(BRIGHT);
          B.add('box', 'paint', x, y + h / 2, z, d, h, d, c); B.add('box', 'dark', x, y + 0.06, z, d + 0.04, 0.12, d + 0.04);
          for (const a of [-1, 1]) { const f = x + a * (d / 2 + 0.012); B.add('box', 'dark', f, y + h / 2, z, 0.02, h - 0.3, 0.03); for (const b of [-1, 1]) { for (let i = 0; i < 4; i++) B.add('box', 'dark', f, y + h * 0.78 + i * 0.1, z + b * d * 0.25, 0.02, 0.03, d * 0.28); B.add('box', 'steel', f, y + h * 0.5, z + b * 0.1, 0.05, 0.22, 0.05); } }
          return true;
        }
        case 'globe': {
          const R = Math.min(d, h * 0.62), cy = y + h - R / 2;
          B.add('cyl', 'wood@m', x, y + 0.07, z, d * 0.8, 0.14, d * 0.8, '#c08a52'); B.add('cyl', 'steel@m', x, (y + cy) / 2, z, 0.1, cy - y, 0.1);
          B.add('ball', 'paint', x, cy, z, R, R, R, '#1f7fd0'); B.add('ring', 'steel@m', x, cy, z, R * 1.1, R * 1.1, 0.6, '#ffc94a', Math.PI / 2, 0, 0.4);
          for (let i = 0; i < 7; i++) { const a = i * 2.4, q = 0.75 - i * 0.24, k = Math.sqrt(1 - q * q); B.add('ball', 'flat', x + Math.cos(a) * k * R * 0.36, cy + q * R * 0.36, z + Math.sin(a) * k * R * 0.36, R * 0.36, R * 0.32, R * 0.36, '#4fae4a'); }
          return true;
        }
        case 'hoop': // faces the runner
          B.add('cyl', 'steel@m', x, y + 1.9, z, 0.24, 3.8, 0.24, '#e8ecf0'); B.add('cyl', 'flat', x, y + 0.75, z, 0.5, 1.5, 0.5, '#1e88e5');
          B.add('box', 'flat', x - 0.2, y + 3.75, z, 0.08, 1.15, 1.75, '#ffffff');
          for (const s of [-1, 1]) { B.add('box', 'flat', x - 0.25, y + 3.75 + s * 0.55, z, 0.03, 0.08, 1.75, '#e53935'); B.add('box', 'flat', x - 0.25, y + 3.75, z + s * 0.84, 0.03, 1.15, 0.08, '#e53935'); B.add('box', 'flat', x - 0.25, y + 3.62, z + s * 0.28, 0.03, 0.42, 0.05, '#e53935'); }
          B.add('ring', 'paint', x - 0.56, y + 3.32, z, 0.6, 0.6, 0.6, '#ff6a1f', 0, Math.PI / 2);
          return true;
        case 'books': for (let i = 0, t = y; i < 3; i++) { t += 0.2; this.book(x + (r() - 0.5) * 0.1, t, z, 0.85 - i * 0.1, 0.2, 0.62 - i * 0.05, BRIGHT[Math.floor(r() * BRIGHT.length)], (r() - 0.5) * 0.4); } return true;
        case 'board': { // a green chalkboard, read by the runner
          const k = SIGN0 + Math.floor(r() * 16);
          for (const s of [-1, 1]) B.add('box', 'wood', x, y + 0.85, z + s * 0.44, 0.07, 1.7, 0.07, '#c08a52');
          B.add('box', 'wood', x, y + 1.25, z, 0.07, 0.86, 0.95, '#c08a52'); B.add('box', 'flat', x - 0.03, y + 1.25, z, 0.06, 0.74, 0.83, '#1f5a3c');
          B.add('sign' + k, 'sign', x - 0.07, y + 1.25, z, 0.78, 0.22, 1, hdr('#e8fff0', 0.9), -Math.PI / 2);
          return true;
        }
        case 'flag': B.add('cyl', 'steel@m', x, y + 2.1, z, 0.08, 4.2, 0.08); B.add('ball', 'paint', x, y + 4.25, z, 0.16, 0.16, 0.16, '#ffc94a'); B.add('box', 'flat', x + 0.55, y + 3.75, z, 1.05, 0.66, 0.03, this.pick(BRIGHT)); return true;
      }
      return false;
    },

    // ---- everything around the path ----
    campus() {
      const { B, r, th } = this, x0 = -40, x1 = this.len + 130;
      const at = (near, far, pow = 1.3) => { const x = x0 + r() * (x1 - x0), a = near + (far - near) * Math.pow(r(), pow), z = (r() < 0.5 ? -1 : 1) * (WALK + a); return [x, this.landY(x, z), z, a]; };
      const n = (k) => (x1 - x0) * k, taken = []; // [x0, x1, side]: room kept for buildings and buses
      const free = (x, z, m) => !taken.some((t) => x > t[0] - m && x < t[1] + m && z * t[2] > 0);
      for (const sd of [-1, 1]) {
        for (let x = sd < 0 ? 2 : 16; x < x1; x += 40 + r() * 18) { const w = 20 + r() * 9; this.classrooms(x + w / 2, sd, w); taken.push([x, x + w, sd]); }
      }
      for (let x = 34; x < x1; x += 52 + r() * 40) { const sd = r() < 0.5 ? -1 : 1; if (free(x, sd, 5)) { this.bus(x, sd * (WALK + 5.5), sd); taken.push([x - 5, x + 5, sd]); } }
      for (let i = 0; i < n(0.75); i++) { const [x, y, z, a] = at(3, 58); if (a > 32 || free(x, z, 2.5)) this.leafTree(x, y - 0.15, z, 5 + r() * 4, 1.1); }
      for (let i = 0; i < n(1.6); i++) { const [x, y, z] = at(0.2, 13), k = 0.7 + r() * 0.7; B.add('tuft', 'leaf', x, y - 0.03, z, k, k, k, new T.Color().setHSL(0.24 + r() * 0.05, 0.55, 0.24), r() * 6); }
      for (let i = 0; i < n(0.9); i++) { const [x, y, z] = at(1.6, 9); if (free(x, z, 0)) B.add('bulb', 'flat', x, y + 0.14, z, 0.16, 0.14, 0.16, this.pick(['#ff5a8a', '#ffd23a', '#ffffff', '#b06aff'])); }
      // the pencil fence; it stops where the path has a gap
      for (const sd of [-1, 1]) for (let x = -20, i = 0; x < this.len + 40; x += 0.62, i++) {
        const z = sd * (WALK + 0.55), y = this.landY(x, z); if (Math.abs(y - this.pathY(x)) > 0.45 || Math.abs(this.landY(x + 0.6, z) - y) > 0.5) continue;
        const h = 0.72 + 0.14 * Math.sin(i * 0.9); B.add('pipe', 'flat', x, y + h / 2 - 0.1, z, 0.24, h + 0.2, 0.24, BRIGHT[i % BRIGHT.length]); B.add('cone', 'flat', x, y + h + 0.13, z, 0.24, 0.26, 0.24, '#f0cfa0');
      }
      // bunting across the path
      for (let x = 13; x < this.len; x += 21 + r() * 12) {
        const y = this.pathY(x), zz = WALK + 0.9; if (this.pathY(x - 3) !== y || this.pathY(x + 3) !== y) continue;
        for (const sd of [-1, 1]) B.add('cyl', 'steel@m', x, y + 2.6, sd * zz, 0.1, 7.4, 0.1);
        for (let i = 0; i < 18; i++) { const k = (i + 0.5) / 18, q = 2 * k - 1, yy = y + 6.2 - 0.75 * (1 - q * q); B.add('pipe', 'dark', x, yy, q * zz, 0.03, zz / 9 + 0.02, 0.03, '#ffffff', 0, Math.PI / 2 + Math.atan((1.5 * q) / zz) * -1); B.add('cone', 'flat', x, yy - 0.22, q * zz, 0.04, 0.42, 0.42, BRIGHT[i % BRIGHT.length], 0, Math.PI); }
      }
      this.students();
      void th;
    },

    /** A block of classrooms facing the path. */
    classrooms(x, sd, w) {
      const { B, r, th } = this, D = 9, z0 = WALK + 12 + r() * 3, zc = sd * (z0 + D / 2), face = sd * z0, ry = sd > 0 ? Math.PI : 0, fl = 3.4, floors = 2 + Math.floor(r() * 2);
      const y = Math.max(...[-0.5, 0, 0.5].map((k) => this.landY(x + k * w, face))) + 0.1, H = floors * fl + 0.7, out = (d) => face - sd * d;
      const wall = this.pick(th.walls), tint = this.pick(th.tints), c = this.pick(['#d84a3a', '#2f80c8', '#e8a020', '#3f9a5a']);
      B.add('box', wall, x, y + H / 2 - 5, zc, w, H + 10, D, tint);
      B.add('box', 'flat', x, y + H + 0.12, zc, w + 0.7, 0.5, D + 0.9, c);
      for (let f = 0; f < floors; f++) {
        const yy = y + f * fl; B.add('box', 'flat', x, yy + 0.32, out(0.05), w + 0.05, 0.3, 0.16, c);
        const bays = Math.floor(w / 2.6);
        for (let b = 0; b < bays; b++) {
          const wx = x - w / 2 + ((b + 0.5) * w) / bays; if (f === 0 && Math.abs(wx - x) < 2.6) continue;
          B.add('glass' + Math.floor(r() * 4), 'glass', wx, yy + 2, out(0.04), 1.8, 1.7, 1, r() < th.win ? hdr(this.pick(th.warm), 0.9 * this.mood.win) : hdr('#2c4058', 0.1), ry);
          B.add('frame', 'flat', wx, yy + 2, out(0.03), 1.8, 1.7, 1, '#ffffff', ry);
        }
      }
      // entrance: steps, doors, canopy, and the word "school" over it
      for (let i = 0; i < 3; i++) B.add('box', 'concrete', x, y + 0.1 - i * 0.18, out(0.6 + i * 0.35), 4.6 + i * 0.5, 0.3, 1.2);
      for (const a of [-1, 1]) { B.add('box', 'wood', x + a * 0.8, y + 1.5, out(0.05), 1.5, 2.6, 0.14, '#a8643a'); B.add('box', 'steel', x + a * 0.16, y + 1.45, out(0.16), 0.06, 0.5, 0.08); B.add('cyl', 'plaster@m', x + a * 2, y + 1.55, out(1.4), 0.32, 3.1, 0.32); }
      B.add('box', 'flat', x, y + 3.2, out(0.8), 5, 0.3, 1.8, c);
      B.add('box', 'dark', x, y + 4.15, out(0.12), 5.4, 1.45, 0.2); B.add('sign' + SIGN0, 'sign', x, y + 4.15, out(0.24), 5.2, 1.3, 1, hdr('#ffe9a0', 1.5), ry);
      // clock tower
      B.add('box', wall, x, y + H + 1.4, zc - sd * (D / 2 - 1.4), 3, 2.8, 2.8, tint); B.add('pyramid', 'flat', x, y + H + 3.6, zc - sd * (D / 2 - 1.4), 3.6, 1.7, 3.4, c);
      B.add('cyl', 'flat', x, y + H + 1.6, out(0.03), 1.9, 0.12, 1.9, '#ffffff', 0, Math.PI / 2); B.add('ring', 'dark', x, y + H + 1.6, out(0.08), 1.9, 1.9, 0.8);
      B.add('box', 'dark', x, y + H + 1.88, out(0.13), 0.08, 0.6, 0.04); B.add('box', 'dark', x + 0.2, y + H + 1.6, out(0.13), 0.44, 0.08, 0.04);
      this.campusProp('flag', x + 4.2, y, out(2.4));
    },

    bus(x, z, sd) {
      const { B } = this, y = Math.max(this.landY(x - 3, z), this.landY(x + 3, z)) + 0.05, Y0 = '#ffb400';
      B.add('stone', 'paint', x, y + 1.6, z, 7.6, 2.1, 2.3, Y0); B.add('stone', 'paint', x + 4.1, y + 1.1, z, 1.4, 1.1, 2.1, Y0);
      B.add('box', 'dark', x, y + 1.1, z, 7.65, 0.1, 2.34); B.add('box', 'dark', x, y + 0.7, z, 7.62, 0.08, 2.34);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) B.add('box', 'dark', x - 2.9 + i * 1.12, y + 1.95, z + s * 1.15, 0.92, 0.7, 0.04, '#5a7a94');
        for (const e of [-2.4, 2.9]) { B.add('cyl', 'dark', x + e, y + 0.45, z + s * 0.98, 0.95, 0.3, 0.95, '#ffffff', 0, Math.PI / 2); B.add('cyl', 'flat', x + e, y + 0.45, z + s * 1.0, 0.42, 0.3, 0.42, '#d8dce0', 0, Math.PI / 2); }
        B.add('bulb', 'glow', x + 4.82, y + 1.1, z + s * 0.7, 0.2, 0.2, 0.2, hdr('#fff0cc', 1.2)); B.add('bulb', 'glow', x - 3.82, y + 1.2, z + s * 0.8, 0.2, 0.2, 0.2, hdr('#ff2a1a', 1.2));
      }
      B.add('box', 'dark', x + 3.8, y + 2, z, 0.06, 0.8, 1.9, '#5a7a94');
      B.add('sign' + SIGN0, 'sign', x - 0.2, y + 1.38, z - sd * 1.19, 1.8, 0.45, 1, hdr('#3a2400', 1), sd > 0 ? Math.PI : 0);
    },
  });
})();
