/* =========================================================
   Character renderer — the parkour hero, drawn procedurally
   from the reference design: black curly hair, red hoodie with
   the white chevron logo, black zip vest with grey sleeves,
   black joggers with red stripes & cargo pockets, red/white
   high-top sneakers, fingerless gloves, headphones on the neck,
   a backpack and a smartwatch.

   A light 2-bone skeleton is posed per animation state:
   idle, run, jump, djump (flip), fall, land, slide, climb,
   win, lose, and ride (skate / scooter / bike).
   Units: ~100 px tall at scale 1, feet at (0,0), facing +x.
   ========================================================= */
(function () {
  const U = PK.U;
  const SKIN = '#e0a47c', SKIN_D = '#c4845d', SKIN_L = '#f0bf98';
  const HAIR = '#16100e', HAIR_H = '#3d2b24';
  const THIGH = 19, SHIN = 19, UARM = 15, FARM = 14, TORSO = 30;

  const joint = (o, a, len) => ({ x: o.x + Math.sin(a) * len, y: o.y + Math.cos(a) * len });

  function ik(o, t, l1, l2, bend) {
    const dx = t.x - o.x, dy = t.y - o.y;
    const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
    const base = Math.atan2(dx, dy);
    const A = Math.acos(U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1), -1, 1));
    const a1 = base + bend * A;
    const k = joint(o, a1, l1);
    return [a1, Math.atan2(t.x - k.x, t.y - k.y)];
  }

  // ------------------------------------------------------------------
  // Pose: relative joint angles for each animation state
  // ------------------------------------------------------------------
  function pose(state, t, p) {
    const P = { lean: 0.05, bob: 0, hipY: null, hF: 0.06, kF: 0, hB: -0.06, kB: 0, sF: 0.2, eF: 0.35, sB: -0.2, eB: 0.35, head: 0, rot: 0, expr: 'smile' };
    switch (state) {
      case 'idle': {
        const b = Math.sin(t * 2.4);
        P.bob = b * 0.9;
        P.sF = 0.16 + b * 0.04; P.sB = -0.12 - b * 0.04;
        P.hF = 0.1; P.hB = -0.1;
        // occasional look around
        P.head = Math.sin(t * 0.7) > 0.85 ? -0.12 : 0;
        break;
      }
      case 'run': {
        const ph = p.phase || t * 11;
        const s = Math.sin(ph), c = Math.cos(ph);
        const sp = U.clamp(p.speed == null ? 1 : p.speed, 0.2, 1.5);
        const amp = 0.45 + 0.4 * Math.min(1, sp);
        P.hF = s * amp; P.hB = -s * amp;
        P.kF = -Math.max(0, c) * 1.5 * amp - 0.12;
        P.kB = -Math.max(0, -c) * 1.5 * amp - 0.12;
        P.sF = -s * amp * 1.1; P.sB = s * amp * 1.1;
        P.eF = 1.4; P.eB = 1.4;
        P.bob = -Math.abs(c) * 3.2 * sp;
        P.lean = 0.1 + 0.16 * Math.min(1.4, sp);
        P.expr = sp > 1.15 ? 'focus' : 'smile';
        break;
      }
      case 'jump':
        P.hF = 0.95; P.kF = -1.45; P.hB = -0.25; P.kB = -1.0;
        P.sF = 2.5; P.eF = 0.35; P.sB = -0.9; P.eB = 0.9; P.lean = 0.12; P.hipY = -43;
        P.expr = 'joy';
        break;
      case 'djump': {
        P.hF = 1.7; P.kF = -2.3; P.hB = 1.35; P.kB = -2.1;
        P.sF = 1.25; P.eF = 1.5; P.sB = 1.0; P.eB = 1.5; P.lean = 0.35; P.hipY = -40;
        P.rot = p.flip || 0;
        P.expr = 'joy';
        break;
      }
      case 'fall': {
        const w = Math.sin(t * 14) * 0.18;
        P.hF = 0.45; P.kF = -0.5; P.hB = -0.35; P.kB = -0.8;
        P.sF = 2.3 + w; P.eF = 0.3; P.sB = -2.0 - w; P.eB = 0.4; P.lean = 0.0; P.hipY = -42;
        P.expr = 'shock';
        break;
      }
      case 'land':
        P.hF = 0.75; P.kF = -1.45; P.hB = -0.1; P.kB = -1.35;
        P.sF = 0.7; P.eF = 0.8; P.sB = -0.5; P.eB = 0.6; P.lean = 0.35;
        break;
      case 'slide':
        P.lean = -1.15; P.hipY = -13;
        P.hF = 1.5; P.kF = -0.05; P.hB = 0.85; P.kB = -1.95;
        P.sF = 1.4; P.eF = 0.3; P.sB = -1.45; P.eB = -0.15;
        P.head = 0.6; P.expr = 'focus';
        break;
      case 'climb': {
        const c = Math.sin(t * 9);
        P.lean = 0.1; P.hipY = -42;
        P.sF = 2.85 + c * 0.32; P.eF = 0.35; P.sB = 2.85 - c * 0.32; P.eB = 0.35;
        P.hF = 0.75 + c * 0.45; P.kF = -1.35; P.hB = 0.75 - c * 0.45; P.kB = -1.35;
        P.head = -0.25; P.expr = 'focus';
        break;
      }
      case 'win': {
        const j = Math.abs(Math.sin(t * 6));
        P.bob = -j * 10;
        P.sF = 2.75 + Math.sin(t * 12) * 0.1; P.eF = 0.2; P.sB = -2.7; P.eB = -0.2;
        P.hF = 0.15 + j * 0.3; P.kF = -j * 0.6; P.hB = -0.15; P.kB = -j * 0.6;
        P.expr = 'joy';
        break;
      }
      case 'lose': {
        P.rot = -Math.min(1, t * 2.2) * 1.4;
        P.sF = 2.4 + Math.sin(t * 18) * 0.4; P.sB = -2.2 - Math.sin(t * 18) * 0.4;
        P.hF = 0.6; P.kF = -0.4; P.hB = -0.5; P.kB = -0.5; P.hipY = -42;
        P.expr = 'shock';
        break;
      }
      case 'ride-skate': {
        const s = Math.sin(t * 3) * 0.04;
        P.hF = 0.38; P.kF = -0.38; P.hB = -0.38; P.kB = -0.3;
        P.sF = 0.95 + s; P.eF = 0.6; P.sB = -0.75 - s; P.eB = 0.5; P.lean = 0.18 + (p.speed || 0) * 0.08;
        P.expr = p.speed > 1.2 ? 'focus' : 'smile';
        break;
      }
      case 'ride-scooter':
        P.hF = 0.08; P.kF = -0.1; P.hB = -0.55; P.kB = -0.75; P.lean = 0.25;
        P.ikHands = { x: 26, y: -50 };
        P.expr = 'smile';
        break;
      case 'ride-bike': {
        P.hipY = -40; P.lean = 0.55;
        const a = p.phase || t * 8;
        P.ikFeet = [{ x: 8 + Math.cos(a) * 8, y: -2 + Math.sin(a) * 8 }, { x: 8 + Math.cos(a + Math.PI) * 8, y: -2 + Math.sin(a + Math.PI) * 8 }];
        P.ikHands = { x: 34, y: -46 };
        P.expr = 'focus';
        break;
      }
    }
    return P;
  }

  // ------------------------------------------------------------------
  // Part painters
  // ------------------------------------------------------------------
  function limb(ctx, a, b, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  function drawShoe(ctx, ank, ang, S, far) {
    ctx.save();
    ctx.translate(ank.x, ank.y);
    ctx.rotate(-(ang) * 0.6);
    const up = far ? U.shade(S.upper, -0.18) : S.upper;
    // high-top collar
    U.rr(ctx, -5, -7, 10, 9, 3);
    ctx.fillStyle = S.dark; ctx.fill();
    // upper
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(-7, 4, -6, 5);
    ctx.lineTo(13, 5);
    ctx.quadraticCurveTo(15, 1, 10, -1);
    ctx.lineTo(4, -4);
    ctx.closePath();
    ctx.fillStyle = up; ctx.fill();
    // accent panel
    ctx.beginPath();
    ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.lineTo(9, 3); ctx.lineTo(-5, 3); ctx.closePath();
    ctx.fillStyle = far ? U.shade(S.accent, -0.2) : S.accent; ctx.fill();
    // sole
    U.rr(ctx, -7, 4, 21, 4, 2);
    ctx.fillStyle = S.sole; ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-7, 7, 21, 1);
    // laces
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(7, -1); ctx.moveTo(2, -4); ctx.lineTo(5, -2); ctx.stroke();
    ctx.restore();
  }

  function drawLeg(ctx, hip, a1, a2, O, far) {
    const knee = joint(hip, a1, THIGH), ank = joint(knee, a2, SHIN);
    const pc = far ? U.shade(O.pants.main, -0.25) : O.pants.main;
    ctx.lineCap = 'round';
    limb(ctx, hip, knee, 14, pc);
    limb(ctx, knee, ank, 12.5, pc);
    // red side stripe
    const st = far ? U.shade(O.pants.stripe, -0.25) : O.pants.stripe;
    ctx.lineCap = 'butt';
    const off = (p, a, d) => ({ x: p.x + Math.cos(a) * d, y: p.y - Math.sin(a) * d });
    limb(ctx, off(hip, a1, -3.5), off(knee, a1, -3.5), 2.6, st);
    limb(ctx, off(knee, a2, -3), off(ank, a2, -3), 2.4, st);
    if (!far) {
      // cargo pocket
      ctx.save();
      const mid = { x: (hip.x + knee.x) / 2, y: (hip.y + knee.y) / 2 };
      ctx.translate(mid.x, mid.y);
      ctx.rotate(-a1);
      U.rr(ctx, -3.5, -4, 8, 9, 1.5);
      ctx.fillStyle = U.shade(O.pants.main, 0.12); ctx.fill();
      ctx.fillStyle = st; ctx.fillRect(-3.5, -4, 8, 2);
      ctx.restore();
    }
    // jogger cuff
    ctx.lineCap = 'round';
    const cuff = joint(knee, a2, SHIN - 3);
    limb(ctx, cuff, ank, 10, U.shade(pc.startsWith('#') ? O.pants.main : '#222', -0.35));
    drawShoe(ctx, ank, a2, O.shoes, far);
  }

  function drawHand(ctx, p, O, far) {
    const g = O.gloves;
    ctx.fillStyle = far ? U.shade(g.main, -0.2) : g.main;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2); ctx.fill();
    // fingertips (fingerless gloves)
    ctx.fillStyle = far ? SKIN_D : SKIN;
    ctx.beginPath(); ctx.arc(p.x + 2.6, p.y + 2.2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = g.accent;
    ctx.fillRect(p.x - 3, p.y - 1, 6, 1.6);
  }

  function drawArm(ctx, sh, a1, a2, O, far, front) {
    const el = joint(sh, a1, UARM), wr = joint(el, a2, FARM);
    const top = O.top;
    const sleeve = far ? U.shade(top.sleeve, -0.22) : top.sleeve;
    ctx.lineCap = 'round';
    if (top.type === 'tee') {
      limb(ctx, sh, joint(sh, a1, 9), 10.5, far ? U.shade(top.main, -0.2) : top.main);
      limb(ctx, joint(sh, a1, 8), el, 8, far ? SKIN_D : SKIN);
      limb(ctx, el, wr, 7.5, far ? SKIN_D : SKIN);
    } else {
      limb(ctx, sh, el, 9.5, sleeve);
      limb(ctx, el, wr, 8.5, sleeve);
      // hoodie-coloured cuff
      limb(ctx, joint(el, a2, FARM - 4), joint(el, a2, FARM - 1), 9.5, far ? U.shade(top.main, -0.25) : top.main);
    }
    // smartwatch on far wrist, wristband on front wrist
    const w = joint(el, a2, FARM - 2.5);
    if (!front) {
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(w.x, w.y, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d6cdf';
      ctx.fillRect(w.x - 1.6, w.y - 1.6, 3.2, 3.2);
    } else if (O.wrist) {
      ctx.lineWidth = 3.4; ctx.strokeStyle = O.wrist.a;
      ctx.beginPath(); ctx.arc(w.x, w.y, 4.4, 0, Math.PI * 2); ctx.stroke();
      if (O.wrist.b !== O.wrist.a) {
        ctx.strokeStyle = O.wrist.b; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(w.x, w.y, 4.4, 0, Math.PI * 2); ctx.stroke();
      }
    }
    drawHand(ctx, wr, O, far);
  }

  function drawTorso(ctx, O) {
    // local coords: hip at (0,0), neck at (0,-TORSO)
    const top = O.top;
    const T = TORSO;
    // body
    ctx.beginPath();
    ctx.moveTo(-12, 3);
    ctx.lineTo(13, 3);
    ctx.quadraticCurveTo(16, -T * 0.55, 13, -T + 1);
    ctx.quadraticCurveTo(0, -T - 4, -12, -T + 1);
    ctx.quadraticCurveTo(-15, -T * 0.5, -12, 3);
    ctx.closePath();
    const g = ctx.createLinearGradient(-12, 0, 14, 0);
    g.addColorStop(0, U.shade(top.main, -0.25));
    g.addColorStop(0.55, top.main);
    g.addColorStop(1, U.shade(top.main, 0.08));
    ctx.fillStyle = g;
    ctx.fill();
    if (top.type === 'tee' && top.stripe) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = top.stripe;
      for (let y = -T + 4; y < 4; y += 7) ctx.fillRect(-16, y, 32, 3);
      ctx.restore();
    }
    // ribbed waistband
    ctx.fillStyle = U.shade(top.main, -0.3);
    U.rr(ctx, -12.5, -2, 26, 6, 2.5); ctx.fill();
    if (top.type === 'hoodie') {
      // white tee peeking under the hoodie
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(-11, 2.5, 23, 2.5);
      // vest panels
      ctx.fillStyle = top.vest;
      ctx.beginPath();
      ctx.moveTo(-12.5, 1); ctx.lineTo(-4.5, 1); ctx.lineTo(-3.5, -T + 2); ctx.quadraticCurveTo(-11, -T + 1, -13, -T + 4);
      ctx.quadraticCurveTo(-15, -T * 0.5, -12.5, 1); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8.5, 1); ctx.lineTo(13.5, 1); ctx.quadraticCurveTo(16, -T * 0.55, 13, -T + 2); ctx.lineTo(8, -T + 1); ctx.closePath(); ctx.fill();
      // zippers
      ctx.strokeStyle = '#c9cdd2'; ctx.lineWidth = 1;
      ctx.setLineDash([1.4, 1.2]);
      ctx.beginPath(); ctx.moveTo(-4.3, 0); ctx.lineTo(-3.6, -T + 3); ctx.moveTo(8.3, 0); ctx.lineTo(8.1, -T + 2); ctx.stroke();
      ctx.setLineDash([]);
      // vest pocket
      ctx.strokeStyle = U.shade(top.vest, 0.25); ctx.lineWidth = 0.8;
      ctx.strokeRect(9.5, -11, 3.5, 6);
    }
    // chevron logo
    ctx.save();
    ctx.translate(2.2, -T * 0.42);
    ctx.fillStyle = top.logo;
    ctx.beginPath();
    ctx.moveTo(0, -6.5); ctx.lineTo(6.2, 5); ctx.lineTo(3.4, 5); ctx.lineTo(0, -1.2); ctx.lineTo(-3.4, 5); ctx.lineTo(-6.2, 5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1.6, 5); ctx.lineTo(0, 2.4); ctx.lineTo(1.6, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    // backpack strap
    if (O.backpack) {
      ctx.strokeStyle = U.shade(O.backpack.main, 0.05); ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(6, -T + 1); ctx.quadraticCurveTo(9, -T * 0.5, 7, -7); ctx.stroke();
      ctx.fillStyle = O.backpack.accent; ctx.fillRect(5.8, -T * 0.62, 3.8, 3.6);
      ctx.fillStyle = '#cfd4da'; ctx.fillRect(6.2, -T * 0.4, 3, 2);
    }
  }

  function drawBackpack(ctx, O) {
    const b = O.backpack;
    U.rr(ctx, -22, -TORSO + 1, 13, 24, 4.5);
    ctx.fillStyle = b.main; ctx.fill();
    U.rr(ctx, -23, -TORSO + 12, 8, 10, 3);
    ctx.fillStyle = U.shade(b.main, -0.2); ctx.fill();
    ctx.fillStyle = b.accent;
    ctx.fillRect(-21, -TORSO + 5, 11, 2.2);
    ctx.fillRect(-21.5, -TORSO + 15, 6, 1.6);
  }

  function drawHood(ctx, O) {
    if (O.top.type !== 'hoodie') {
      // collar
      ctx.strokeStyle = U.shade(O.top.main, -0.2); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(1, -TORSO + 1, 5, 0.2, Math.PI - 0.2); ctx.stroke();
      return;
    }
    ctx.fillStyle = U.shade(O.top.main, -0.12);
    ctx.beginPath(); ctx.ellipse(-6, -TORSO + 1, 10, 6.5, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = U.shade(O.top.main, -0.4);
    ctx.beginPath(); ctx.ellipse(-4, -TORSO + 1, 6, 3.5, -0.2, 0, Math.PI * 2); ctx.fill();
  }

  function drawHeadphones(ctx, O) {
    if (!O.phones) return;
    const ph = O.phones;
    ctx.strokeStyle = ph.band; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(1, -TORSO - 1, 8.5, 0.1, Math.PI - 0.1); ctx.stroke();
    // back cup
    ctx.fillStyle = U.shade(ph.band, -0.2);
    ctx.beginPath(); ctx.ellipse(-7, -TORSO + 1, 3.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    // front cup
    ctx.fillStyle = ph.band;
    ctx.beginPath(); ctx.ellipse(8, -TORSO + 1.5, 4.8, 6, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ph.ring; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(8, -TORSO + 1.5, 3.4, 4.5, 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(8, -TORSO - 0.5); ctx.lineTo(9.6, -TORSO + 3); ctx.lineTo(6.4, -TORSO + 3); ctx.closePath(); ctx.fill();
  }

  const CURLS = [
    [-12, -5, 6], [-9, -11, 6.5], [-3, -15, 6.8], [4, -15, 6.5], [10, -11, 5.8], [13, -6, 4.6],
    [-14, 1, 5], [-12, 6, 4.2], [-6, -8, 5], [1, -10, 5], [7, -8, 4.5], [-15, -3, 4.5],
  ];

  function drawHead(ctx, O, expr, t, state) {
    // neck
    ctx.fillStyle = SKIN_D;
    ctx.fillRect(-3.5, 4, 8, 7);
    // back hair volume
    ctx.fillStyle = HAIR;
    ctx.beginPath(); ctx.ellipse(-3, -3, 15, 15, 0, 0, Math.PI * 2); ctx.fill();
    // face
    const g = ctx.createRadialGradient(5, -1, 2, 2, 0, 17);
    g.addColorStop(0, SKIN_L);
    g.addColorStop(1, SKIN);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(2, 0, 13.5, 14.5, 0, 0, Math.PI * 2); ctx.fill();
    // jaw / chin
    ctx.beginPath(); ctx.ellipse(6, 7, 8, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    // ear
    ctx.fillStyle = SKIN_D;
    ctx.beginPath(); ctx.ellipse(-6.5, 1.5, 3.2, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.ellipse(-6.2, 1.5, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    // hair top: curly cluster
    const capOn = !!O.cap;
    for (let i = 0; i < CURLS.length; i++) {
      const c = CURLS[i];
      if (capOn && c[1] < -6) continue;
      ctx.fillStyle = HAIR;
      ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = HAIR_H; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(c[0] - 0.5, c[1] - 0.5, c[2] * 0.55, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
    }
    // fringe curls on forehead
    if (!capOn) {
      ctx.fillStyle = HAIR;
      [[5, -11, 4], [10, -9, 3.5], [0, -12, 4]].forEach((c) => { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); });
    }
    // sideburn
    ctx.fillStyle = HAIR;
    ctx.fillRect(-4.5, -5, 3, 6);

    // ---- face features (3/4 view, facing +x) ----
    const blink = (Math.sin(t * 1.3) > 0.985 && state !== 'lose') ? 0.15 : 1;
    const eye = (x, y, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(x, y, 3 * s, 3.4 * s * blink, 0, 0, Math.PI * 2); ctx.fill();
      if (blink > 0.5) {
        ctx.fillStyle = '#4a2a17';
        ctx.beginPath(); ctx.arc(x + 0.8 * s, y + 0.2, 2.1 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#120a06';
        ctx.beginPath(); ctx.arc(x + 1 * s, y + 0.2, 1.1 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x + 1.6 * s, y - 0.8, 0.7 * s, 0, Math.PI * 2); ctx.fill();
      }
    };
    eye(8, -1, 1);
    eye(0.5, -1, 0.82);
    // brows
    ctx.strokeStyle = HAIR; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    ctx.beginPath();
    if (expr === 'focus') {
      ctx.moveTo(5.5, -6.5); ctx.lineTo(11, -5); ctx.moveTo(-2, -5.5); ctx.lineTo(2.5, -6.2);
    } else if (expr === 'shock') {
      ctx.moveTo(5.5, -8.5); ctx.quadraticCurveTo(8.5, -10, 11, -8); ctx.moveTo(-2, -7.5); ctx.quadraticCurveTo(0.5, -9, 2.5, -8);
    } else {
      ctx.moveTo(5.5, -6.5); ctx.quadraticCurveTo(8.5, -8, 11, -6.5); ctx.moveTo(-2, -6); ctx.quadraticCurveTo(0.5, -7, 2.5, -6.5);
    }
    ctx.stroke();
    // nose
    ctx.strokeStyle = SKIN_D; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(12.5, 0); ctx.quadraticCurveTo(15, 3.5, 12.5, 4.5); ctx.stroke();
    // cheeks
    ctx.fillStyle = 'rgba(230,110,90,0.25)';
    ctx.beginPath(); ctx.arc(9, 5, 2.6, 0, Math.PI * 2); ctx.fill();
    // mouth
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#7a3324';
    if (expr === 'joy') {
      ctx.fillStyle = '#7a2a1c';
      ctx.beginPath(); ctx.moveTo(3.5, 7); ctx.quadraticCurveTo(8, 13.5, 12, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4.5, 7, 6.5, 1.8);
    } else if (expr === 'shock') {
      ctx.fillStyle = '#6b2418';
      ctx.beginPath(); ctx.ellipse(8, 9, 2.2, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    } else if (expr === 'focus') {
      ctx.beginPath(); ctx.moveTo(4.5, 8.5); ctx.lineTo(10.5, 8); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(3.8, 7); ctx.quadraticCurveTo(8, 11, 11.5, 7); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(4.6, 7.4); ctx.quadraticCurveTo(8, 9.6, 10.8, 7.4); ctx.closePath(); ctx.fill();
    }
    // sunglasses
    if (O.glasses) {
      const G = O.glasses;
      ctx.fillStyle = G.lens; ctx.strokeStyle = G.frame; ctx.lineWidth = 1.2;
      if (G.style === 'visor') {
        ctx.beginPath(); ctx.moveTo(-2.5, -4.5); ctx.lineTo(13, -4.8); ctx.quadraticCurveTo(13, 1.5, 9, 2); ctx.lineTo(-2, 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(8.3, -1, 4.2, G.style === 'aviator' ? 3.8 : 3.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0.5, -1, 3.4, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(3.8, -2); ctx.lineTo(4.2, -2); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(-6, -1); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(9.5, -2.5, 1.4, 0.8, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    // cap
    if (O.cap) {
      const C = O.cap;
      ctx.fillStyle = C.main;
      ctx.beginPath(); ctx.ellipse(0, -8, 15, 10.5, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-15, -8.5, 30, 2.5);
      ctx.fillStyle = C.brim;
      ctx.beginPath();
      if (C.reverse) { ctx.ellipse(-16, -7, 9, 2.8, 0.15, 0, Math.PI * 2); }
      else { ctx.ellipse(16, -7.2, 10, 2.8, -0.1, 0, Math.PI * 2); }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.ellipse(2, -13, 6, 3, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.brim; ctx.beginPath(); ctx.arc(0, -18.5, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    // dizzy stars when losing
    if (state === 'lose') {
      ctx.fillStyle = '#ffd54f';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        star(ctx, Math.cos(a) * 16, -20 + Math.sin(a) * 4, 3.2);
      }
    }
  }

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  // ------------------------------------------------------------------
  // Main draw
  // ------------------------------------------------------------------
  /**
   * @param ctx canvas context
   * @param x,y feet position
   * @param s scale
   * @param facing 1 or -1
   * @param state animation state
   * @param t time in current state (s)
   * @param p extra params {phase, speed, flip}
   * @param O resolved outfit (PK.Items.outfit)
   * @param vehicle optional vehicle item (when riding)
   */
  function draw(ctx, x, y, s, facing, state, t, p, O, vehicle) {
    p = p || {};
    let st = state;
    if (vehicle) { st = "ride-" + vehicle.kind; if (vehicle.kind === "bike") p = Object.assign({}, p, { phase: p.wheel || 0 }); }
    const P = pose(st, t, p);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * facing, s);
    ctx.lineJoin = 'round';

    let root = { x: 0, y: 0 };
    if (vehicle) {
      PK.Vehicles.draw(ctx, vehicle, p.wheel || 0, p.speed || 0, t);
      if (vehicle.kind === 'skate') root = { x: 0, y: -11 };
      else if (vehicle.kind === 'scooter') root = { x: -4, y: -13 };
      else root = { x: -10, y: -20 };
    }
    ctx.translate(root.x, root.y);
    if (P.rot) {
      ctx.translate(0, -48);
      ctx.rotate(P.rot);
      ctx.translate(0, 48);
    }

    // leg angles (absolute) + auto hip height so feet touch the ground
    let aF1 = P.hF + P.lean * 0.25, aF2 = aF1 + P.kF;
    let aB1 = P.hB + P.lean * 0.25, aB2 = aB1 + P.kB;
    let hipY = P.hipY;
    if (hipY == null) {
      const reach = (a1, a2) => Math.cos(a1) * THIGH + Math.cos(a2) * SHIN;
      hipY = -Math.max(reach(aF1, aF2), reach(aB1, aB2)) - 6;
    }
    const hip = { x: 0, y: hipY + P.bob };
    if (P.ikFeet) {
      [aF1, aF2] = ik(hip, P.ikFeet[0], THIGH, SHIN, 1);
      [aB1, aB2] = ik(hip, P.ikFeet[1], THIGH, SHIN, 1);
    }
    const neck = { x: hip.x + Math.sin(P.lean) * TORSO, y: hip.y - Math.cos(P.lean) * TORSO };
    const shF = { x: U.lerp(hip.x, neck.x, 0.85) + Math.cos(P.lean) * 4, y: U.lerp(hip.y, neck.y, 0.85) + Math.sin(P.lean) * 4 };
    const shB = { x: U.lerp(hip.x, neck.x, 0.85) - Math.cos(P.lean) * 6, y: U.lerp(hip.y, neck.y, 0.85) - Math.sin(P.lean) * 6 };
    let sF1 = P.lean + P.sF, sF2 = sF1 + P.eF, sB1 = P.lean + P.sB, sB2 = sB1 + P.eB;
    if (P.ikHands) {
      [sF1, sF2] = ik(shF, P.ikHands, UARM, FARM, -1);
      [sB1, sB2] = ik(shB, { x: P.ikHands.x - 2, y: P.ikHands.y - 1 }, UARM, FARM, -1);
    }

    // shadow-side parts first
    if (O.backpack) {
      ctx.save(); ctx.translate(hip.x, hip.y); ctx.rotate(P.lean); drawBackpack(ctx, O); ctx.restore();
    }
    drawArm(ctx, shB, sB1, sB2, O, true, false);
    drawLeg(ctx, hip, aB1, aB2, O, true);
    drawLeg(ctx, hip, aF1, aF2, O, false);

    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(P.lean);
    drawTorso(ctx, O);
    drawHood(ctx, O);
    ctx.restore();

    // head
    ctx.save();
    const hc = { x: neck.x + Math.sin(P.lean) * 14 + Math.cos(P.lean) * 1.5, y: neck.y - Math.cos(P.lean) * 14 };
    ctx.translate(hc.x, hc.y);
    ctx.rotate(P.lean * 0.45 + P.head);
    drawHead(ctx, O, P.expr, t, state);
    ctx.restore();

    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(P.lean);
    drawHeadphones(ctx, O);
    ctx.restore();

    drawArm(ctx, shF, sF1, sF2, O, false, true);
    ctx.restore();
  }

  PK.Character = { draw, pose, star };
})();
