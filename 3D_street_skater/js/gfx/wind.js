/* =========================================================
   Wind — one breeze for every chapter. All movement happens
   in the vertex shader (colour pass and shadow pass alike), so
   hundreds of palms cost no CPU time and no extra draw calls.
   Also holds the palm tree shapes and the frond texture.
   ========================================================= */
(function () {
  const T = THREE;
  const uni = { uWT: { value: 0 }, uWK: { value: 1 }, uWD: { value: new T.Vector2(0.5, -0.866) } }; // time, strength, direction (from the sea, x/z)
  const H = 6; // height of a palm before scaling

  const HEAD = `
    uniform float uWT, uWK; uniform vec2 uWD;
    float wRnd(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    // gusts travel across the beach, so neighbouring trees answer one after the other
    float wGust(vec2 p){ float a=dot(p,uWD)*.085-uWT*.7; return (.5+.5*sin(a+1.1*sin(a*.43+p.x*.031)))*uWK; }
    vec3 wLocal(mat4 m, vec3 d){ return vec3(dot(m[0].xyz,d)/dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,d)/dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,d)/dot(m[2].xyz,m[2].xyz)); }
  `;
  // trunk and crown use the same instance matrix and the same bend, so they never come apart
  const BEND = `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float s1=wRnd(b), s2=wRnd(b+7.3), ph=s1*6.283, rt=.8+.45*s2, g=wGust(b);
      float k=pow(clamp(position.y/${H.toFixed(1)},0.,1.3),1.9)*(.75+.5*s2);
      vec2 d=uWD*(.1+.26*g+(.07+.13*g)*sin(uWT*1.45*rt+ph)+.03*sin(uWT*3.3*rt+ph*2.)) + vec2(-uWD.y,uWD.x)*(.05+.08*g)*sin(uWT*1.1*rt+ph*1.7);
      vec3 w=vec3(d.x,-dot(d,d)*.12,d.y)*k;
      FROND
      transformed+=wLocal(instanceMatrix,w); }
    #endif`;
  const KIND = {
    trunk: BEND.replace('FROND', ''),
    // aW = outward direction (x,z), own phase, distance along the frond
    frond: BEND.replace('FROND', `
      float q=aW.w*aW.w, fp=aW.z+ph;
      float up=(.10+.17*g)*sin(uWT*2.05*rt+fp)+.05*sin(uWT*3.9*rt+fp*2.3);
      float sd=(.07+.15*g)*sin(uWT*1.6*rt+fp*1.9)+.03*sin(uWT*4.7+fp);
      float edge=abs(uv.y-.5)*2.;
      transformed+=vec3(-aW.y*sd,up,aW.x*sd)*q;
      transformed.y+=edge*sqrt(aW.w)*(.012+.03*g)*sin(uWT*8.5+aW.w*15.+fp*3.);
      w+=vec3(uWD.x,-.25,uWD.y)*q*(.06+.24*g);`),
    crown: `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float ph=wRnd(b)*6.283, g=wGust(b); vec3 p=(instanceMatrix*vec4(position,1.)).xyz; float z=min(1.,length(instanceMatrix[0].xyz)*.7);
      vec2 d=uWD*(.05+.12*g+(.04+.09*g)*sin(uWT*1.5+ph));
      vec3 w=vec3(d.x,0.,d.y)+vec3(.6,1.,.6)*(.02+.05*g)*sin(dot(p,vec3(2.7,3.1,2.3))+uWT*vec3(3.1,2.6,3.5)+ph);
      transformed+=wLocal(instanceMatrix,w*z); }
    #endif`,
    // plain trunk (unit cylinder) under a crown: follows the movement of the crown above it
    pole: `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float ph=wRnd(b)*6.283, g=wGust(b), k=clamp(position.y+.5,0.,1.);
      vec2 d=uWD*(.05+.12*g+(.04+.09*g)*sin(uWT*1.5+ph)); transformed+=wLocal(instanceMatrix,vec3(d.x,0.,d.y)*k*k); }
    #endif`,
    // conifers: the tip swings most, the branches bounce a little
    pine: `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float ph=wRnd(b)*6.283, g=wGust(b), k=clamp(position.y/4.4,0.,1.1), r=length(position.xz);
      vec2 d=uWD*(.07+.2*g+(.06+.13*g)*sin(uWT*1.35+ph)); float a=atan(position.z,position.x);
      transformed+=wLocal(instanceMatrix,vec3(d.x,0.,d.y)*k*k); transformed.y+=r*(.02+.045*g)*sin(uWT*2.3+ph+a*2.+position.y*2.); }
    #endif`,
    // forest tree: slow trunk, slower big branches, quick leaves. aW = branch phase, branch weight, leaf phase, leaf weight
    tree: `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float s1=wRnd(b), ph=s1*6.283, rt=.8+.4*wRnd(b+7.3), g=wGust(b), k=clamp(position.y/8.,0.,1.2); k*=k;
      vec2 d=uWD*(.05+.16*g+(.04+.1*g)*sin(uWT*1.05*rt+ph))+vec2(-uWD.y,uWD.x)*(.03+.05*g)*sin(uWT*.85*rt+ph*1.7);
      float q=uWT*1.55*rt+aW.x+ph; vec3 w=vec3(d.x,0.,d.y)*k+vec3(uWD.x*.6*sin(q*.8+1.),sin(q),uWD.y*.6*sin(q*.8+1.))*aW.y*(.035+.11*g);
      float f=uWT*5.2+aW.z; w+=vec3(sin(f*1.13),sin(f),cos(f*.91))*aW.w*(.012+.045*g);
      transformed+=wLocal(instanceMatrix,w); }
    #endif`,
    grass: `
    #ifdef USE_INSTANCING
    { vec2 b=instanceMatrix[3].xz; float ph=wRnd(b)*6.283, g=wGust(b), k=max(0.,position.y); k=k*k*4.;
      vec2 d=uWD*(.06+.22*g+(.05+.1*g)*sin(uWT*2.7+ph+position.x*9.))+vec2(-uWD.y,uWD.x)*.06*sin(uWT*2.1+ph*2.);
      transformed+=wLocal(instanceMatrix,vec3(d.x,-.25*length(d),d.y)*k); }
    #endif`,
  };

  function patch(m, kind) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (s, r) {
      if (prev) prev.call(this, s, r);
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (kind === 'frond' || kind === 'tree' ? 'attribute vec4 aW;' : '') + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + KIND[kind]);
    };
    const k0 = key ? key.call(m) : '';
    m.customProgramCacheKey = () => k0 + '|wind-' + kind;
    return m;
  }
  const depth = {};

  const Wind = (PK.Wind = {
    uni, H, t: 0,
    material: patch,
    /** Shadow version of the same movement. */
    depth(kind) { return depth[kind] || (depth[kind] = patch(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), kind)); },
    update(dt) {
      const t = (this.t += Math.min(dt, 0.1));
      // breeze that rises and falls slowly; the phase is accumulated so a change of strength never jumps
      const k = (uni.uWK.value = 0.85 + 0.35 * Math.sin(t * 0.21) * Math.sin(t * 0.13 + 1) + 0.18 * Math.sin(t * 0.47 + 2));
      uni.uWT.value += Math.min(dt, 0.1) * (0.8 + 0.3 * k);
    },

    /** Leaf material: feathered leaflets cut out of simple strips. */
    frond() {
      const { canvasTex } = PK.GeoKit, W = 512, h = 128;
      const leaflets = (c, colour) => {
        const n = 34;
        for (let pass = 0; pass < 1; pass++) for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
          const k = (i + 0.5 + pass * 0.4) / n, x = 16 + k * (W - 60), env = Math.pow(Math.sin(Math.min(1, k * 0.86 + 0.13) * Math.PI), 0.55);
          const len = 60 * env * (0.86 + 0.14 * PK.U.hash(i * 3.7 + sd + pass)), fwd = 20 + 26 * k, wd = 4.6 - 1.6 * k;
          colour(c, i, sd, pass);
          c.beginPath(); c.moveTo(x - wd, h / 2); c.quadraticCurveTo(x + fwd * 0.35 - wd, h / 2 + sd * len * 0.6, x + fwd, h / 2 + sd * len); c.quadraticCurveTo(x + fwd * 0.5 + wd, h / 2 + sd * len * 0.45, x + wd, h / 2); c.fill();
        }
      };
      const map = canvasTex(W, h, (c) => {
        c.fillStyle = '#9a9a88'; c.fillRect(0, 0, W, h);
        leaflets(c, (g, i, sd, p) => { const v = 150 + 85 * PK.U.hash(i * 1.9 + sd * 5 + p * 11); g.fillStyle = `rgb(${v},${v},${v * 0.86})`; });
        c.strokeStyle = '#fff3b8'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(W - 30, h / 2); c.stroke();
      }, true);
      const alphaMap = canvasTex(W, h, (c) => {
        c.fillStyle = '#000'; c.fillRect(0, 0, W, h);
        leaflets(c, (g) => { g.fillStyle = '#fff'; });
        c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(W - 24, h / 2); c.stroke();
      });
      const m = new T.MeshStandardMaterial({ map, alphaMap, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.62, vertexColors: true, envMapIntensity: 0.6 });
      m.onBeforeCompile = (s) => { // sunlight glowing through the leaf
        s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vec3(.34,.38,.12);');
      };
      return patch(m, 'frond');
    },

    /** Palm shapes: two near variants (almost straight / leaning) and a light one for the distance. */
    geometry(G) {
      const cat = (list) => { // merge, keeping every attribute
        const g = new T.BufferGeometry(); list = list.map((o) => (o.index ? o.toNonIndexed() : o));
        for (const k of Object.keys(list[0].attributes)) { const n = list[0].attributes[k].itemSize, a = new Float32Array(list.reduce((q, o) => q + o.attributes[k].array.length, 0)); let i = 0; for (const o of list) { a.set(o.attributes[k].array, i); i += o.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, n)); }
        return g;
      };
      const paint = (g, r, gr, b) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r, gr, b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
      const trunk = (lean, radial, seg, nuts) => {
        const g = new T.CylinderGeometry(1, 1, 1, radial, seg, true).translate(0, 0.5, 0), p = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const k = p.getY(i), r = 0.27 - 0.1 * k + 0.13 * Math.exp(-k * 16) + 0.06 * Math.exp(-(1 - k) * 22);
          p.setXYZ(i, p.getX(i) * r + lean * k * k, k * H - (k === 0 ? 0.3 : 0), p.getZ(i) * r); uv.setY(i, k * H);
        }
        g.computeVertexNormals(); paint(g, 1, 1, 1);
        const l = [g];
        for (let i = 0; i < nuts; i++) { const a = i * 1.31 + lean, n = new T.SphereGeometry(0.13, 7, 5).scale(1, 1.2, 1).translate(lean + Math.cos(a) * 0.25, H - 0.17 - (i % 2) * 0.16, Math.sin(a) * 0.25); l.push(i % 3 ? paint(n, 0.55, 0.36, 0.2) : paint(n, 0.6, 0.75, 0.25)); }
        return cat(l);
      };
      const crown = (lean, count, seg, seed, base = H) => {
        const l = [], rnd = (i, j) => PK.U.hash(i * 7.31 + j * 13.7 + seed);
        for (let i = 0; i < count; i++) {
          const age = i / (count - 1), az = i * 2.39996 + (rnd(i, 1) - 0.5) * 0.5, len = (2.15 + 0.75 * Math.sin(age * 2.6)) * (0.88 + 0.24 * rnd(i, 2)), wid = 0.5 * (0.85 + 0.3 * rnd(i, 3));
          let pitch = 1.25 - 1.45 * age + (rnd(i, 4) - 0.5) * 0.25; const droop = 1.15 + 0.6 * rnd(i, 5) + 0.25 * age;
          const g = new T.PlaneGeometry(1, 1, seg, 2), p = g.attributes.position, n = p.count, aW = new Float32Array(n * 4), cl = new Float32Array(n * 3), cx = [0], cy = [0], tn = [];
          for (let s = 0; s <= seg; s++) { const a = pitch - droop * Math.pow(s / seg, 1.25); tn.push(a); if (s < seg) { cx.push(cx[s] + Math.cos(a) * len / seg); cy.push(cy[s] + Math.sin(a) * len / seg); } }
          const dry = age > 0.96, hue = rnd(i, 6), ca = Math.cos(az), sa = Math.sin(az), ph = rnd(i, 7) * 6.283, twist = (rnd(i, 8) - 0.5) * 0.7;
          for (let v = 0; v < n; v++) {
            const k = p.getX(v) + 0.5, s = Math.round(k * seg), e = p.getY(v) * 2, w = e * wid, fold = Math.abs(e) * wid * (0.34 + 0.3 * k), out = 0.08 + cx[s] + Math.sin(tn[s]) * fold, up = cy[s] - Math.cos(tn[s]) * fold + w * twist * k;
            p.setXYZ(v, lean + ca * out - sa * w, base + 0.02 + up, sa * out + ca * w);
            aW.set([ca, sa, ph, k], v * 4);
            const y = 0.55 * k * k * hue + (1 - age) * 0.25; // young and tip leaves are lighter and more yellow
            cl.set(dry ? [0.34, 0.22, 0.09] : [0.075 + 0.17 * y, 0.2 + 0.2 * y, 0.032 + 0.03 * hue], v * 3);
          }
          g.computeVertexNormals();
          const nm = g.attributes.normal; // soften: lit like one round crown, not like flat cards
          for (let v = 0; v < n; v++) { let x = nm.getX(v), y = nm.getY(v), z = nm.getZ(v); if (y < 0) { x = -x; y = -y; z = -z; } x += ca * 0.35; z += sa * 0.35; y += 0.6; const q = Math.hypot(x, y, z); nm.setXYZ(v, x / q, y / q, z / q); }
          g.setAttribute('aW', new T.BufferAttribute(aW, 4)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); l.push(g);
        }
        return cat(l);
      };
      G.palmT0 = trunk(0.35, 9, 12, 5); G.palmF0 = crown(0.35, 18, 7, 1);
      G.palmT1 = trunk(1.35, 9, 12, 4); G.palmF1 = crown(1.35, 16, 7, 5);
      G.palmT2 = trunk(0.9, 5, 5, 0); G.palmF2 = crown(0.9, 11, 4, 9);
      G.fern = crown(0, 8, 3, 21, 0);
    },
  });
  void Wind;
})();
