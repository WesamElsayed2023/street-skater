/* =========================================================
   Procedural street. Reads a level (js/game/levelBuilder.js)
   and builds the 3D world around it from a small kit of parts
   (window, ledge, curb stone, bulb, lamp, bolt, plant...), each
   drawn thousands of times with GPU instancing. Instances are
   grouped in chunks along the street so only what the camera
   sees is drawn.
   World units: 50 level px = 1 m.  x = forward, y = up, z = right.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U;
  const S = 1 / 50, HW = PK.HW * S, WALK = HW + 0.9; // playable half width, visual half width
  const X = (x) => x * S, Y = (y) => (520 - y) * S;
  const CHUNK = 40;
  const { blob, canvasTex } = PK.GeoKit;
  const hdr = (hex, k = 1) => new T.Color(hex).multiplyScalar(k);

  // ---------------------------------------------------------
  // Themes: what each chapter's street is made of
  // ---------------------------------------------------------
  const THEME = {
    city: {
      top: 'cobble', side: 'brick', floor: 'asphalt', walls: ['brick', 'concrete', 'plaster', 'brick'], trim: 'concrete', curb: 'concrete', metal: 'steel', crate: 'rust', block: 'concrete',
      tints: ['#ffffff', '#d8c8b8', '#b9c0c8', '#c9b0a0', '#e8dcc8'], h: [12, 34], street: 7.4, gap: 0.3, plants: 'park', win: 0.5, warm: ['#ffb765', '#ffd9a0', '#ff9a4a', '#9fd0ff', '#fff0d0'],
      neon: ['#ff2d55', '#00e5ff', '#ffb300', '#b14bff', '#35ff9a', '#ff6a1f'], signs: 0.95, cars: true, strings: 0.35, steam: true, sky: 1, wet: 0.85, lamp: '#ffb066',
    },
    beach: {
      nature: true, top: 'sand', side: 'sandstone', floor: 'water', walls: ['plaster', 'plaster', 'wood'], trim: 'plaster', curb: 'wood', metal: 'steel', crate: 'wood', block: 'wood',
      tints: ['#ffffff', '#ffd8c4', '#c8ecec', '#ffe9b0', '#f7c6d0', '#cfe3ff'], h: [5, 13], street: 8.4, gap: 0.3, win: 0.55, warm: ['#ffc27a', '#ffe0a8', '#ffd08a'],
      neon: ['#ff4fa0', '#00e0ff', '#ffd23a', '#ff7a3a'], signs: 0.6, strings: 0.8, sky: 2, wet: 0.35, lamp: '#ffc27a', plants: 'palm',
    },
    desert: {
      nature: true, top: 'sand', side: 'sandstone', floor: 'sand', walls: ['sandstone', 'plaster', 'sandstone'], trim: 'sandstone', curb: 'sandstone', metal: 'rust', crate: 'wood', block: 'sandstone',
      tints: ['#ffffff', '#f3d9b0', '#e8c090', '#ffe6c4'], h: [6, 18], street: 7.8, gap: 0.2, win: 0.4, warm: ['#ff9a3c', '#ffb75e', '#ff7f2a'],
      neon: ['#ffb300', '#ff6a1f', '#27d8c8'], signs: 0.35, strings: 0.45, sky: 3, wet: 0, lamp: '#ff8a30', torch: true, columns: true, plants: 'cactus',
    },
    forest: {
      nature: true, top: 'dirt', side: 'moss', floor: 'grass', walls: ['moss', 'wood'], trim: 'moss', curb: 'moss', metal: 'rust', crate: 'wood', block: 'moss',
      tints: ['#ffffff', '#d5e0c0', '#c8c0a8'], h: [6, 15], street: 8.6, gap: 0.55, win: 0.4, warm: ['#ffc768', '#ffdf9a', '#a8ff9a'],
      neon: ['#8dff5a', '#3affd0', '#ffd24a'], signs: 0.25, strings: 0.55, sky: 4, wet: 0.45, lamp: '#ffd27a', plants: 'tree',
    },
    snow: {
      nature: true, top: 'snowfield', side: 'concrete', floor: 'snowfield', walls: ['wood', 'concrete', 'wood', 'plaster'], trim: 'wood', curb: 'concrete', metal: 'steel', crate: 'wood', block: 'ice',
      tints: ['#ffffff', '#d9b48a', '#b98f6a', '#cfd8e6'], h: [6, 16], street: 7.8, gap: 0.22, win: 0.65, warm: ['#ffb458', '#ffd08a', '#ffa03c'],
      neon: ['#4fd8ff', '#ff5a5a', '#ffd24a'], signs: 0.4, strings: 0.7, sky: 2, wet: 0.3, lamp: '#ffc070', plants: 'pine', snow: true, gable: true,
    },
    school: {
      nature: true, top: 'slab', hill: 'grass', side: 'brick', floor: 'grass', walls: ['flat', 'brick', 'flat'], trim: 'concrete', curb: 'concrete', metal: 'steel', crate: 'wood', block: 'brick',
      tints: ['#fff2d6', '#ffe2b8', '#f6d8c8', '#ffffff'], h: [8, 14], street: 9, gap: 0.3, win: 0.5, warm: ['#ffd9a0', '#fff0d0', '#ffe0a8'],
      neon: ['#ffb300', '#1e88e5', '#e53935', '#43a047'], signs: 0, sky: 2, wet: 0.2, lamp: '#ffd9a0', plants: 'park', lamps: true,
    },
  };

  // ---------------------------------------------------------
  // Light and film look per chapter / level mood
  // ---------------------------------------------------------
  // Always a clear, sunny day. win = brightness of lit windows, glow = signs and bulbs, lamp = street lamps.
  const base = { az: 0.11, el: 0.62, sky: 0.27, amb: 1.5, exp: 1.15, den: 0.002, volSun: 0.05, fog: 0.0022, bloom: 0.07, vig: 0.18, sat: 1.28, con: 1.12, shT: [-0.004, 0.0, 0.006], hiT: [0, 0, 0], stars: 0, wet: 0, win: 0.12, glow: 0.4, lamp: 0.1, weather: null };
  const MOOD = {
    city: { top: '#0f55c4', mid: '#3f97ee', hor: '#b4dcf8', sun: '#fff0d2', sunI: 5 },
    beach: { top: '#0560cc', mid: '#2fa8f0', hor: '#b8e8f8', sun: '#fff4dc', sunI: 4.9, amb: 1.35, sat: 1.24, con: 1.14, gain: [0.965, 1.015, 0.985] },
    desert: { top: '#1668c8', mid: '#5aaee8', hor: '#ecdcb8', sun: '#ffecc4', sunI: 5.2, amb: 1.3 },
    forest: { top: '#1262c4', mid: '#4aa6e8', hor: '#c6e8e0', sun: '#ffe8b4', sunI: 5.4, amb: 1.2, fog: 0.0036, den: 0.004, volSun: 0.08, sat: 1.16, con: 1.15, gain: [0.985, 1.015, 0.93], weather: 'pollen' },
    snow: { top: '#0f52be', mid: '#4a9aec', hor: '#c8e4fa', sun: '#fff6e6', sunI: 4.2, amb: 1.15, exp: 0.95, fog: 0.0026, den: 0.003, sat: 1.12, con: 1.16, gain: [0.925, 1.01, 1.03], weather: 'flurry' },
    school: { top: '#0f5cc8', mid: '#45a0f0', hor: '#c4e4f8', sun: '#fff2d4', sunI: 4.9, amb: 1.35, sat: 1.2 },
  };
  // the later levels only move the sun, so they are not all identical
  const TINT = { sunset: { az: -0.12, el: 0.56 }, night: { az: 0.15, el: 0.72 }, storm: { az: -0.15, el: 0.66 } };
  const mood = (key, tint) => Object.assign({}, base, MOOD[key], TINT[tint] || {});

  // ---------------------------------------------------------
  // Shared geometry kit
  // ---------------------------------------------------------
  let GEO = null;
  const merge = (list) => T.mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
  const bx = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  function rock(seed, det = 1) {
    const g = new T.IcosahedronGeometry(0.5, det), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); const k = 0.78 + 0.4 * U.hash(Math.round(a * 50) * 1.3 + Math.round(b * 50) * 7.7 + Math.round(c * 50) * 3.1 + seed); p.setXYZ(i, a * k, b * k, c * k); }
    g.computeVertexNormals(); return g;
  }
  function bend(g, f) { const p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
  const SIGNS = ['باركور', 'ياسين', 'قهوة', 'سينما', 'فندق', 'مخبز', 'كشري', 'ألعاب', 'موسيقى', 'مكتبة', 'اقفز!', 'مفتوح', 'YASSIN', 'SKATE', 'فلافل', 'ملعب',
    // from here on: the school chapter only (js/gfx/school.js)
    'مدرسة', 'فصل', 'مكتبة', 'مختبر', 'علوم', 'رياضيات', 'قراءة', 'كتابة', 'رياضة', 'الساحة', 'رسم', 'أناشيد', 'أ ب ت', '1+2=3', 'SCHOOL', 'ABC'];
  const STREET_SIGNS = 16;
  let atlas;
  function signAtlas() {
    if (atlas) return atlas;
    const paint = (c) => {
      c.fillStyle = '#060608'; c.fillRect(0, 0, 1024, 2048);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      SIGNS.forEach((s, i) => { // 2 x 16 horizontal cells, 512 x 128 each
        const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
        c.save(); c.translate(x + 256, y + 64);
        c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.beginPath(); c.roundRect(-244, -53, 488, 106, 20); c.stroke();
        c.direction = /[a-z=]/i.test(s) ? 'ltr' : 'rtl'; c.font = '900 74px Cairo, Tahoma, sans-serif';
        c.fillStyle = 'rgba(255,255,255,.3)'; c.fillText(s, 0, 6); c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeText(s, 0, 6);
        c.restore();
      });
    };
    atlas = canvasTex(1024, 2048, paint, true);
    if (document.fonts && document.fonts.load) document.fonts.load('900 74px Cairo', 'ياسين').then(() => { paint(atlas.image.getContext('2d')); atlas.needsUpdate = true; }).catch(() => {});
    return atlas;
  }
  let winTex;
  function windowTex() { // 4 interiors: curtains, blinds, lamp, shelves
    if (winTex) return winTex;
    return (winTex = canvasTex(512, 128, (c) => {
      for (let i = 0; i < 4; i++) {
        c.save(); c.translate(i * 128, 0); c.beginPath(); c.rect(0, 0, 128, 128); c.clip();
        const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#7a7a7a'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
        c.fillStyle = 'rgba(0,0,0,.45)';
        if (i === 0) for (let k = 0; k < 7; k++) { c.fillRect(k * 6, 0, 3, 128); c.fillRect(128 - k * 6, 0, 3, 128); }
        if (i === 1) for (let y = 4; y < 76; y += 8) c.fillRect(0, y, 128, 4);
        if (i === 2) { const r = c.createRadialGradient(80, 60, 4, 80, 60, 70); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(60,60,60,.85)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(20, 92, 90, 40); }
        if (i === 3) { c.fillRect(0, 56, 128, 6); c.fillRect(0, 100, 128, 6); for (let k = 0; k < 12; k++) c.fillRect(8 + k * 10, 30 + (k * 37) % 14, 7, 28); c.fillStyle = 'rgba(0,0,0,.8)'; c.beginPath(); c.arc(40, 74, 12, 0, 7); c.fill(); c.fillRect(24, 84, 32, 50); }
        c.restore();
      }
    }, true));
  }
  function kit() {
    if (GEO) return GEO;
    const G = (GEO = {});
    G.box = new T.BoxGeometry(1, 1, 1);
    G.stone = new T.RoundedBoxGeometry(1, 1, 1, 2, 0.09);
    G.cyl = new T.CylinderGeometry(0.5, 0.5, 1, 14);
    G.pipe = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, true);
    G.cone = new T.ConeGeometry(0.5, 1, 8);
    G.spike = new T.ConeGeometry(0.5, 1, 5);
    G.ball = new T.SphereGeometry(0.5, 20, 14);
    G.bulb = new T.IcosahedronGeometry(0.5, 1);
    G.rock0 = rock(1); G.rock1 = rock(9); G.rock2 = rock(23, 2);
    G.ring = new T.TorusGeometry(0.5, 0.07, 8, 28);
    G.plane = new T.PlaneGeometry(1, 1);
    // window: 1 x 1 opening facing +z
    G.frame = merge([bx(0.09, 1.08, 0.16, -0.5), bx(0.09, 1.08, 0.16, 0.5), bx(1.09, 0.09, 0.16, 0, 0.5), bx(0.035, 1, 0.07, 0), bx(0.98, 0.035, 0.07, 0, 0.12)]);
    G.sill = merge([bx(1.32, 0.09, 0.34, 0, -0.55, 0.08), bx(1.25, 0.14, 0.2, 0, 0.62, 0.02)]);
    for (let i = 0; i < 4; i++) { const g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / 4); G['glass' + i] = g; }
    SIGNS.forEach((s, i) => { const g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, (uv.getX(k) + (i % 2)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / 16); G['sign' + i] = g; });
    // air conditioner, balcony, awning
    G.ac = merge([bx(0.9, 0.6, 0.4), bx(0.04, 0.3, 0.3, -0.35, -0.4, -0.05), bx(0.04, 0.3, 0.3, 0.35, -0.4, -0.05), new T.TorusGeometry(0.2, 0.025, 6, 16).translate(-0.12, 0, 0.21), new T.TorusGeometry(0.11, 0.02, 6, 14).translate(-0.12, 0, 0.21), bx(0.18, 0.42, 0.02, 0.3, 0, 0.205)]);
    { const l = [bx(2, 0.1, 0.9, 0, 0, 0.45), bx(2, 0.05, 0.05, 0, 0.95, 0.88), bx(0.05, 0.05, 0.9, -0.98, 0.95, 0.45), bx(0.05, 0.05, 0.9, 0.98, 0.95, 0.45)]; for (let i = 0; i <= 12; i++) l.push(bx(0.025, 0.95, 0.025, -0.98 + i * 0.1633, 0.47, 0.88)); for (let i = 1; i < 5; i++) l.push(bx(0.025, 0.95, 0.025, -0.98, 0.47, i * 0.18), bx(0.025, 0.95, 0.025, 0.98, 0.47, i * 0.18)); G.balcony = merge(l); }
    // railing module, 1.6 m long along x
    { const l = [bx(1.6, 0.055, 0.055, 0, 0.92), bx(1.6, 0.035, 0.035, 0, 0.14), bx(0.07, 1, 0.07, -0.8, 0.5)]; for (let i = 0; i < 7; i++) l.push(bx(0.02, 0.78, 0.02, -0.57 + i * 0.19, 0.53)); G.rail = merge(l); }
    // street lamp; arm reaches toward -z
    G.lamp = merge([new T.CylinderGeometry(0.13, 0.17, 0.5, 10).translate(0, 0.25, 0), new T.CylinderGeometry(0.05, 0.075, 4, 10).translate(0, 2.3, 0), new T.TorusGeometry(0.45, 0.04, 8, 14, Math.PI / 2).rotateY(Math.PI / 2).translate(0, 4.25, -0.45), bx(0.22, 0.1, 0.55, 0, 4.68, -0.72), new T.TorusGeometry(0.09, 0.025, 6, 12).rotateX(Math.PI / 2).translate(0, 3.2, 0)]);
    G.lampGlass = bx(0.17, 0.05, 0.44, 0, 4.61, -0.72);
    G.beam = new T.ConeGeometry(1.75, 4.4, 28, 8, true).translate(0, 2.4, 0);
    G.torch = merge([new T.CylinderGeometry(0.05, 0.035, 1.7, 8).translate(0, 0.85, 0), new T.CylinderGeometry(0.19, 0.08, 0.25, 10).translate(0, 1.8, 0)]);
    G.flame = bend(new T.SphereGeometry(0.5, 12, 14), (v) => { const k = v.y + 0.5; v.x *= (1 - k * 0.85); v.z *= (1 - k * 0.85); v.y = k * 1.5; });
    // cars (length 4.2 along x)
    G.carBody = merge([new T.RoundedBoxGeometry(4.2, 0.62, 1.8, 3, 0.22).translate(0, 0.62, 0), new T.RoundedBoxGeometry(2.3, 0.14, 1.45, 2, 0.06).translate(-0.2, 1.44, 0)]);
    G.carGlass = bend(new T.BoxGeometry(2.5, 0.55, 1.55, 2, 1, 1), (v) => { if (v.y > 0) { v.x *= 0.76; v.z *= 0.88; } }).translate(-0.2, 1.15, 0);
    G.carWheels = merge([-1.3, 1.3].flatMap((x) => [-0.82, 0.82].map((z) => new T.CylinderGeometry(0.34, 0.34, 0.22, 16).rotateX(Math.PI / 2).translate(x, 0.34, z))));
    G.carHead = merge([bx(0.05, 0.14, 0.4, 2.1, 0.7, -0.6), bx(0.05, 0.14, 0.4, 2.1, 0.7, 0.6)]);
    G.carTail = merge([bx(0.05, 0.12, 0.45, -2.1, 0.74, -0.58), bx(0.05, 0.12, 0.45, -2.1, 0.74, 0.58)]);
    // plants
    G.trunk = new T.CylinderGeometry(0.36, 0.5, 1, 11, 5);
    G.palmTrunk = bend(new T.CylinderGeometry(0.13, 0.2, 1, 9, 8).translate(0, 0.5, 0), (v) => { v.x += v.y * v.y * 0.12; });
    { const l = []; for (let i = 0; i < 11; i++) { const g = new T.PlaneGeometry(2.7, 0.5, 9, 2); bend(g, (v) => { const k = (v.x + 1.35) / 2.7; v.z = 0; const w = Math.sin(Math.min(1, k * 1.25 + 0.06) * Math.PI) * 0.9 + 0.1; const zz = v.y * w; v.x = k * 2.5; v.y = Math.sin(k * 2.2) * 0.62 - k * k * 1.15 - Math.abs(zz) * 0.7; v.z = zz; }); g.rotateY((i / 11) * Math.PI * 2 + (i % 3) * 0.12); g.rotateZ((i % 2) * 0.12); l.push(g); } G.palmTop = merge(l); }
    { const l = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.62 * Math.sqrt((i + 1) / 15); l.push(rock(i * 5, 1).scale(0.72, 0.6, 0.72).translate(Math.cos(a) * r, 0.34 * Math.cos(r * 2.2) + (i % 3) * 0.05, Math.sin(a) * r)); } G.crown = merge(l); }
    { const l = []; for (let i = 0; i < 6; i++) { const r = 1.25 * (1 - i / 6.6); l.push(bend(new T.ConeGeometry(r, 0.95, 13, 2, true), (v) => { const a = Math.atan2(v.z, v.x), e = Math.hypot(v.x, v.z) / r; v.y -= e * 0.18 * (0.6 + 0.4 * Math.sin(a * 6.5 + i)); }).translate(0, i * 0.55 + 0.7, 0)); } G.pine = merge(l); }
    G.pineSnow = merge([0, 1, 2, 3, 4, 5].map((i) => new T.ConeGeometry(1.25 * (1 - i / 6.6) * 0.72, 0.6, 11, 1, true).translate(0, i * 0.55 + 0.97, 0)));
    { const l = []; for (let i = 0; i < 9; i++) { const a = i * 2.4; l.push(bend(new T.PlaneGeometry(0.05, 0.5, 1, 3).translate(0, 0.25, 0), (v) => { v.x *= 1 - v.y * 1.7; v.z += v.y * v.y * 0.9; }).rotateY(a).translate(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1)); } G.tuft = merge(l); }
    { const pipe = (r, h, x, y, z) => new T.CapsuleGeometry(r, h, 5, 10).translate(x, y, z); G.cactus = merge([pipe(0.2, 1.7, 0, 1, 0), pipe(0.12, 0.6, 0.45, 1.35, 0), pipe(0.12, 0.45, -0.42, 1.1, 0), new T.CapsuleGeometry(0.11, 0.3, 4, 9).rotateZ(Math.PI / 2).translate(0.25, 1.02, 0), new T.CapsuleGeometry(0.11, 0.3, 4, 9).rotateZ(Math.PI / 2).translate(-0.23, 0.82, 0)]); }
    { const l = []; for (let i = 0; i < 5; i++) { const a = i * 1.57, q = i === 0 ? 0 : 0.6; l.push(rock(i * 7 + 2, 1).scale(1.25, 1.05, 1.25).translate(Math.cos(a) * q, i === 0 ? 0.42 : (i % 3) * 0.16 - 0.1, Math.sin(a) * q)); } G.treeTop = merge(l); }
    { const l = []; for (let i = 0; i < 3; i++) { const a = i * 2.1; l.push(rock(i * 7 + 2, 0).scale(1.6, 1.3, 1.6).translate(Math.cos(a) * 0.5, 0.2 + i * 0.12, Math.sin(a) * 0.5)); } G.treeFar = merge(l); }
    PK.Wind.geometry(G);
    PK.Forest.geometry(G);
    PK.Winter.geometry(G);
    G.pyramid = new T.ConeGeometry(0.7071, 1, 4, 1).rotateY(Math.PI / 4);
    G.mushCap = bend(new T.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), (v) => { v.y *= 0.75; });
    G.gable = new T.CylinderGeometry(1, 1, 1, 3, 1).rotateY(Math.PI / 2).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
    G.hold = blob(0.16, 0.1, 0.12, 0.8, 9);
    G.giftBox = merge([bx(0.62, 0.5, 0.62), bx(0.7, 0.14, 0.7, 0, 0.27)]);
    G.giftBow = merge([bx(0.13, 0.71, 0.715, 0, 0.0), bx(0.715, 0.71, 0.13, 0, 0.0), new T.TorusGeometry(0.12, 0.04, 8, 18).rotateZ(0.5).translate(0.13, 0.45, 0), new T.TorusGeometry(0.12, 0.04, 8, 18).rotateZ(-0.5).translate(-0.13, 0.45, 0)]);
    G.coin = merge([new T.CylinderGeometry(0.21, 0.21, 0.045, 24).rotateX(Math.PI / 2), new T.TorusGeometry(0.2, 0.027, 8, 26), bx(0.05, 0.2, 0.065), bx(0.15, 0.045, 0.065, 0, 0.085), bx(0.15, 0.045, 0.065, 0, -0.085)]).rotateY(Math.PI / 2);
    G.obelisk = bend(new T.BoxGeometry(1, 1, 1, 1, 6, 1).translate(0, 0.5, 0), (v) => { const k = v.y > 0.9 ? 0.02 : 1 - v.y * 0.4; v.x *= k; v.z *= k; });
    return G;
  }

  // ---------------------------------------------------------
  // Materials (built once per renderer, shared by all levels)
  // ---------------------------------------------------------
  const mats = {};
  let R3 = null;
  function M(name) {
    if (mats[name]) return mats[name];
    const [n, mode] = name.split('@');
    let m = PK.Forest.material(n) || PK.Winter.material(n);
    if (m) return (mats[name] = m);
    if (SWAY[n]) m = PK.Wind.material(PK.Tex.material(R3, SWAY[n], { mesh: mode === 'm' }), WIND[name]); // same surface, but moving
    else if (PK.Tex.SURF[n]) {
      m = PK.Tex.material(R3, n, { local: mode === 'l', mesh: mode === 'm', wet: mode === 'w', snowTop: mode === 's', scale: mode === 'l' ? 1.4 : 1 });
      if (n === 'snowfield') PK.Winter.ground(m);
      if (n === 'alprock') PK.Winter.capped(m);
      if (name === 'dirt@w') PK.Forest.ground(m, R3, true);
      if (n === 'oak') { m.vertexColors = true; PK.Wind.material(m, 'tree'); }
      if (n === 'palmbark') { m.vertexColors = true; PK.Wind.material(m, 'trunk'); }
    } else if (n === 'frond') m = PK.Wind.frond();
    else if (n === 'glow') m = new T.MeshBasicMaterial({ color: 0xffffff });
    else if (n === 'sign') m = new T.MeshBasicMaterial({ map: signAtlas(), side: T.DoubleSide });
    else if (n === 'paint') m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.45 });
    else if (n === 'flat') m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    else if (n === 'dark') m = new T.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5, metalness: 0.6 });
    else if (n === 'leaf' || n === 'leafW' || n === 'grassW' || n === 'pineW') {
      m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: T.DoubleSide });
      m.onBeforeCompile = (s) => { // light shining through leaves
        s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*.09;');
      };
      if (n !== 'leaf') PK.Wind.material(m, WIND[n]);
    } else if (n === 'glass') {
      // instance colour = light coming out of the room
      m = new T.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.07, metalness: 0.5, map: windowTex(), envMapIntensity: 1.5 });
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader
          .replace('#include <map_fragment>', 'vec3 room = texture2D(map, vMapUv).rgb;')
          .replace('#include <color_fragment>', '')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor*room*room;');
      };
    } else if (n === 'beam') {
      m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uK: { value: 1 } },
        vertexShader: 'varying vec3 vN,vV,vC; varying float vH; void main(){ vH=position.y; vC=instanceColor; mat4 m=modelViewMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); vN=normalize(mat3(m)*normal); vV=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
        fragmentShader: 'uniform float uK; varying vec3 vN,vV,vC; varying float vH; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float h=clamp((vH-.2)/4.4,0.,1.); gl_FragColor=vec4(vC*uK*f*h*h*.22,1.); }',
      });
    }
    return (mats[name] = m);
  }

  const SWAY = { barkW: 'bark', oakW: 'oak', snowW: 'snow' };
  const WIND = { foliage: 'tree', needles: 'tree', 'oak@m': 'tree', bladesW: 'grass', pineW: 'pine', snowW: 'pine', 'barkW@m': 'pole', 'oakW@m': 'pole', leafW: 'crown', grassW: 'grass', frond: 'frond', 'palmbark@m': 'trunk' }; // which materials sway, and how

  // How far away (m) each part is still drawn, and which parts are worth a shadow
  const FINE = /^(frame|sill|hold|tuft|litter|steps|rock0|rock1|ring|pipe|bulb|spike|carWheels|stone|ac|rail|balcony)$/;
  const SHADOW = /^(box|rail|lamp|stone|cyl|trunk|palmTrunk|palmTop|palm[TF][012]|crown|treeTop|tree[WL]\d|fir[WL]\d|pyramid|pine|cactus|obelisk|cone|torch|balcony)$/;

  // Collects instances, then creates one InstancedMesh per (shape, material, chunk)
  class Batch {
    constructor(key) { this.map = new Map(); this.n = 0; this.key = key; }
    add(geo, mat, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) {
      const key = geo + '|' + mat + '|' + Math.floor(x / CHUNK);
      let b = this.map.get(key);
      if (!b) this.map.set(key, (b = { geo, mat, m: [], c: [] }));
      _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
      _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
      b.m.push(..._m.elements);
      const c = color instanceof T.Color ? color : _c.set(color || 0xffffff);
      b.c.push(c.r, c.g, c.b);
      this.n++;
    }
    /** Every plant moves with the wind; the forest also has its own, more detailed plants. */
    sway(b) {
      if (this.key === 'forest') {
        if (b.geo === 'tuft') { b.geo = 'blades'; b.mat = 'bladesW'; return; }
        if (b.geo === 'crown') { b.geo = 'bushF'; b.mat = 'foliage'; for (let i = 0; i < b.c.length; i++) b.c[i] *= 2.4; return; }
        if (b.geo === 'trunk') { b.mat = 'oakW@m'; return; }
        if (b.mat === 'moss' && /^rock/.test(b.geo)) { b.mat = 'mossrock'; return; }
      }
      if (this.key === 'snow' && /^rock/.test(b.geo)) { if (b.mat === 'snow') { b.geo = 'drift'; b.mat = 'snowfield'; } else if (/^concrete/.test(b.mat)) b.mat = 'alprock@s'; return; }
      if (b.mat === 'bark@m' && b.geo === 'trunk') b.mat = 'barkW@m';
      else if (b.geo === 'pineSnow') b.mat = 'snowW';
      else if (b.mat === 'leaf' && b.geo !== 'cactus') b.mat = b.geo === 'tuft' ? 'grassW' : b.geo === 'pine' ? 'pineW' : 'leafW';
    }
    build(group, parts) {
      const G = kit();
      for (const b of this.map.values()) {
        this.sway(b);
        const im = new T.InstancedMesh(G[b.geo], M(b.mat), b.m.length / 16);
        im.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(b.m), 16);
        im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(b.c), 3);
        const lit = !/^(glow|sign|beam|glass)/.test(b.mat);
        im.castShadow = lit && SHADOW.test(b.geo);
        im.userData.far = b.geo === 'stone' || b.geo === 'rail' || (b.geo === 'bulb' && b.mat === 'glow') ? 70 : FINE.test(b.geo) ? 48 : /^(sign|glass|beam)/.test(b.mat) ? 115 : /^(treeTop|treeFar|pine|pineSnow|palmTop|palmTrunk|palm[TF][012]|tree[WL]\d|pyramid)$/.test(b.geo) ? 210 : 135;
        im.receiveShadow = lit;
        im.computeBoundingSphere();
        if (WIND[b.mat]) { im.boundingSphere.radius += 0.8; if (im.castShadow) im.customDepthMaterial = PK.Wind.depth(WIND[b.mat]); }
        im.matrixAutoUpdate = false;
        im.userData.cast = im.castShadow;
        if (this.key === 'forest') { if (/^(bushF|fern)$/.test(b.geo)) im.userData.far = 75; else if (b.geo === 'blades') im.userData.far = 42; else if (/^tree[WL]/.test(b.geo)) im.userData.far = 125; }
        if (this.key === 'snow') { if (/^(shrubS|drift)$/.test(b.geo)) im.userData.far = 45; else if (/^fir/.test(b.geo)) im.userData.far = 125; }
        im.userData.tag = b.geo + '|' + b.mat;
        if (G[b.geo + 'far']) im.userData.lod = [G[b.geo], G[b.geo + 'far']];
        group.add(im);
        parts.push(im);
      }
    }
  }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();

  // ---------------------------------------------------------
  class World {
    constructor(R, L, ch) {
      R3 = R;
      this.L = L; this.ch = ch; this.time = 0;
      this.th = THEME[ch.key]; this.mood = mood(ch.key, L.tint);
      PK.Tex.uWet.value = this.th.wet * this.mood.wet > 0 ? Math.min(1, this.mood.wet) : 0;
      this.group = new T.Group();
      this.dyn = new T.Group(); this.group.add(this.dyn);
      this.own = []; // disposables of this level only
      this.lamps = []; // {x,y,z,color,power}
      this.r = U.rng((L.name.length * 977 + L.solids.length * 31 + ch.id * 7) >>> 0);
      this.B = new Batch(ch.key);
      this.floorY = Y(L.deathY) - 0.4;
      this.len = X(L.length);
      this.tops = L.solids.filter((s) => s.kind === 'ground' || s.kind === 'wall').map((s) => [X(s.x), X(s.x + s.w), Y(s.y)]);
      kit();
      this.R3 = R; this.M = M;
      if (this.th.nature) this.landInit();
      this.path(); this.obstacles(); this.specials(); this.trunks(); this.hillMeshes();
      if (this.th.nature) { this.scatter(); this.land(); } else { this.buildings(); this.streetTrees(); }
      this.life();
      this.parts = [];
      this.B.build(this.group, this.parts);
      this.instances = this.B.n;
      this.B = null;
      this.dynamic();
      this.specialsDyn();
      this.floor();
      this.weather();
      this.group.updateMatrixWorld(true);
    }
    pathY(x) { let y = this.tops[0][2]; for (const t of this.tops) { if (t[0] > x) break; y = t[2]; } return y; }
    pick(a) { return a[Math.floor(this.r() * a.length)]; }
    lamp(x, y, z, color, power) { this.lamps.push({ x, y, z, c: new T.Color(color), p: power * this.mood.lamp }); }

    // ---- the street the player runs on ----
    path() {
      const { B, L, th, r } = this;
      let lampX = 3, side = 1;
      L.solids.forEach((s, si) => {
        if (s.kind !== 'ground' && s.kind !== 'wall') return;
        const x0 = X(s.x), w = s.w * S, y = Y(s.y), cx = x0 + w / 2, bot = this.floorY - 0.5;
        const full = s.z1 - s.z0 > PK.HW * 1.9, zc = full ? 0 : ((s.z0 + s.z1) / 2) * S, zd = (s.z1 - s.z0) * S, vis = full ? WALK * 2 : zd;
        const hy = (x, z) => (s.hilly ? this.hillY(x, z) : 0);
        const next = L.solids[si + 1];
        const top = s.ice ? 'ice' : s.road ? 'asphalt@w' : th.top + '@w';
        B.add('box', top, cx, y - 0.15, zc, w, 0.3, th.nature ? vis : zd);
        B.add('box', th.trim + (th.snow ? '@s' : ''), cx, y - 0.2 - (th.nature ? 0.05 : 0), zc, w - 0.01, 0.36, vis - (th.nature ? 0.04 : 0), '#b8b4ae');
        B.add('box', th.side, cx, (y - 0.3 + bot) / 2, zc, w - 0.16, y - 0.3 - bot, vis - 0.3);
        if (!full) { for (const sd of [-1, 1]) for (let i = 0; i < w / 0.7; i++) { const k = 0.22 + r() * 0.16; B.add(th.nature ? 'rock2' : 'stone', th.curb, x0 + (i + 0.5) * 0.7, y + 0.02, zc + sd * (zd / 2 - 0.1), th.nature ? k * 1.5 : 0.62, k, k, '#e8e0d4', th.nature ? r() * 6 : 0); } return; }
        for (let yy = y - 1.1; yy > Math.max(bot, y - 14); yy -= 3.2) if (!th.nature) B.add('box', th.trim, cx, yy, 0, w + 0.05, 0.16, WALK * 2 - 0.05, '#a39d94');
        // curb stones, one by one
        const n = th.nature ? 0 : Math.max(1, Math.round(w / 0.62));
        for (const sd of [-1, 1]) for (let i = 0; i < n; i++) {
          const k = 0.8 + r() * 0.35;
          B.add('stone', th.curb, x0 + (i + 0.5) * (w / n), y + hy(x0 + (i + 0.5) * (w / n), sd * HW) + 0.045 + r() * 0.02, sd * (HW + 0.09), w / n - 0.025, 0.2, 0.2, _c.setRGB(k, k, k * 0.97), (r() - 0.5) * 0.05);
        }
        // railings
        const rn = th.nature ? 0 : Math.floor(w / 1.6);
        for (const sd of [-1, 1]) for (let i = 0; i < rn; i++) { const rx = x0 + (w - rn * 1.6) / 2 + (i + 0.5) * 1.6; B.add('rail', th.metal, rx, y + hy(rx, sd * HW), sd * (WALK - 0.08), 1, 1, 1, '#59616c', 0, 0, Math.atan((hy(rx + 0.5, sd * HW) - hy(rx - 0.5, sd * HW)))); }
        // small rubble
        for (let i = 0; i < w * (s.hilly ? 0 : 1.6); i++) { const sd = r() < 0.5 ? -1 : 1, k = 0.05 + r() * r() * 0.16; B.add(r() < 0.5 ? 'rock0' : 'rock1', th.curb, x0 + r() * w, y + k * 0.25, sd * (HW + 0.25 + r() * 0.5), k * 1.4, k, k, '#cfc8bd', r() * 6); }
        if (th.plants === 'tree' || ch_is(this, 'beach')) for (let i = 0; i < w * (s.hilly ? 0 : th.plants === 'tree' ? 2.4 : 0.8); i++) { const sd = r() < 0.5 ? -1 : 1, k = 0.6 + r() * 0.9; B.add('tuft', 'leaf', x0 + r() * w, y, sd * (HW + 0.2 + r() * 0.6), k, k, k, _c.setHSL(0.24 + r() * 0.08, 0.55, (0.12 + r() * 0.12) * (th.plants === 'tree' ? 1.8 : 1)), r() * 6); }
        if (th.snow && !s.hilly) for (let i = 0; i < w * 0.9; i++) { const sd = r() < 0.5 ? -1 : 1, k = 0.3 + r() * 0.5; B.add('rock2', 'snow', x0 + r() * w, y, sd * (HW + 0.55), k * 1.6, k * 0.55, k, '#ffffff', r() * 6); }
        if (s.road) for (const sd of [-1, 1]) { B.add('box', 'glow', cx, y + 0.012, sd * (HW - 0.12), w - 0.5, 0.02, 0.06, hdr('#00e5ff', 3.4)); for (let i = 0; i < w / 3; i++) B.add('box', 'flat', x0 + 1.5 + i * 3, y + 0.004, 0, 1.3, 0.012, 0.12, '#d8d2b8'); }
        // front of climbable walls
        if (s.kind === 'wall') this.climbWall(s, L.solids[si - 1]);
        // lamps
        while (lampX < x0 + w - 0.6) {
          if (lampX > x0 + 0.6) {
            const zz = side * (HW + 0.5), y = Y(s.y) + hy(lampX, zz);
            if (th.torch) {
              B.add('torch', 'wood', lampX, y, zz, 1.1, 1.1, 1.1, '#8a6a50'); this.flames = this.flames || []; this.flames.push([lampX, y + 2.05, zz]);
              this.lamp(lampX, y + 2.4, zz, th.lamp, 1.1);
            } else if (!th.nature || th.lamps) {
              B.add('lamp', 'dark', lampX, y, zz, 1, 1, 1, '#ffffff', side > 0 ? 0 : Math.PI);
              B.add('lampGlass', 'glow', lampX, y, zz, 1, 1, 1, hdr(th.lamp, 9 * this.mood.lamp), side > 0 ? 0 : Math.PI);
              if (this.mood.lamp > 0.5) B.add('beam', 'beam', lampX, y, zz - side * 0.72, 1, 1, 1, hdr(th.lamp, 1));
              this.lamp(lampX, y + 4.35, zz - side * 0.72, th.lamp, 1);
            }
          }
          lampX += 8.5; side = -side;
        }
        void next;
      });
    }
    climbWall(s, prev) {
      const { B, r } = this, x = X(s.x) - 0.02, y1 = Y(s.y), y0 = prev ? Y(prev.y) : y1 - 6;
      const h = y1 - y0;
      for (const sd of [-1, 1]) for (let i = 0; i < h / 0.5; i++) B.add('box', 'paint', x - 0.03, y0 + i * 0.5 + 0.25, sd * (HW - 0.2), 0.06, 0.46, 0.36, i % 2 ? '#15151a' : '#ffc400', 0, sd * 0.0);
      B.add('box', 'glow', x - 0.05, y1 - 0.06, 0, 0.06, 0.07, HW * 2, hdr('#ffc400', 4));
      const cols = ['#ff3d3d', '#ffc400', '#19c8ff', '#4be36a', '#ff7a1a'];
      for (let i = 0; i < h * 9; i++) { const k = 0.8 + r() * 0.8; B.add('hold', 'flat', x - 0.04, y0 + 0.3 + r() * (h - 0.5), (r() - 0.5) * (HW * 2 - 1.1), 0.8 * k, k, k, this.pick(cols), 0, r() * 6); }
      for (let i = 0; i < h / 0.42; i++) B.add('pipe', 'steel@m', x - 0.16, y0 + 0.3 + i * 0.42, 0, 0.05, 0.75, 0.05, '#ffffff', 0, Math.PI / 2);
      for (const sd of [-1, 1]) B.add('pipe', 'steel@m', x - 0.16, (y0 + y1) / 2 + 0.3, sd * 0.37, 0.06, h + 0.6, 0.06);
      this.lamp(x - 1.6, y1 + 0.3, 0, '#ffc868', 0.7);
    }

    // ---- crates, low blocks, spikes, pads, gates ----
    obstacles() {
      const { B, L, th, r, ch } = this;
      for (const s of L.solids) {
        const cx = X(s.x + s.w / 2), w = s.w * S, h = s.h * S, y = Y(s.y), z = ((s.z0 + s.z1) / 2) * S, d = (s.z1 - s.z0) * S;
        if (s.kind === 'crate') {
          const c = this.pick(['#c8553a', '#3f7f9a', '#c79a3a', '#7a8a6a', '#a8a8a8']);
          B.add('stone', th.crate, cx, y - h / 2, z, w, h, d, th.crate === 'rust' ? c : '#e0c8a8');
          for (const a of [-1, 1]) for (const b of [-1, 1]) { B.add('box', 'steel', cx + a * (w / 2 - 0.03), y - h / 2, z + b * (d / 2 - 0.03), 0.1, h + 0.03, 0.1, '#8a8f98'); B.add('box', 'steel', cx, y - (b > 0 ? 0.03 : h - 0.03), z + a * (d / 2 - 0.03), w + 0.04, 0.09, 0.1, '#8a8f98'); B.add('box', 'steel', cx + a * (w / 2 - 0.03), y - (b > 0 ? 0.03 : h - 0.03), z, 0.1, 0.09, d + 0.02, '#8a8f98'); }
          B.add('box', 'glow', cx - w / 2 - 0.03, y - 0.1, z, 0.02, 0.035, d - 0.3, hdr('#ff7a1a', 3));
        } else if (s.kind === 'low') {
          B.add('stone', th.block, cx, y - h / 2, 0, w, h, WALK * 2 + 0.2, '#c9c4bc');
          const by = y - h, x0 = cx - w / 2, n = 16;
          for (let i = 0; i < n; i++) B.add('box', 'paint', x0 - 0.02, by + 0.2, -HW + (i + 0.5) * (HW * 2 / n), 0.05, 0.36, HW * 2 / n, i % 2 ? '#15151a' : '#ffc400');
          B.add('box', 'glow', x0 - 0.05, by + 0.02, 0, 0.05, 0.05, HW * 2, hdr('#ff3b1f', 5));
          for (let xx = x0 + 0.8; xx < x0 + w; xx += 1.6) B.add('box', 'glow', xx, by - 0.01, 0, 0.09, 0.03, HW * 1.5, hdr(th.lamp, 5));
          for (const a of [-1, 1]) for (const e of [0.25, w - 0.25]) B.add('box', th.trim, x0 + e, by - 0.5, a * (WALK - 0.15), 0.45, 1.1, 0.45, '#9a958c');
          for (let i = 0; i < 8; i++) B.add('ring', 'steel@m', x0 - 0.06, by + 0.7 + (i % 4) * 0.8, (i < 4 ? -1 : 1) * (HW - 0.4), 0.2, 0.2, 0.2, '#ffffff', Math.PI / 2);
          // arrow: slide under
          for (const a of [-1, 1]) for (const e of [0, 0.55]) B.add('box', 'glow', x0 - 0.05, by + 1.35 + e, a * 0.24, 0.04, 0.11, 0.66, hdr('#ffc400', 4), 0, a * 0.7);
        } else if (s.kind === 'post') { B.add('cyl', 'steel@m', cx, y - h / 2, 0, 0.55, h, 0.55, '#c8ccd2'); B.add('cyl', 'rust@m', cx, y - h + 0.06, 0, 1.3, 0.12, 1.3, '#ffb060'); B.add('bulb', 'glow', cx, y + 0.08, 0, 0.26, 0.26, 0.26, hdr('#ff3020', 9)); }
      }
      for (const s of L.spikes) {
        const w = s.w * S, y = Y(s.y + s.h), x0 = X(s.x);
        B.add('box', 'rust', x0 + w / 2, y + 0.02, 0, w, 0.05, HW * 2 - 0.1, '#9a7a66');
        const nx = Math.round(w / 0.3), nz = 20;
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const hh = 0.36 + r() * 0.16; B.add('spike', ch.key === 'snow' ? 'ice@m' : 'steel@m', x0 + (i + 0.5) * w / nx + (r() - 0.5) * 0.06, y + hh / 2, -HW + 0.18 + (k + 0.5) * ((HW * 2 - 0.36) / nz), 0.14, hh, 0.14, '#ffffff', r() * 6, (r() - 0.5) * 0.2, (r() - 0.5) * 0.2); }
        for (const e of [0, w]) B.add('box', 'glow', x0 + e, y + 0.03, 0, 0.06, 0.05, HW * 2, hdr('#ff2a1a', 5));
        this.lamp(x0 + w / 2, y + 0.9, 0, '#ff3a20', 0.55);
      }
      for (const z of L.zones) {
        const w = z.w * S, y = Y(z.y + z.h), x0 = X(z.x);
        B.add('box', 'tread', x0 + w / 2, y + 0.012, 0, w, 0.04, HW * 2 - 0.05, '#8f9aa8');
        for (const e of [0, w]) for (const sd of [-1, 1]) { B.add('box', 'steel', x0 + e, y + 1.8, sd * (HW + 0.35), 0.3, 3.6, 0.3); for (let i = 0; i < 6; i++) B.add('ring', 'rust@m', x0 + e, y + 0.5 + i * 0.6, sd * (HW + 0.35), 0.5, 0.5, 0.9, '#ffffff', 0, Math.PI / 2); }
      }
      for (const p of L.pads) { const x0 = X(p.x), y = Y(p.y + p.h) + (p.afloat ? 0.06 : 0); B.add('box', 'dark', x0 + 0.9, y + 0.015, p.z * S, 1.8, 0.05, 1.7); for (let i = 0; i < 3; i++) for (const a of [-1, 1]) B.add('box', 'glow', x0 + 0.45 + i * 0.5, y + 0.05, p.z * S + a * 0.3, 0.13, 0.02, 0.8, hdr('#00e5ff', 6), a * 0.75); this.lamp(x0 + 0.9, y + 0.7, p.z * S, '#00d5ff', 0.5); }
      for (const p of L.pendulums) {
        const x = X(p.px), y = Y(p.py), g = this.pathY(x);
        for (const sd of [-1, 1]) { B.add('box', th.metal, x, (g + y + 0.6) / 2, sd * (WALK + 1.1), 0.5, y + 0.6 - g + 4, 0.5, '#d89a50'); for (let i = 0; i < 9; i++) B.add('box', th.metal, x, g + 0.4 + i * 0.85, sd * (WALK + 0.75), 0.14, 1.1, 0.14, '#d89a50', 0, (i % 2 ? 1 : -1) * 0.7); }
        B.add('box', th.metal, x, y + 0.35, 0, 0.5, 0.5, (WALK + 1.3) * 2, '#d89a50');
      }
      // finish gate + checkpoints (static parts)
      const F = L.finish, fx = X(F.x), fy = Y(F.y);
      for (const sd of [-1, 1]) { B.add('box', 'steel', fx, fy + 2.7, sd * (HW + 0.45), 0.6, 5.4, 0.6); B.add('box', 'glow', fx - 0.32, fy + 2.6, sd * (HW + 0.45), 0.04, 4.8, 0.12, hdr('#ffc83a', 6)); }
      B.add('box', 'steel', fx, fy + 5.1, 0, 0.6, 1.4, HW * 2 + 1.5);
      for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) B.add('box', 'flat', fx + j * 0.34, fy + 0.012, -HW + (i + 0.5) * HW / 10, 0.34, 0.02, HW / 10, (i + j) % 2 ? '#0c0c0e' : '#f2f2f2');
      this.lamp(fx - 1, fy + 3.4, 0, '#ffd060', 1.3);
      for (const c of L.checkpoints) { const x = X(c.x), y = Y(c.y); for (const sd of [-1, 1]) B.add('cyl', 'steel@m', x, y + 1.7, sd * (HW + 0.4), 0.2, 3.4, 0.2); B.add('cyl', 'steel@m', x, y + 3.4, 0, 0.16, HW * 2 + 0.8, 0.16, '#ffffff', 0, Math.PI / 2); }
      for (const s of L.signs) { const x = X(s.x), y = Y(s.y); for (const sd of [-1, 1]) B.add('cyl', 'steel@m', x, y + 2.4, sd * (HW + 0.45), 0.16, 4.8, 0.16); B.add('box', 'dark', x + 0.09, y + 4.05, 0, 0.12, 1.36, 6.5); }
    }

    // ---- facades on both sides ----
    buildings() {
      const { B, th, r, floorY } = this;
      const signKeys = STREET_SIGNS;
      for (const side of [-1, 1]) {
        let x = -34;
        while (x < this.len + 130) {
          const w = 9 + r() * 9;
          if (r() < th.gap) { this.plant(x + w / 2, side, w); x += w * 0.8; continue; }
          const py = this.pathY(x + w / 2), hgt = py + th.h[0] + r() * r() * (th.h[1] - th.h[0]);
          const z0 = th.street + r() * 1.3, D = 11, mat = this.pick(th.walls) + (th.snow ? '@s' : ''), tint = this.pick(th.tints), trim = th.trim + (th.snow ? '@s' : '');
          const cx = x + w / 2, zc = side * (z0 + D / 2), H = hgt - floorY, face = side * z0, ry = side > 0 ? Math.PI : 0;
          const out = (d) => face - side * d; // d metres out of the wall, toward the street
          const gx = w - 0.25;
          B.add('box', mat, cx, floorY + H / 2, zc, gx, H, D, tint);
          // roof line
          B.add('box', trim, cx, hgt + 0.1, zc, gx + 0.5, 0.45, D + 0.6, '#b5aea4'); B.add('box', trim, cx, hgt - 0.55, zc, gx + 0.24, 0.2, D + 0.3, '#a29b92');
          if (th.gable) for (let k = 0; k < 2; k++) B.add('box', 'snow', cx, hgt + 1.6, zc + (k ? 1 : -1) * D * 0.26, gx + 0.9, 0.3, D * 0.68, '#ffffff', 0, (k ? 1 : -1) * 0.5);
          const bays = Math.max(2, Math.round(gx / 2.7)), bw = gx / bays, fh = 3.25;
          const lo = Math.max(floorY + 1.2, py - 9), floors = Math.floor((hgt - 1 - lo) / fh);
          for (let i = 0; i <= bays; i++) if (i === 0 || i === bays || r() < 0.45) B.add('box', trim, x + 0.12 + i * bw + (i === 0 ? 0.2 : i === bays ? -0.2 : 0), (lo + hgt) / 2 - 0.4, out(0.06), 0.34, hgt - lo - 0.6, 0.26, '#a9a298');
          const wv = 1.25 + r() * 0.35, hv = 1.5 + r() * 0.4, litP = th.win * (0.6 + r() * 0.6);
          for (let f = 0; f < floors; f++) {
            const y = lo + (f + 0.55) * fh;
            if (f % (1 + Math.floor(r() * 2)) === 0) B.add('box', trim, cx, lo + f * fh + 0.05, out(0.05), gx + 0.1, 0.17, 0.28, '#a9a298');
            const vis = y > py - 5;
            for (let b = 0; b < bays; b++) {
              const wx = x + 0.12 + (b + 0.5) * bw;
              const on = r() < litP, c = on ? hdr(this.pick(th.warm), (0.55 + r() * r() * 3.2) * this.mood.win) : hdr('#2c4058', 0.05 + r() * 0.08);
              B.add('glass' + Math.floor(r() * 4), 'glass', wx, y, out(0.035), wv, hv, 1, c, ry);
              if (!vis) continue;
              B.add('frame', 'flat', wx, y, out(0.03), wv, hv, 1, th.snow || mat.startsWith('wood') ? '#3a2417' : '#2a2c30', ry);
              B.add('sill', trim, wx, y, out(0.02), wv, hv, 1, '#c2bbb0', ry);
              const q = r();
              if (q < 0.1) B.add('ac', 'rust', wx + 0.1, y - hv * 0.5 - 0.55, out(0.3), 1, 1, 1, '#cfd2d4', ry);
              else if (q < 0.2) B.add('balcony', th.metal, wx, y - hv * 0.5 - 0.2, out(0), 1.05, 1, 1, '#4b5058', ry);
              else if (q < 0.27 && th.columns !== true) { B.add('box', 'flat', wx, y + hv * 0.52, out(0.45), wv + 0.4, 0.06, 1, this.pick(['#b8322a', '#2a6a9a', '#c98a2a', '#3a7a4a']), 0, side * -0.55); }
            }
          }
          // drain pipes with brackets
          for (let k = 0; k < 2; k++) { const px = x + 0.5 + r() * (gx - 1); B.add('pipe', 'rust@m', px, (lo + hgt) / 2, out(0.16), 0.14, hgt - lo, 0.14, '#b9a89a'); for (let yy = lo + 1; yy < hgt; yy += 2.4) B.add('box', 'steel', px, yy, out(0.1), 0.24, 0.07, 0.22); }
          if (th.columns && r() < 0.6) for (let i = 0; i < 4; i++) { const px = x + (i + 0.5) * w / 4; B.add('cyl', 'sandstone@m', px, py - 1, out(0.7), 0.9, 12, 0.9, '#f0d8b0'); B.add('box', 'sandstone', px, py + 5.1, out(0.7), 1.25, 0.4, 1.25); }
          // roof clutter
          for (let i = 0; i < 4; i++) { const q = r(), px = x + 1 + r() * (w - 2), pz = side * (z0 + 1.2 + r() * 5); if (q < 0.4) B.add('box', 'rust', px, hgt + 0.8, pz, 1.3, 1.1, 1.1, '#c0c0c0'); else if (q < 0.7) B.add('pipe', 'steel@m', px, hgt + 2, pz, 0.07, 4, 0.07); else if (!th.gable) { B.add('cyl', 'wood@m', px, hgt + 2.4, pz, 2, 2.1, 2); B.add('cone', 'rust@m', px, hgt + 3.9, pz, 2.3, 1, 2.3); for (let a = 0; a < 4; a++) B.add('pipe', 'steel@m', px + Math.cos(a * 1.57 + 0.78) * 0.75, hgt + 0.8, pz + Math.sin(a * 1.57 + 0.78) * 0.75, 0.1, 1.4, 0.1); } }
          // neon signs: blades that stick out toward the player, and flat ones on the wall
          const nS = (r() < th.signs ? 1 : 0) + (r() < th.signs * 0.55 ? 1 : 0);
          for (let i = 0; i < nS; i++) {
            const c = this.pick(th.neon), k = Math.floor(r() * signKeys), sy = py + 2.6 + i * 2.6 + r() * 2.4, sx = x + 1 + r() * (w - 2);
            if (r() < 0.68) {
              const sw = 2.6, sh = 0.75 + r() * 0.15, zz = out(sw / 2 + 0.25);
              B.add('box', 'dark', sx + 0.08, sy, zz, 0.14, sh + 0.12, sw + 0.12); B.add('sign' + k, 'sign', sx - 0.005, sy, zz, sw, sh, 1, hdr(c, 3.4 * this.mood.glow), -Math.PI / 2);
              B.add('sign' + k, 'sign', sx + 0.16, sy, zz, sw, sh, 1, hdr(c, 3.4 * this.mood.glow), Math.PI / 2); B.add('pipe', 'steel@m', sx + 0.08, sy + sh / 2 + 0.2, out(1.3), 0.05, 2.6, 0.05, '#ffffff', 0, Math.PI / 2);
              this.lamp(sx - 0.7, sy, zz, c, 0.85);
            } else {
              const sw = Math.min(w - 1.4, 5.5); B.add('box', 'dark', cx, sy, out(0.2), sw + 0.2, sw / 4 + 0.2, 0.22); B.add('sign' + k, 'sign', cx, sy, out(0.33), sw, sw / 4, 1, hdr(c, 3 * this.mood.glow), ry);
              this.lamp(cx, sy, out(1.2), c, 1);
            }
          }
          // vertical neon tubes on some corners
          if (r() < th.signs * 0.4) { const c = this.pick(th.neon); B.add('box', 'glow', x + 0.3, py + 5.5, out(0.24), 0.07, 9, 0.07, hdr(c, 4.5 * this.mood.glow)); }
          x += w;
        }
        // second row, only silhouettes with lights
        for (let xx = -30; xx < this.len + 160; xx += 13 + r() * 8) {
          const h = this.pathY(xx) + th.h[1] * (0.7 + r() * 0.9), w = 9 + r() * 6;
          B.add('box', th.walls[0], xx, (h + floorY) / 2, side * (th.street + 21), w, h - floorY, 10, '#8a8a90');
          for (let i = 0; i < 26; i++) B.add('glass' + (i % 4), 'glass', xx + (r() - 0.5) * (w - 1.6), h - 2 - r() * 16, side * (th.street + 15.9), 1.2, 1.5, 1, hdr(this.pick(th.warm), r() < 0.5 ? 1.6 * this.mood.win : 0.03), side > 0 ? Math.PI : 0);
        }
      }
    }
    plant(x, side, w) {
      const { B, th, r, floorY } = this, z = side * (th.street + 1 + r() * 3), py = this.pathY(x);
      const kind = th.plants;
      if (kind === 'park') { // a green hill between the houses
        B.add('ball', 'grass@m', x, floorY, side * (th.street + 8), w * 1.15, (py + 1.2 - floorY) * 2, 15, _c.setRGB(1.6, 1.9, 1.3));
        for (let i = 0; i < 5; i++) { const dx = (r() - 0.5) * w * 0.7, a = r() * 7; this.leafTree(x + dx, py - 2.2, side * (th.street + 1.4 + a), 7 + r() * 4, 1.05); }
        return;
      }
      if (kind === 'palm') for (let i = 0; i < 2; i++) this.palm(x + (i - 0.5) * w * 0.5, floorY, z + (r() - 0.5) * 2, py - floorY + 2.6 + r() * 3);
      else if (kind === 'tree') this.tree(x, floorY, z, py - floorY + 5 + r() * 6);
      else if (kind === 'pine') for (let i = 0; i < 2; i++) this.pine(x + (i - 0.5) * w * 0.5, floorY, z + r() * 2, py - floorY + 3 + r() * 5);
      else if (kind === 'cactus') { B.add('obelisk', 'sandstone', x, floorY, z + side, 2.2, py - floorY + 7 + r() * 5, 2.2, '#ffe2b8'); B.add('box', 'glow', x - 1.02, py + 2, z + side, 0.03, 0.5, 0.5, hdr('#ffb040', 3), 0, 0.78); }
    }
    streetTrees() { for (let x = 9; x < this.len + 60; x += 8 + this.r() * 5) { const sd = this.r() < 0.5 ? -1 : 1, y = this.pathY(x); if (Math.abs(this.pathY(x + 2) - y) + Math.abs(this.pathY(x - 2) - y) < 0.1) { const z = sd * (WALK + 0.75); this.B.add('box', 'concrete', x, (y + 0.25 + this.floorY) / 2, z, 1.2, y + 0.25 - this.floorY, 1.2, '#c8c2b8'); this.leafTree(x, y, z, 6.4 + this.r() * 1.6, 0.85); } } }
    palm(x, y, z, h, straight) {
      const { B, r } = this;
      if (this.ch.key !== 'forest') return this.beachPalm(x, y, z, h, straight);
      B.add('palmTrunk', 'bark@m', x, y, z, h * 0.35 + 0.6, h, h * 0.35 + 0.6, '#d8b890', r() * 6); const ry = r() * 6; B.add('palmTop', 'leaf', x, y + h, z, 1.3, 1.3, 1.3, _c.setHSL(0.27 + r() * 0.05, 0.6, 0.13 + r() * 0.06), ry); }
    tree(x, y, z, h) {
      const { B, r } = this, k = 1.2 + r() * 1.3;
      B.add('trunk', 'bark@m', x, y + h / 2, z, k, h, k, '#ffffff', r() * 6);
      for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = r() * 3.4, s = 2.2 + r() * 1.7; B.add('crown', 'leaf', x + Math.cos(a) * d, y + h - 1 + r() * 3, z + Math.sin(a) * d, s, s, s, _c.setHSL(0.2 + r() * 0.12, 0.5, 0.07 + r() * 0.1), r() * 6); }
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); B.add('pipe', 'bark@m', x + Math.cos(a) * 1.2, y + h - 1.6, z + Math.sin(a) * 1.2, 0.35, 3.4, 0.35, '#ffffff', -a, 0, -0.85); }
    }
    pine(x, y, z, h) { if (this.ch.key === 'snow') return this.firTree(x, y, z, h, 0); const { B, r } = this, s = h / 5; B.add('trunk', 'bark@m', x, y + h * 0.3, z, 0.35 * s, h * 0.6, 0.35 * s); const ry = r() * 6; B.add('pine', 'leaf', x, y + h * 0.22, z, s * 1.1, s, s * 1.1, _c.setHSL(0.4, 0.35, 0.08 + r() * 0.04), ry); B.add('pineSnow', 'snow', x, y + h * 0.22 + 0.06, z, s * 1.13, s, s * 1.13, '#ffffff', ry); }

    // ---- props, string lights, cars ----
    life() {
      const { B, L, th, r, floorY } = this;
      for (const d of L.decos) {
        const x = X(d.x), y = Y(d.y), z = d.side * (HW + 0.55), s = d.s;
        if (this.campusProp(d.kind, x, y, z, { desk: 0.75, globe: 1.1, locker: 1.9 }[d.kind], 0.7)) continue;
        switch (d.kind) {
          case 'tank': case 'pot': B.add('cyl', d.kind === 'pot' ? 'plaster@m' : 'rust@m', x, y + 0.45 * s, z, 0.62 * s, 0.9 * s, 0.62 * s, d.kind === 'pot' ? '#c8703c' : '#d06a3a'); B.add('ring', 'steel@m', x, y + 0.75 * s, z, 0.62 * s, 0.62 * s, 0.6, '#ffffff', 0, Math.PI / 2); break;
          case 'ac': case 'vent': B.add('ac', 'rust', x, y + 0.45, z, s, s, s, '#cfd2d4', d.side > 0 ? Math.PI : 0); break;
          case 'antenna': case 'dish': B.add('pipe', 'steel@m', x, y + 1.6, z, 0.06, 3.2, 0.06); B.add('mushCap', 'paint', x, y + 2.4, z, 1.1, 0.5, 1.1, '#d8dce0', 0, 2.2, 0.4); B.add('bulb', 'glow', x, y + 3.25, z, 0.1, 0.1, 0.1, hdr('#ff2a1a', 12)); break;
          case 'palm': this.palm(x, y, z, 3.4 * s); break;
          case 'umbrella': B.add('pipe', 'steel@m', x, y + 1.3, z, 0.07, 2.6, 0.07); B.add('cone', 'flat', x, y + 2.6, z, 2.4, 0.6, 2.4, this.pick(['#ff5a4a', '#ffd23a', '#28b8d8'])); break;
          case 'chair': case 'log': B.add('box', 'wood', x, y + 0.4, z, 1.5, 0.09, 0.5); B.add('box', 'wood', x, y + 0.75, z + d.side * 0.24, 1.5, 0.4, 0.07); for (const a of [-0.6, 0.6]) B.add('box', 'rust', x + a, y + 0.2, z, 0.08, 0.4, 0.45); break;
          case 'ball': B.add('ball', 'flat', x, y + 0.25, z, 0.5, 0.5, 0.5, '#ff7a3a'); break;
          case 'cactus': B.add('cactus', 'leaf', x, y, z, 0.8 * s, 0.9 * s, 0.8 * s, '#2f5a2a', r() * 6); break;
          case 'rock': case 'stump': B.add('rock2', th.curb, x, y + 0.25, z, 1.1 * s, 0.9 * s, 0.9 * s, '#d0c8bc', r() * 6); break;
          case 'column': case 'obelisk': B.add('obelisk', 'sandstone', x, y, z, 0.6, 3.6 * s, 0.6, '#ffe2b8'); break;
          case 'tree': this.tree2(x, y, z, 2.6 * s); break;
          case 'bush': case 'flower': B.add('crown', 'leaf', x, y + 0.2, z, 0.7 * s, 0.7 * s, 0.7 * s, _c.setHSL(0.25, 0.5, 0.12)); if (d.kind === 'flower') for (let i = 0; i < 9; i++) B.add('bulb', 'flat', x + (r() - 0.5) * 0.9, y + 0.5 + r() * 0.3, z + (r() - 0.5) * 0.7, 0.12, 0.12, 0.12, this.pick(['#ff5a8a', '#ffd23a', '#c86aff'])); break;
          case 'mushroom': for (let i = 0; i < 3; i++) { const k = (0.5 + r() * 0.7) * s, px = x + (i - 1) * 0.45, c = this.pick(['#4affd0', '#8dff5a', '#ff8a4a']); B.add('cyl', 'plaster@m', px, y + 0.3 * k, z, 0.16 * k, 0.6 * k, 0.16 * k); B.add('mushCap', 'glow', px, y + 0.55 * k, z, 0.75 * k, 0.75 * k, 0.75 * k, hdr(c, 1.3)); } this.lamp(x, y + 0.9, z, '#4affc0', 0.4); break;
          case 'pine': this.pine(x, y, z, 3.6 * s); break;
          case 'snowman': [[0.35, 0.75], [0.95, 0.55], [1.38, 0.38]].forEach(([yy, k]) => B.add('ball', 'snow@m', x, y + yy, z, k, k, k)); B.add('cone', 'flat', x - 0.25, y + 1.38, z, 0.07, 0.25, 0.07, '#ff7a1a', 0, 0, Math.PI / 2); B.add('cyl', 'dark', x, y + 1.65, z, 0.34, 0.24, 0.34); break;
          case 'torch': break;
          default: if (th.nature) break; { const c = this.pick(th.neon), k = Math.floor(r() * STREET_SIGNS); B.add('box', 'dark', x + 0.05, y + 0.75, z, 0.1, 0.6, 0.95, '#ffffff'); B.add('sign' + k, 'sign', x - 0.01, y + 0.78, z, 0.9, 0.4, 1, hdr(c, 2.6), -Math.PI / 2); }
        }
      }
      // cables and string lights across the street, each bulb is an instance
      if (th.nature) return;
      for (let x = 6; x < this.len + 60; x += 5 + r() * 7) {
        const y = this.pathY(x) + 6.2 + r() * 3.5, zz = th.street + 0.4, bulbs = r() < th.strings, sag = 0.7 + r() * 0.9, dx = (r() - 0.5) * 5, n = bulbs ? 24 : 12;
        const at = (k) => [x + dx * k, y - sag * (1 - Math.pow(2 * k - 1, 2)), -zz + 2 * zz * k];
        const col = this.pick(th.neon);
        for (let i = 0; i < n; i++) {
          const a = at(i / n), b = at((i + 1) / n), ddy = b[1] - a[1], ddz = b[2] - a[2], ddx = b[0] - a[0], len = Math.hypot(ddx, ddy, ddz);
          _q.setFromUnitVectors(_p.set(0, 1, 0), new T.Vector3(ddx, ddy, ddz).divideScalar(len)); _e.setFromQuaternion(_q, 'YXZ');
          B.add('pipe', 'dark', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 0.028, len, 0.028, '#ffffff', _e.y, _e.x, _e.z);
          if (bulbs) B.add('bulb', 'glow', a[0], a[1] - 0.1, a[2], 0.11, 0.14, 0.11, i % 3 ? hdr(th.lamp, 7 * this.mood.glow * 0.5) : hdr(col, 6 * this.mood.glow * 0.5));
        }
      }
      if (th.cars) {
        const cols = ['#8a1c1c', '#1c2f5a', '#c8c8cc', '#15161a', '#b8862a', '#2a4a3a'];
        for (const sd of [-1, 1]) for (let x = -20; x < this.len + 60; x += 6 + r() * 9) this.car(x, sd * (WALK + 1.6), cols[Math.floor(r() * cols.length)]);
      } else for (let i = 0; i < this.len / 5; i++) { const x = r() * this.len, z = (r() < 0.5 ? -1 : 1) * (WALK + 0.8 + r() * 2), k = 0.6 + r() * 1.8; if (th.floor === 'water') { B.add('cyl', 'wood@m', x, floorY + 1.2, z, 0.35, 5, 0.35); } else B.add('rock2', th.curb, x, floorY + k * 0.3, z, k * 1.3, k, k, '#cfc8bd', r() * 6); }
      if (th.floor === 'water') for (const s of L.solids) if (s.kind === 'ground') for (let x = X(s.x) + 0.6; x < X(s.x + s.w); x += 2.6) for (const sd of [-1, 1]) B.add('cyl', 'wood@m', x, (Y(s.y) + floorY) / 2 - 0.4, sd * (WALK - 0.05), 0.36, Y(s.y) - floorY, 0.36, '#a88868');
    }
    tree2(x, y, z, h) { const { B, r } = this; B.add('trunk', 'bark@m', x, y + h / 2, z, 0.3, h, 0.3); for (let i = 0; i < 4; i++) B.add('crown', 'leaf', x + (r() - 0.5) * 0.9, y + h + (r() - 0.3) * 0.8, z + (r() - 0.5) * 0.7, 0.95, 0.9, 0.95, _c.setHSL(0.22 + r() * 0.1, 0.5, 0.09 + r() * 0.09), r() * 6); }
    car(x, z, c) { const { B, floorY: y } = this, ry = z > 0 ? 0 : Math.PI; B.add('carBody', 'paint', x, y, z, 1, 1, 1, c, ry); B.add('carGlass', 'dark', x, y, z, 1, 1, 1, '#ffffff', ry); B.add('carWheels', 'dark', x, y, z, 1, 1, 1, '#ffffff', ry); B.add('carHead', 'glow', x, y, z, 1, 1, 1, hdr('#fff0cc', 6 * this.mood.lamp), ry); B.add('carTail', 'glow', x, y, z, 1, 1, 1, hdr('#ff1a10', 6 * this.mood.lamp), ry); }

    // ---- things that move ----
    mesh(geo, mat, p, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { const o = new T.Mesh(typeof geo === 'string' ? GEO[geo] : geo, typeof mat === 'string' ? M(mat) : mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); (p || this.dyn).add(o); const lit = typeof mat === 'string' && !mat.startsWith('glow'); o.castShadow = o.receiveShadow = lit; return o; }
    glow(c, k) { const m = new T.MeshBasicMaterial({ color: hdr(c, k) }); this.own.push(m); return m; }
    dynamic() {
      const { L, th, ch } = this;
      this.movers = L.movers.map((m) => {
        if (m.look === 'floe') return this.floe(m);
        const g = new T.Group(), w = m.w * S, d = (m.z1 - m.z0) * S; this.dyn.add(g);
        this.mesh('box', 'tread@l', g, 0, -0.07, 0, w, 0.14, d); this.mesh('box', 'rust@l', g, 0, -0.32, 0, w - 0.25, 0.38, d - 0.25);
        const e = this.glow('#28e0ff', 5); for (const s of [-1, 1]) { this.mesh('box', e, g, 0, -0.1, s * d / 2, w, 0.06, 0.05); this.mesh('box', e, g, s * w / 2, -0.1, 0, 0.05, 0.06, d); }
        const j = this.glow('#ff9a3a', 6); for (const a of [-1, 1]) for (const b of [-1, 1]) this.mesh('cone', j, g, a * (w / 2 - 0.4), -0.75, b * (d / 2 - 0.4), 0.28, 0.5, 0.28).rotation.x = Math.PI;
        return g;
      });
      this.fallers = L.fallers.map((f) => {
        const g = new T.Group(), w = f.w * S, d = (f.z1 - f.z0) * S; this.dyn.add(g); g.position.z = ((f.z0 + f.z1) / 2) * S;
        this.mesh('stone', 'cobble@l', g, 0, -0.3, 0, w, 0.6, d); this.mesh('rock2', 'concrete@l', g, 0, -0.7, 0, w * 0.75, 0.9, d * 0.75);
        const m = this.glow('#ff6a1f', 2.2); for (const s of [-1, 1]) this.mesh('box', m, g, 0, -0.12, s * d / 2, w * 0.96, 0.05, 0.04), this.mesh('box', m, g, s * w / 2, -0.12, 0, 0.04, 0.05, d * 0.96);
        g.userData.m = m; return g;
      });
      this.spinners = L.spinners.map((s) => {
        const g = new T.Group(), l = s.len * S; g.position.set(X(s.cx), Y(s.cy), 0); this.dyn.add(g);
        const n = 12; for (let i = 0; i < n; i++) { const o = this.mesh('cyl', 'paint', g, -l + (i + 0.5) * (2 * l / n), 0, 0, s.thick * S, 2 * l / n, s.thick * S); o.rotation.z = Math.PI / 2; o.material = i % 2 ? this.stripe('#f2f2f2') : this.stripe(ch.pal.hazard); }
        const e = this.glow('#ff2a1a', 8); for (const a of [-1, 1]) this.mesh('ball', e, g, a * l, 0, 0, s.thick * S * 1.25, s.thick * S * 1.25, s.thick * S * 1.25);
        this.mesh('cyl', 'steel@m', g, 0, 0, 0, 0.7, s.thick * S * 1.6, 0.7); return g;
      });
      this.pendulums = L.pendulums.map((p) => {
        const g = new T.Group(); g.position.set(X(p.px), Y(p.py), 0); this.dyn.add(g);
        const l = p.len * S, rr = p.r * S; const n = Math.floor((l - rr) / 0.2);
        for (let i = 0; i < n; i++) this.mesh('ring', 'steel@m', g, 0, -0.1 - i * 0.2, 0, 0.17, 0.25, 0.4).rotation.y = i % 2 ? Math.PI / 2 : 0;
        this.mesh('ball', 'rust@m', g, 0, -l, 0, rr * 2, rr * 2, rr * 2);
        for (let i = 0; i < 14; i++) { const y = 1 - (i + 0.5) / 7, q = Math.sqrt(1 - y * y), a = i * 2.4, v = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); const o = this.mesh('spike', 'steel@m', g, v.x * rr * 1.1, -l + v.y * rr * 1.1, v.z * rr * 1.1, 0.24, 0.32, 0.24); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); }
        this.mesh('ring', this.glow('#ff3a1a', 5), g, 0, -l, 0, rr * 2.04, rr * 2.04, 0.5).rotation.x = Math.PI / 2;
        return g;
      });
      // electricity / fire / gas curtains
      this.zones = L.zones.map((z) => {
        const m = new T.ShaderMaterial({
          transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 0 }, c: { value: hdr(ch.pal.zone, 1) }, s: { value: Math.random() * 9 } },
          vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: `varying vec2 u; uniform float t,on,s; uniform vec3 c; float h(float n){return fract(sin(n)*43758.5);} float n(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
            void main(){ float a=0.; for(int i=0;i<5;i++){ float k=float(i); float st=floor(t*18.+k*.37); float y=.1+k*.19+(n(u.x*9.+st*7.3+k*31.+s)-.5)*.2+(n(u.x*37.+st*3.1+k*17.)-.5)*.06; a+=.0035/(abs(u.y-y)+.0025); }
              float hz=exp(-u.y*3.)*.35+.05; vec3 col=c*(a*on*1.5+hz*(on*.9)); gl_FragColor=vec4(min(col,vec3(14.)),1.); }`,
        });
        this.own.push(m);
        const g = new T.Group(); this.dyn.add(g);
        const w = z.w * S, h = z.h * S;
        for (let i = 0; i < 4; i++) { const o = this.mesh('plane', m, g, X(z.x) + 0.15 + (w - 0.3) * i / 3, Y(z.y + z.h) + h / 2, 0, HW * 2 + 0.5, h, 1); o.rotation.y = -Math.PI / 2; }
        const e = this.glow('#ffffff', 1); for (const a of [0, w]) this.mesh('box', e, g, X(z.x) + a, Y(z.y + z.h) + 0.04, 0, 0.09, 0.05, HW * 2);
        const l = { x: X(z.x) + w / 2, y: Y(z.y + z.h) + 1.4, z: 0, c: new T.Color(ch.pal.zone), p: 0 }; this.lamps.push(l);
        return { z, m, e, l };
      });
      this.cps = L.checkpoints.map((c) => { const m = this.glow('#ff4040', 3.5); const g = new T.Group(); g.position.set(X(c.x), Y(c.y), 0); this.dyn.add(g); for (const s of [-1, 1]) this.mesh('box', m, g, -0.12, 1.7, s * (HW + 0.4), 0.04, 3, 0.07); this.mesh('box', m, g, -0.1, 3.28, 0, 0.04, 0.07, HW * 2); const l = { x: X(c.x) - 0.5, y: Y(c.y) + 2.6, z: 0, c: new T.Color('#ff4040'), p: 0.7 }; this.lamps.push(l); return { c, m, l }; });
      for (const s of L.signs) this.textBoard(s.text, X(s.x) + 0.02, Y(s.y) + 4.05, 6.3, 1.2, s.ride ? '#22e0ff' : '#ffd75a', 1.7);
      this.nameBanner('ياسين وسام', X(L.finish.x) - 8.6, Y(L.finish.y));
      this.textBoard('🏁 النهاية 🏁', X(L.finish.x) - 0.33, Y(L.finish.y) + 5.1, 6.2, 1.18, '#ffd23a', 2.6);
      // torches
      if (this.flames) { this.flameMesh = new T.InstancedMesh(GEO.flame, this.glow('#ff8a2a', 7), this.flames.length); this.flameMesh.frustumCulled = false; this.dyn.add(this.flameMesh); this.own.push(this.flameMesh); }
      // coins
      const gold = new T.MeshStandardMaterial({ color: '#ffb92e', metalness: 1, roughness: 0.2, emissive: '#ff9a10', emissiveIntensity: 0.55 }); this.own.push(gold);
      this.coins = new T.InstancedMesh(GEO.coin, gold, Math.max(1, L.coins.length)); this.coins.castShadow = true; this.coins.frustumCulled = false; this.dyn.add(this.coins); this.own.push(this.coins);
      // gifts: boxes and ribbons, two draw calls
      this.gifts = null;
      if (L.gifts.length) {
        const mk = (geo, col, glow, rough) => { const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: rough, metalness: 0.1, emissive: col, emissiveIntensity: glow }), o = new T.InstancedMesh(geo, m, L.gifts.length); o.castShadow = true; o.frustumCulled = false; this.dyn.add(o); this.own.push(m, o); return o; };
        this.gifts = [mk(GEO.giftBox, '#6a3a00', 0.35, 0.4), mk(GEO.giftBow, '#8a1020', 0.5, 0.3)];
        L.gifts.forEach((g, i) => { this.gifts[0].setColorAt(i, _gc.set(g.gold ? '#ffb300' : '#1e9be8')); this.gifts[1].setColorAt(i, _gc.set(g.gold ? '#e5162b' : '#ffffff')); });
      }
    }
    stripe(c) { this._st = this._st || {}; if (!this._st[c]) { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2, emissive: c, emissiveIntensity: 0.25 }); this.own.push(m); this._st[c] = m; } return this._st[c]; }
    /** A cloth banner on two poles across the path, shortly before the finish. High enough to leave the finish sign in view. */
    nameBanner(text, x, y) {
      const t = canvasTex(1024, 224, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 224); g.addColorStop(0, '#d5202c'); g.addColorStop(1, '#8f0f1c'); c.fillStyle = g; c.fillRect(0, 0, 1024, 224);
        c.fillStyle = '#ffd23a'; c.fillRect(0, 10, 1024, 9); c.fillRect(0, 205, 1024, 9);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.font = '900 142px Cairo, Tahoma, sans-serif'; c.lineJoin = 'round'; c.lineWidth = 14; c.strokeStyle = '#4a0710'; c.strokeText(text, 512, 112); c.fillStyle = '#fff6d8'; c.fillText(text, 512, 112);
        c.font = '76px sans-serif'; c.fillText('⭐', 105, 116); c.fillText('⭐', 919, 116);
      }, true);
      const m = new T.MeshBasicMaterial({ map: t }); m.color.setScalar(1.15); this.own.push(t, m);
      const o = this.mesh('plane', m, null, x, y + 5.85, 0, HW * 2 - 0.2, 1.75, 1); o.rotation.y = -Math.PI / 2; // read by the runner
      const b = this.mesh('plane', m, null, x + 0.03, y + 5.85, 0, HW * 2 - 0.2, 1.75, 1); b.rotation.y = Math.PI / 2; // and from the front camera
      const pole = this.stripe('#f0f0f2'), gold = this.stripe('#ffc82e');
      for (const s of [-1, 1]) { this.mesh('box', pole, null, x + 0.015, y + 3.3, s * (HW + 0.02), 0.13, 7, 0.13); this.mesh('box', gold, null, x + 0.015, y + 6.88, s * (HW + 0.02), 0.24, 0.24, 0.24); }
    }
    textBoard(text, x, y, w, h, color, k) {
      const t = canvasTex(1024, 192, (c) => {
        c.fillStyle = '#08090d'; c.fillRect(0, 0, 1024, 192); c.strokeStyle = color; c.lineWidth = 7; c.beginPath(); c.roundRect(10, 10, 1004, 172, 26); c.stroke();
        c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; let f = 84; do { c.font = `900 ${f}px Cairo, Tahoma, sans-serif`; f -= 4; } while (c.measureText(text).width > 950 && f > 30); c.fillText(text, 512, 102);
      }, true);
      const m = new T.MeshBasicMaterial({ map: t }); m.color.setScalar(k); this.own.push(t, m);
      const o = this.mesh('plane', m, null, x, y, 0, w, h, 1); o.rotation.y = -Math.PI / 2;
    }
    floor() {
      const { th, floorY } = this; let m;
      if (th.floor === 'water') { PK.Ocean.create(this, R3); PK.Ocean.gulls(this); return; }
      if (ch_is(this, 'snow')) PK.Winter.mountains(this, R3);
      if (ch_is(this, 'forest')) { PK.Forest.butterflies(this); PK.Ocean.gulls(this, '#3a3a40', 5); }
      m = M(th.floor + '@w');
      const g = new T.PlaneGeometry(this.len + 700, 420); this.own.push(g);
      const o = new T.Mesh(g, m); o.rotation.x = -Math.PI / 2; o.position.set(this.len / 2, floorY, 0); o.receiveShadow = true; this.group.add(o);
    }
    // ---- particles in the air: one draw call that wraps around the camera ----
    weather() {
      const kind = this.mood.weather; if (!kind) return;
      const W = { flurry: [420, 22, 0.042, '#ffffff', 0.5, 0.75], pollen: [170, 20, 0.026, '#fff0b0', 0.22, 0.06], dust: [500, 22, 0.035, '#ffe0b0', 0.5, 0.2], snow: [2600, 26, 0.05, '#ffffff', 0.8, 1.6], blizzard: [5000, 24, 0.055, '#ffffff', 5, 3], rain: [2600, 22, 0.018, '#a8c4dc', 1, 17], fireflies: [260, 22, 0.075, '#c8ff5a', 0.4, 0], sandstorm: [3600, 24, 0.045, '#e8b070', 9, 0.8] }[kind];
      const [n, box, size, col, wind, fall] = W, rain = kind === 'rain';
      const g = new T.InstancedBufferGeometry(); g.index = GEO.plane.index; g.attributes.position = GEO.plane.attributes.position; g.attributes.uv = GEO.plane.attributes.uv; g.instanceCount = n;
      const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('a', new T.InstancedBufferAttribute(a, 4));
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: kind === 'flurry' || kind === 'snow' || kind === 'blizzard' ? T.NormalBlending : T.AdditiveBlending,
        uniforms: { t: { value: 0 }, cam: { value: new T.Vector3() }, c: { value: hdr(col, kind === 'fireflies' ? 7 : kind === 'dust' ? 1.1 : rain ? 0.35 : 0.8) } },
        vertexShader: `attribute vec4 a; uniform float t; uniform vec3 cam; varying vec2 u; varying float al; void main(){ u=uv; float B=${box.toFixed(1)};
          vec3 p=a.xyz*B+vec3(-t*${wind.toFixed(2)}*(.6+a.w)+sin(t*(.5+a.w)+a.x*40.)*.5, -t*${fall.toFixed(2)}*(.7+.6*a.w)${kind === 'fireflies' ? '+sin(t*.8+a.w*30.)*.8' : ''}, cos(t*(.4+a.w)+a.y*40.)*.5);
          p=mod(p-cam,B)-B*.5+cam; vec4 v=viewMatrix*vec4(p,1.); al=smoothstep(B*.5,B*.3,length(p-cam))*smoothstep(.4,1.6,-v.z)${kind === 'fireflies' ? '*pow(.5+.5*sin(t*2.+a.w*60.),3.)' : ''};
          v.xy+=position.xy*vec2(${size.toFixed(3)},${(size * (rain ? 34 : 1)).toFixed(3)})*(.6+.8*a.w); gl_Position=projectionMatrix*v; }`,
        fragmentShader: `uniform vec3 c; varying vec2 u; varying float al; void main(){ float d=${rain ? 'smoothstep(.5,.0,abs(u.x-.5))*smoothstep(.5,.2,abs(u.y-.5))' : 'smoothstep(.5,.08,length(u-.5))'}; gl_FragColor=vec4(c,d*al); }`,
      });
      this.air = new T.Mesh(g, m); this.air.frustumCulled = false; this.air.renderOrder = 5; this.group.add(this.air); this.own.push(g, m);
    }

    update(dt, time, t, cam) {
      const L = this.L;
      // skip chunks that are too far to matter (fog hides the change)
      const lod = PK.Stage.Q.lod;
      for (const im of this.parts) { const b = im.boundingSphere; const d = Math.abs(b.center.x - cam.x) - CHUNK * 0.5; im.visible = d < im.userData.far * lod; if (im.userData.lod) im.castShadow = im.userData.cast && d < (this.range ? 8 : 14); if (im.userData.lod) im.geometry = im.userData.lod[d < (this.range ? 12 : 22) * lod ? 0 : 1]; }
      L.movers.forEach((m, i) => this.movers[i].position.set(X(m.x + m.w / 2), Y(m.y), ((m.z0 + m.z1) / 2) * S));
      L.fallers.forEach((f, i) => { const g = this.fallers[i], sh = f.state === 'shake'; g.visible = f.state !== 'gone'; g.position.x = X(f.x + f.w / 2) + (sh ? (Math.random() - 0.5) * 0.07 : 0); g.position.y = Y(f.y); g.rotation.x = f.state === 'fall' ? g.rotation.x + dt * 0.6 : 0; g.userData.m.color.set('#ff6a1f').multiplyScalar(sh ? 5 + Math.sin(t * 40) * 3 : 2.2); });
      L.spinners.forEach((s, i) => (this.spinners[i].rotation.y = -s.ang));
      L.pendulums.forEach((p, i) => (this.pendulums[i].rotation.x = -PK.Env.pendulumPos(p, time).a));
      for (const q of this.zones) { const st = PK.Env.zoneState(q.z, time); q.m.uniforms.t.value = t; q.m.uniforms.on.value = st.on ? 1 : 0; q.l.p = st.on ? 1.3 : 0; q.e.color.copy(q.l.c).multiplyScalar(st.on ? 6 : 0.6); if (st.warn) q.e.color.set('#ff3020').multiplyScalar(Math.sin(t * 30) > 0 ? 6 : 1); }
      for (const q of this.cps) if (q.c.on && !q.done) { q.done = true; q.m.color.set('#36ff8a').multiplyScalar(4); q.l.c.set('#36ff8a'); }
      let i = 0; const cx = cam.x;
      for (const c of L.coins) { if (c.taken) continue; const x = X(c.x); if (Math.abs(x - cx) > 90) continue; const q = PK.Stage.cam.position, k = (c.big ? 1.75 : 1.1) * U.clamp((Math.hypot(x - q.x, Y(c.y) - q.y, (c.z || 0) * S - q.z) - 0.9) / 1.6, 0, 1); if (k < 0.02) continue; // shrink away in front of the lens
        _e.set(0, t * 3 + c.ox * 0.02, 0); _m.compose(_p.set(x, Y(c.y) + Math.sin(t * 3 + c.ox * 0.03) * 0.06, c.z * S), _q.setFromEuler(_e), _s.set(k, k, k)); this.coins.setMatrixAt(i++, _m); }
      this.coins.count = i; this.coins.instanceMatrix.needsUpdate = true;
      if (this.gifts) {
        L.gifts.forEach((g, k) => {
          const s = g.taken || Math.abs(X(g.x) - cx) > 90 ? 0 : g.gold ? 1.25 : 1;
          _e.set(0, t * 1.1 + k, 0); _m.compose(_p.set(X(g.x), Y(g.y) + 0.12 + Math.sin(t * 2.4 + k) * 0.09, g.z * S), _q.setFromEuler(_e), _s.set(s, s, s)); this.gifts[0].setMatrixAt(k, _m); this.gifts[1].setMatrixAt(k, _m);
        });
        for (const o of this.gifts) o.instanceMatrix.needsUpdate = true;
      }
      if (this.flameMesh) { this.flames.forEach((f, k) => { const a = 0.36 + Math.sin(t * 13 + k * 2.1) * 0.05 + Math.sin(t * 23 + k) * 0.04; _m.makeScale(a, a * (1.3 + Math.sin(t * 17 + k * 5) * 0.2), a).setPosition(f[0], f[1], f[2]); this.flameMesh.setMatrixAt(k, _m); }); this.flameMesh.instanceMatrix.needsUpdate = true; }
      if (this.air) { this.air.material.uniforms.t.value = t; this.air.material.uniforms.cam.value.copy(cam); }
      PK.Wind.update(dt);
      if (this.sea) PK.Ocean.update(dt, cam);
      this.specialsUpdate(dt, time, t, cam);
      if (this.birds) PK.Ocean.fly(this.birds, PK.Wind.t, cam, this.sea ? this.seaY : null, this);
      if (this.range) PK.Winter.update(this, cam);
      if (this.flutter) PK.Forest.update(this, PK.Wind.t, cam);
    }
    dispose() { for (const o of this.own) o.dispose(); this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); this.group.removeFromParent(); }
  }
  const _gc = new T.Color();
  const ch_is = (w, k) => w.ch.key === k;
  PK.World = World;
  PK.WorldUnits = { S, X, Y, HW, WALK };
})();
