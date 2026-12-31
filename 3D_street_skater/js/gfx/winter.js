/* =========================================================
   Winter — the snow chapter: pines made of drooping needle
   branches carrying snow, drifts and snowy shrubs, footprints,
   the ground of the path, and the mountain range on the horizon.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, H = 8; // height of a pine before scaling
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const h2 = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return U.lerp(U.lerp(h2(i, j), h2(i + 1, j), f), U.lerp(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
  const ss = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ---- one pine branch. mask: green = cut-out, red = where snow lies ----
  function needleTextures() {
    const { canvasTex } = PK.GeoKit, W = 512, N = 256, M = N / 2;
    const q = (i, k) => U.hash(i * 6.13 + k * 27.1);
    const twigs = []; // stem, then side twigs that get shorter towards the tip
    for (let i = 0; i < 15; i++) for (const sd of [-1, 1]) {
      const k = (i + 0.3 + 0.5 * q(i, sd + 3)) / 15, x = 14 + k * 450, len = 104 * Math.pow(1 - k, 0.62) * Math.min(1, 0.5 + k * 3.2) * (0.74 + 0.4 * q(i, sd + 5)) + 10, a = 0.62 + 0.3 * q(i, sd + 7);
      twigs.push([x, M, x + Math.cos(a) * len * 0.8, M + sd * Math.sin(a) * len * 1.25]);
    }
    twigs.push([4, M, W - 26, M]);
    const draw = (c, needle, wood, snow) => {
      c.lineCap = 'round'; let id = 0;
      for (const [x0, y0, x1, y1] of twigs) {
        const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, n = Math.round(l / 3.1);
        for (let i = 0; i < n; i++) for (const s of [-1, 1]) { id++; const t = (i + q(id, 1)) / n * l, a = 0.62 + 0.4 * q(id, 2), r = 17 + 9 * q(id, 3), ca = Math.cos(a), sa = Math.sin(a) * s; needle(c, id); c.beginPath(); c.moveTo(x0 + dx * t, y0 + dy * t); c.lineTo(x0 + dx * t + (dx * ca - dy * sa) * r, y0 + dy * t + (dy * ca + dx * sa) * r); c.stroke(); }
        if (wood) { wood(c); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
        if (snow) for (let i = 0; i < l / 7; i++) { id++; if (q(id, 4) < 0.24) continue; const t = 6 + i * 7, r = (4.5 + 8 * q(id, 5)) * (0.65 + 0.35 * Math.min(1, (l - t) / 30)); if (t > l) break; snow(c); c.beginPath(); c.ellipse(x0 + dx * t + (q(id, 6) - 0.5) * 7, y0 + dy * t + (q(id, 7) - 0.5) * 7, r * 1.25, r, Math.atan2(dy, dx), 0, 7); c.fill(); }
      }
    };
    const map = canvasTex(W, N, (c) => { c.fillStyle = '#2b4030'; c.fillRect(0, 0, W, N); draw(c, (g, i) => { const v = 0.6 + 0.75 * q(i, 8), y = q(i, 9); g.lineWidth = 2.6; g.strokeStyle = `rgb(${(44 + 26 * y) * v},${(80 + 14 * y) * v},${(56 - 10 * y) * v})`; }, (g) => { g.lineWidth = 3; g.strokeStyle = '#4a3828'; }); }, true);
    const alphaMap = canvasTex(W, N, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, N); draw(c, (g) => { g.lineWidth = 3.4; g.strokeStyle = '#0f0'; }, (g) => { g.lineWidth = 4; g.strokeStyle = '#0f0'; }, (g) => { g.fillStyle = '#ff0'; }); });
    return { map, alphaMap };
  }
  function needleMaterial() {
    const m = PK.Forest.kit.leafMaterial(needleTextures(), 'tree', '.05,.065,.045'), prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.roughness = 0.85;
    m.onBeforeCompile = function (s, r) {
      prev.call(this, s, r); // snow lies on the upper side only; the underside stays green and dark
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float up=gl_FrontFacing?1.:.25, sn=smoothstep(.35,.65,texture2D(alphaMap,vAlphaMapUv).r)*up; diffuseColor.rgb*=.85+.15*up; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.87,.96)*min(1.,.42+.62*vColor.g),sn); }`);
    };
    m.customProgramCacheKey = () => key + '|needles';
    return m;
  }

  // ---- shapes ----
  /** One branch: a strip that leaves the trunk, sinks under its snow and lifts at the tip, folded like a roof. */
  function branch(o, out) {
    const { y, az, len, wid, pitch, sag, seg, ph, ao, x0 = 0, z0 = 0 } = o, ca = Math.cos(az), sa = Math.sin(az), rows = [];
    let r = 0.02, h = 0;
    for (let i = 0; i <= seg; i++) { const t = i / seg; rows.push([r, h, t]); const a = pitch - sag * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 0.25 * t; r += Math.cos(a) * len / seg; h += Math.sin(a) * len / seg; }
    const P = (i, e) => { const [d, b, t] = rows[i]; return [x0 + ca * d - sa * e * wid, y + b - Math.abs(e) * wid * 0.62, z0 + sa * d + ca * e * wid, t, e]; };
    const nx = ca * 0.62, nz = sa * 0.62;
    const push = ([x, b, z, t, e]) => {
      out.pos.push(x, b, z); out.uv.push(0.01 + t * 0.97, e * 0.5 + 0.5);
      const q = V(nx - sa * e * 0.45, 0.72, nz + ca * e * 0.45).normalize(); out.nor.push(q.x, q.y, q.z);
      const s = ao * (0.34 + 0.66 * Math.min(1, t * 1.25)); out.cl.push(s, s, s); out.aW.push(ph, t * t * 0.7, ph * 3 + e, t * 0.35);
    };
    for (let i = 0; i < seg; i++) for (const e of [-1, 0]) { const a = P(i, e), b = P(i + 1, e), c = P(i + 1, e + 1), d = P(i, e + 1); [a, c, b, a, d, c].forEach(push); } // wound so that the top is the front
  }
  const build = (o) => { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', o.pos, 3], ['normal', o.nor, 3], ['uv', o.uv, 2], ['color', o.cl, 3], ['aW', o.aW, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; };
  const empty = () => ({ pos: [], nor: [], uv: [], cl: [], aW: [] });
  function fir(G, id, o) {
    const { limb } = PK.Forest.kit, q = (i, k) => U.hash(i * 8.3 + k * 21.7 + o.seed);
    for (const far of [false, true]) {
      const out = empty(), whorls = far ? Math.round(o.whorls * 0.7) : o.whorls, seg = far ? 1 : 2; let n = 0;
      for (let w = 0; w < whorls; w++) {
        const t = w / (whorls - 1), k = o.from + (0.965 - o.from) * Math.pow(t, 0.9), per = Math.round((far ? 4 : 6.4) - 2.2 * t), R = o.R * Math.pow(1 - t, 0.8) * (1 - 0.35 * Math.exp(-t * 9)) + 0.26 * (1 - 0.5 * t);
        for (let i = 0; i < per; i++, n++) {
          const len = R * (0.72 + 0.5 * q(n, 1)), az = (i / per) * 6.283 + w * 2.4 + (q(n, 2) - 0.5) * 0.7;
          branch({ y: (k + (q(n, 3) - 0.5) * 0.028) * H, az, len, wid: Math.min(0.62, len * (far ? 0.62 : 0.46)) + 0.08, pitch: -0.32 + 0.95 * t * t + (q(n, 4) - 0.5) * 0.24, sag: far ? 0 : 0.3 - 0.2 * t, seg, ph: q(n, 5) * 6.283, ao: 0.74 + 0.28 * t + 0.2 * (q(n, 6) - 0.5) }, out);
        }
        // inner layer: branches hanging along the trunk, so the crown is dense and never see-through
        const inner = 4; for (let i = 0; i < inner; i++, n++) { const len = R * (far ? 0.8 : 0.62) * (0.85 + 0.3 * q(n, 1)) + (far ? 0.42 : 0.24) * (1 - 0.75 * t); branch({ y: (k + 0.022) * H, az: (i / inner) * 6.283 + w * 1.7, len, wid: len * (far ? 0.75 : 0.62) + 0.06, pitch: -0.72 + 0.35 * t, sag: 0, seg: 1, ph: q(n, 5) * 6.283, ao: 0.5 + 0.35 * t }, out); }
      }
      for (let i = 0; i < 3; i++) branch({ y: 0.955 * H, az: i * 2.1, len: 0.5, wid: 0.1, pitch: 1.35, sag: 0, seg: 1, ph: 0, ao: 1 }, out); // leader
      G['firL' + id + (far ? 'far' : '')] = build(out);
      const pts = (far ? [0, 1] : [0, 0.12, 0.55, 1]).map((k) => V(0.05 * Math.sin(k * 5 + o.seed), k ? k * H * 0.97 : -0.35, 0.05 * Math.sin(k * 4)));
      G['firW' + id + (far ? 'far' : '')] = limb(pts, far ? 4 : 8, (k, a) => o.r * (1 - 0.9 * k) + 0.1 * Math.exp(-k * 20) * (1 + 0.5 * Math.cos(a * 5)), () => [0, 0]);
    }
  }

  // ---- mountain range: a ring of ridges that stays on the horizon ----
  const fold = (x, z) => { // folded noise: sharp crests, wide valleys, finer ribs on the higher slopes
    let a = 1, s = 0, w = 1, n = 0; x += 0.55 * noise(x * 1.3 + 9, z * 1.3); z += 0.55 * noise(x * 1.3, z * 1.3 + 31);
    for (let i = 0; i < 5; i++) { let r = 1 - Math.abs(2 * noise(x + i * 17.3, z - i * 9.1) - 1); r = r * r * w; w = U.clamp(r * 2.1, 0.12, 1); s += r * a; n += a; a *= 0.56; x = x * 2.07 + z * 0.3; z = z * 2.07 - x * 0.12; }
    return s / n;
  };
  function range() {
    const A = 360, R = [];
    for (let i = 0; i <= 32; i++) R.push(225 + 320 * (i / 32));
    const pos = [], hh = [], idx = [], m = R.length;
    for (let i = 0; i <= A; i++) { const a = (i % A) / A * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); R.forEach((r, j) => {
      const x = c * r, z = s * r, big = (0.6 + 0.7 * noise(c * 2.6 + 5, s * 2.6 + 5)) * (1 - 0.42 * ss(0.8, 0.97, c)); // some massifs stand higher than others, and the sun stays free ahead
      const near = Math.exp(-Math.pow((r - 330) / 52, 2)) * 74, back = Math.exp(-Math.pow((r - 465) / 66, 2)) * 172;
      const y = (near * (0.28 + 1.2 * fold(x / 84 + 3, z / 84)) + back * (0.3 + 1.3 * fold(x / 128 + 40, z / 128))) * big * ss(545, 505, r) * ss(222, 262, r);
      pos.push(x, y - 14, z); hh.push(U.clamp(y / 130, 0, 1));
      if (i < A && j < m - 1) { const p = i * m + j, q = p + m; idx.push(p, q, p + 1, q, q + 1, p + 1); }
    }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('hh', new T.Float32BufferAttribute(hh, 1)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  let ring = null;

  PK.Winter = {
    H,
    geometry(G) {
      fir(G, 0, { seed: 2, R: 1.32, from: 0.09, whorls: 11, r: 0.17 }); // full
      fir(G, 1, { seed: 7, R: 1.02, from: 0.13, whorls: 11, r: 0.15 }); // slender
      fir(G, 2, { seed: 12, R: 1.02, from: 0.47, whorls: 7, r: 0.24 }); // stands on the path: branches start above the camera
      { const o = empty(); for (let i = 0; i < 14; i++) { const q = (k) => U.hash(i * 4.7 + k * 13.1); branch({ y: 0.05, az: i * 2.39996, len: 0.42 + 0.3 * q(1), wid: 0.27, pitch: 0.35 + 0.95 * (i / 14), sag: 0.75, seg: 2, ph: q(2) * 6.283, ao: 0.62 + 0.38 * q(3), x0: (q(4) - 0.5) * 0.3, z0: (q(5) - 0.5) * 0.3 }, o); } G.shrubS = build(o); }
      { const g = new T.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.4 * noise(x * 1.4 + 5, z * 1.4 + 5); p.setXYZ(i, x * k, Math.pow(y, 1.5) * 0.4 * k - 0.05, z * k); } g.computeVertexNormals(); G.drift = g; }
      { // seven footprints, one step after the other
        const l = [], C = Math.PI / 2; for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; l.push(new T.CircleGeometry(0.5, 9).scale(0.2, 0.115, 1).rotateX(-C).translate(i * 0.62 + 0.09, 0, s * 0.13), new T.CircleGeometry(0.5, 8).scale(0.12, 0.095, 1).rotateX(-C).translate(i * 0.62 - 0.09, 0, s * 0.125)); }
        G.steps = T.mergeGeometries(l.map((g) => g.toNonIndexed()));
      }
    },
    material(n) {
      if (n === 'needles') return needleMaterial();
      if (n === 'steps') return new T.MeshBasicMaterial({ color: '#7f9cc8', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      return null;
    },

    /** Path and land share one snow surface: trodden in the middle, soft and brighter at the sides, glittering in the sun. */
    ground(m) {
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s) => {
        prev(s);
        s.fragmentShader = s.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>
            float gTrod; { float e=abs(vWP.z)+(mac-.5)*3.4; gTrod=1.-smoothstep(2.6,5.6,e);
              diffuseColor.rgb*=mix(vec3(1.04,1.05,1.06),vec3(.80,.86,.93),gTrod*(.6+.4*mac));
              diffuseColor.rgb*=mix(vec3(.88,.93,1.),vec3(1.03,1.02,1.),nN(vWP.xz*.12+3.)); }`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            { vec2 q=vWP.xz*38., i=floor(q); float r=hN(i), d=length(vViewPosition); vec3 k=normalize(vViewPosition); // single crystals flash as the camera moves
              totalEmissiveRadiance+=vec3(1.,.97,.9)*step(.988,r)*smoothstep(.3,.05,length(fract(q)-.5))*pow(.5+.5*sin(r*4000.+dot(k,vec3(60.,85.,40.))),14.)*smoothstep(13.,4.,d)*1.6; }`);
      };
      m.customProgramCacheKey = () => key + '|winter';
      return m;
    },

    /** Rocks with a thicker cap of snow. */
    capped(m) {
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s) => { prev(s); s.fragmentShader = s.fragmentShader.replace('smoothstep(.35,.75,vWN.y+', 'smoothstep(.12,.42,vWN.y+'); };
      m.customProgramCacheKey = () => key + '|cap';
    },

    mountains(W, R) {
      if (!ring) ring = range();
      const t = PK.Tex.get(R, 'alp'), k = PK.Stage.skyU;
      const m = new T.ShaderMaterial({
        fog: false, uniforms: { nm: { value: t.normal }, cm: { value: t.map }, sun: k.sun, sunC: k.sunC, hor: k.hor, mid: k.mid },
        vertexShader: 'attribute float hh; varying vec3 p,n; varying float h; void main(){ p=position; n=normal; h=hh; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D nm,cm; uniform vec3 sun,sunC,hor,mid; varying vec3 p,n; varying float h;
          void main(){
            vec3 N=normalize(n); vec2 u=abs(N.x)>abs(N.z)?p.zy:p.xy; // rock is mapped from the side it faces
            vec3 a=texture2D(nm,u/74.).xyz*2.-1., b=texture2D(nm,u.yx/27.+.37).xyz*2.-1.; vec3 c=texture2D(cm,u/74.).rgb*.6+texture2D(cm,u.yx/27.+.37).rgb*.4;
            vec2 d=a.xy*1.3+b.xy*.8; vec3 side=abs(N.x)>abs(N.z)?vec3(0.,0.,1.):vec3(1.,0.,0.); vec3 D=normalize(N+side*d.x+vec3(0.,1.,0.)*d.y);
            // snow stays where it is not too steep, reaches lower in the gullies and covers the summits
            float sn=smoothstep(.47,.60,N.y*.52+D.y*.42+h*.12+(c.r-.4)*.45-.03);
            vec3 rock=mix(vec3(.075,.08,.10),vec3(.27,.25,.245),c.r); vec3 S=normalize(mix(D,N,.45));
            vec3 al=mix(rock,vec3(.84,.89,.96),sn); float l=max(dot(mix(D,S,sn),sun),0.);
            vec3 col=al*(sunC*l*1.02+mix(mid,hor,.35)*(.55+.35*D.y)*(.6+.4*h));
            float air=mix(.06,.24,smoothstep(300.,500.,length(p.xz)))+.42*exp(-max(p.y+6.,0.)*.05); // air between us and the range, mist in the valleys
            gl_FragColor=vec4(mix(col,mix(hor,mid,.42)*.9,clamp(air,0.,.94)),1.); }`,
      });
      const o = new T.Mesh(ring, m); o.frustumCulled = false; o.renderOrder = 4; W.group.add(o); W.own.push(m); W.range = o;
    },
    update(W, cam) { W.range.position.set(cam.x, W.wideY(cam.x), 0); },
  };
})();
