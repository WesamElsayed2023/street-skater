/* =========================================================
   Stage — renderer, sky, sun, lamps, chase camera, hero, FX
   and the small 3D previews used by the menus.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U;
  const { S, X, Y, HW } = PK.WorldUnits;

  const TIERS = {
    low: { px: 0.6e6, samples: 0, vol: true, steps: 8, volDiv: 3, shadow: 1024, every: 3, lights: 2, tex: 512, lod: 0.6 },
    medium: { px: 1.0e6, samples: 0, vol: true, steps: 13, volDiv: 2, shadow: 1536, every: 2, lights: 4, tex: 1024, lod: 0.8 },
    high: { px: 2.1e6, samples: 4, vol: true, steps: 24, volDiv: 2, shadow: 3072, every: 1, lights: 8, tex: 1024, lod: 1 },
  };

  const SKY_FRAG = `
    varying vec3 d; uniform vec3 top,mid,hor,sunC,sun; uniform float t,stars,kind,disc;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){ vec3 r=normalize(d); float y=max(r.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.22,y)); c=mix(c,top,smoothstep(.12,.75,y));
      float s=max(dot(r,sun),0.); c+=sunC*(pow(s,12.)*.03+pow(s,48.)*.18);
      if(stars>.01){ vec2 q=vec2(atan(r.z,r.x)*70.,asin(r.y)*70.); vec2 g=floor(q); float k=h(g); vec2 o=fract(q)-.5-(vec2(h(g+3.),h(g+7.))-.5)*.7; c+=vec3(.8,.9,1.)*step(.93,k)*smoothstep(.09,.0,length(o))*(1.+3.*h(g+1.))*stars*smoothstep(.05,.3,y); }
      if(r.y>.01){ vec2 q=r.xz/(r.y+.12)*1.1; float cl=fbm(q+t*.012); float cl2=fbm(q*1.0+sun.xz*.22+t*.012); float m=smoothstep(.62,.86,cl)*smoothstep(.02,.2,r.y); float li=clamp((cl-cl2)*3.+.45,0.,1.); vec3 cc=mix(hor*.8,vec3(1.05)+sunC*.12,li); c=mix(c,cc,m*.45); }
      c+=sunC*disc*(smoothstep(.9994,.9997,s)*14.+pow(s,900.)*2.6+pow(s,160.)*.5);
      float a=atan(r.z,r.x), e=r.y;
      if(kind<1.5){ for(int L=0;L<3;L++){ float f=float(L); float w=26.+f*16.; float id=floor(a*w); float hh=(.05+.17*pow(h(vec2(id,f+2.)),2.))*(1.15-f*.28); if(e<hh&&e>-.2){ vec3 b=mix(mid*.5,hor*.85,.75-f*.27); vec2 g=vec2(fract(a*w)*6.,e*150.); vec2 gi=floor(g); float on=step(.72,h(gi+id*3.1+f*17.)); vec2 gf=fract(g); on*=step(.25,gf.x)*step(gf.x,.8)*step(.3,gf.y)*step(gf.y,.8); b=mix(b,mid*.55,on*.35); c=b; } } }
      else if(kind<2.5){ c=mix(c,mix(hor,mid,.45)*.8,smoothstep(.02,-.004,e)); } // haze where the sea (js/gfx/ocean.js) meets the sky
      else if(kind<3.5){ float p1=max(0.,.20-abs(a-.26)*.62), p2=max(0.,.13-abs(a+.17)*.6), p3=max(0.,.1-abs(a-.56)*.62); float du=.035+.02*sin(a*7.)+.012*sin(a*17.+1.); float pp=max(p1,max(p2,p3)); if(e<pp) c=mix(hor*.62,mid*.42,step(0.,a-.26*step(p2,p1)-.0))*(.92+.08*step(.5,fract(e*160.))); if(e<du) c=mix(hor*.75,mid*.5,.4+.3*sin(a*9.)); }
      else { for(int L=0;L<3;L++){ float f=float(L); float m=(kind>4.5? .30:.15)*(1.-f*.3)*(.35+.9*fbm(vec2(a*(3.+f*2.5)+f*9.,f))) + (kind>4.5?0.:.02*n(vec2(a*220.,f))); if(e<m){ vec3 b=mix(hor,mid*.42,.32+f*.27); if(kind>4.5){ float sn=smoothstep(.42,.6,fbm(vec2(a*42.,e*26.+f))+ (e/m-.55)); b=mix(b,mix(hor,vec3(.75,.85,1.),.5)*(.55+.45*n(vec2(a*30.+e*22.,f))),sn*.75); } c=b; } } }
      gl_FragColor=vec4(max(c,0.),1.); }`;

  const Stage = (PK.Stage = {
    ok: false, tier: null, res: 1, view: 0, yaw: 0, pitch: 0,

    init(cv) {
      this.cv = cv;
      try {
        this.R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false });
      } catch (e) {
        document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;z-index:999;display:grid;place-items:center;background:#0f1b33;color:#fff;text-align:center;padding:30px;font:700 20px Tahoma">اللعبة ثلاثية الأبعاد تحتاج WebGL2 — حدّث المتصفح أو فعّل تسريع العتاد</div>');
        return;
      }
      const R = this.R;
      R.toneMapping = T.NoToneMapping; R.info.autoReset = false;
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      this.post = new PK.Post(R);
      this.scene = new T.Scene();
      this.scene.fog = new T.FogExp2('#888888', 0.01);
      this.cam = new T.PerspectiveCamera(62, 1, 0.12, 600);
      this.sun = new T.DirectionalLight('#ffffff', 3); this.sun.castShadow = true;
      const c = this.sun.shadow.camera; c.left = -34; c.right = 46; c.top = 40; c.bottom = -34; c.near = 1; c.far = 190; this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.045;
      this.fill = new T.DirectionalLight('#ffffff', 0.5); this.hemi = new T.HemisphereLight('#ffffff', '#443322', 0.5);
      this.scene.add(this.sun, this.sun.target, this.fill, this.fill.target, this.hemi);
      this.pool = [];
      this.skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() }, sunC: { value: new T.Color() }, sun: { value: new T.Vector3(1, 0.4, 0.3).normalize() }, t: { value: 0 }, stars: { value: 0 }, kind: { value: 1 }, disc: { value: 1 } };
      this.sky = new T.Mesh(new T.SphereGeometry(500, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY_FRAG }));
      this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
      this.pmrem = new T.PMREMGenerator(R);

      this.hero = new PK.Hero(); this.scene.add(this.hero.root); this.hero.root.visible = false;
      const sh = PK.GeoKit.canvasTex(64, 64, (g) => { const a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, 'rgba(0,0,0,.85)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); });
      this.blob = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, color: 0 })); this.blob.rotation.x = -Math.PI / 2; this.scene.add(this.blob);
      this.fx = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshBasicMaterial({ color: 0xffffff }), 500); this.fx.frustumCulled = false; this.fx.setColorAt(0, new T.Color()); this.fx.count = 0; this.scene.add(this.fx);
      this.texts = new Map();
      this.ok = true;
      this.bindDrag();
      this.setQuality(PK.Save.data.settings.quality);
      this.view = PK.Save.data.settings.view | 0;
    },

    // ------------------------------------------------------
    // Quality: "auto" starts from a guess, then follows the frame rate
    // ------------------------------------------------------
    setQuality(q) {
      this.auto = !TIERS[q];
      const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      let gpu = '';
      try { const g = this.R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); gpu = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (_) {}
      const weak = /Intel(?!.*Arc)|SwiftShader|Basic Render|Radeon\(TM\) Graphics|Mali|Adreno/i.test(gpu);
      this.applyTier(this.auto ? (mobile ? 'low' : weak ? 'medium' : 'high') : q);
    },
    applyTier(name) {
      const Q = TIERS[name];
      this.tier = name; this.Q = Q; this.res = 1; this.ft = 0; this.fn = 0;
      if (!this.texLocked) { PK.Tex.size = Q.tex; PK.Tex.aniso = name === 'high' ? 8 : 4; this.texLocked = true; }
      this.post.samples = Q.samples; this.post.steps = Q.steps; this.post.volDiv = Q.volDiv; this.post.volumetric = Q.vol;
      this.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      this.pool.forEach((l) => this.scene.remove(l));
      this.pool = Array.from({ length: Q.lights }, () => { const l = new T.PointLight('#fff', 0, 15, 1.7); this.scene.add(l); return l; });
      this.resize();
    },
    resize(ifChanged) {
      if (!this.ok) return;
      const cv = this.R.domElement, w = Math.max(1, cv.clientWidth || window.innerWidth), h = Math.max(1, cv.clientHeight || window.innerHeight), dpr = Math.min(2, window.devicePixelRatio || 1);
      const k = Math.min(dpr, Math.sqrt(this.Q.px / (w * h))) * this.res;
      const rw = Math.max(2, Math.round(w * k)), rh = Math.max(2, Math.round(h * k));
      if (ifChanged && cv.width === rw && cv.height === rh) return;
      this.mf = true; // the menu street skips every other frame: make sure the next one is drawn
      this.R.setPixelRatio(1); this.R.setSize(rw, rh, false);
      this.post.setSize(this.R.domElement.width, this.R.domElement.height);
      this.cam.aspect = w / h; this.portrait = h > w * 1.1;
    },
    /** Camera fov is vertical. Keep the width sensible too: tall phones still see both
        sides of the street, ultra-wide monitors do not get a fish-eye. */
    fitFov(fov) {
      const R = Math.PI / 360, a = this.cam.aspect, wide = Math.atan(Math.tan(fov * R) * a) / R;
      return Math.atan(Math.tan(U.clamp(wide, 46, 114) * R) / a) / R;
    },
    adapt(dt) {
      if (!this.auto || document.hidden || dt > 0.25) return;
      this.ft += dt; this.fn++;
      if (this.fn < 75) return;
      const ms = (this.ft / this.fn) * 1000; this.ft = this.fn = 0;
      if (this.warm-- > 0) return;
      if (ms > 23) {
        if (this.res > 0.72) { this.res *= 0.85; this.resize(); }
        else if (this.tier !== 'low') this.applyTier(this.tier === 'high' ? 'medium' : 'low');
        else if (this.res > 0.5) { this.res *= 0.88; this.resize(); }
        this.warm = 1;
      }
    },

    // ------------------------------------------------------
    // World / mood
    // ------------------------------------------------------
    load(L, ch) {
      if (this.world) this.world.dispose();
      const W = (this.world = new PK.World(this.R, L, ch));
      this.scene.add(W.group);
      PK.Audio.ambience(L === this.menuL ? null : ch.key);
      const m = (this.mood = W.mood), u = this.skyU;
      u.top.value.set(m.top); u.mid.value.set(m.mid); u.hor.value.set(m.hor); u.sunC.value.set('#fffaf0').multiplyScalar(Math.min(1.6, m.sunI * 0.3)); u.stars.value = m.stars; u.kind.value = W.th.sky; u.disc.value = L.tint === 'storm' ? 0 : 1;
      const dir = (v, el) => v.set(Math.cos(m.az) * Math.cos(el), Math.sin(el), Math.sin(m.az) * Math.cos(el));
      // the light comes from high up; the sun in the sky is drawn lower so the player can see it down the street
      dir(this.sunDir || (this.sunDir = new T.Vector3()), m.el); dir(u.sun.value, m.sky);
      this.scene.fog.color.set(m.hor).lerp(new T.Color(m.mid), 0.45).multiplyScalar(0.8); this.scene.fog.density = m.fog;
      this.sun.color.set(m.sun); this.sun.intensity = m.sunI;
      this.fill.color.set(m.mid).lerp(new T.Color('#ffffff'), 0.5); this.fill.intensity = 0.75 * m.amb;
      this.hemi.color.set(m.mid).lerp(new T.Color('#ffffff'), 0.25); this.hemi.groundColor.set(m.hor).multiplyScalar(0.45); this.hemi.intensity = 1.5 * m.amb;
      // reflections: sky plus a few glowing "windows" so metal and wet stone have something to mirror
      const es = new T.Scene(), dome = new T.Mesh(this.sky.geometry, this.sky.material); es.add(dome);
      const r = U.rng(3), bm = [];
      for (let i = 0; i < (W.sea ? 0 : 34); i++) { const mat = new T.MeshBasicMaterial({ color: new T.Color(r() < 0.6 ? W.th.warm[i % W.th.warm.length] : W.th.neon[i % W.th.neon.length]).multiplyScalar((1 + r() * 4) * m.win) }); bm.push(mat); const b = new T.Mesh(this.blob.geometry, mat); b.position.set((r() - 0.5) * 26, r() * 9 - 1, (r() < 0.5 ? -1 : 1) * 7.4); b.lookAt(0, b.position.y, b.position.x > 0 ? 0 : 0); b.scale.set(1.1, 1.5, 1); es.add(b); }
      for (const s of W.sea ? [] : [-1, 1]) { const mat = new T.MeshBasicMaterial({ color: new T.Color(m.mid).multiplyScalar(0.16) }); bm.push(mat); const b = new T.Mesh(this.blob.geometry, mat); b.position.set(0, 2, s * 8.6); b.scale.set(70, 14, 1); b.rotation.y = s > 0 ? Math.PI : 0; es.add(b); }
      if (this.env) this.env.dispose();
      this.env = this.pmrem.fromScene(es, 0.015, 0.1, 600); bm.forEach((b) => b.dispose());
      this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.75 * m.amb + 0.12;
      // film look
      const F = this.post.final.uniforms, V = this.post.vol.uniforms;
      F.uExp.value = m.exp * 1.12; F.uBloom.value = m.bloom; F.uSat.value = m.sat * 1.1; F.uCon.value = m.con; F.uVig.value = m.vig; F.uGain.value.setRGB(...(m.gain || [1, 1, 1])); F.uShadowT.value.set(...m.shT); F.uHighT.value.set(...m.hiT);
      V.uDens.value = m.den; V.uSun.value.copy(this.sunDir); V.uSunCol.value.set(m.sun).multiplyScalar(m.sunI * m.volSun); V.uAmb.value.set(m.mid).multiplyScalar(0.10); V.uFloor.value = 0;
      this.warm = 2; this.flash = 0; this.snap = true;
      const sm = ch.key === 'forest' || ch.key === 'snow' ? Math.min(2048, this.Q.shadow) : this.Q.shadow, sh = this.sun.shadow;
      if (sh.mapSize.x !== sm) { sh.mapSize.set(sm, sm); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    },

    lights(cx, cy, cz) {
      const W = this.world, near = [];
      for (const l of W.lamps) { const d = Math.hypot(l.x - cx - 4, (l.y - cy) * 0.7, (l.z - cz) * 0.6); if (d < 34 && l.p > 0) near.push([d, l]); }
      near.sort((a, b) => a[0] - b[0]);
      const nl = PK.Post.NL, n = Math.max(nl, this.pool.length), edge = near.length > n ? near[n][0] : 34;
      const flick = PK.Game.t;
      for (let i = 0; i < n; i++) {
        const q = near[i], P = this.post.lights[i], C = this.post.lightCols[i], L = this.pool[i];
        // the last light in range is faded out, so lights never pop
        const lim = (k) => (near[k] ? near[k][0] : 34);
        if (!q) { if (P) P.w = 0; if (L) L.intensity = 0; continue; }
        const l = q[1], fl = W.th.torch && l.p > 1 && l.p < 1.2 ? 0.85 + 0.15 * Math.sin(flick * 17 + l.x) : 1;
        if (P) { const k = U.clamp((Math.min(edge, lim(nl)) - q[0]) / 5, 0, 1); P.set(l.x, l.y, l.z, l.p * k * 1.5 * fl); C.set(l.c.r, l.c.g, l.c.b); }
        if (L) { const k = U.clamp((lim(this.pool.length) - q[0]) / 5, 0, 1); L.position.set(l.x, l.y, l.z); L.color.copy(l.c); L.intensity = 20 * l.p * k * fl; }
      }
    },

    // ------------------------------------------------------
    // Camera: 0 behind the player, 1 in front, 2 from the side.
    // Drag with the mouse / finger to look around.
    // ------------------------------------------------------
    bindDrag() {
      let id = null, lx = 0, ly = 0;
      this.cv.addEventListener('pointerdown', (e) => { if (PK.Game.state !== 'playing') return; id = e.pointerId; lx = e.clientX; ly = e.clientY; this.dragging = true; });
      window.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; this.yaw = U.clamp(this.yaw - (e.clientX - lx) * 0.005, -1.5, 1.5); this.pitch = U.clamp(this.pitch + (e.clientY - ly) * 0.003, -0.35, 0.7); lx = e.clientX; ly = e.clientY; });
      const up = (e) => { if (e.pointerId === id) { id = null; this.dragging = false; } };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    },
    setView(v) { this.view = ((v % 3) + 3) % 3; this.yaw = this.pitch = 0; PK.Save.data.settings.view = this.view; PK.Save.save(); },

    camera(dt, G) {
      const P = G.player, C = this.cam, v = this.view;
      const px = X(P.x + P.w / 2), py = Y(P.y + P.h), pz = P.z * S, por = this.portrait;
      const c = this.cs || (this.cs = { x: px, y: py, z: pz, low: 0, fov: 62, sp: 0 });
      if (!P.dead) c.floor = c.y; // when he falls out of the street, watch from above instead of following
      const k = this.snap ? 1 : 0, e = (r) => (k ? 1 : 1 - Math.exp(-dt * r));
      if (!this.dragging) { this.yaw *= Math.exp(-dt * 1.6); this.pitch *= Math.exp(-dt * 1.6); }
      c.x += (px - c.x) * e(14); c.y += ((P.dead ? Math.max(py, c.floor - 0.6) : py) - c.y) * e(P.vy > 500 ? 11 : 6); c.z += (pz - c.z) * e(8);
      const under = P.sliding || G.colliders.some((s) => s.kind === 'low' && P.x + P.w > s.x - 60 && P.x < s.x + s.w && P.y + P.h > s.y + s.h);
      c.low += ((under && v !== 2 ? 1 : 0) - c.low) * e(9);
      c.sp += (U.clamp(Math.abs(P.vx) / 500, 0, 1.3) - c.sp) * e(3);
      let yaw = [0, Math.PI, Math.PI / 2][v] + this.yaw, dist = [4.7, 5.4, 4.6][v] * (por ? 1.22 : 1), hgt = [2.35, 1.9, 2.9][v] + this.pitch * 5 + (por ? 0.5 : 0);
      dist = U.lerp(dist, 3.1, c.low); hgt = U.lerp(hgt, 0.62, c.low);
      const w = G.state === 'won' ? Math.min(1, G.stateT) : 0; // circle round to the face at the finish
      if (w) { yaw = U.lerp(yaw, Math.PI * 0.82, w * w * (3 - 2 * w)); dist = U.lerp(dist, 3.6, w); hgt = U.lerp(hgt, 1.5, w); }
      const cx = c.x - Math.cos(yaw) * dist, cz = U.clamp(c.z * (v === 2 ? 0.4 : 0.82) + Math.sin(yaw) * dist, -4.5, 4.5); // never inside a house
      let cy = c.y + hgt;
      // stay above the ground and out of low ceilings
      for (const s of G.L.solids) {
        const a = X(s.x), b = X(s.x + s.w); if (cx < a - 0.3 || cx > b + 0.3 || Math.abs(cz) > 4.4) continue;
        if (s.kind === 'low') { const u = Y(s.y + s.h); if (cy > u - 0.25 && c.y < u) cy = Math.max(c.y + 0.35, u - 0.3); }
        else if (s.kind === 'ground' || s.kind === 'wall') { const t = Y(s.y) + 0.45; if (cy < t && t - c.y < 4.4) cy = t; }
      }
      { const hy = G.L.surface(cx / S, cz / S); if (hy != null) cy = Math.max(cy, Y(hy) + 0.7); }
      c.cy = c.cy == null || k ? cy : c.cy + (cy - c.cy) * e(16);
      const shx = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.012 : 0, shy = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 0.012 : 0;
      C.position.set(cx, c.cy + shy, cz + shx);
      const ahead = [4.6, 0.2, 1.2][v] * (1 - w) * Math.cos(this.yaw);
      const ly = c.y + U.lerp([1.15, 1.1, 1.0][v], 0.75, c.low) - (v === 0 ? U.clamp(-P.vy / 900, -0.6, 0.35) * 0.5 : 0) * (1 - w);
      C.up.set(0, 1, U.clamp(P.vz / 270, -1, 1) * (v === 0 ? 0.018 : 0)).normalize();
      C.lookAt(c.x + ahead * (v === 0 ? Math.cos(yaw) : 1), ly, c.z * 0.9 - (v === 0 ? Math.sin(yaw) * 2 : 0));
      const fov = (por ? 74 : [63, 58, 68][v]) + c.sp * (v === 2 ? 2 : 9) + (P.boostT > 0 ? 8 : 0);
      c.fov += (fov - c.fov) * e(5); C.fov = this.fitFov(c.fov); C.updateProjectionMatrix();
      this.snap = false;
    },

    // ------------------------------------------------------
    frame(dt, G) {
      if (!this.ok) return;
      if (G.state === 'menu' || !G.L) return this.menuFrame(dt, G);
      const P = G.player, t = G.t, W = this.world;
      this.adapt(dt);
      this.camera(dt, G);
      W.update(dt, G.time, t, this.cam.position);
      // hero
      const H = this.hero, px = X(P.x + P.w / 2), py = Y(P.y + P.h), pz = P.z * S;
      H.root.visible = true; H.setOutfit(G.outfit);
      const sp = Math.hypot(P.vx, P.vz);
      let want = P.climbing ? 0 : sp > 40 ? Math.atan2(-P.vz * 0.85, P.vx) : P.facing > 0 ? 0 : Math.PI;
      if (P.climbing) want = P.climbDir > 0 ? 0 : Math.PI;
      if (P.won) want = -Math.PI * 0.18; // look at the camera
      if (P.dead) want = P.yaw;
      let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 13);
      H.root.rotation.y = P.yaw; H.root.position.set(px + (P.climbing ? 0.08 : 0), py + (P.riding && P.ground && P.ground.kind === 'sea' ? PK.Ocean.height(px, pz) * 0.6 - 0.12 : 0), pz);
      const veh = P.riding && G.vehicle ? G.vehicle : null;
      H.pose(P.anim, P.animT, { phase: P.runPhase, speed: sp / PK.Physics.RUN, flip: P.flipT >= 0 ? Math.min(1, P.flipT / 0.45) * Math.PI * 2 : 0, wheel: P.wheel }, veh);
      H.root.rotation.x = U.clamp(P.vz / 270, -1, 1) * Math.cos(P.yaw) * (veh ? (veh.kind === 'plane' ? 0.42 : 0.2) : 0.05);
      { const up = veh && veh.kind === 'plane' && !P.onGround ? U.clamp(-P.vy / 900, -0.4, 0.4) : 0; this.pitch = U.lerp(this.pitch || 0, up, Math.min(1, dt * 7)); H.root.rotation.z = this.pitch; } // nose up, nose down
      // blob shadow shows where you will land
      let gy = null; const fx = P.x + P.w / 2, fy = P.y + P.h;
      for (const s of G.colliders) if (fx > s.x && fx < s.x + s.w && P.z > s.z0 && P.z < s.z1 && s.y >= fy - 3 && (gy === null || s.y < gy)) gy = s.y;
      { const hy = G.L.surface(fx, P.z); if (hy != null && gy !== null) gy = Math.min(gy, Math.max(hy, fy - 1)); }
      this.blob.visible = gy !== null && !P.dead;
      if (gy !== null) { const q = U.clamp(1 - (gy - fy) / 420, 0.3, 1); this.blob.position.set(px, Y(gy) + 0.03, pz); this.blob.scale.setScalar(0.65 + 0.5 * (1 - q)); this.blob.material.opacity = 0.35 + 0.5 * q; }
      this.particles(G);
      this.floatTexts(G);
      this.common(dt, t, px, py, pz, G);
    },

    menuFrame(dt, G) {
      // the menus also draw a 3D hero, so the street behind them runs at half rate
      this.md = (this.md || 0) + dt; this.mf = !this.mf; if (this.mf && this.menuL && this.menuKey === G.menuCh) return; dt = this.md; this.md = 0;
      if (this.menuKey !== G.menuCh || !this.menuL) {
        const ch = PK.Chapters[G.menuCh - 1];
        this.menuL = PK.LevelBuilder.build({ name: 'menu', seed: 77, tint: null, ops: [['start'], ['run', 900], ['up', 60, 700], ['run', 900], ['up', 60, 900], ['run', 1400], ['finish']] }, ch);
        this.menuL.signs = []; this.menuKey = G.menuCh; this.load(this.menuL, ch); this.mt = 0;
      }
      this.hero.root.visible = false; this.blob.visible = false; this.fx.count = 0;
      for (const s of this.texts.values()) s.visible = false;
      this.mt += dt;
      const x = 4 + (this.mt * 1.6) % 62, y = this.menuY = U.lerp(this.menuY == null ? 2 : this.menuY, this.world.pathY(x), Math.min(1, dt));
      this.cam.position.set(x, y + 2.3 + Math.sin(this.mt * 0.25) * 0.4, Math.sin(this.mt * 0.17) * 1.6); this.cam.up.set(0, 1, 0);
      this.cam.lookAt(x + 10, y + 2.9, Math.sin(this.mt * 0.13) * 2.4); this.cam.fov = this.fitFov(this.portrait ? 78 : 60); this.cam.updateProjectionMatrix();
      this.world.update(dt, this.mt, G.t, this.cam.position);
      this.common(dt, G.t, x + 6, y, 0, G);
    },

    common(dt, t, px, py, pz, G) {
      const u = this.skyU, m = this.mood;
      u.t.value = t; this.sky.position.copy(this.cam.position);
      // distant lightning (soft, rare)
      if (m.weather === 'rain') { if (Math.random() < dt * 0.09) this.flash = 1; this.flash *= Math.exp(-dt * 3.2); this.hemi.intensity = 1.5 * m.amb + this.flash * 2.2; }
      // sun follows the player, snapped to shadow texels so edges do not crawl
      // shadows can refresh every 2nd / 3rd frame on weaker GPUs
      const sm = this.R.shadowMap; this.tick = (this.tick || 0) + 1; sm.autoUpdate = false;
      const fresh = this.tick % (this.world.flutter || this.world.range ? Math.max(2, this.Q.every) : this.Q.every) === 0 || this.warm > 1 || !this.sun.shadow.map; if (fresh) sm.needsUpdate = true;
      const d = this.sunDir, st = 80 / this.Q.shadow * 12, sx = Math.round((px + 8) / st) * st, sy = Math.round(py / st) * st;
      if (fresh) { this.sun.target.position.set(sx, sy, 0); this.sun.position.set(sx + d.x * 95, sy + d.y * 95, d.z * 95); }
      this.fill.target.position.set(px, py, pz); this.fill.position.copy(this.cam.position).add(_v.set(0, 3, 3));
      this.post.vol.uniforms.uFloor.value = py - 2;
      this.lights(px, py, pz);
      const F = this.post.final.uniforms; F.uHurt.value = G.state === 'dead' ? Math.min(0.75, G.stateT * 1.5) : 0;
      this.R.info.reset();
      this.post.render(this.scene, this.cam, this.sun, t);
    },

    particles(G) {
      let i = 0;
      for (const p of G.particles) {
        if (i >= 500) break;
        const a = U.clamp(p.life / p.max, 0, 1), k = p.size * S * (p.fade ? 0.5 + (1 - a) * 1.2 : 0.35 + a * 0.9) * (p.fade ? a : 1);
        _q.setFromAxisAngle(_v.set(0.5, 0.7, 0.5).normalize(), p.rot || 0);
        _m.compose(_v.set(X(p.x), Y(p.y), (p.z || 0) * S), _q, _s.set(k * 1.4, p.conf ? k * 0.2 : k * 1.4, k * 1.4));
        this.fx.setMatrixAt(i, _m); this.fx.setColorAt(i, _c.set(p.color).multiplyScalar(p.fade ? 0.35 : p.conf ? 1.1 : 3)); i++;
      }
      this.fx.count = i; this.fx.instanceMatrix.needsUpdate = true; this.fx.instanceColor.needsUpdate = true;
    },
    floatTexts(G) {
      const live = new Set(G.floats);
      for (const [f, s] of this.texts) if (!live.has(f)) { this.scene.remove(s); s.material.map.dispose(); s.material.dispose(); this.texts.delete(f); }
      for (const f of G.floats) {
        let s = this.texts.get(f);
        if (!s) {
          const tx = PK.GeoKit.canvasTex(512, 96, (c) => { c.font = '900 54px Cairo, Tahoma, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.lineWidth = 11; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(f.text, 256, 50); c.fillStyle = f.color; c.fillText(f.text, 256, 50); }, true);
          s = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.scale.set(3.2, 0.6, 1); s.renderOrder = 20; this.texts.set(f, s); this.scene.add(s);
        }
        s.visible = true; s.position.set(X(f.x), Y(f.y), (f.z || 0) * S); s.material.opacity = U.clamp(f.life * 1.6, 0, 1);
      }
    },

    // ------------------------------------------------------
    // Menu previews: the same 3D hero, drawn into 2D canvases
    // ------------------------------------------------------
    preview(ctx, w, h, o) {
      if (!this.ok) return false;
      let V = this.pv;
      if (!V) {
        V = this.pv = {};
        try { V.R = new T.WebGLRenderer({ alpha: true, antialias: true }); } catch (e) { this.pv = null; return false; }
        V.R.toneMapping = T.ACESFilmicToneMapping; V.R.toneMappingExposure = 0.95; V.R.shadowMap.enabled = true; V.R.shadowMap.type = T.PCFSoftShadowMap;
        V.scene = new T.Scene(); V.cam = new T.PerspectiveCamera(30, 1, 0.1, 40);
        const key = new T.DirectionalLight('#fff1dc', 2.3); key.position.set(2.6, 3.6, 2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -1.2 });
        const rim = new T.DirectionalLight('#5cc8ff', 3); rim.position.set(-3, 2.4, -2.4); const rim2 = new T.DirectionalLight('#ffb09a', 0.9); rim2.position.set(-2, 1.4, 3.4);
        V.scene.add(key, rim, rim2, new T.HemisphereLight('#cfe0ff', '#5a4a48', 1.5));
        const es = new T.Scene(); es.background = new T.Color('#4a5470'); const pm = new T.PMREMGenerator(V.R); for (const [x, y, z, k] of [[3, 3, 2, 9], [-3, 2, -2, 6], [0, 4, 0, 6]]) { const b = new T.Mesh(new T.BoxGeometry(1.5, 1.5, 1.5), new T.MeshBasicMaterial({ color: new T.Color(k, k, k) })); b.position.set(x, y, z); es.add(b); }
        V.scene.environment = pm.fromScene(es, 0.04).texture; V.scene.environmentIntensity = 0.5;
        V.hero = new PK.Hero(); V.scene.add(V.hero.root);
        const disc = new T.Mesh(new T.CylinderGeometry(0.74, 0.8, 0.1, 48), new T.MeshStandardMaterial({ color: '#2a3350', roughness: 0.35, metalness: 0.5 })); disc.position.y = -0.05; disc.receiveShadow = true;
        const ring = new T.Mesh(new T.TorusGeometry(0.75, 0.014, 8, 64), new T.MeshBasicMaterial({ color: '#ff5a3a', toneMapped: false })); ring.rotation.x = Math.PI / 2; V.scene.add(disc, ring); V.disc = disc; V.ring = ring;
      }
      const d = Math.min(2, window.devicePixelRatio || 1), W = Math.min(1100, Math.max(16, Math.round(w * d))), H = Math.min(1100, Math.max(16, Math.round(h * d)));
      if (V.w !== W || V.h !== H) { V.R.setSize(W, H, false); V.w = W; V.h = H; }
      const hero = V.hero; hero.setOutfit(o.outfit); hero.pose(o.state, o.t, o.p, o.veh);
      hero.root.position.y = o.lift || 0; hero.root.rotation.y = o.yaw || 0;
      const asp = w / h, big = o.veh && PK.Items.motor[o.veh.kind], need = o.veh ? 2.25 : 2.15, dist = Math.max(need / 2 / Math.tan(0.2618), (big ? 2.35 : o.veh ? 1.9 : 1.6) / 2 / Math.tan(0.2618) / asp) + 0.6;
      V.cam.aspect = asp; V.cam.position.set(dist, 1.15, 0); V.cam.lookAt(0, 0.86, 0); V.cam.updateProjectionMatrix();
      V.R.render(V.scene, V.cam);
      ctx.drawImage(V.R.domElement, 0, 0, w, h);
      return true;
    },
  });
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  void HW;
})();
