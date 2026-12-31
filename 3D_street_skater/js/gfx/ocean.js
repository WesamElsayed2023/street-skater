/* =========================================================
   Ocean — one mesh that follows the camera. Waves of several
   lengths and directions move the vertices; the fragment shader
   adds ripples, depth colours, sun glitter and shoreline foam.
   The height of the sand is baked once per level into a small
   texture, so the water knows how deep it is everywhere.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, WALK = PK.WorldUnits.WALK;

  // Shared with the sand (js/gfx/nature.js): how far the water runs up the beach right now
  const uni = { uOT: { value: 0 }, uSeaY: { value: 0 } };
  const SWASH = 'float swash(float x,float t){ return .15*sin(t*.85+x*.06+1.2*sin(x*.021))+.06*sin(t*1.45-x*.13); }';

  // direction x,z | wave length (m) | height (m); shorter waves are slower, as in deep water
  const WAVES = [[-0.22, -0.975, 19, 0.2], [0.42, -0.907, 11.5, 0.12], [-0.74, -0.673, 6.7, 0.065], [0.86, -0.51, 4.1, 0.036]];
  const f = (v) => v.toFixed(4);
  const each = (fn) => WAVES.map(([x, z, l, a]) => { const k = (2 * Math.PI) / l; return fn(`(${f(k * x)}*p.x+${f(k * z)}*p.y-${f(Math.sqrt(9.8 * k))}*t)`, a, k, x, z); }).join('\n');

  const VERT_HEAD = `
    uniform float uOT, uSeaY, uX; uniform sampler2D uBed; uniform vec4 uBedR; varying vec4 vO; varying float vY; varying vec3 vWP;
    ${SWASH}
    vec3 waves(vec2 p,float t){ vec3 d=vec3(0.); ${each((ph, a, k, x, z) => `{ float q=${ph}; d+=vec3(${f(-x * a * 0.8)}*sin(q),${f(a)}*cos(q),${f(-z * a * 0.8)}*sin(q)); }`)} return d; }`;
  const VERT = `
    vec3 transformed=position; transformed.x+=uX;
    { vec2 p=transformed.xz; float bed=texture2D(uBed,(p-uBedR.xy)*uBedR.zw).r, still=max(0.,-bed);
      float shoal=mix(.1,1.,smoothstep(.15,2.6,still))*(1.+.7*smoothstep(25.,130.,p.y)), flat_=1.-smoothstep(70.,150.,max(abs(position.x),position.z));
      vec3 w=waves(p,uOT)*shoal*flat_; w.y+=swash(p.x,uOT)*(1.-smoothstep(.2,2.2,still));
      vO=vec4(p,bed,shoal); vY=w.y; transformed+=w; vWP=transformed+vec3(0.,uSeaY,0.); }`;

  const FRAG_HEAD = `
    uniform float uOT; uniform sampler2D uN; uniform vec3 uSunS, uSunC; varying vec4 vO; varying float vY; varying vec3 vWP; float oFoam, oDist; vec3 oN, oV;
    float hN(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float nN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hN(i),hN(i+vec2(1,0)),f.x),mix(hN(i+vec2(0,1)),hN(i+vec2(1,1)),f.x),f.y); }
    vec2 slope(vec2 p,float t){ vec2 s=vec2(0.); ${each((ph, a, k, x, z) => `s+=vec2(${f(-a * k * x)},${f(-a * k * z)})*sin(${ph})*(1.-smoothstep(${f(60 / k)},${f(260 / k)},oDist));`)} return s; }`;
  const FRAG_COLOR = `
    { vec2 p=vO.xy; float t=uOT; vec3 toC=cameraPosition-vWP; oDist=length(toC); oV=toC/oDist;
      float still=max(0.,-vO.z), deep=max(0.,vY-vO.z);
      // ripples: three layers sliding in different directions, calmer in the distance
      vec2 r=(texture2D(uN,p*.115+vec2(.021,-.034)*t).xy+texture2D(uN,p.yx*.071+vec2(-.027,.013)*t).xy-1.)*.55+(texture2D(uN,p*.29+vec2(-.05,-.062)*t).xy+texture2D(uN,p.yx*.53+vec2(.075,-.05)*t).xy-1.)*.95;
      vec2 s=slope(p,t)*vO.w*1.25-r*mix(.42,.14,smoothstep(12.,190.,oDist))*mix(.55,1.,smoothstep(.1,1.4,still));
      oN=normalize(vec3(-s.x,1.,-s.y));
      vec3 c=mix(vec3(.16,.50,.44),vec3(.022,.27,.32),smoothstep(.1,1.7,still)); c=mix(c,vec3(.006,.105,.20),smoothstep(1.4,3.1,still)*(.55+.45*smoothstep(12.,90.,p.y)));
      c*=.88+.24*nN(p*.045+t*.02); c+=vec3(.0,.10,.085)*smoothstep(.05,.4,vY)*(1.-smoothstep(60.,160.,oDist)); // light through the crests
      // foam: the edge on the sand, lines rolling in, a few white caps outside
      float n=nN(p*2.3+vec2(.12,-.3)*t)*.6+nN(p*6.1-vec2(.3,.1)*t)*.4, big=nN(p*vec2(.16,.4)+t*.05);
      float edge=1.-smoothstep(.02,.3,deep);
      float roll=pow(.5+.5*sin(still*5.2+t*1.25+big*4.+p.x*.05),7.)*(1.-smoothstep(.9,1.9,still))*smoothstep(.04,.25,still);
      float cap=smoothstep(.24,.42,vY)*smoothstep(.62,.85,big)*smoothstep(1.8,2.8,still)*(1.-smoothstep(70.,140.,oDist));
      oFoam=clamp(smoothstep(.42,.8,n+edge*.62-.18)*edge*1.1+smoothstep(.35,.75,n)*roll*.8+smoothstep(.5,.8,n)*cap*.55,0.,1.);
      float fr=pow(1.-max(dot(oN,oV),0.),5.);
      diffuseColor.rgb=mix(c,vec3(.80,.86,.86),oFoam);
      diffuseColor.a=clamp(max(max(.12+.95*(1.-exp(-deep*1.25)),fr),oFoam*.92),0.,1.)*smoothstep(0.,.05,deep); if(still>2.6) diffuseColor.a=1.; }`;

  /** x/z lines of the grid: even near the camera, then ever wider up to the horizon. */
  function lines(near0, near1, step, far0, far1) {
    const a = []; for (let v = near0; v <= near1; v += step) a.push(v);
    for (let v = near1, s = step; v < far1; ) { s *= 1.22; v += s; a.push(v); }
    for (let v = near0, s = step; v > far0; ) { s *= 1.22; v -= s; a.unshift(v); }
    return a;
  }

  let mat = null;
  PK.Ocean = {
    uni, SWASH,
    /** Height of the waves in deep water, the same as in the vertex shader: things afloat follow it. */
    height(x, z) {
      let y = 0;
      for (const [dx, dz, l, a] of WAVES) { const k = (2 * Math.PI) / l; y += a * Math.cos(k * (dx * x + dz * z) - Math.sqrt(9.8 * k) * uni.uOT.value); }
      return y;
    },
    /** Creates the sea of one level. */
    create(W, R) {
      const step = (this.step = PK.Stage.tier === 'low' ? 1.3 : 0.9), xs = lines(-50, 50, step, -560, 560), zs = lines(-WALK - 10, 46, step, -WALK - 10, 560), m = zs.length;
      const pos = new Float32Array(xs.length * m * 3), nor = new Float32Array(pos.length), idx = []; let k = 0;
      xs.forEach((x, i) => zs.forEach((z, j) => { pos[k] = x; pos[k + 2] = z; nor[k + 1] = 1; k += 3; if (i < xs.length - 1 && j < m - 1) { const p = i * m + j, q = p + m; idx.push(p, p + 1, q, q, p + 1, q + 1); } }));
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); W.own.push(g);

      // height of the sand relative to the sea, for depth, foam and transparency
      const x0 = -75, x1 = W.len + 300, z0 = -WALK - 10, z1 = 70, nx = Math.min(1024, Math.ceil((x1 - x0) / 0.9)), nz = 88, d = new Uint16Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) d[j * nx + i] = T.DataUtils.toHalfFloat(U.clamp(W.landY(x0 + ((i + 0.5) / nx) * (x1 - x0), z0 + ((j + 0.5) / nz) * (z1 - z0)) - W.seaY, -4, 4));
      const bed = new T.DataTexture(d, nx, nz, T.RedFormat, T.HalfFloatType); bed.minFilter = bed.magFilter = T.LinearFilter; bed.needsUpdate = true; W.own.push(bed);

      if (!mat) {
        const S = PK.Stage;
        mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, envMapIntensity: 1 });
        mat.userData.u = Object.assign({ uX: { value: 0 }, uBed: { value: null }, uBedR: { value: new T.Vector4() }, uN: { value: PK.Tex.get(R, 'snow').normal }, uSunS: S.skyU.sun, uSunC: S.skyU.sunC }, uni);
        mat.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, mat.userData.u);
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', VERT);
          s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.1,.3,smoothstep(15.,220.,oDist)),.9,oFoam);')
            .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(oN,0.)).xyz);')
            // glitter under the sun that is drawn in the sky
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uSunC*(1.-oFoam)*(pow(max(dot(reflect(-oV,oN),uSunS),0.),420.)*2.6+pow(max(dot(reflect(-oV,oN),uSunS),0.),40.)*.09);');
        };
        mat.customProgramCacheKey = () => 'ocean';
      }
      const u = mat.userData.u; u.uBed.value = bed; u.uBedR.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); uni.uSeaY.value = W.seaY;
      const o = new T.Mesh(g, mat); o.position.y = W.seaY; o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = -1;
      W.group.add(o);
      W.sea = o;
    },
    update(dt, cam) {
      uni.uOT.value += Math.min(dt, 0.1);
      mat.userData.u.uX.value = Math.round(cam.x / this.step) * this.step; // whole steps, so vertices stay on the same water
    },

    // ---- a few gulls gliding over the water (one draw call) ----
    gulls(W, color = '#e8ecee', count = 7) {
      const p = [], tri = (...v) => p.push(...v);
      for (const s of [-1, 1]) { tri(0.16, 0, 0, -0.16, 0, 0, 0.05, 0.02, s * 0.62); tri(-0.16, 0, 0, -0.14, 0.02, s * 0.58, 0.05, 0.02, s * 0.62); tri(0.05, 0.02, s * 0.62, -0.14, 0.02, s * 0.58, -0.22, 0, s * 1.2); }
      tri(0.42, 0, 0, -0.1, 0.06, 0.09, -0.1, 0.06, -0.09); tri(0.42, 0, 0, -0.1, -0.07, 0, -0.1, 0.06, 0.09); tri(0.42, 0, 0, -0.1, 0.06, -0.09, -0.1, -0.07, 0); tri(-0.1, 0.03, 0.08, -0.1, 0.03, -0.08, -0.5, 0.02, 0);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); W.own.push(g);
      const m = new T.MeshBasicMaterial({ color, side: T.DoubleSide }), uT = { value: 0 }; W.own.push(m);
      m.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float i=float(gl_InstanceID), a=abs(position.z), on=smoothstep(-.2,.6,sin(uT*.5+i*2.1)); transformed.y+=a*(.18+on*.5*sin(uT*7.5+i*1.7-a*1.1)); }`); };
      m.customProgramCacheKey = () => 'gulls';
      const o = new T.InstancedMesh(g, m, count); o.frustumCulled = false; W.group.add(o); W.birds = o; o.userData.uT = uT; W.own.push(o);
    },
    fly(o, t, cam, seaY, W) {
      o.userData.uT.value = t;
      for (let i = 0; i < o.count; i++) {
        const R = 9 + i * 2.3, w = (i % 2 ? -1 : 1) * (0.17 + (i % 3) * 0.03), a = t * w + i * 2.4, cx = i * 31; // each bird circles its own spot; spots repeat along the beach
        const x = cx + Math.round((cam.x + 40 - cx) / 217) * 217 + Math.cos(a) * R, z = (seaY == null && i % 2 ? -1 : 1) * (24 + (i * 7) % 20) + Math.sin(a) * R, y = (seaY == null ? W.wideY(x) + 7 : seaY + 9) + (i * 3) % 7 + Math.sin(t * 0.4 + i) * 1.2;
        _e.set(0, -a - Math.sign(w) * Math.PI / 2, 0); _e.x = -Math.sign(w) * 0.3; _e.order = 'YXZ';
        _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.setScalar(0.9)); o.setMatrixAt(i, _m);
      }
      o.instanceMatrix.needsUpdate = true;
    },
  };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
})();
