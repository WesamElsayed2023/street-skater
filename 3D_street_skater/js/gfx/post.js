/* =========================================================
   Film pipeline. The scene is drawn in HDR, then:
     1. Volumetric light — rays are marched through the air and
        test the sun's shadow map (light shafts), plus analytic
        glow around the nearest lamps and neon signs.
     2. Emissive bloom — 6-level blur of the bright pixels.
     3. Colour grading — film tone curve, split toning, lift /
        gamma / gain, vignette and grain.
   ========================================================= */
(function () {
  const T = THREE;
  const VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
  const HEAD = 'precision highp float; precision highp int; in vec2 vUv; out vec4 o;\n';
  const mk = (f, u, extra) => new T.RawShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: HEAD + f, uniforms: u, depthTest: false, depthWrite: false }, extra));
  const NL = 8;

  const VOL = `
  uniform sampler2D tDepth, tShadow; uniform mat4 uInvPV, uShadowM; uniform vec3 uCam, uSun, uSunCol, uAmb; uniform float uDens, uTime, uHasShadow, uFloor; uniform int uSteps;
  uniform vec4 uL[${NL}]; uniform vec3 uLC[${NL}];
  float unpack(vec4 v){ return dot(v, vec4(255./256.*vec3(1.,1./256.,1./65536.),1./16777216.)); }
  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float lit(vec3 p){ vec4 s=uShadowM*vec4(p,1.); vec3 c=s.xyz/s.w; if(uHasShadow<.5||any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.) return .55; return step(c.z-.002, unpack(texture(tShadow,c.xy))); }
  float hg(float c,float g){ float g2=g*g; return (1.-g2)/pow(1.+g2-2.*g*c,1.5)*.0796; }
  void main(){
    float d=texture(tDepth,vUv).r; vec4 q=uInvPV*vec4(vec3(vUv,d)*2.-1.,1.); vec3 wp=q.xyz/q.w; vec3 rd=wp-uCam; float len=length(rd); rd/=len; float L=min(len,75.);
    float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime*7.)*37.,vec2(.06711056,.00583715))));
    vec3 acc=vec3(0.); float tr=1.; float prev=0.; float ph=hg(dot(rd,uSun),.72)*1.0+hg(dot(rd,uSun),.15)*.55;
    for(int i=0;i<uSteps;i++){ float f=(float(i)+jit)/float(uSteps); float t=L*f*f*.35+L*f*.65; float ds=t-prev; prev=t; vec3 p=uCam+rd*t;
      float n=.45+1.1*n3(p*vec3(.22,.35,.22)+vec3(-uTime*.25,uTime*.05,uTime*.1)); float den=uDens*n*(.55+.9*exp(-max(0.,p.y-uFloor)*.09));
      float s=den*ds; acc+=tr*s*(uSunCol*lit(p)*ph*6.+uAmb); tr*=exp(-s*.5); }
    // closed-form glow of each lamp integrated along the view ray
    for(int i=0;i<${NL};i++){ vec3 q0=uCam-uL[i].xyz; float b=dot(rd,q0), c=dot(q0,q0); float s=1./sqrt(max(c-b*b,.012)); float a=s*(atan((min(len,90.)+b)*s)-atan(b*s)); acc+=uLC[i]*a*uDens*uL[i].w; }
    o=vec4(acc,tr); }`;

  const BLUR = `uniform sampler2D t,tDepth; uniform vec2 px; uniform float uNear,uFar;
  float ld(vec2 u){ float z=texture(tDepth,u).r; return uNear*uFar/(uFar-z*(uFar-uNear)); }
  void main(){ float d0=ld(vUv); vec4 s=vec4(0.); float w=0.; for(int i=-3;i<=3;i++){ vec2 u=vUv+px*float(i)*1.0; float k=exp(-float(i*i)*.16)*max(1e-3,exp(-abs(ld(u)-d0)/(.06*d0+.15))); s+=texture(t,u)*k; w+=k; } o=s/w; }`;

  const DOWN = `uniform sampler2D t; uniform vec2 px; uniform float uFirst;
  vec3 S(vec2 d){ vec3 c=texture(t,vUv+d*px).rgb; if(uFirst>.5){ c=min(c,vec3(40.)); float l=max(c.r,max(c.g,c.b)); float k=clamp(l-.75,0.,.9); k=k*k/3.6; c*=max(k,l-1.2)/max(l,1e-4); c/=1.+max(c.r,max(c.g,c.b))*.06; } return c; }
  void main(){ vec3 a=S(vec2(-.5))+S(vec2(.5))+S(vec2(-.5,.5))+S(vec2(.5,-.5)); vec3 b=S(vec2(-1.5))+S(vec2(1.5))+S(vec2(-1.5,1.5))+S(vec2(1.5,-1.5)); o=vec4(max(a*.17+b*.08,0.),1.); }`;
  const UP = `uniform sampler2D t; uniform vec2 px; uniform float k;
  void main(){ vec3 s=texture(t,vUv).rgb*4.; for(int i=-1;i<=1;i+=2){ s+=texture(t,vUv+vec2(i,0)*px).rgb*2.+texture(t,vUv+vec2(0,i)*px).rgb*2.; s+=texture(t,vUv+vec2(i,i)*px).rgb+texture(t,vUv+vec2(i,-i)*px).rgb; } o=vec4(s/16.*k,1.); }`;

  const FINAL = `uniform sampler2D tScene,tVol,tBloom; uniform float uTime,uExp,uFxaa,uBloom,uVolOn,uSat,uCon,uVig,uGrain,uHurt,uAspect,uCA; uniform vec3 uLift,uGain,uShadowT,uHighT;
  vec3 film(vec3 v){ // AgX-like film curve
    const mat3 A=mat3(.842479,.0784336,.0792237,.0423283,.878469,.0791661,.0423757,.0784336,.879142); const mat3 B=mat3(1.19688,-.0980209,-.0990297,-.0528969,1.1519,-.0989612,-.0529716,-.0980435,1.15107);
    v=A*max(v,1e-8); v=clamp((log2(v)+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; v=B*v; return clamp(v,0.,1.); }
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float L1(vec3 c){ float l=dot(c,vec3(.299,.587,.114)); return sqrt(l/(1.+l)); }
  void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec2 ca=c*r2*uCA;
    vec3 s=vec3(texture(tScene,vUv-ca).r,texture(tScene,vUv).g,texture(tScene,vUv+ca).b);
    if(uFxaa>.5){ // edge smoothing when MSAA is off
      vec2 px=1./vec2(textureSize(tScene,0));
      #define LU(d) L1(texture(tScene,vUv+d*px).rgb)
      float nw=LU(vec2(-1,-1)),ne=LU(vec2(1,-1)),sw=LU(vec2(-1,1)),se=LU(vec2(1,1)),m=L1(s); float mn=min(m,min(min(nw,ne),min(sw,se))),mx=max(m,max(max(nw,ne),max(sw,se)));
      if(mx-mn>.06){ vec2 dr=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float q=max((nw+ne+sw+se)*.03,.008); dr=clamp(dr/(min(abs(dr.x),abs(dr.y))+q),-6.,6.)*px; s=.5*(texture(tScene,vUv+dr*-.1667).rgb+texture(tScene,vUv+dr*.1667).rgb); }
    }
    if(uVolOn>.5){ vec4 v=texture(tVol,vUv); s=s*v.a+v.rgb; }
    s+=texture(tBloom,vUv).rgb*uBloom; s*=uExp;
    s=film(s);
    // grade: contrast, split tone, lift/gain, saturation (display space)
    s=mix(vec3(.5),s,uCon); float l=dot(s,vec3(.2126,.7152,.0722));
    s+=uShadowT*(1.-smoothstep(0.,.55,l))+uHighT*smoothstep(.45,1.,l); s=s*uGain+uLift*(1.-s); l=dot(s,vec3(.2126,.7152,.0722)); s=mix(vec3(l),s,uSat);
    s*=1.-uVig*smoothstep(.12,.75,r2*1.6); s=mix(s,vec3(.75,.05,.03)*(l*.8+.2),uHurt*smoothstep(.05,.4,r2));
    s+=(h(gl_FragCoord.xy+fract(uTime)*611.)-.5)*uGrain*(1.2-l); o=vec4(clamp(s,0.,1.),1.); }`;

  class Post {
    constructor(R) {
      this.R = R;
      this.scene = new T.Scene(); this.cam = new T.Camera();
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
      const V = (v) => ({ value: v });
      this.lights = Array.from({ length: NL }, () => new T.Vector4(0, -999, 0, 0));
      this.lightCols = Array.from({ length: NL }, () => new T.Vector3());
      this.vol = mk(VOL, { tDepth: V(null), tShadow: V(null), uInvPV: V(new T.Matrix4()), uShadowM: V(new T.Matrix4()), uCam: V(new T.Vector3()), uSun: V(new T.Vector3()), uSunCol: V(new T.Color()), uAmb: V(new T.Color()), uDens: V(0.02), uTime: V(0), uHasShadow: V(0), uFloor: V(0), uSteps: V(24), uL: V(this.lights), uLC: V(this.lightCols) });
      this.blur = mk(BLUR, { t: V(null), tDepth: V(null), px: V(new T.Vector2()), uNear: V(0.1), uFar: V(500) });
      this.down = mk(DOWN, { t: V(null), px: V(new T.Vector2()), uFirst: V(0) });
      this.up = mk(UP, { t: V(null), px: V(new T.Vector2()), k: V(1) }, { blending: T.AdditiveBlending, transparent: true });
      this.final = mk(FINAL, { tScene: V(null), tVol: V(null), tBloom: V(null), uTime: V(0), uExp: V(1), uFxaa: V(0), uBloom: V(0.12), uVolOn: V(1), uSat: V(1.1), uCon: V(1.06), uVig: V(0.5), uGrain: V(0.045), uHurt: V(0), uAspect: V(1), uCA: V(0.004), uLift: V(new T.Color(0, 0, 0)), uGain: V(new T.Color(1, 1, 1)), uShadowT: V(new T.Vector3()), uHighT: V(new T.Vector3()) });
      this.volumetric = true; this.steps = 24; this.samples = 4; this.volDiv = 2;
    }
    dispose() {
      if (!this.main) return;
      if (this.main.depthTexture) this.main.depthTexture.dispose();
      [this.main, this.v1, this.v2, ...this.mips].forEach((t) => t.dispose());
      this.main = null;
    }
    setSize(w, h) {
      this.dispose();
      w = Math.max(16, w | 0); h = Math.max(16, h | 0);
      const H = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
      this.main = new T.WebGLRenderTarget(w, h, Object.assign({}, H, { depthBuffer: true, samples: this.samples }));
      this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
      const vw = Math.ceil(w / this.volDiv), vh = Math.ceil(h / this.volDiv);
      this.v1 = new T.WebGLRenderTarget(vw, vh, H); this.v2 = new T.WebGLRenderTarget(vw, vh, H);
      this.mips = [];
      let a = w, b = h;
      for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new T.WebGLRenderTarget(a, b, H)); }
    }
    draw(mat, target) {
      this.quad.material = mat;
      this.R.setRenderTarget(target);
      this.R.render(this.scene, this.cam);
    }
    render(scene, camera, sun, time) {
      const R = this.R, M = this.main;
      R.setRenderTarget(M); R.clear(); R.render(scene, camera);
      const ac = R.autoClear; R.autoClear = false;
      const F = this.final.uniforms;
      if (this.volumetric) {
        const u = this.vol.uniforms;
        u.tDepth.value = M.depthTexture; u.uTime.value = time; u.uSteps.value = this.steps;
        u.uInvPV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
        const sm = sun && sun.castShadow && sun.shadow.map;
        u.uHasShadow.value = sm ? 1 : 0;
        if (sm) { u.tShadow.value = sun.shadow.map.texture; u.uShadowM.value.copy(sun.shadow.matrix); }
        this.draw(this.vol, this.v1);
        const b = this.blur.uniforms;
        b.tDepth.value = M.depthTexture; b.uNear.value = camera.near; b.uFar.value = camera.far;
        b.t.value = this.v1.texture; b.px.value.set(1 / this.v1.width, 0); this.draw(this.blur, this.v2);
        b.t.value = this.v2.texture; b.px.value.set(0, 1 / this.v1.height); this.draw(this.blur, this.v1);
      }
      const d = this.down.uniforms, up = this.up.uniforms;
      let src = M;
      this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; this.draw(this.down, m); src = m; });
      for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; up.t.value = s.texture; up.px.value.set(1 / s.width, 1 / s.height); up.k.value = 0.85; this.draw(this.up, this.mips[i - 1]); }
      F.uFxaa.value = this.samples ? 0 : 1; F.tScene.value = M.texture; F.tVol.value = this.v1.texture; F.tBloom.value = this.mips[0].texture; F.uVolOn.value = this.volumetric ? 1 : 0; F.uTime.value = time;
      this.draw(this.final, null);
      R.autoClear = ac;
    }
  }
  Post.NL = NL;
  PK.Post = Post;
})();
