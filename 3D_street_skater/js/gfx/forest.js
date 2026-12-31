/* =========================================================
   Forest — branching trees with leaf clusters, bushes, ferns,
   grass, fallen leaves, butterflies and birds of the forest
   chapter. Wood and leaves of a tree share one instance matrix
   and one bend (js/gfx/wind.js), and every tree shape has a
   light version for the distance.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, H = 8; // height of a tree before scaling
  const { WALK } = PK.WorldUnits || {}, V = (x, y, z) => new T.Vector3(x, y, z);

  // ---- textures: a twig full of leaves, and a tuft of grass ----
  function leafTextures() {
    const { canvasTex } = PK.GeoKit, N = 256;
    const paint = (c, mask) => {
      c.fillStyle = mask ? '#000' : '#7d8a5c'; c.fillRect(0, 0, N, N);
      c.strokeStyle = mask ? '#fff' : '#5a4630'; c.lineWidth = 4; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55; c.beginPath(); c.moveTo(N / 2, N - 14); c.quadraticCurveTo(N / 2 + Math.cos(a) * 30, N / 2 + 40, N / 2 + Math.cos(a) * 92, N / 2 + 6 + Math.sin(a) * 92); c.stroke(); }
      for (let i = 0; i < 118; i++) {
        const q = (k) => U.hash(i * 5.17 + k * 31.7), a = i * 2.39996, d = 104 * Math.sqrt((i + 0.5) / 118), x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d * 0.96;
        const dir = Math.atan2(y - N * 0.8, x - N / 2) + (q(1) - 0.5) * 1.7, l = 21 + 13 * q(2), w = l * (0.36 + 0.14 * q(3));
        c.save(); c.translate(x, y); c.rotate(dir);
        const v = 158 + 78 * q(4); c.fillStyle = mask ? '#fff' : `rgb(${v * (0.94 + 0.14 * q(5))},${v},${v * 0.78})`;
        c.beginPath(); c.moveTo(-l * 0.5, 0); c.quadraticCurveTo(-l * 0.05, -w, l * 0.55, 0); c.quadraticCurveTo(-l * 0.05, w, -l * 0.5, 0); c.fill();
        if (!mask) { c.strokeStyle = `rgba(255,255,220,.35)`; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-l * 0.45, 0); c.lineTo(l * 0.45, 0); c.stroke(); }
        c.restore();
      }
    };
    return { map: canvasTex(N, N, (c) => paint(c, false), true), alphaMap: canvasTex(N, N, (c) => paint(c, true)) };
  }
  function grassTextures() {
    const { canvasTex } = PK.GeoKit, w = 256, h = 128;
    const paint = (c, mask) => {
      c.fillStyle = mask ? '#000' : '#8a9458'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const q = (k) => U.hash(i * 3.31 + k * 17.9), x = 20 + (w - 40) * q(1), top = h * (0.04 + 0.55 * q(2) * q(2)), lean = (q(3) - 0.5) * 70, b = 2.6 + 2.6 * q(4), v = 120 + 125 * q(5);
        if (mask) c.fillStyle = '#fff'; else { const g = c.createLinearGradient(0, h, 0, top); g.addColorStop(0, `rgb(${v * 0.55},${v * 0.6},${v * 0.4})`); g.addColorStop(1, `rgb(${v},${v},${v * 0.66})`); c.fillStyle = g; }
        c.beginPath(); c.moveTo(x - b, h); c.quadraticCurveTo(x - b * 0.6, h * 0.55, x + lean, top); c.quadraticCurveTo(x + b * 1.3, h * 0.6, x + b, h); c.fill();
      }
    };
    return { map: canvasTex(w, h, (c) => paint(c, false), true), alphaMap: canvasTex(w, h, (c) => paint(c, true)) };
  }

  /** Leaves: lit as one round crown (not as flat cards), with sunlight shining through. */
  function leafMaterial(tex, kind, glow) {
    const m = new T.MeshStandardMaterial(Object.assign({ alphaTest: 0.42, side: T.DoubleSide, roughness: 0.78, vertexColors: true, envMapIntensity: 0.45 }, tex));
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vec3(${glow});`);
    };
    m.customProgramCacheKey = () => 'forest-leaf' + glow;
    return PK.Wind.material(m, kind);
  }

  // ---- shapes ----
  function cat(list) {
    const g = new T.BufferGeometry(); list = list.map((o) => (o.index ? o.toNonIndexed() : o));
    for (const k of ['position', 'normal', 'uv', 'color', 'aW']) { const n = list[0].attributes[k].itemSize, a = new Float32Array(list.reduce((q, o) => q + o.attributes[k].array.length, 0)); let i = 0; for (const o of list) { a.set(o.attributes[k].array, i); i += o.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, n)); }
    return g;
  }
  /** Bent wooden tube through points; radius(k, angle), sway(k) -> [phase, weight]. */
  function limb(pts, radial, radius, sway) {
    const n = pts.length - 1, pos = [], uv = [], cl = [], aW = [], idx = []; let run = 0;
    const X = V(), Z = V(), D = V();
    for (let i = 0; i <= n; i++) {
      D.copy(pts[Math.min(n, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); X.set(1, 0, 0).addScaledVector(D, -D.x).normalize(); if (Math.abs(D.x) > 0.95) X.set(0, 0, 1); Z.crossVectors(D, X).normalize(); X.crossVectors(Z, D);
      if (i) run += pts[i].distanceTo(pts[i - 1]);
      const w = sway(i / n);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * Math.PI * 2, r = radius(i / n, a), p = pts[i], c = Math.cos(a) * r, s = Math.sin(a) * r;
        pos.push(p.x + X.x * c + Z.x * s, p.y + X.y * c + Z.y * s, p.z + X.z * c + Z.z * s); uv.push(j / radial, run); aW.push(w[0], w[1], 0, 0);
        const sh = 0.72 + 0.28 * Math.min(1, p.y / 1.2); cl.push(sh, sh, sh); // darker where it meets the ground
        if (i < n && j < radial) { const q = i * (radial + 1) + j, t = q + radial + 1; idx.push(q, t, q + 1, q + 1, t, t + 1); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(aW, 4)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  /** Leaf cards spread over round clumps. clumps: {p, r, ph, w}; C, R: middle and size of the whole crown. */
  function leaves(clumps, count, size, C, R, seed) {
    const pos = [], nor = [], uv = [], cl = [], aW = []; let id = 0;
    const o = V(), n = V(), a = V(), b = V(), p = V(), v = V();
    for (const c of clumps) {
      const m = Math.max(3, Math.round(count * c.r * c.r));
      for (let i = 0; i < m; i++, id++) {
        const q = (k) => U.hash(id * 7.13 + k * 19.7 + seed), y = 1 - ((i + 0.5) / m) * 1.75, rr = Math.sqrt(Math.max(0, 1 - y * y)), t = i * 2.39996 + seed;
        o.set(Math.cos(t) * rr, y, Math.sin(t) * rr); p.copy(c.p).addScaledVector(o, c.r * (0.45 + 0.5 * q(1)));
        n.set(q(2) - 0.5, q(3) - 0.2, q(4) - 0.5).multiplyScalar(1.3).add(o).normalize();
        a.set(q(5) - 0.5, 0, q(6) - 0.5).addScaledVector(n, -a.dot(n)); a.set(q(5) - 0.5, 0.25, q(6) - 0.5).cross(n).normalize(); b.crossVectors(n, a);
        const s = size * (0.75 + 0.5 * q(7)) * 0.5, lp = q(8) * 6.283;
        const d = p.distanceTo(C) / R, ao = (0.36 + 0.64 * U.clamp((d - 0.25) / 0.65, 0, 1)) * (0.72 + 0.28 * U.clamp((p.y - C.y) / R + 0.5, 0, 1)), tr = 0.88 + 0.32 * q(9), tb = 0.8 + 0.35 * q(10);
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          v.copy(p).addScaledVector(a, x * s).addScaledVector(b, z * s); pos.push(v.x, v.y, v.z); uv.push(x / 2 + 0.5, z / 2 + 0.5);
          v.sub(C).multiplyScalar(1 / R).addScaledVector(o, 0.55); v.y += 0.3; v.normalize(); nor.push(v.x, v.y, v.z);
          cl.push(ao * tr, ao, ao * tb); aW.push(c.ph, c.w, lp, z > 0 ? 1 : 0.15);
        }
      }
    }
    const g = new T.BufferGeometry(); for (const [k, d, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cl, 3], ['aW', aW, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(d, s));
    return g;
  }
  function tree(G, id, o) {
    const q = (i, k) => U.hash(i * 9.7 + k * 23.3 + o.seed), at = (k) => V(o.lean * k * k + 0.13 * Math.sin(k * 5 + o.seed) * k, k * H * o.top, 0.16 * Math.sin(k * 4 + o.seed * 2) * k);
    const line = (n) => Array.from({ length: n + 1 }, (_, i) => { const p = at(i / n); if (!i) p.y = -0.35; return p; });
    const rad = (k, a) => (o.r * (1 - 0.72 * k) + 0.16 * Math.exp(-k * 17) * (1 + 0.55 * Math.cos(a * 5 + o.seed))) * (1 + 0.07 * Math.sin(a * 3 + k * 23 + o.seed) + 0.05 * Math.sin(a * 2 - k * 41));
    const wood = [limb(line(7), 8, rad, () => [0, 0])], clumps = [], C = at(1); C.y -= o.R * 0.35;
    clumps.push({ p: at(1).add(V(0, 0.25, 0)), r: o.clump * 1.15, ph: 0, w: 0.3 }, { p: at(0.86), r: o.clump, ph: 1, w: 0.2 });
    for (let i = 0; i < o.limbs; i++) {
      const k = o.from + (0.93 - o.from) * ((i + 0.3 * q(i, 1)) / o.limbs), az = i * 2.39996 + q(i, 2) * 0.7, up = o.up * (0.7 + 0.6 * q(i, 3)), len = o.R * (1.02 - 0.45 * ((k - o.from) / (1 - o.from))) * (0.8 + 0.35 * q(i, 4)), ph = q(i, 5) * 6.283, s = at(k), r0 = o.r * (1 - 0.72 * k) * 0.62;
      const dir = V(Math.cos(az), up, Math.sin(az)), end = (t) => V(s.x + dir.x * len * t, s.y + len * (dir.y * t + 0.22 * t * t) - (1 - t) * 0.08, s.z + dir.z * len * t);
      wood.push(limb([end(0), end(0.45), end(1)], 4, (t) => r0 * (1 - 0.8 * t) + 0.05 * Math.exp(-t * 9), (t) => [ph, t * t]));
      const e = end(0.95); clumps.push({ p: e, r: o.clump * (0.8 + 0.35 * q(i, 6)), ph, w: 0.95 });
      const f = end(0.5), g = V(f.x + Math.cos(az + 1.1) * len * 0.42, f.y + len * 0.3, f.z + Math.sin(az + 1.1) * len * 0.42); // side twig
      wood.push(limb([f, g], 3, (t) => r0 * 0.42 * (1 - 0.7 * t), (t) => [ph, 0.25 + 0.4 * t])); clumps.push({ p: g, r: o.clump * 0.66, ph: ph + 0.6, w: 0.65 });
    }
    G['treeW' + id] = cat(wood); G['treeL' + id] = leaves(clumps, o.count, o.card, C, o.R * 1.25, o.seed);
    G['treeW' + id + 'far'] = limb(line(3), 5, rad, () => [0, 0]); G['treeL' + id + 'far'] = leaves(clumps, o.count * 0.2, o.card * 1.85, C, o.R * 1.25, o.seed);
  }

  PK.Forest = {
    H, TREES: 4, kit: { limb, leafMaterial },
    geometry(G) {
      tree(G, 0, { seed: 1, lean: 0.12, top: 0.84, r: 0.31, from: 0.56, limbs: 7, R: 2.0, up: 0.55, clump: 0.92, count: 13, card: 1.05 }); // upright
      tree(G, 1, { seed: 4, lean: 0.75, top: 0.8, r: 0.27, from: 0.42, limbs: 8, R: 2.5, up: 0.3, clump: 0.95, count: 12, card: 1.1 }); // wide and leaning
      tree(G, 2, { seed: 9, lean: -0.3, top: 0.9, r: 0.22, from: 0.38, limbs: 9, R: 1.55, up: 0.75, clump: 0.78, count: 15, card: 0.95 }); // slender
      tree(G, 3, { seed: 14, lean: 0.4, top: 0.74, r: 0.36, from: 0.4, limbs: 7, R: 2.7, up: 0.5, clump: 1.08, count: 11, card: 1.15 }); // old and broad
      const bush = [0, 1, 2, 3, 4].map((i) => ({ p: V(Math.cos(i * 1.6) * (i ? 0.45 : 0), i ? 0.12 + 0.1 * (i % 2) : 0.4, Math.sin(i * 1.6) * (i ? 0.45 : 0)), r: i ? 0.48 : 0.58, ph: i, w: 0.12 }));
      G.bushF = leaves(bush, 13, 0.82, V(0, -0.1, 0), 1.05, 3);
      { // grass: three crossed cards
        const l = [0, 1, 2].map((i) => { const g = new T.PlaneGeometry(1, 0.56).translate(0, 0.27, 0).rotateY(i * 1.05 + 0.2), n = g.attributes.normal; for (let v = 0; v < n.count; v++) n.setXYZ(v, 0, 1, 0); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); g.setAttribute('aW', new T.Float32BufferAttribute(new Float32Array(16), 4)); return g; });
        G.blades = cat(l);
      }
      { // a handful of fallen leaves lying on the ground
        const pos = [], nor = [], cl = [], cols = [[0.42, 0.17, 0.05], [0.5, 0.3, 0.07], [0.24, 0.12, 0.05], [0.3, 0.3, 0.08], [0.55, 0.22, 0.05], [0.33, 0.2, 0.1]];
        for (let i = 0; i < 9; i++) { const q = (k) => U.hash(i * 3.9 + k * 11.3), a = i * 2.4, d = 0.85 * Math.sqrt(q(1)), x = Math.cos(a) * d, z = Math.sin(a) * d, t = q(2) * 6.3, l = 0.07 + 0.05 * q(3), w = l * 0.5, c = Math.cos(t), s = Math.sin(t), y = 0.012 + 0.012 * q(4), f = 0.03 * q(5), P = [[-l, f, 0], [0, 0, w], [l, f, 0], [-l, f, 0], [l, f, 0], [0, 0, -w]]; for (const [u, h, v] of P) { pos.push(x + u * c - v * s, y + h, z + u * s + v * c); nor.push(0, 1, 0); cl.push(...cols[i % 6]); } }
        const g = (G.litter = new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
      }
    },
    material(n) {
      if (n === 'foliage') return leafMaterial(leafTextures(), 'tree', '.20,.26,.07');
      if (n === 'bladesW') return leafMaterial(grassTextures(), 'grass', '.12,.16,.04');
      if (n === 'litter') return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide, envMapIntensity: 0.4 });
      return null;
    },

    /** Path and forest floor use the same blend of soil and grass, so there is no hard edge between them. */
    ground(m, R, isPath) {
      const D = PK.Tex.get(R, 'dirt'), F = PK.Tex.get(R, 'forestfloor'), prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      const o = isPath ? F : D, k = isPath ? F.scale * 0.6 : D.scale, lim = WALK || PK.WorldUnits.WALK;
      m.onBeforeCompile = (s) => {
        prev(s); s.uniforms.uOther = { value: o.map };
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uOther;')
          .replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 oc=texture2D(uOther,vWP.xz*${k.toFixed(5)}).rgb; float e=abs(vWP.z)+(nN(vWP.xz*.55)-.5)*2.6+(nN(vWP.xz*2.7)-.5)*1.1, w=smoothstep(${(lim - 1.5).toFixed(2)},${(lim + 1.3).toFixed(2)},e);
            w=max(w,.75*smoothstep(.66,.82,nN(vWP.xz*.31+9.))); // grass also grows in patches on the path
            diffuseColor.rgb=mix(${isPath ? 'diffuseColor.rgb,oc' : 'oc,diffuseColor.rgb'},w); }`);
      };
      m.customProgramCacheKey = () => key + '|forest' + isPath;
      return m;
    },

    // ---- butterflies near the path (one draw call) ----
    butterflies(W) {
      const p = [], tri = (...v) => p.push(...v);
      for (const s of [-1, 1]) { tri(0.02, 0, 0, 0.13, 0, s * 0.16, -0.03, 0, s * 0.13); tri(0, 0, 0, -0.03, 0, s * 0.13, -0.11, 0, s * 0.09); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); W.own.push(g);
      const m = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), uT = { value: 0 }; g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); W.own.push(m);
      m.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float i=float(gl_InstanceID), a=.5+.85*sin(uT*(15.+i*.7)+i*2.)*smoothstep(-.75,-.2,sin(uT*.9+i*1.7)); float r=abs(position.z); transformed.z=sign(position.z)*r*cos(a); transformed.y+=r*sin(a); }'); };
      m.customProgramCacheKey = () => 'butterfly';
      const o = new T.InstancedMesh(g, m, 9); o.frustumCulled = false; o.userData.uT = uT;
      ['#ffb02e', '#6fb6ff', '#fff3d0', '#ff7a3c', '#ffe35a', '#b9d8ff', '#ffc46b', '#ffffff', '#ff9a4a'].forEach((c, i) => o.setColorAt(i, _c.set(c)));
      W.group.add(o); W.own.push(o); W.flutter = o;
    },
    update(W, t, cam) {
      const o = W.flutter; o.userData.uT.value = t;
      for (let i = 0; i < o.count; i++) {
        const home = i * 9.3 + 4, sd = i % 2 ? 1 : -1, cx = home + Math.round((cam.x + 22 - home) / 84) * 84; // homes repeat along the path
        const f = (q) => [cx + Math.sin(q * 0.43 + i) * 2.4 + Math.sin(q * 1.3 + i * 2) * 0.5, sd * (5.6 + 1.5 * Math.sin(q * 0.37 + i * 3) + 0.4 * Math.sin(q * 1.7))], a = f(t), b = f(t + 0.1);
        const y = Math.max(W.landY(a[0], sd * 6), W.landY(a[0], a[1])) + 1.1 + 0.4 * Math.sin(t * 1.1 + i * 2) + 0.16 * Math.sin(t * 3.7 + i);
        _e.set(0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0.25); o.setMatrixAt(i, _m.compose(_p.set(a[0], y, a[1]), _q.setFromEuler(_e), _s.setScalar(1.15)));
      }
      o.instanceMatrix.needsUpdate = true;
    },
  };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
})();
