/* =========================================================
   PBR texture factory — every surface (stone, rust, scratches,
   wood, brick...) is computed on the GPU at start-up, so there
   are no image files to download and the game runs offline.
   Each material gives 3 tiling maps:
     map      albedo (sRGB)
     orm      R = ambient occlusion, G = roughness, B = metalness
     normal   from the height field
   ========================================================= */
(function () {
  const T = THREE;
  const VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;

  const LIB = `
  precision highp float;
  in vec2 vUv;
  layout(location=0) out vec4 o0;
  uniform float uMode;
  vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  // value noise that repeats every "per" cells
  float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
    #define W(o) h1(mod(i+o,per)+per*7.)
    return mix(mix(W(vec2(0,0)),W(vec2(1,0)),f.x),mix(W(vec2(0,1)),W(vec2(1,1)),f.x),f.y); }
  float fbm(vec2 u, float per, int oct){ float a=.5,s=0.,n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*vn(u*per+float(i)*.37*per,per); n+=a; a*=.5; per*=2.; } return s/n; }
  // tiling voronoi: x = F1, y = border distance, zw = cell id
  vec4 voro(vec2 p, vec2 per, float jit){ vec2 n=floor(p), f=fract(p); vec2 mg,mr,mi; float md=9.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 id=mod(n+g,per); vec2 r=g+.5+(h2(id+3.7)-.5)*jit-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;mi=id;} }
    float e=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j); vec2 id=mod(n+g,per); vec2 r=g+.5+(h2(id+3.7)-.5)*jit-f; if(dot(mr-r,mr-r)>1e-5) e=min(e,dot(.5*(mr+r),normalize(r-mr))); }
    return vec4(sqrt(md),e,mi); }
  // brick layout: xy = local 0..1, zw = id ; n = bricks per tile
  vec4 brick(vec2 u, vec2 n){ vec2 p=u*n; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 id=vec2(mod(floor(p.x),n.x),row); return vec4(fract(p),id); }
  float edge(vec2 l, vec2 n, float w, float soft){ vec2 d=min(l,1.-l)/n; return smoothstep(w,w+soft,min(d.x,d.y)); }
  // long thin random scratches
  float scratch(vec2 u, float per, float seed){ float s=0.; for(int k=0;k<3;k++){ float a=float(k)*1.0; vec2 q=u+ (vn(u*4.+seed,4.)-.5)*.02; vec2 p= k==0? vec2(q.x+q.y,q.y) : k==1? vec2(q.x-q.y,q.y) : vec2(q.x+2.*q.y,q.y);
      float n=vn(vec2(p.x*per,p.y*4.+seed),per); float m=vn(u*8.+seed*3.+a,8.); s=max(s,smoothstep(.965,.995,n)*smoothstep(.45,.75,m)); } return s; }
  float sat(float x){ return clamp(x,0.,1.); }
  #define S(a,b,x) smoothstep(a,b,x)
  `;
  const MAIN = `
  void main(){ vec3 c=vec3(.5); float h=.5,r=.8,m=0.,ao=1.; surf(vUv,c,h,r,m,ao);
    if(uMode<.5) o0=vec4(max(c,0.),1.); else o0=vec4(sat(ao),clamp(r,.04,1.),sat(m),h); }`;

  // height strength (n) + metres covered by one tile (s) + GLSL body
  const SURF = {
    cobble: { n: 5.5, s: 2.4, f: `
      vec4 v=voro(u*vec2(9.,9.),vec2(9.),.62); float k=S(.0,.17,v.y); float id=h1(v.zw);
      float g=fbm(u,16.,5), g2=fbm(u+.3,6.,4); float dome=k*(1.-.35*v.x);
      h=dome*(.72+.28*id)+g*.13; float pit=S(.62,.8,fbm(u+.7,40.,3)); h-=pit*.05*k;
      vec3 st=mix(vec3(.20,.195,.19),vec3(.37,.35,.325),id); st=mix(st,vec3(.30,.235,.18),S(.55,.95,h1(v.zw+9.))*.55);
      c=st*(.62+.7*g); c=mix(vec3(.055,.05,.042)*(.7+.8*g),c,k); c=mix(c,vec3(.07,.10,.045),(1.-k)*S(.5,.7,g2)*.7);
      r=mix(.95,.62+.25*g-.12*id,k); ao=mix(.35,1.,k);` },
    slab: { n: 3.2, s: 3.0, f: `
      vec4 b=brick(u,vec2(3.,4.)); float k=edge(b.xy,vec2(3.,4.),.006,.012); float id=h1(b.zw+2.);
      float g=fbm(u,8.,6), f=fbm(u+.4,48.,3); vec4 cr=voro(u*5.+.35*fbm(u,8.,3),vec2(5.),.95);
      float crack=(1.-S(.0,.022,cr.y))*S(.52,.66,fbm(u+.2,4.,3)); h=k*(.8+.14*id)+g*.16+f*.05-crack*.4;
      c=mix(vec3(.27,.265,.26),vec3(.40,.385,.36),id)*(.55+.75*g)*(.85+.3*f); c=mix(vec3(.06),c,k); c*=1.-.75*crack;
      float st=S(.55,.75,fbm(u+.9,5.,4)); c=mix(c,c*vec3(.55,.5,.45),st*.6); r=mix(.95,.74-.18*st+.15*f,k); ao=mix(.4,1.,k)*(1.-.5*crack);` },
    asphalt: { n: 2.6, s: 4.0, f: `
      float g=fbm(u,64.,3), g2=fbm(u,5.,5); vec4 v=voro(u*90.,vec2(90.),.9); float stn=1.-S(.1,.5,v.x);
      vec4 cr=voro(u*4.+.5*fbm(u,6.,4),vec2(4.),1.); float crack=(1.-S(.0,.02,cr.y))*S(.48,.6,fbm(u+.5,3.,3));
      h=.5+stn*.28*h1(v.zw)+g*.2-crack*.8; c=vec3(.052,.054,.058)*(.6+.9*g2)+stn*h1(v.zw+4.)*vec3(.075,.073,.07);
      c*=1.-.7*crack; float tar=S(.6,.64,fbm(u+.15,3.,2)); c=mix(c,c*.55,tar); r=.86-.28*tar-.2*S(.5,.8,g2); ao=1.-.6*crack;` },
    brick: { n: 4.2, s: 2.4, f: `
      vec2 n=vec2(10.,28.); vec2 w=u+(vec2(vn(u*32.,32.),vn(u*32.+9.,32.))-.5)*.003; vec4 b=brick(w,n); float k=edge(b.xy,n,.0035,.006); float id=h1(b.zw+1.);
      float g=fbm(u,24.,5), g2=fbm(u,4.,5); float chip=S(.66,.74,fbm(u+.3,20.,3)); k*=1.-.8*chip*S(.4,.7,id);
      h=k*(.7+.2*id)+g*.22; vec3 a=mix(vec3(.25,.085,.055),vec3(.40,.17,.11),id); a=mix(a,vec3(.13,.07,.06),S(.75,.95,h1(b.zw+7.)));
      c=mix(vec3(.30,.28,.255)*(.5+.6*g),a*(.55+.85*g),k); float soot=S(.42,.72,g2); c*=1.-.5*soot; r=.88-.1*g; ao=mix(.5,1.,k);` },
    concrete: { n: 2.0, s: 4.0, f: `
      float g=fbm(u,6.,6), f=fbm(u,64.,3); float pores=S(.7,.8,fbm(u+.6,56.,2)); vec4 cr=voro(u*3.+.4*fbm(u,8.,4),vec2(3.),1.);
      float crack=(1.-S(.0,.012,cr.y))*S(.5,.62,fbm(u+.1,4.,3)); float ln=1.-S(.0,.006,abs(fract(u.y*2.+.5)-.5)/2.); vec2 hp=abs(fract(u*vec2(4.,2.))-.5); float hole=1.-S(.018,.024,length(vec2(hp.x-.25,(hp.y-.25)*2.)*vec2(1.,1.)));
      h=.6+g*.2+f*.08-pores*.12-crack*.5-ln*.25-hole*.4; float streak=S(.45,.8,fbm(vec2(u.x*1.,u.y*.125),32.,3));
      c=vec3(.33,.325,.315)*(.6+.62*g)*(.88+.2*f); c=mix(c,vec3(.12,.105,.09),streak*.5); c*=1.-.6*crack-.5*ln-.6*hole-.3*pores; r=.85-.12*streak; ao=1.-.5*max(crack,hole)-.3*ln;` },
    plaster: { n: 2.6, s: 4.0, f: `
      float g=fbm(u,8.,6), f=fbm(u,50.,4); float peel=S(.585,.605,fbm(u+.35,5.,5)); vec2 n=vec2(14.,40.); vec4 b=brick(u,n); float k=edge(b.xy,n,.0025,.004);
      h=mix(.8+f*.12+g*.1,.35+k*.2+f*.1,peel); vec3 p=vec3(.62,.60,.56)*(.75+.35*g); float dirt=S(.5,.8,fbm(vec2(u.x,u.y*.25),20.,4)); p=mix(p,p*vec3(.5,.45,.4),dirt*.6);
      c=mix(p,mix(vec3(.28,.25,.22),vec3(.34,.16,.11)*(.6+.7*h1(b.zw)),k),peel); r=.86+.08*peel; ao=1.-.35*peel*(1.-k);` },
    rust: { n: 3.4, s: 2.2, f: `
      float cor=.5+.5*sin(u.x*6.28318*9.); cor=S(.15,.85,cor); float g=fbm(u,6.,6), f=fbm(u,40.,4), g2=fbm(u+.5,14.,5);
      float ru=S(.47,.60,g*.75+g2*.35-.04+.05*(1.-cor)); float sc=scratch(u,70.,3.); ru=max(ru,sc*.4); float bl=S(.6,.75,f)*ru;
      vec3 paint=vec3(.52,.52,.52)*(.82+.25*g); vec3 rs=mix(vec3(.13,.045,.02),vec3(.42,.17,.055),f); rs=mix(rs,vec3(.55,.28,.10),S(.62,.85,g2)*.7);
      c=mix(paint,rs,ru); c=mix(c,vec3(.55,.53,.5),sc*(1.-ru)*.9); h=cor*.55+f*.05*(1.-ru)+ru*(f*.22-.05)+bl*.08-sc*.1;
      m=mix(.25,.15,ru)+sc*.7*(1.-ru); r=mix(.42+.2*f,.93,ru)-sc*.15; ao=.7+.3*cor;` },
    steel: { n: 1.6, s: 1.6, f: `
      float g=fbm(u,6.,6), f=fbm(vec2(u.x*.25,u.y),64.,3); float sc=max(scratch(u,90.,1.),scratch(u.yx+.3,120.,5.)); float w=S(.58,.72,fbm(u+.4,9.,5));
      c=vec3(.36,.37,.385)*(.75+.3*g)+f*.05; c=mix(c,vec3(.20,.085,.035)*(.6+.9*f),w*.85); c+=sc*.35; h=.5+f*.1+w*.1-sc*.35+g*.05;
      m=mix(.95,.2,w); r=mix(.30+.22*g+.1*f,.88,w)-sc*.08; ao=1.-.2*w;` },
    tread: { n: 3.6, s: 1.2, f: `
      vec2 p=u*8.; vec2 i=floor(p), q=fract(p)-.5; if(mod(i.x+i.y,2.)>.5) q=vec2(-q.y,q.x); q=mat2(.7071,.7071,-.7071,.7071)*q; float d=1.-S(.8,1.,length(q/vec2(.42,.13)));
      float g=fbm(u,6.,6), f=fbm(u,48.,3), sc=scratch(u,80.,2.); float w=S(.52,.68,fbm(u+.2,7.,5))*(1.-.7*d); h=d*.55+f*.08-sc*.15;
      c=vec3(.30,.31,.32)*(.7+.4*g)+d*.14+sc*.3; c=mix(c,vec3(.22,.09,.035)*(.6+.8*f),w); m=mix(.9,.15,w); r=mix(.42-.12*d+.2*g,.9,w); ao=.75+.25*d;` },
    wood: { n: 3.4, s: 2.4, f: `
      float n=9.; float x=u.y*n; float id=floor(x), l=fract(x); float off=h1(vec2(id,3.)); float j=abs(fract(u.x+off)-.5); float k=S(.0,.045,min(l,1.-l))*S(.0,.003,.5-j<.0?0.:.5-j);
      float gr=fbm(vec2(u.x*.125+off,u.y),80.,4); float wv=fbm(u+off,4.,4); float ring=.5+.5*sin((l*7.+wv*9.+off*20.)); float nail=1.-S(.004,.006,length(vec2(min(abs(fract(u.x+off)-.02),abs(fract(u.x+off)-.98)),(abs(l-.5)-.28)/n)));
      vec3 a=mix(vec3(.30,.19,.115),vec3(.46,.33,.215),h1(vec2(id,8.))); c=a*(.5+.6*gr+.22*ring); c=mix(c,vec3(.33,.31,.285)*(.6+.6*gr),S(.4,.75,wv)*.5); c*=mix(.12,1.,k); c=mix(c,vec3(.08,.06,.05),nail);
      h=k*.7+gr*.25+ring*.05-nail*.2; r=.8-.12*ring+.1*gr; m=nail*.7; ao=mix(.3,1.,k);` },
    sandstone: { n: 3.6, s: 3.2, f: `
      vec2 n=vec2(4.,7.); vec2 w=u+(vec2(vn(u*20.,20.),vn(u*20.+5.,20.))-.5)*.006; vec4 b=brick(w,n); float k=edge(b.xy,n,.004,.014); float id=h1(b.zw+3.);
      float g=fbm(u,8.,6), f=fbm(u,48.,4), la=fbm(vec2(u.x*.125,u.y),32.,3); float er=S(.55,.75,fbm(u+.6,10.,5)); h=k*(.75+.15*id)+g*.2+la*.14-er*.2;
      c=mix(vec3(.55,.38,.22),vec3(.70,.52,.33),id)*(.55+.5*g+.25*la); c=mix(vec3(.30,.20,.12),c,k); c*=1.-.25*er; r=.9-.08*f; ao=mix(.45,1.,k)*(1.-.2*er);` },
    sand: { n: 2.4, s: 5.0, f: `
      float w=fbm(u,4.,5); float rp=.5+.5*sin((u.y*24.+w*3.)*6.28318); float f=fbm(u,90.,2), g=fbm(u,5.,5); h=rp*.4*S(.3,.7,g)+g*.5+f*.12; c=mix(vec3(.56,.40,.24),vec3(.76,.60,.40),g*.7+rp*.2)*(.85+.25*f); r=.96;` },
    dirt: { n: 3.4, s: 4.0, f: `
      float g=fbm(u,5.,6), f=fbm(u,70.,3), g2=fbm(u+.4,7.,5), w=fbm(u,9.,3); vec4 v=voro(u*24.,vec2(24.),.9); float st=(1.-S(.10,.30,v.x))*S(.68,.86,h1(v.zw)); float damp=S(.5,.72,g2);
      float cr=abs(fbm(u*1.+.13,6.,5)-.5); float root=(1.-S(.0,.014,cr))*S(.5,.62,fbm(u+.7,3.,3)); vec4 l=voro(u*17.+w*.5,vec2(17.),1.); float lf=(1.-S(.12,.2,length(vec2(l.x,0.))))*step(.74,h1(l.zw+5.)); float bl=fbm(vec2(u.x,u.y*4.),32.,3);
      c=mix(vec3(.17,.105,.06),vec3(.40,.275,.165),g*.75+f*.3); c*=mix(1.,.62,damp); c=mix(c,vec3(.34,.31,.27)*(.65+.6*h1(v.zw+3.)),st); c=mix(c,vec3(.20,.135,.08),root*.7); c=mix(c,mix(vec3(.34,.15,.05),vec3(.42,.30,.10),h1(l.zw+8.))*(.6+.6*bl),lf*.8);
      h=g*.55+f*.16+st*.32+root*.2+lf*.1; r=.95-.18*damp; ao=(.72+.28*g)*(1.-.25*damp);` },
    forestfloor: { n: 4.2, s: 3.4, f: `
      float g=fbm(u,5.,6), b1=fbm(vec2(u.x*4.,u.y),32.,3), b2=fbm(vec2(u.x,u.y*4.),32.,3), sel=S(.4,.6,fbm(u+.2,12.,3)); float b=mix(b1,b2,sel); float d=S(.55,.68,fbm(u+.4,6.,5)), cl=S(.5,.7,fbm(u+.8,9.,4));
      vec4 l=voro(u*20.+fbm(u,9.,3)*.5,vec2(20.),1.); float lf=(1.-S(.12,.21,l.x))*step(.66,h1(l.zw+5.)); vec4 k=voro(u*38.,vec2(38.),.9); float clv=(1.-S(.1,.3,k.x))*cl;
      c=mix(vec3(.045,.085,.018),vec3(.215,.31,.075),b*g*1.75); c=mix(c,vec3(.12,.24,.055)*(.6+.7*h1(k.zw)),clv*.7); c=mix(c,mix(vec3(.13,.085,.05),vec3(.27,.19,.11),b),d*.85); c=mix(c,mix(vec3(.33,.15,.05),vec3(.44,.33,.10),h1(l.zw+8.))*(.6+.5*b),lf*(.35+.55*d));
      h=b*.75*(1.-d*.8)+g*.3+lf*.12+clv*.1; r=.94; ao=.48+.6*b;` },
    oak: { n: 5.5, s: 2.6, f: `
      float w=fbm(u,5.,4), a=abs(fbm(vec2(u.x*5.+(w-.5)*.5,u.y),4.,5)-.5)*2., b=abs(fbm(vec2(u.x*3.+.4,u.y+(w-.5)*.2),8.,4)-.5)*2.; float k=S(.02,.3,a)*(.55+.45*S(.02,.22,b)); float f=fbm(vec2(u.x*4.,u.y),24.,4), g=fbm(u+.3,4.,5); float hc=1.-S(.0,.05,abs(fbm(vec2(u.x,u.y*3.)+.6,8.,3)-.5)); k*=1.-.08*hc;
      c=mix(vec3(.055,.038,.026),mix(vec3(.25,.185,.13),vec3(.37,.31,.245),g),k*(.35+.85*f)); c=mix(c,mix(vec3(.09,.13,.035),vec3(.22,.28,.09),f),S(.55,.7,fbm(u+.6,5.,5))*.65*S(.1,.6,k)); c=mix(c,vec3(.42,.43,.37),S(.68,.76,fbm(u+.15,11.,4))*.4*k); h=k*.8+f*.25; r=.93; ao=mix(.32,1.,k);` },
    mossrock: { n: 3.6, s: 3.0, f: `
      float g=fbm(u,5.,6), f=fbm(u,48.,4); vec4 v=voro(u*3.+.7*fbm(u,6.,5),vec2(3.),1.); float cr=(1.-S(.0,.02,v.y))*S(.45,.6,fbm(u+.2,4.,3)); float ms=S(.5,.64,fbm(u+.5,5.,5)*.8+f*.2);
      c=mix(vec3(.17,.17,.16),vec3(.40,.39,.36),g*.8+f*.3); c=mix(c,vec3(.45,.45,.40),S(.62,.72,fbm(u+.8,14.,4))*.4); c*=1.-.7*cr; c=mix(c,mix(vec3(.06,.10,.02),vec3(.20,.28,.07),f),ms*.9); h=g*.7+f*.15-cr*.4+ms*(.1+f*.3); r=mix(.8,.97,ms); ao=1.-.6*cr;` },
    snow: { n: 1.5, s: 4.0, f: `
      float g=fbm(u,4.,6), f=fbm(u,64.,3); float sp=S(.93,.99,vn(u*180.,180.)); h=g*.9+f*.1; c=mix(vec3(.60,.70,.84),vec3(.90,.93,.97),S(.25,.7,g))*(.92+.1*f); r=.72-.5*sp; ao=.8+.2*g;` },
    snowfield: { n: 2.3, s: 5.0, f: `
      float g=fbm(u,3.,6), w=fbm(u+.3,4.,4), f=fbm(u,70.,3); float rp=.5+.5*sin(6.2832*(u.y*13.+u.x*3.)+w*13.); rp*=S(.42,.62,fbm(u+.6,3.,4)); vec4 v=voro(u*30.,vec2(30.),.9); float cl=(1.-S(.08,.3,v.x))*step(.86,h1(v.zw)); float sp=S(.93,.99,vn(u*200.,200.));
      h=g*.85+rp*.10+f*.10+cl*.16; c=mix(vec3(.66,.75,.88),vec3(.93,.95,.98),S(.25,.68,g+rp*.08+cl*.1))*(.93+.1*f); r=.74-.42*sp; ao=.8+.2*g;` },
    alprock: { n: 4.0, s: 3.0, f: `
      float g=fbm(u,4.,6), f=fbm(u,50.,4), st=fbm(vec2(u.x,u.y*4.)+g*.2,6.,4); vec4 v=voro(u*4.+.8*fbm(u,6.,5),vec2(4.),1.); float cr=1.-S(.0,.035,v.y);
      c=mix(vec3(.17,.175,.19),vec3(.43,.42,.41),st*.6+f*.45)*(.75+.5*h1(v.zw)); c*=1.-.6*cr; h=g*.6+st*.35+f*.15-cr*.45; r=.88; ao=1.-.55*cr;` },
    alp: { n: 6.0, s: 1.0, f: `
      float a=1.,s=0.,t=0.,w=1.; for(int i=0;i<5;i++){ float q=exp2(float(i)); float n=1.-abs(2.*fbm(u+float(i)*.23,4.*q,3)-1.)*1.6; n=clamp(n,0.,1.); n*=n; s+=n*a*w; t+=a; w=clamp(n*1.5,.25,1.); a*=.52; } s/=t;
      float st=fbm(vec2(u.x,u.y*4.)+s*.12,5.,5); h=s*1.1+st*.12; c=vec3(clamp(s*.65+st*.5,0.,1.)); r=.9; ao=1.;` },
    ice: { n: 1.1, s: 4.0, f: `
      float g=fbm(u,5.,6); vec4 v=voro(u*4.+.6*fbm(u,6.,4),vec2(4.),1.); float cr=1.-S(.0,.03,v.y); vec4 v2=voro(u*9.+.4*fbm(u,8.,4),vec2(9.),1.); cr=max(cr,.5*(1.-S(.0,.02,v2.y)));
      float fr=S(.5,.75,g); c=mix(vec3(.16,.36,.52),vec3(.55,.76,.88),fr*.7+cr*.5); h=.5-cr*.3+fr*.1; r=.07+.35*fr+.2*cr; ao=1.;` },
    grass: { n: 4.0, s: 3.0, f: `
      float g=fbm(u,5.,6), b1=fbm(vec2(u.x,u.y*.25),128.,3), b2=fbm(vec2(u.x*.25,u.y),128.,3); float b=max(b1,b2); float d=S(.6,.72,fbm(u+.4,6.,5)); h=b*.8*(1.-d)+g*.3;
      c=mix(vec3(.045,.085,.02),vec3(.17,.26,.055),b*g*1.6); c=mix(c,vec3(.17,.115,.07)*(.6+.7*b),d); r=.92; ao=.5+.6*b;` },
    moss: { n: 4.6, s: 2.8, f: `
      vec4 v=voro(u*vec2(7.),vec2(7.),.75); float k=S(.0,.13,v.y); float id=h1(v.zw); float g=fbm(u,6.,6), f=fbm(u,60.,3); float ms=S(.46,.6,g*.8+(1.-k)*.22+f*.1);
      c=mix(vec3(.16,.155,.14),vec3(.31,.295,.26),id)*(.6+.7*f); c=mix(vec3(.04,.035,.03),c,k); c=mix(c,mix(vec3(.05,.10,.018),vec3(.17,.25,.05),f),ms); h=k*(.6+.25*id)*(1.-ms*.35)+ms*(.35+f*.35)+f*.1; r=mix(.75,.97,ms); ao=mix(.4,1.,max(k,ms*.8));` },
    palmbark: { n: 4.5, s: 2.2, f: `
      float w=fbm(u,5.,4); float y=u.y*9.+(w-.5)*.55; float q=fract(y), id=h1(vec2(mod(floor(y),9.),4.)); float ring=S(.0,.16,q)*S(1.,.93,q); float fib=fbm(vec2(u.x*4.,u.y),10.,5), g=fbm(u,7.,5);
      c=mix(vec3(.13,.09,.06),mix(vec3(.36,.28,.20),vec3(.50,.42,.33),id),ring*(.4+.75*fib)); c=mix(c,vec3(.40,.39,.34),S(.55,.75,g)*.45*ring); c*=1.-.35*S(.6,.72,fib); h=ring*(.5+.25*q)+fib*.3; r=.93; ao=mix(.45,1.,ring);` },
    bark: { n: 6.0, s: 2.6, f: `
      float w=fbm(u,5.,4); vec4 v=voro(vec2(u.x*14.+w*2.,u.y*4.),vec2(14.,4.),.9); float k=S(.0,.24,v.y); float g=fbm(vec2(u.x,u.y*.25),48.,4), f=fbm(u,6.,5); h=k*.8+g*.3; c=mix(vec3(.05,.034,.024),vec3(.24,.165,.11),k*(.4+.7*g)); c=mix(c,vec3(.10,.16,.04),S(.56,.72,f)*.7*k); r=.93; ao=mix(.3,1.,k);` },
  };

  const cache = {};
  let quad, scene, cam;

  function pass(R, mat, target) {
    quad.material = mat;
    R.setRenderTarget(target);
    R.render(scene, cam);
  }
  function rt(size, srgb, half) {
    const t = new T.WebGLRenderTarget(size, size, {
      type: half ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false,
      wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping,
      minFilter: half ? T.LinearFilter : T.LinearMipmapLinearFilter, magFilter: T.LinearFilter,
      generateMipmaps: !half, anisotropy: half ? 1 : Tex.aniso,
      colorSpace: srgb ? T.SRGBColorSpace : T.NoColorSpace,
    });
    return t;
  }
  const raw = (frag, uniforms) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  let copyMat, normMat;

  const Tex = (PK.Tex = {
    SURF,
    size: 1024, aniso: 8,
    /** Returns {map, orm, normal, scale}. Baked once per material. */
    get(R, name) {
      if (cache[name]) return cache[name];
      const D = SURF[name];
      if (!quad) {
        scene = new T.Scene(); cam = new T.Camera();
        quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
        copyMat = raw('precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o=vec4(texture(t,vUv).rgb,1.); }', { t: { value: null } });
        normMat = raw(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float px,n;
          float H(vec2 d){ return texture(t,vUv+d*px).a; }
          void main(){ float x=(H(vec2(1,0))-H(vec2(-1,0)))+.5*(H(vec2(1,1))-H(vec2(-1,1))+H(vec2(1,-1))-H(vec2(-1,-1)));
            float y=(H(vec2(0,1))-H(vec2(0,-1)))+.5*(H(vec2(1,1))-H(vec2(1,-1))+H(vec2(-1,1))-H(vec2(-1,-1)));
            o=vec4(normalize(vec3(-x*n,-y*n,1.))*.5+.5,1.); }`, { t: { value: null }, px: { value: 0 }, n: { value: 1 } });
      }
      const size = this.size;
      const old = R.getRenderTarget(), ac = R.autoClear; R.autoClear = true;
      const m = raw(LIB + `void surf(vec2 u, inout vec3 c, inout float h, inout float r, inout float m, inout float ao){ ${D.f} }` + MAIN, { uMode: { value: 0 } });
      const A = rt(size, true), O = rt(size), N = rt(size), tmp = rt(size, false, true);
      pass(R, m, A);
      m.uniforms.uMode.value = 1; pass(R, m, tmp);
      copyMat.uniforms.t.value = tmp.texture; pass(R, copyMat, O);
      normMat.uniforms.t.value = tmp.texture; normMat.uniforms.px.value = 1 / size; normMat.uniforms.n.value = D.n * (size / 1024); pass(R, normMat, N);
      R.setRenderTarget(old); R.autoClear = ac;
      tmp.dispose(); m.dispose();
      return (cache[name] = { map: A.texture, orm: O.texture, normal: N.texture, scale: 1 / D.s });
    },
  });

  // ---------------------------------------------------------
  // Material with world-space texturing: UVs come from the world
  // position, so thousands of scaled copies never stretch.
  // opts: tint, local (moving objects), wet, snowTop, rough, emissive
  // ---------------------------------------------------------
  Tex.material = function (R, name, o) {
    o = o || {};
    const t = Tex.get(R, name);
    const m = new T.MeshStandardMaterial({
      map: t.map, normalMap: t.normal, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm,
      roughness: o.rough || 1, metalness: 1, color: o.tint || 0xffffff,
      normalScale: new T.Vector2(o.bump || 1, o.bump || 1), envMapIntensity: o.env || 1,
    });
    const scale = (o.scale || 1) * t.scale;
    m.onBeforeCompile = (s) => {
      s.uniforms.uTS = { value: scale };
      s.uniforms.uWet = Tex.uWet;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTS; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <uv_vertex>', `
          mat4 iM = modelMatrix;
          #ifdef USE_INSTANCING
            iM = modelMatrix * instanceMatrix;
          #endif
          vec3 wp_ = ${o.local ? 'position*vec3(length(iM[0].xyz),length(iM[1].xyz),length(iM[2].xyz))' : '(iM*vec4(position,1.)).xyz'};
          vec3 wn_ = ${o.local ? 'normal' : 'normalize(mat3(iM)*normal)'};
          vec3 an_ = abs(wn_);
          vec2 tuv_ = ${o.mesh ? 'uv*vec2(max(1.,floor(3.14159*length(iM[0].xyz)*uTS+.5)),length(iM[1].xyz)*uTS)' : '' + (o.top ? 'wp_.xz' : '(an_.y>.6 ? wp_.xz : an_.x>an_.z ? wp_.zy : wp_.xy)') + '*uTS'};
          vMapUv = tuv_; vNormalMapUv = tuv_; vRoughnessMapUv = tuv_; vMetalnessMapUv = tuv_; vAoMapUv = tuv_;
          vWP = (iM*vec4(position,1.)).xyz; vWN = normalize(mat3(iM)*normal);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uWet; varying vec3 vWP; varying vec3 vWN;
          float hN(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
          float nN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hN(i),hN(i+vec2(1,0)),f.x),mix(hN(i+vec2(0,1)),hN(i+vec2(1,1)),f.x),f.y); }
          float gPud=0.;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          // large-scale variation hides the tiling
          vec2 mq = abs(vWN.y)>.6 ? vWP.xz : vWP.xy+vWP.zz;
          float mac = nN(mq*.23)*.6+nN(mq*.9)*.4; diffuseColor.rgb *= .72+.56*mac;
          ${o.wet ? 'gPud = uWet*smoothstep(.5,.66,nN(vWP.xz*.55)*.7+nN(vWP.xz*1.9)*.3)*step(.6,vWN.y); diffuseColor.rgb *= 1.-.45*max(gPud,uWet*.4);' : ''}
          ${o.snowTop ? 'float sn = smoothstep(.35,.75,vWN.y+ (nN(mq*2.)-.5)*.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.88,.96), sn);' : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          ${o.wet ? 'normal = normalize(mix(normal, nonPerturbedNormal, gPud*.93));' : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          ${o.wet ? 'roughnessFactor = mix(roughnessFactor*(1.-.35*uWet), .05, gPud);' : ''}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          ${o.wet ? 'metalnessFactor *= 1.-gPud;' : ''}`);
    };
    m.customProgramCacheKey = () => ['pbr', !!o.local, !!o.wet, !!o.snowTop, !!o.mesh, !!o.top].join();
    return m;
  };
  Tex.uWet = { value: 0 };
})();
