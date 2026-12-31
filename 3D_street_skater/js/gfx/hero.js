/* =========================================================
   Yassin in real 3D, following the reference sheet
   (assets/character/sheet.webp) — a jointed model (head, curly hair, hood,
   vest, backpack, headphones, joggers, high-tops) posed by the
   same animation states as the 2D game (PK.Character.pose) and
   coloured by whatever is equipped in the shop.
   Units: metres. Origin = feet, facing +X.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U;
  const K = 0.0167; // old character units -> metres
  const THIGH = 19 * K, SHIN = 19 * K, UARM = 15 * K, FARM = 14 * K, FOOT = 6 * K;

  // ---------- shapes ----------
  /** Soft box: superellipsoid. e = 1 sphere, 0.4 = pillow-like box. */
  function blob(rx, ry, rz, e = 0.6, seg = 22) {
    const g = new T.SphereGeometry(1, seg, Math.round(seg * 0.7));
    const p = g.attributes.position, n = g.attributes.normal;
    const f = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    const v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i, f(x, e) * rx, f(y, e) * ry, f(z, e) * rz);
      v.set(f(x, 2 - e) / rx, f(y, 2 - e) / ry, f(z, 2 - e) / rz).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  /** Tapered limb hanging down from the origin. */
  function limb(r0, r1, len, seg = 14) {
    const pts = [];
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new T.Vector2(Math.sin(a) * r1, -len - Math.cos(a) * r1)); }
    for (let i = 1; i < 6; i++) { const k = i / 6; pts.push(new T.Vector2(U.lerp(r1, r0, k) * (1 + 0.05 * Math.sin(k * Math.PI)), -len * (1 - k))); }
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r0 + 1e-5, Math.sin(a) * r0)); }
    return new T.LatheGeometry(pts, seg);
  }
  /** Average the normals along a lathe / loft seam so no line shows. */
  function weld(g, cols, rows, columnMajor) {
    const n = g.attributes.normal;
    for (let i = 0; i < rows; i++) {
      const a = columnMajor ? i : i * cols, b = columnMajor ? (cols - 1) * rows + i : i * cols + cols - 1;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
    return g;
  }
  /** Cloth tube for sleeves and trouser legs: soft folds that bunch up toward the end. */
  function clothLimb(r0, r1, len, fold = 0.006, seed = 0, belly = 0.06) {
    const N = 26, SEG = 26, pts = [];
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new T.Vector2(Math.sin(a) * r1 + 1e-5, -len - Math.cos(a) * r1 * 0.55)); }
    for (let i = 1; i < N; i++) { const k = i / N; pts.push(new T.Vector2(U.lerp(r1, r0, k) * (1 + belly * Math.sin(k * Math.PI)), -len * (1 - k))); }
    for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r0 + 1e-5, Math.sin(a) * r0)); }
    const g = new T.LatheGeometry(pts, SEG), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z); if (q < 0.012) continue;
      const a = Math.atan2(z, x), k = U.clamp(-y / len, 0, 1.1), w = 0.25 + 0.75 * k * k;
      const d = fold * w * (Math.sin(y * 78 + 1.7 * Math.sin(a + seed) + seed * 3) * 0.65 + Math.sin(y * 41 - 2 * Math.sin(a * 2 + seed * 2)) * 0.5 + Math.sin(a * 3 + y * 20 + seed) * 0.3);
      const f = (q + d) / q; p.setXYZ(i, x * f, y, z * f);
    }
    g.computeVertexNormals();
    return weld(g, SEG + 1, pts.length, true);
  }
  /** Skin a stack of rounded rings [y, rx, rz, offsetX]; a0..a1 leaves an opening at the front. */
  function loft(rings, e = 0.8, a0 = 0, a1 = Math.PI * 2, fold = 0, seg = 44) {
    const pos = [], uv = [], idx = [], f = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    const sub = 5, R = [];
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sub; j++) {
      const P = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(rings.length - 1, i + 2)]], t = j / sub;
      R.push([0, 1, 2, 3].map((c) => { const [a, b, d, g] = P.map((q) => q[c] || 0); return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - g) * t * t + (3 * b - a - 3 * d + g) * t * t * t); }));
    }
    R.push([0, 1, 2, 3].map((c) => rings[rings.length - 1][c] || 0));
    R.forEach(([y, rx, rz, ox], i) => {
      for (let k = 0; k <= seg; k++) {
        const a = a0 + (a1 - a0) * (k / seg), d = fold * (Math.sin(y * 52 + Math.sin(a * 2) * 2) * 0.6 + Math.sin(a * 5 + y * 23) * 0.5);
        pos.push(ox + f(Math.cos(a), e) * (rx + d), y, f(Math.sin(a), e) * (rz + d)); uv.push(k / 9, y * 9);
        if (i && k) { const q = i * (seg + 1) + k, u = q - seg - 1; idx.push(u - 1, q - 1, u, u, q - 1, q); }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return a1 - a0 > 6.28 ? weld(g, seg + 1, R.length) : g;
  }
  /** Round tube through points. */
  const rope = (pts, rad, seg = 30, rs = 10) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q))), seg, rad, rs);
  const torus = (r, t, a) => new T.TorusGeometry(r, t, 10, 26, a || Math.PI * 2);
  const cyl = (a, b, h, s = 18) => new T.CylinderGeometry(a, b, h, s);
  const box = (x, y, z, r) => new T.RoundedBoxGeometry(x, y, z, 3, r || Math.min(x, y, z) * 0.3);

  // ---------- fabric / canvas textures ----------
  function canvasTex(w, h, fn, srgb) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  let weave;
  function fabricBump() {
    if (weave) return weave;
    weave = canvasTex(128, 128, (c) => {
      const id = c.createImageData(128, 128);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const a = Math.sin((x + y) * Math.PI / 4) * 0.5 + 0.5, b = Math.sin((x - y) * Math.PI / 8) * 0.5 + 0.5;
        const v = 90 + a * 70 + b * 40 + Math.random() * 40, i = (y * 128 + x) * 4;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
      }
      c.putImageData(id, 0, 0);
    });
    weave.wrapS = weave.wrapT = T.RepeatWrapping; weave.repeat.set(3, 3);
    return weave;
  }
  const std = (color, rough = 0.85, metal = 0, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, extra));
  function fabricColor(hex) {
    const c = new T.Color(hex), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    if (l < 0.045) c.lerp(new T.Color('#4a4c58'), 0.5 * (1 - l / 0.045));
    if (l > 0.55) c.multiplyScalar(0.82);
    return c;
  }
  const cloth = (color, extra) => std(fabricColor(color), 0.92, 0, { bumpMap: fabricBump(), bumpScale: 0.5, side: extra ? T.DoubleSide : T.FrontSide });
  const glow = (color, k = 3) => { const m = new T.MeshBasicMaterial({ color }); m.color.multiplyScalar(k); return m; };

  const SKIN = '#da9674';
  const faces = {};
  ['smile', 'focus', 'shock'].forEach((k) => {
    const t = (faces[k] = canvasTex(512, 640, (c) => { c.fillStyle = SKIN; c.fillRect(0, 0, 512, 640); }, true));
    const im = new Image();
    im.onload = () => { t.image.getContext('2d').drawImage(im, 0, 0, 512, 640); t.needsUpdate = true; };
    im.src = PK.Faces[k];
  });
  /** The hero's "A" logo in a w x w box. */
  function logoPath(c, w) {
    const P = (a) => { c.beginPath(); a.forEach((q, i) => (i ? c.lineTo(q[0] * w, q[1] * w) : c.moveTo(q[0] * w, q[1] * w))); c.closePath(); c.fill(); };
    P([[0.39, 0.12], [0.61, 0.12], [0.97, 0.86], [0.72, 0.86], [0.5, 0.4], [0.28, 0.86], [0.03, 0.86]]);
    P([[0.43, 0.67], [0.57, 0.67], [0.67, 0.86], [0.33, 0.86]]);
  }
  const logoTex = {};
  const logoMat = (color, k) => {
    const key = color + k;
    if (logoTex[key]) return logoTex[key];
    const map = canvasTex(128, 128, (c) => { c.fillStyle = color; logoPath(c, 128); }, true);
    return (logoTex[key] = new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.7, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: k || 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  };

  // ---------- vehicles ----------
  // The seated ones share the riding pose of the bicycle: hips at (-0.2, 0.8), hands at (0.34, 0.92).
  // The number is how far the rider is lowered into the vehicle.
  const SEATED = (PK.Seated = { moto: 0.02, jetski: 0.04, buggy: 0.36, plane: 0.3 });
  function motorVehicle(it, { G, C, wheels, add, tube, metal }) {
    const paint = std(C.body, 0.28, 0.25), acc = std(C.accent, 0.35, 0.15), dark = std('#1d1e22', 0.75), tyre = std(C.tire, 0.85), chrome = std('#c9d0d6', 0.18, 1);
    const spin = (o, a) => { o.rotation.x = a; return o; }, tilt = (o, a) => { o.rotation.z = a; return o; };
    const wheel = (x, R, z, w, spokes) => {
      const g = new T.Group(); g.position.set(x, R, z); G.add(g);
      add(torus(R - w * 0.5, w * 0.5), tyre, 0, 0, 0, g).scale.z = 1.25;
      spin(add(cyl(R - w, R - w, w * 0.5, 22), chrome, 0, 0, 0, g), Math.PI / 2); spin(add(cyl((R - w) * 0.3, (R - w) * 0.3, w * 1.3, 12), acc, 0, 0, 0, g), Math.PI / 2);
      for (let i = 0; i < spokes; i++) { const s = add(new T.BoxGeometry((R - w) * 1.9, w * 0.4, w * 0.75), dark, 0, 0, 0, g); s.rotation.z = (i / spokes) * Math.PI; }
      wheels.push([g, R, 1]);
    };
    const lamp = (x, y, z, c, r = 0.05) => add(blob(0.025, r, r), glow(c, 7), x, y, z);
    if (it.kind === 'moto') {
      const R = 0.31; wheel(-0.62, R, 0, 0.15, 3); wheel(0.68, R, 0, 0.12, 3);
      add(blob(0.24, 0.17, 0.12, 0.7), dark, 0.0, 0.42); for (let i = 0; i < 4; i++) add(box(0.2, 0.014, 0.27, 0.005), metal, 0.03, 0.36 + i * 0.045); // engine and its fins
      tilt(add(blob(0.21, 0.13, 0.13, 0.75), paint, 0.2, 0.74), -0.12); // tank
      tilt(add(blob(0.37, 0.055, 0.115, 0.6), dark, -0.22, 0.735), 0.06); tilt(add(blob(0.2, 0.06, 0.09, 0.7), paint, -0.55, 0.78), 0.28); lamp(-0.74, 0.83, 0, '#ff2a1a', 0.035);
      for (const s of [-1, 1]) {
        tube([-0.62, R, s * 0.1], [-0.05, 0.38, s * 0.1], 0.024, metal); tube([-0.5, 0.42, s * 0.1], [-0.42, 0.7, s * 0.09], 0.018, acc); // swing arm, shock
        tube([0.68, R, s * 0.09], [0.38, 0.93, s * 0.085], 0.024, chrome); tube([-0.02, 0.27, s * 0.13], [0.09, 0.27, s * 0.21], 0.014, metal); // fork, pegs
        tilt(add(blob(0.2, 0.13, 0.02, 0.6), acc, 0.22, 0.56, s * 0.125), -0.35);
        tube([0.36, 0.93, s * 0.08], [0.33, 0.95, s * 0.29], 0.015, dark); spin(add(cyl(0.022, 0.022, 0.11), dark, 0.335, 0.95, s * 0.26), Math.PI / 2);
        tube([0.37, 0.95, s * 0.17], [0.38, 1.08, s * 0.24], 0.006, dark); add(blob(0.012, 0.035, 0.055, 0.6), dark, 0.38, 1.1, s * 0.26);
      }
      tube([0.05, 0.3, 0.14], [-0.35, 0.3, 0.16], 0.03, chrome); tube([-0.35, 0.3, 0.16], [-0.82, 0.42, 0.18], 0.05, chrome); // exhaust
      add(blob(0.13, 0.13, 0.12, 0.75), paint, 0.46, 0.87); lamp(0.575, 0.87, 0, '#fff2d0', 0.075);
      tilt(add(blob(0.012, 0.12, 0.1, 0.7), std('#8fc4e8', 0.08, 0.3, { transparent: true, opacity: 0.55 }), 0.47, 1.03), 0.5);
      tilt(add(box(0.34, 0.02, 0.13, 0.01), paint, 0.68, R * 2 + 0.03), -0.06);
      if (it.tier === 3) { tilt(add(blob(0.36, 0.12, 0.15, 0.6), paint, 0.12, 0.34), 0.04); add(box(0.04, 0.02, 0.3, 0.008), acc, -0.72, 0.9); }
    } else if (it.kind === 'plane') {
      // a little open-cockpit airplane: round nose, low wings, tail
      const body = blob(1.0, 0.3, 0.29, 0.75, 30), p = body.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = Math.max(0, -p.getX(i)); p.setZ(i, p.getZ(i) * (1 - k * k * 0.72)); p.setY(i, p.getY(i) * (1 - k * k * 0.6) + k * k * 0.1); }
      body.computeVertexNormals(); add(body, paint, 0, 0.56);
      const ring = add(torus(0.24, 0.05), acc, 0.86, 0.56); ring.rotation.y = Math.PI / 2; ring.scale.z = 1.4;
      add(blob(0.3, 0.04, 0.24, 0.7), dark, -0.12, 0.83); // rim of the cockpit
      tilt(add(blob(0.015, 0.13, 0.18, 0.7), std('#9fd4f4', 0.08, 0.3, { transparent: true, opacity: 0.5 }), 0.38, 0.93), 0.5);
      add(box(0.5, 0.05, 2.35, 0.022), paint, 0.12, 0.44); add(box(0.1, 0.054, 2.36, 0.02), acc, 0.32, 0.442); // wings
      add(box(0.3, 0.035, 0.86, 0.015), paint, -0.9, 0.68); add(box(0.08, 0.04, 0.87, 0.015), acc, -1.02, 0.68);
      tilt(add(box(0.3, 0.42, 0.04, 0.018), paint, -0.95, 0.86), 0.3); tilt(add(box(0.09, 0.43, 0.045, 0.018), acc, -1.05, 0.87), 0.3); // tail
      for (const s of [-1, 1]) {
        add(box(0.52, 0.056, 0.12, 0.02), acc, 0.12, 0.441, s * 0.92); lamp(0.38, 0.44, s * 1.13, s < 0 ? '#ff2a1a' : '#2aff6a', 0.03);
        tube([0.4, 0.42, s * 0.2], [0.46, 0.13, s * 0.36], 0.022, metal); wheel(0.46, 0.13, s * 0.39, 0.09, 0);
      }
      tube([-0.86, 0.56, 0], [-0.92, 0.1, 0], 0.014, metal); wheel(-0.92, 0.07, 0, 0.045, 0);
      const prop = new T.Group(); prop.position.set(1.02, 0.56, 0); G.add(prop); G.userData.prop = prop;
      tilt(add(new T.ConeGeometry(0.09, 0.2, 18), acc, 0.05, 0, 0, prop), -Math.PI / 2);
      for (const s of [-1, 1]) { const b = add(box(0.02, 0.4, 0.085, 0.008), dark, 0.02, s * 0.23, 0, prop); b.rotation.y = s * 0.4; add(box(0.022, 0.06, 0.087, 0.008), acc, 0.02, s * 0.41, 0, prop).rotation.y = s * 0.4; }
    } else if (it.kind === 'jetski') {
      // hull with a pointed bow, a narrow saddle to sit astride and steering blades for the ice
      const hull = blob(0.92, 0.2, 0.37, 0.62, 30), p = hull.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getX(i) / 0.92); p.setZ(i, p.getZ(i) * (1 - k * k * 0.62)); p.setY(i, p.getY(i) * (1 - k * 0.25) + k * k * 0.13); }
      hull.computeVertexNormals(); add(hull, paint, 0, 0.28);
      const rim = blob(0.94, 0.03, 0.39, 0.62, 30), q = rim.attributes.position; for (let i = 0; i < q.count; i++) { const k = Math.max(0, q.getX(i) / 0.94); q.setZ(i, q.getZ(i) * (1 - k * k * 0.62)); q.setY(i, q.getY(i) + k * k * 0.13); } add(rim, acc, 0, 0.33);
      add(blob(0.44, 0.23, 0.13, 0.6), paint, -0.34, 0.5); add(blob(0.42, 0.06, 0.15, 0.6), dark, -0.34, 0.71); // saddle
      tilt(add(blob(0.34, 0.2, 0.2, 0.75), paint, 0.36, 0.6), -0.32); tilt(add(blob(0.24, 0.03, 0.16, 0.6), acc, 0.5, 0.71), -0.42);
      tilt(add(blob(0.02, 0.1, 0.16, 0.7), std('#9fd4f4', 0.08, 0.3, { transparent: true, opacity: 0.55 }), 0.5, 0.9), 0.55);
      tube([0.3, 0.72, 0], [0.33, 0.93, 0], 0.035, dark); tube([0.33, 0.95, -0.28], [0.33, 0.95, 0.28], 0.016, dark); lamp(0.86, 0.43, 0, '#e8f6ff', 0.05); lamp(-0.9, 0.36, 0, '#ff2a1a', 0.04);
      for (const s of [-1, 1]) {
        spin(add(cyl(0.024, 0.024, 0.12), acc, 0.33, 0.95, s * 0.24), Math.PI / 2);
        add(box(0.62, 0.02, 0.1, 0.008), dark, -0.05, 0.47, s * 0.24); // foot wells
        if (it.sea) { add(blob(0.8, 0.07, 0.07, 0.6), acc, -0.05, 0.2, s * 0.27); continue; } // floats instead of ice blades
        for (const x of [0.42, -0.5]) tube([x, 0.25, s * 0.2], [x, 0.05, s * 0.32], 0.018, metal);
        add(box(1.35, 0.03, 0.05, 0.012), metal, 0, 0.03, s * 0.32); tilt(add(box(0.24, 0.028, 0.05, 0.012), metal, 0.77, 0.085, s * 0.32), 0.5); // runner, turned up in front
      }
      spin(add(cyl(0.075, 0.09, 0.14, 18), metal, -0.93, 0.24), 0).rotation.z = Math.PI / 2; add(blob(0.02, 0.055, 0.055), glow(it.tier === 3 ? C.accent : '#7fe8ff', 4), -1.0, 0.24);
    } else {
      // open tub, roll cage, fat wheels
      const RB = 0.33, RF = 0.27, bar = it.tier === 3 ? acc : dark; for (const s of [-1, 1]) { wheel(-0.6, RB, s * 0.5, 0.2, 3); wheel(0.66, RF, s * 0.5, 0.15, 3); }
      add(box(1.25, 0.08, 0.6, 0.03), dark, 0, 0.24); // floor
      for (const s of [-1, 1]) {
        tilt(add(blob(0.62, 0.13, 0.06, 0.55), paint, -0.02, 0.38, s * 0.31), 0.03); add(box(0.7, 0.03, 0.02, 0.008), acc, -0.05, 0.4, s * 0.375);
        const b = [-0.42, 0.45, s * 0.3], t = [-0.38, 1.24, s * 0.25], f = [0.22, 1.2, s * 0.25], w = [0.5, 0.56, s * 0.27];
        tube(b, t, 0.022, bar); tube(t, f, 0.022, bar); tube(f, w, 0.022, bar); tube(t, [-0.72, 0.52, s * 0.24], 0.018, bar);
        for (const a of [t, f, w]) add(blob(0.024, 0.024, 0.024), bar, ...a);
        const mud = add(new T.TorusGeometry(RB + 0.05, 0.03, 6, 18, 2.1), paint, -0.6, RB, s * 0.5); mud.rotation.z = 0.5; mud.scale.z = 3.2; const m2 = add(new T.TorusGeometry(RF + 0.05, 0.026, 6, 18, 1.9), paint, 0.66, RF, s * 0.5); m2.rotation.z = 0.7; m2.scale.z = 3;
        tube([-0.6, RB, s * 0.14], [-0.6, RB, s * 0.5], 0.03, metal); tube([0.66, RF, s * 0.12], [0.66, RF, s * 0.5], 0.024, metal);
        lamp(0.93, 0.47, s * 0.17, '#fff2d0', 0.06); lamp(-0.93, 0.5, s * 0.2, '#ff2a1a', 0.035);
        tube([-0.8, 0.36, s * 0.1], [-1.0, 0.42, s * 0.12], 0.028, chrome);
      }
      for (const [x, y] of [[-0.38, 1.24], [0.22, 1.2]]) tube([x, y, -0.25], [x, y, 0.25], 0.022, bar);
      tilt(add(blob(0.36, 0.13, 0.3, 0.65), paint, 0.62, 0.42), -0.12); tilt(add(box(0.5, 0.012, 0.12, 0.004), acc, 0.62, 0.555), -0.12); // nose
      add(blob(0.24, 0.16, 0.26, 0.7), dark, -0.74, 0.42); for (let i = 0; i < 4; i++) add(box(0.05, 0.12, 0.34, 0.01), metal, -0.86 + i * 0.075, 0.55); // engine at the back
      tilt(add(box(0.08, 0.5, 0.34, 0.035), dark, -0.36, 0.62), 0.16); add(box(0.36, 0.09, 0.34, 0.035), dark, -0.18, 0.37); // seat
      const sw = add(torus(0.1, 0.014), dark, 0.32, 0.59); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0; tube([0.32, 0.59, 0], [0.46, 0.5, 0], 0.016, dark);
      tube([0.94, 0.34, -0.26], [0.94, 0.34, 0.26], 0.028, bar); tube([-0.4, 1.32, -0.2], [-0.4, 1.32, 0.2], 0.012, bar);
      for (const z of [-0.15, -0.05, 0.05, 0.15]) lamp(0.24, 1.26, z, '#fff6dc', 0.035);
    }
  }
  function buildVehicle(it) {
    const G = new T.Group(), C = it.colors, wheels = [];
    const add = (g, m, x = 0, y = 0, z = 0, p = G) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const metal = std('#aab2ba', 0.3, 1);
    const tube = (a, b, r, m) => { const A = new T.Vector3(...a), B = new T.Vector3(...b); const o = add(cyl(r, r, A.distanceTo(B), 10), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
    if (SEATED[it.kind]) { motorVehicle(it, { G, C, wheels, add, tube, metal }); compact(G); }
    else if (it.kind === 'skate') {
      const g = new T.BoxGeometry(0.92, 0.022, 0.24, 24, 1, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), k = Math.max(0, Math.abs(x) - 0.3);
        p.setY(i, p.getY(i) + k * k * 4.2 + Math.abs(p.getZ(i)) * 0.03);
        p.setZ(i, p.getZ(i) * Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, Math.abs(x) - 0.33) / 0.135, 2))));
      }
      g.computeVertexNormals();
      add(g, std(C.deck, 0.4), 0, 0.15); add(new T.BoxGeometry(0.62, 0.004, 0.225), std('#141416', 1), 0, 0.165);
      [-0.27, 0.27].forEach((x) => { add(box(0.09, 0.05, 0.05), metal, x, 0.11); [-0.1, 0.1].forEach((z) => { const w = add(cyl(0.055, 0.055, 0.05), std(C.wheel, 0.4), x, 0.056, z); w.rotation.x = Math.PI / 2; wheels.push([w, 0.055]); }); });
      if (it.tier === 3) [-0.115, 0.115].forEach((z) => add(new T.BoxGeometry(0.62, 0.012, 0.01), glow(C.accent, 5), 0, 0.128, z));
      else add(new T.BoxGeometry(0.4, 0.006, 0.245), std(C.accent, 0.5), 0, 0.142);
    } else {
      const bike = it.kind === 'bike', R = bike ? 0.31 : 0.12;
      const frame = std(bike ? C.frame : C.body, 0.32, 0.35), acc = std(C.accent, 0.4, 0.2), tyre = std(bike ? C.tire : C.wheel, 0.8);
      const xs = bike ? [-0.52, 0.52] : [-0.42, 0.44];
      xs.forEach((x) => {
        const w = new T.Group(); w.position.set(x, R, 0); G.add(w);
        add(torus(R - 0.03, bike ? 0.032 : 0.04), tyre, 0, 0, 0, w); add(cyl(0.035, 0.035, 0.09), metal, 0, 0, 0, w).rotation.x = Math.PI / 2;
        for (let i = 0; i < (bike ? 9 : 3); i++) { const s = add(cyl(bike ? 0.004 : 0.012, bike ? 0.004 : 0.012, (R - 0.03) * 2, 5), metal, 0, 0, 0, w); s.rotation.z = (i / (bike ? 9 : 3)) * Math.PI; }
        wheels.push([w, R, 1]);
      });
      if (bike) {
        const bb = [-0.06, 0.3, 0], seat = [-0.2, 0.72, 0], head = [0.36, 0.76, 0];
        tube(bb, seat, 0.022, frame); tube(seat, head, 0.022, frame); tube(bb, head, 0.026, frame);
        [-0.05, 0.05].forEach((z) => { tube([-0.52, R, z], [bb[0], bb[1], z * 0.6], 0.012, frame); tube([-0.52, R, z], [seat[0], seat[1] - 0.05, z * 0.4], 0.011, frame); tube([0.52, R, z], [0.36, 0.72, z], it.tier === 3 ? 0.022 : 0.015, it.tier === 3 ? acc : metal); });
        tube(head, [0.33, 0.9, 0], 0.018, metal); tube([0.34, 0.9, -0.27], [0.34, 0.9, 0.27], 0.014, acc); [-0.24, 0.24].forEach((z) => { const o = add(cyl(0.02, 0.02, 0.1), std('#111', 0.9), 0.34, 0.9, z); o.rotation.x = Math.PI / 2; });
        add(blob(0.13, 0.03, 0.07), std('#141416', 0.6), -0.22, 0.75);
        add(cyl(0.08, 0.08, 0.012), metal, bb[0], bb[1], 0.05).rotation.x = Math.PI / 2;
        add(blob(0.03, 0.03, 0.03), glow('#ff2a1a', 7), -0.3, 0.66); add(blob(0.03, 0.03, 0.03), glow('#fff2d0', 7), 0.41, 0.82);
      } else {
        add(box(0.66, 0.05, 0.17, 0.02), frame, -0.03, 0.17); add(new T.BoxGeometry(0.5, 0.006, 0.13), std('#151518', 1), -0.06, 0.198);
        tube([0.44, 0.13, 0], [0.33, 0.95, 0], 0.02, metal); tube([0.33, 0.95, -0.22], [0.33, 0.95, 0.22], 0.015, acc);
        [-0.18, 0.18].forEach((z) => { const o = add(cyl(0.021, 0.021, 0.1), std('#111', 0.9), 0.33, 0.95, z); o.rotation.x = Math.PI / 2; });
        if (it.tier > 1) [-0.09, 0.09].forEach((z) => add(new T.BoxGeometry(0.55, 0.014, 0.008), glow(C.accent === '#212121' ? '#ff6a00' : C.accent, 4), -0.03, 0.15, z));
      }
    }
    G.userData.wheels = wheels;
    return G;
  }

  function ik(o, t, l1, l2, bend) {
    const dx = t.x - o.x, dy = t.y - o.y, d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.001);
    const base = Math.atan2(dx, -dy), A = Math.acos(U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1), -1, 1));
    const a1 = base + bend * A, kx = o.x + Math.sin(a1) * l1, ky = o.y - Math.cos(a1) * l1;
    return [a1, Math.atan2(t.x - kx, -(t.y - ky))];
  }

  /** Fuse still meshes that share a parent and a material, so the hero costs far fewer draw calls. */
  function compact(root) {
    const groups = []; root.traverse((o) => { if (!o.isMesh) groups.push(o); });
    for (const p of groups) {
      const by = new Map();
      for (const m of p.children) if (m.isMesh && !m.children.length) { const k = m.material.uuid + m.castShadow; by.has(k) ? by.get(k).push(m) : by.set(k, [m]); }
      for (const list of by.values()) {
        if (list.length < 2) continue;
        const idx = list.every((m) => m.geometry.index);
        const geos = list.map((m) => {
          m.updateMatrix();
          const q = m.geometry.index && !idx ? m.geometry.toNonIndexed() : m.geometry.clone(), g = new T.BufferGeometry();
          g.setAttribute('position', q.attributes.position); g.setAttribute('normal', q.attributes.normal);
          g.setAttribute('uv', q.attributes.uv || new T.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
          if (idx) g.setIndex(q.index);
          return g.applyMatrix4(m.matrix);
        });
        const one = new T.Mesh(T.mergeGeometries(geos), list[0].material); one.castShadow = list[0].castShadow;
        p.remove(...list); p.add(one);
      }
    }
  }

  // ---------- the hero ----------
  class Hero {
    constructor() {
      this.root = new T.Group(); // position = feet, rotation.y = heading
      this.flip = new T.Group(); this.flip.position.y = 0.85; this.root.add(this.flip);
      this.body = new T.Group(); this.body.position.y = -0.85; this.flip.add(this.body);
      this.vehKey = null;
    }
    setOutfit(O) {
      const key = JSON.stringify(O);
      if (key === this.key) return;
      this.key = key;
      this.body.clear();
      const B = (this.B = {});
      const grp = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
      const add = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
      const tee = O.top.type === 'tee';
      const main = cloth(O.top.main), vest = cloth(tee ? O.top.main : O.top.vest, true), sleeve = cloth(O.top.sleeve);
      const skin = std(SKIN, 0.55), dark = std('#26272d', 0.5), pants = cloth(O.pants.main), stripe = cloth(O.pants.stripe);
      const steel = std('#c9ced4', 0.25, 1);
      const hip = (B.hip = grp(this.body, 0, 0.75, 0));

      // pelvis
      add(hip, blob(0.118, 0.1, 0.17, 0.7), pants, 0, -0.02, 0);
      // ---- torso ----
      const t = (B.torso = grp(hip, 0, 0, 0));
      const white = cloth('#f2f2f2'), rib = cloth(O.top.main);
      add(t, loft([[-0.01, 0.112, 0.156], [0.03, 0.122, 0.166], [0.06, 0.12, 0.164]], 0.82), white);
      add(t, loft([[0.045, 0.121, 0.165], [0.06, 0.128, 0.172], [0.085, 0.128, 0.172], [0.1, 0.122, 0.166]], 0.82), rib);
      add(t, loft([[0.09, 0.121, 0.165], [0.13, 0.13, 0.175], [0.22, 0.126, 0.171], [0.32, 0.127, 0.176], [0.4, 0.118, 0.172], [0.455, 0.095, 0.14], [0.49, 0.068, 0.09], [0.505, 0.045, 0.05]], 0.82, 0, Math.PI * 2, 0.0025), main);
      if (!tee) {
        // open zip vest: a real shell with the hoodie showing in the gap
        const open = 0.42, vr = [[0.105, 0.137, 0.182, -0.002], [0.13, 0.142, 0.188, -0.002], [0.22, 0.139, 0.185, -0.002], [0.32, 0.139, 0.189, -0.002], [0.4, 0.13, 0.184, -0.002], [0.445, 0.11, 0.16, -0.004], [0.482, 0.085, 0.118, -0.008]];
        add(t, loft(vr, 0.82, open, Math.PI * 2 - open, 0.0028, 52), vest);
        const ed = (s, q) => vr.map(([y, rx, rz, ox]) => [ox + Math.pow(Math.cos(open), 0.82) * rx + q, y, s * Math.pow(Math.sin(open), 0.82) * rz]);
        [-1, 1].forEach((s) => {
          add(t, rope(ed(s, 0), 0.0075), vest); add(t, rope(ed(s, 0.004).map((q) => [q[0], q[1], q[2] - s * 0.007]), 0.0045, 30, 6), steel);
          add(t, box(0.008, 0.024, 0.01, 0.003), steel, 0.137, 0.1, s * 0.083);
          // slanted hand pockets
          add(t, box(0.01, 0.085, 0.012, 0.004), std('#575a66', 0.8), 0.108, 0.185, s * 0.15, s * 0.25, -s * 0.75);
        });
        // hood: thick collar that opens in a V, with the hood hanging at the back
        const hc = [[0.118, 0.405, 0.022], [0.112, 0.445, 0.062], [0.065, 0.492, 0.108], [-0.01, 0.512, 0.122], [-0.085, 0.505, 0.075], [-0.108, 0.5, 0]];
        add(t, rope([...hc, ...hc.slice(0, -1).reverse().map((q) => [q[0], q[1], -q[2]])], 0.036, 60, 14), main);
        add(t, blob(0.055, 0.085, 0.118, 0.85), main, -0.115, 0.44, 0, 0, 0, -0.2);
        add(t, torus(0.057, 0.013), white, 0.008, 0.502, 0, Math.PI / 2, 0.16);
      } else add(t, torus(0.07, 0.014), main, 0.0, 0.492, 0, Math.PI / 2, 0.12);
      if (O.top.logo) {
        add(t, new T.PlaneGeometry(0.105, 0.105), logoMat(O.top.logo, 0), 0.1335, 0.3, 0, 0, Math.PI / 2).castShadow = false;
      }
      // backpack — what the chase camera sees most
      if (O.backpack) {
        const bm = cloth(O.backpack.main), ac = cloth(O.backpack.accent);
        const b = grp(t, -0.2, 0.275, 0);
        add(b, blob(0.068, 0.185, 0.135, 0.48, 30), bm); add(b, blob(0.034, 0.088, 0.105, 0.45, 26), bm, -0.062, -0.075);
        [-1, 1].forEach((s) => add(b, blob(0.045, 0.07, 0.022, 0.6), bm, 0, -0.095, s * 0.135));
        add(b, rope([[0.01, 0.17, 0.035], [0.0, 0.215, 0.026], [0.0, 0.215, -0.026], [0.01, 0.17, -0.035]], 0.008), ac);
        add(b, box(0.006, 0.008, 0.17, 0.003), steel, -0.093, -0.022);
        const g = glow(O.backpack.accent, 1.1); // red piping down both sides, as on the sheet
        [-1, 1].forEach((s) => add(b, rope([[-0.045, 0.165, s * 0.085], [-0.064, 0.12, s * 0.107], [-0.066, 0, s * 0.114], [-0.064, -0.13, s * 0.108]], 0.0045, 24, 6), g));
        add(b, blob(0.01, 0.048, 0.05, 0.35), dark, -0.067, 0.085);
        add(b, new T.PlaneGeometry(0.068, 0.068), logoMat('#ffffff', 0.55), -0.0785, 0.085, 0, 0, -Math.PI / 2).castShadow = false;
        // shoulder straps with red tab and metal buckle
        [-1, 1].forEach((s) => {
          add(t, rope([[-0.14, 0.44, s * 0.095], [-0.05, 0.49, s * 0.128], [0.04, 0.475, s * 0.137], [0.112, 0.41, s * 0.132], [0.137, 0.32, s * 0.127], [0.125, 0.21, s * 0.142], [0.04, 0.14, s * 0.188], [-0.1, 0.13, s * 0.15]], 0.0135, 48, 8), dark);
          add(t, box(0.01, 0.034, 0.036, 0.004), ac, 0.143, 0.375, s * 0.129, 0, 0, 0.18); add(t, box(0.012, 0.022, 0.044, 0.004), steel, 0.149, 0.338, s * 0.128);
        });
        add(t, box(0.01, 0.07, 0.022, 0.005), ac, 0.151, 0.29, -0.128, 0.1);
      }
      // ---- head ----
      const h = (B.head = grp(t, 0.005, 0.5, 0));
      add(h, cyl(0.05, 0.056, 0.12), skin, 0, 0.03);
      const hg = blob(0.148, 0.185, 0.143, 0.92, 56), hp = hg.attributes.position, uv = hg.attributes.uv;
      for (let i = 0; i < hp.count; i++) {
        const y = hp.getY(i), k = y < 0 ? 1 + y * 1.35 : 1; // slimmer jaw
        hp.setZ(i, hp.getZ(i) * k);
        const z = hp.getZ(i), x = hp.getX(i), bump = (a, b, w, h) => Math.exp(-(((z - a) / w) ** 2) - ((y - b) / h) ** 2);
        uv.setXY(i, x > -0.01 ? 0.5 - z / 0.3 : z > 0 ? 0.02 : 0.98, 0.5 + y / 0.38);
        // relief under the painted face: nose, brows, eye sockets, lips, chin
        if (x > 0) hp.setX(i, x + 0.021 * bump(0.002, -0.036, 0.016, 0.026) + 0.009 * bump(0.002, 0.0, 0.01, 0.03) + 0.005 * bump(0, 0.05, 0.08, 0.016) - 0.006 * (bump(0.063, 0.018, 0.026, 0.014) + bump(-0.063, 0.018, 0.026, 0.014)) + 0.006 * bump(0, -0.092, 0.04, 0.016) + 0.007 * bump(0, -0.155, 0.04, 0.025));
      }
      hg.computeVertexNormals();
      this.faceMat = std('#ffffff', 0.62, 0, { map: faces.smile, emissive: '#ffffff', emissiveMap: faces.smile, emissiveIntensity: 0.12 });
      add(h, hg, this.faceMat, 0.012, 0.235);
      // ears: rim, bowl and lobe
      const inner = std('#c67a5a', 0.7);
      [-1, 1].forEach((s) => {
        const e = grp(h, 0.0, 0.205, s * 0.142); e.rotation.set(s * 0.1, -s * 0.42, -0.12);
        add(e, blob(0.029, 0.046, 0.011, 0.95, 20), skin, -0.012, 0, 0); add(e, blob(0.016, 0.027, 0.006, 0.95, 16), inner, -0.007, 0.004, s * 0.0085);
        add(e, torus(0.028, 0.0065, Math.PI * 1.45), skin, -0.012, 0.012, s * 0.009, 0, 0, -0.35).scale.set(0.88, 1.12, 0.8); add(e, blob(0.0155, 0.017, 0.0085, 0.95, 14), skin, -0.011, -0.033, s * 0.003);
      });
      // curly hair: many small locks merged in one mesh
      const rnd = U.rng(5), locks = [];
      const capOn = !!O.cap;
      for (let i = 0; i < 760; i++) {
        const y = 1 - (i / 760) * 1.62, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if ((x > (Math.abs(z) > 0.6 && y > 0.3 ? 0.66 : 0.5) && y < (Math.abs(z) > 0.38 ? 0.5 : 0.62) + x * 0.1) || (x > 0.2 && y < 0.18)) continue; // keep the face free
        if (y < -0.3 && x > -0.4) continue;
        if (Math.abs(z) > 0.8 && y < 0.14 && x > -0.32) continue; // ears
        if (capOn && y > 0.2) continue;
        const r = (y > 0.35 ? 0.018 : 0.014) + rnd() * 0.009;
        const g = new T.TorusGeometry(r * 0.72, r * 0.42, 4, 7); // one curl
        g.rotateX(rnd() * 6); g.rotateY(rnd() * 6); g.rotateZ(rnd() * 6);
        const q = 1 + rnd() * 0.05 + Math.max(0, y) * 0.07;
        g.translate(x * 0.155 * q - 0.008, y * 0.182 * q + 0.255, z * 0.15 * q);
        locks.push(g);
      }
      for (const s of [-1, 1]) for (let i = 0; i < 64; i++) { // sideburns, thinning out downward
        const k = i / 64, r = 0.0125 - k * 0.007, g = new T.TorusGeometry(r * 0.72, r * 0.42, 4, 7);
        g.rotateX(rnd() * 6); g.rotateY(rnd() * 6);
        const yy = 0.318 - k * 0.075, xx = 0.012 + k * 0.014 + (rnd() - 0.5) * 0.085 * (1 - k * 0.72);
        g.translate(xx + 0.012, yy, s * (0.1435 * Math.sqrt(Math.max(0, 1 - ((xx) / 0.148) ** 2 - ((yy - 0.235) / 0.185) ** 2)) + 0.002)); locks.push(g);
      }
      add(h, T.mergeGeometries(locks), std('#1c130f', 0.78));
      add(h, blob(0.146, 0.165, 0.147, 0.95), std('#0e0907', 1, 0, { envMapIntensity: 0.3 }), -0.026, 0.262);
      if (O.phones) {
        const band = std(O.phones.band, 0.35), ring = std(O.phones.ring, 0.3);
        const hp3 = [[0.1, 0.5, 0.108], [0.045, 0.535, 0.125], [-0.04, 0.555, 0.108], [-0.092, 0.562, 0.045]];
        add(t, rope([...hp3, ...hp3.slice().reverse().map((q) => [q[0], q[1], -q[2]])], 0.0145, 50, 10), band);
        [-1, 1].forEach((s) => {
          // cups rest on the collar and face forward / outward
          const e = grp(t, 0.142, 0.455, s * 0.083); e.rotation.set(0, -s * 0.5, -Math.PI / 2 + 0.22, 'YZX');
          add(e, blob(0.054, 0.014, 0.046, 0.9), std('#101013', 0.95), 0, -0.016); add(e, blob(0.054, 0.02, 0.046, 0.7, 28), band);
          add(e, torus(0.041, 0.005), ring, 0, 0.0165, 0, Math.PI / 2).scale.set(1.08, 0.92, 1);
          const lp = add(e, new T.PlaneGeometry(0.036, 0.036), logoMat('#ffffff', 0.1), 0, 0.0215, 0); lp.rotation.set(-Math.PI / 2, 0, Math.PI / 2); lp.castShadow = false;
        });
      }
      if (O.glasses) {
        const G = O.glasses, lens = std(G.lens, 0.06, 0.6, { envMapIntensity: 1.6 }), fr = std(G.frame, 0.3, 0.5);
        if (G.style === 'visor') add(h, blob(0.05, 0.03, 0.128, 0.6), lens, 0.12, 0.262);
        else [-1, 1].forEach((s) => { add(h, blob(0.012, 0.031, 0.042, 0.8), lens, 0.16, 0.262, s * 0.052, 0, -s * 0.3); add(h, torus(0.038, 0.005), fr, 0.16, 0.262, s * 0.052, 0, Math.PI / 2 - s * 0.3); });
        [-1, 1].forEach((s) => add(h, rope([[0.15, 0.268, s * 0.086], [0.108, 0.268, s * 0.122], [0.05, 0.266, s * 0.146], [-0.02, 0.255, s * 0.15]], 0.0036, 16, 6), fr));
      }
      if (O.cap) {
        const c = cloth(O.cap.main), br = cloth(O.cap.brim);
        add(h, new T.SphereGeometry(0.18, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), c, -0.012, 0.29).scale.set(1.02, 0.95, 1);
        add(h, blob(0.1, 0.01, 0.12, 0.85), br, O.cap.reverse ? -0.21 : 0.2, 0.3, 0, 0, 0, O.cap.reverse ? 0.2 : -0.14);
        add(h, blob(0.015, 0.01, 0.015), br, -0.012, 0.462);
      }
      // ---- arms ----
      const arm = (s) => {
        const a = grp(t, -0.005, 0.42, s * 0.195);
        add(a, blob(0.0765, 0.07, 0.072, 0.72, 28), main, 0, 0.004, -s * 0.004);
        add(a, clothLimb(0.064, 0.07, UARM - 0.01, 0.006, s), sleeve);
        const f = grp(a, 0, -UARM, 0);
        if (!tee) { add(f, clothLimb(0.071, 0.058, 0.055, 0.007, s + 2, 0.08), sleeve); add(f, cyl(0.055, 0.049, 0.05, 28), rib, 0, -0.098); add(f, torus(0.051, 0.0055), rib, 0, -0.122, 0, Math.PI / 2); }
        add(f, limb(0.036, 0.029, FARM), skin);
        const gl = std(fabricColor(O.gloves.main), 0.7), ga = std(O.gloves.accent, 0.65), hd = grp(f, 0, -FARM, 0); hd.scale.setScalar(1.18);
        add(hd, cyl(0.03, 0.032, 0.034, 20), gl, 0, 0.012); add(hd, torus(0.031, 0.004), ga, 0, 0.026, 0, Math.PI / 2);
        add(hd, blob(0.036, 0.04, 0.022, 0.7), gl, 0.002, -0.034); add(hd, blob(0.02, 0.016, 0.006, 0.5), ga, 0.002, -0.024, s * 0.021);
        for (let i = 0; i < 4; i++) { // half-finger gloves, fingers slightly curled
          const q = grp(hd, 0.027 - i * 0.0175, -0.062, 0); q.rotation.set(s * 0.22, 0, 0.1 - i * 0.03);
          add(q, limb(0.0105, 0.0105, 0.012, 10), gl); add(q, limb(0.0088, 0.0076, 0.034 - Math.abs(i - 1.3) * 0.004, 10), skin);
        }
        add(hd, limb(0.011, 0.0105, 0.014, 10), gl, 0.032, -0.022, -s * 0.004, 0, 0, 0.75); add(hd, limb(0.0092, 0.0078, 0.036, 10), skin, 0.032, -0.022, -s * 0.004, 0, 0, 0.75);
        if (O.wrist && s > 0) { const w = O.wrist; [w.a, w.b, w.c].forEach((c, i) => add(f, cyl(0.036, 0.036, 0.012), std(c, 0.6), 0, -FARM + 0.075 - i * 0.012)); }
        if (s < 0) { add(f, cyl(0.034, 0.034, 0.022), dark, 0, -FARM + 0.055); add(f, box(0.03, 0.034, 0.012, 0.004), glow('#46d8ff', 1.6), 0, -FARM + 0.055, -0.034); }
        return [a, f];
      };
      [B.aF, B.fF] = arm(1); [B.aB, B.fB] = arm(-1);
      // ---- legs ----
      const leg = (s) => {
        const l = grp(hip, 0, 0, s * 0.09);
        add(l, clothLimb(0.1, 0.088, THIGH, 0.006, s * 2, 0.02), pants);
        add(l, blob(0.05, 0.062, 0.018, 0.45), pants, 0, -0.2, s * 0.09); add(l, box(0.07, 0.014, 0.006, 0.002), stripe, 0, -0.158, s * 0.108);
        add(l, box(0.014, 0.17, 0.006, 0.002), stripe, 0.02, -0.08, s * 0.093, 0, 0, 0.25);
        add(l, box(0.012, 0.11, 0.022, 0.003), stripe, 0.09, -0.13, s * 0.03, s * 0.45, 0, 0.05); add(l, box(0.02, 0.1, 0.008, 0.003), stripe, 0.045, -0.21, s * 0.1);
        const k = grp(l, 0, -THIGH, 0);
        add(k, clothLimb(0.088, 0.074, 0.18, 0.0095, s * 3 + 1, 0.06), pants);
        add(k, cyl(0.056, 0.05, 0.045, 26), dark, 0, -0.232); [-0.243, -0.231, -0.219].forEach((y) => add(k, torus(0.0535, 0.004), dark, 0, y, 0, Math.PI / 2));
        add(k, cyl(0.034, 0.034, 0.05), skin, 0, -0.265);
        add(k, box(0.012, 0.085, 0.022, 0.003), stripe, 0.075, -0.07, s * 0.022, -s * 0.8);
        const f = grp(k, 0, -SHIN, 0);
        const up = std(O.shoes.upper, 0.5), ac = std(O.shoes.accent, 0.5), so = std(O.shoes.sole, 0.6), dk = std(O.shoes.dark, 0.6);
        // high-top: white toe and collar, coloured quarter and heel, laces, thick sole
        add(f, blob(0.056, 0.05, 0.05, 0.75, 28), up, -0.004, -0.008); add(f, torus(0.041, 0.012), dk, -0.004, 0.038, 0, Math.PI / 2);
        add(f, blob(0.05, 0.036, 0.052, 0.65, 26), ac, -0.03, -0.03); add(f, blob(0.112, 0.042, 0.054, 0.72, 30), up, 0.052, -0.048);
        [-1, 1].forEach((q) => { add(f, blob(0.05, 0.022, 0.008, 0.6), ac, 0.035, -0.036, q * 0.05); add(f, blob(0.012, 0.03, 0.008, 0.6), dk, -0.005, -0.012, q * 0.05); });
        add(f, blob(0.045, 0.014, 0.055, 0.6), ac, 0.12, -0.066);
        add(f, box(0.014, 0.075, 0.05, 0.007), dk, 0.049, 0.018, 0, 0, 0, 0.35); const tl = add(f, new T.PlaneGeometry(0.032, 0.032), logoMat('#ffffff', 0.05), 0.05, 0.032, 0); tl.rotation.set(0, Math.PI / 2, 0); tl.rotateX(-0.35); tl.translateZ(0.009);
        for (let i = 0; i < 4; i++) add(f, rope([[0.056 + i * 0.016, -0.014 - i * 0.0075, -0.034], [0.066 + i * 0.016, 0.0 - i * 0.0075, 0], [0.056 + i * 0.016, -0.014 - i * 0.0075, 0.034]], 0.0042, 10, 6), so);
        add(f, blob(0.136, 0.02, 0.061, 0.45, 30), so, 0.042, -0.079); add(f, blob(0.138, 0.006, 0.0625, 0.45, 30), ac, 0.042, -0.0955);
        return [l, k, f];
      };
      [B.lF, B.kF, B.tF] = leg(1); [B.lB, B.kB, B.tB] = leg(-1);
      compact(this.body);
    }
    setVehicle(it) {
      const k = it ? it.id : null;
      if (k === this.vehKey) return;
      this.vehKey = k;
      if (this.veh) this.root.remove(this.veh);
      this.veh = it ? buildVehicle(it) : null;
      if (this.veh) this.root.add(this.veh);
    }
    /** state/t/p as in the 2D renderer */
    pose(state, t, p, vehicle) {
      const B = this.B; const sit = vehicle && SEATED[vehicle.kind], real = vehicle; if (sit) vehicle = { kind: 'bike' };
      const P = PK.Character.pose(vehicle ? 'ride-' + vehicle.kind : state, t, p);
      this.setVehicle(real);
      let a1F = P.hF + P.lean * 0.25, a2F = a1F + P.kF, a1B = P.hB + P.lean * 0.25, a2B = a1B + P.kB;
      const reach = (a, b) => Math.cos(a) * THIGH + Math.cos(b) * SHIN;
      let base = 0, bx = 0, turn = 0;
      if (vehicle) {
        if (vehicle.kind === 'skate') { base = 0.168; turn = 1.2; bx = -0.02; }
        else if (vehicle.kind === 'scooter') { base = 0.2; bx = -0.05; } else bx = -0.2;
        for (const w of this.veh.userData.wheels) { if (w[2]) w[0].rotation.z = -(p.wheel || 0) * 0.12 / w[1]; }
      }
      let hy = P.hipY != null ? -P.hipY * K : Math.max(reach(a1F, a2F), reach(a1B, a2B)) + FOOT;
      if (vehicle && vehicle.kind === 'bike') hy = 0.86;
      const surf = vehicle && vehicle.kind === 'skate' ? 0.44 : 0; // side stance: feet apart along the board
      if (surf) {
        const c = U.clamp(P.lean, 0, 0.5) * 0.4;
        a1F = a1B = 0.38 + c; a2F = a2B = -0.36 - c;
        hy = reach(a1F, a2F) * Math.cos(surf) + FOOT;
      }
      hy += base - P.bob * K;
      if (vehicle && vehicle.kind === 'bike') {
        const w = (p.wheel || 0) * 0.16, c = { x: 0.14, y: 0.4 };
        [a1F, a2F] = ik({ x: 0, y: hy }, { x: c.x + Math.cos(w) * 0.13, y: c.y - Math.sin(w) * 0.13 }, THIGH, SHIN, 1);
        [a1B, a2B] = ik({ x: 0, y: hy }, { x: c.x - Math.cos(w) * 0.13, y: c.y + Math.sin(w) * 0.13 }, THIGH, SHIN, 1);
      }
      let sF = P.sF, eF = P.eF, sB = P.sB, eB = P.eB;
      if (vehicle && vehicle.kind !== 'skate') {
        const bike = vehicle.kind === 'bike';
        const sh = { x: Math.sin(P.lean) * 0.435, y: hy + Math.cos(P.lean) * 0.435 }, tg = bike ? { x: 0.54, y: 0.915 } : { x: 0.38, y: 0.965 };
        const r = ik(sh, tg, UARM, FARM + 0.03, -1);
        sF = sB = r[0] + P.lean; eF = eB = r[1] - r[0];
      }
      this.flip.rotation.z = -(P.rot || 0);
      this.body.rotation.y = -turn; this.body.position.z = turn ? -0.06 : 0; // feet centred on the deck
      B.hip.position.set(bx, hy - (sit || 0), 0);
      B.lF.rotation.z = a1F; B.kF.rotation.z = a2F - a1F; B.tF.rotation.z = -a2F * 0.6;
      B.lB.rotation.z = a1B; B.kB.rotation.z = a2B - a1B; B.tB.rotation.z = -a2B * 0.6;
      B.lF.rotation.x = -(surf || 0.05); B.lB.rotation.x = surf || 0.05; B.tF.rotation.x = surf; B.tB.rotation.x = -surf;
      B.torso.rotation.z = -P.lean;
      // counter-twist of the shoulders while running
      B.torso.rotation.y = state === 'run' && !vehicle ? (P.hF - P.hB) * 0.16 : 0;
      B.head.rotation.set(0, -B.torso.rotation.y + turn * 0.85, P.lean * 0.55 - P.head);
      // P.lean is already in the torso group, so arms use relative angles
      B.aF.rotation.z = sF; B.fF.rotation.z = eF; B.aB.rotation.z = sB; B.fB.rotation.z = eB;
      const out = state === 'fall' || state === 'lose' ? 1.0 : state === 'win' ? 0.35 : vehicle ? { skate: 0.55, bike: 0.13, scooter: -0.04 }[vehicle.kind] : 0.13;
      B.aF.rotation.x = -out; B.aB.rotation.x = out;
      const f = P.expr === 'focus' ? 'focus' : P.expr === 'shock' ? 'shock' : 'smile';
      this.faceMat.map = this.faceMat.emissiveMap = faces[f];
    }
  }
  PK.SimpleHero = Hero; // stand-in if the GLB cannot be loaded (see character3d.js)
  PK.buildVehicle = buildVehicle;
  PK.GeoKit = { blob, limb, torus, cyl, box, canvasTex, glow, std };
})();
