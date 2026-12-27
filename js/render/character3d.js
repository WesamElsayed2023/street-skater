/* =========================================================
   3D character — uses the real 3D render of the hero
   (assets/character, embedded in js/data/charAssets.js).
   The render is cut into puppet parts (head, torso, arms,
   thighs, shins) that rotate at their joints, driven by the
   same poses as the procedural renderer (PK.Character.pose):
   idle, run, jump, djump, fall, land, slide, climb, win, lose,
   ride. Shop colours are applied to the actual 3D pixels
   (hoodie, vest, sleeves, joggers, stripes, sneakers, gloves,
   headphones), so the shading of the render is kept.
   Falls back to the procedural renderer until images load.
   ========================================================= */
(function () {
  const U = PK.U;
  if (!PK.CharAssets) return;
  const K = 0.6; // asset pixels per source unit (source = 400 x 1160 cut-out)
  const OLD = 12.2; // old procedural units -> source units
  const FSCALE = 0.082; // world units per source unit at scale 1

  // Puppet parts: polygon in source coords + joint pivot
  const PARTS = {
    armB: { poly: [[92, 245], [60, 270], [40, 330], [45, 440], [25, 530], [5, 600], [20, 662], [82, 662], [82, 560], [110, 440], [114, 300]], pivot: [95, 290] },
    armF: { poly: [[278, 245], [320, 265], [358, 330], [364, 440], [372, 540], [374, 612], [330, 632], [293, 612], [298, 520], [283, 440], [276, 300]], pivot: [292, 290] },
    thighB: { poly: [[66, 556], [199, 556], [201, 650], [182, 848], [68, 848], [56, 700]], pivot: [140, 575] },
    shinB: { poly: [[60, 812], [188, 812], [178, 960], [165, 1160], [0, 1160], [0, 1050], [52, 960]], pivot: [122, 830] },
    thighF: { poly: [[191, 556], [302, 556], [327, 700], [338, 848], [210, 848], [193, 650]], pivot: [255, 575] },
    shinF: { poly: [[206, 812], [342, 812], [348, 960], [400, 1080], [400, 1160], [248, 1160], [260, 960]], pivot: [272, 830] },
    torso: { poly: [[112, 186], [278, 186], [306, 250], [292, 300], [302, 545], [308, 604], [80, 604], [90, 545], [100, 300], [84, 250]], pivot: [192, 575] },
    head: { poly: [[98, 0], [292, 0], [292, 160], [262, 198], [134, 198], [98, 160]], pivot: [190, 192] },
  };
  const NECK = [190 - 192, 192 - 575];
  const SH_B = [95 - 192, 290 - 575];
  const SH_F = [292 - 192, 290 - 575];
  const HIP_B = [140 - 192, 0];
  const HIP_F = [255 - 192, 0];
  const SOLE_B = [80, 1150], SOLE_F = [318, 1150];

  const DEF = {
    top: { main: '#d32f2f', vest: '#1c1c22', sleeve: '#d9d9de', logo: '#ffffff' },
    pants: { main: '#1d1d22', stripe: '#e53935' },
    shoes: { upper: '#f1f1f3', accent: '#e53935', dark: '#2b2b30' },
    gloves: { main: '#1d1d22', accent: '#e53935' },
    phones: { band: '#1c1c22', ring: '#e53935' },
  };

  const imgs = {};
  let ready = false;
  const base = {}; // part -> {cv, x, y, w, h}  (bbox in source units)
  const heads = {}; // expression -> {img, w, h, bw, bh, bx, by}
  const cache = new Map();

  function load() {
    let n = 0;
    const keys = Object.keys(PK.CharAssets);
    keys.forEach((k) => {
      const im = new Image();
      im.onload = () => { if (++n === keys.length) build(); };
      im.src = PK.CharAssets[k];
      imgs[k] = im;
    });
  }

  function build() {
    const body = imgs.body;
    for (const name in PARTS) {
      const P = PARTS[name];
      const xs = P.poly.map((p) => p[0]), ys = P.poly.map((p) => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(w * K); cv.height = Math.ceil(h * K);
      const c = cv.getContext('2d');
      c.scale(K, K);
      c.translate(-x, -y);
      c.beginPath();
      P.poly.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.closePath();
      c.clip();
      c.drawImage(body, 0, 0, 400, 1160);
      base[name] = { cv, x, y, w, h };
    }
    // expression heads: measure opaque bounds so they line up with the body head
    ['smile', 'focus', 'shock'].forEach((k) => {
      const im = imgs[k];
      const cv = document.createElement('canvas');
      cv.width = im.width; cv.height = im.height;
      const c = cv.getContext('2d');
      c.drawImage(im, 0, 0);
      const d = c.getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, x1 = 0, y0 = cv.height;
      for (let y = 0; y < cv.height; y++)
        for (let x = 0; x < cv.width; x++)
          if (d[(y * cv.width + x) * 4 + 3] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
      heads[k] = { img: cv, bx: x0, bw: x1 - x0, by: y0, h: cv.height };
    });
    ready = true;
  }

  // ------------------------------------------------------------
  // Recolouring the 3D render (keeps the original shading)
  // ------------------------------------------------------------
  const rgb = (h) => U.hexToRgb(h);
  function tint(d, i, hex, Y, ref) {
    const t = rgb(hex);
    const f = 0.4 + 0.6 * (Y / ref);
    d[i] = Math.min(255, t[0] * f);
    d[i + 1] = Math.min(255, t[1] * f);
    d[i + 2] = Math.min(255, t[2] * f);
  }

  function partsFor(O) {
    const top = O.top || {};
    const C = {
      main: top.main, vest: top.type === 'tee' ? U.shadeHex(top.main, -0.3) : top.vest,
      sleeve: top.type === 'tee' ? top.main : top.sleeve, logo: top.logo,
      pants: O.pants.main, stripe: O.pants.stripe,
      sUp: O.shoes.upper, sAcc: O.shoes.accent, sDark: O.shoes.dark,
      gl: O.gloves.main, glA: O.gloves.accent,
      band: O.phones ? O.phones.band : DEF.phones.band, ring: O.phones ? O.phones.ring : DEF.phones.ring,
    };
    const key = JSON.stringify(C);
    if (cache.has(key)) return cache.get(key);
    const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
    const out = {};
    for (const name in base) {
      const B = base[name];
      if (name === 'head') { out[name] = B.cv; continue; }
      const cv = document.createElement('canvas');
      cv.width = B.cv.width; cv.height = B.cv.height;
      const c = cv.getContext('2d');
      c.drawImage(B.cv, 0, 0);
      const id = c.getImageData(0, 0, cv.width, cv.height), d = id.data;
      for (let py = 0; py < cv.height; py++) {
        const sy = B.y + py / K;
        for (let px = 0; px < cv.width; px++) {
          const i = (py * cv.width + px) * 4;
          if (d[i + 3] < 10) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const sat = (mx - mn) / Math.max(1, mx);
          const Y = 0.3 * r + 0.59 * g + 0.11 * b;
          const red = r > g * 1.6 && r > b * 1.4 && r > 70;
          const white = sat < 0.16 && mx > 135;
          const dark = !red && mx < 80;
          if (!red && !white && !dark) continue; // skin, zip, metal...
          const sx = B.x + px / K;
          let tgt = null, def = null, ref = 1;
          const pick = (t, dflt, rf) => { tgt = t; def = dflt; ref = rf; };
          if (name === 'torso') {
            const phones = sx > 112 && sx < 274 && sy > 184 && sy < 284;
            if (phones) { if (red) pick(C.ring, DEF.phones.ring, 95); else if (dark) pick(C.band, DEF.phones.band, 40); }
            else if (red) pick(C.main, DEF.top.main, 95);
            else if (dark) pick(C.vest, DEF.top.vest, 40);
            else if (white && sy > 290 && sy < 370 && sx > 140 && sx < 230) pick(C.logo, DEF.top.logo, 215);
          } else if (name === 'armB' || name === 'armF') {
            if (white) pick(C.sleeve, DEF.top.sleeve, 210);
            else if (red) sy < 520 ? pick(C.main, DEF.top.main, 95) : pick(C.glA, DEF.gloves.accent, 95);
            else if (dark) sy > 515 ? pick(C.gl, DEF.gloves.main, 40) : pick(C.vest, DEF.top.vest, 40);
          } else if (name === 'thighB' || name === 'thighF') {
            if (dark) pick(C.pants, DEF.pants.main, 40);
            else if (red) pick(C.stripe, DEF.pants.stripe, 95);
          } else {
            if (sy < 955) {
              if (dark) pick(C.pants, DEF.pants.main, 40);
              else if (red) pick(C.stripe, DEF.pants.stripe, 95);
            } else {
              if (red) pick(C.sAcc, DEF.shoes.accent, 95);
              else if (white) pick(C.sUp, DEF.shoes.upper, 225);
              else if (dark) pick(C.sDark, DEF.shoes.dark, 45);
            }
          }
          if (tgt && !same(tgt, def)) tint(d, i, tgt, Y, ref);
        }
      }
      c.putImageData(id, 0, 0);
      out[name] = cv;
    }
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  }

  // ------------------------------------------------------------
  // Drawing
  // ------------------------------------------------------------
  const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

  function part(ctx, cv, name, jx, jy, ang) {
    const B = base[name], P = PARTS[name];
    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(ang);
    ctx.drawImage(cv, B.x - P.pivot[0], B.y - P.pivot[1], B.w, B.h);
    ctx.restore();
  }

  function accessories(ctx, O, expr) {
    // head frame: origin at neck, head spans about x -95..95, y -195..0
    if (O.glasses) {
      const G = O.glasses;
      ctx.fillStyle = U.rgba(G.lens.length === 7 ? G.lens : '#111111', 0.88);
      ctx.strokeStyle = G.frame; ctx.lineWidth = 5;
      if (G.style === 'visor') {
        ctx.beginPath(); ctx.moveTo(-72, -102); ctx.lineTo(72, -102); ctx.quadraticCurveTo(70, -62, 30, -64); ctx.lineTo(0, -74); ctx.lineTo(-30, -64); ctx.quadraticCurveTo(-70, -62, -72, -102); ctx.fill(); ctx.stroke();
      } else {
        const ry = G.style === 'aviator' ? 24 : 20;
        [[-36, -84], [37, -84]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 27, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
        ctx.beginPath(); ctx.moveTo(-9, -88); ctx.quadraticCurveTo(0, -95, 10, -88); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(-44, -92, 9, 4, -0.5, 0, Math.PI * 2); ctx.ellipse(29, -92, 9, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    if (O.cap) {
      const C = O.cap;
      const g = ctx.createLinearGradient(-90, -200, 90, -120);
      g.addColorStop(0, U.shadeHex(C.main, 0.25)); g.addColorStop(0.6, C.main); g.addColorStop(1, U.shadeHex(C.main, -0.35));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, -132, 92, 70, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = U.shadeHex(C.main, -0.3); ctx.fillRect(-92, -136, 184, 12);
      ctx.fillStyle = C.brim;
      ctx.beginPath();
      if (C.reverse) ctx.ellipse(-70, -128, 52, 15, 0.2, 0, Math.PI * 2);
      else ctx.ellipse(0, -128, 104, 22, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.ellipse(-25, -172, 34, 14, -0.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function draw(ctx, x, y, s, facing, state, t, p, O, vehicle) {
    p = p || {};
    let st = state;
    if (vehicle) st = 'ride-' + vehicle.kind;
    const P = PK.Character.pose(st, t, p);
    const parts = partsFor(O);
    const F = s * FSCALE;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    if (vehicle) {
      ctx.save(); ctx.scale(s, s);
      PK.Vehicles.draw(ctx, vehicle, p.wheel || 0, p.speed || 0, t);
      ctx.restore();
      const root = vehicle.kind === 'skate' ? [0, -11] : vehicle.kind === 'scooter' ? [-4, -13] : [-10, -20];
      ctx.translate(root[0] * s, root[1] * s);
      if (P.ikFeet) {
        // pedalling on the bike
        const a = p.wheel || 0;
        P.hF = 1.15 + Math.sin(a) * 0.35; P.kF = -1.6 - Math.cos(a) * 0.35;
        P.hB = 1.15 - Math.sin(a) * 0.35; P.kB = -1.6 + Math.cos(a) * 0.35;
      }
      if (P.ikHands) { P.sF = 1.2; P.eF = 0.2; P.sB = 1.05; P.eB = 0.2; }
    }
    ctx.scale(F, F);
    if (P.rot) {
      ctx.translate(0, -560);
      ctx.rotate(P.rot);
      ctx.translate(0, 560);
    }

    // leg chains (angles: + = forward/+x, measured from straight down)
    const a1B = P.hB + P.lean * 0.25, a2B = a1B + P.kB;
    const a1F = P.hF + P.lean * 0.25, a2F = a1F + P.kF;
    const legEnd = (hip, a1, a2, th, sh, kneeSrc, soleSrc) => {
      const kv = rot([kneeSrc[0] - th[0], kneeSrc[1] - th[1]], -a1);
      const knee = [hip[0] + kv[0], hip[1] + kv[1]];
      const sv = rot([soleSrc[0] - kneeSrc[0], soleSrc[1] - kneeSrc[1]], -a2);
      return { knee, sole: [knee[0] + sv[0], knee[1] + sv[1]] };
    };
    const probeB = legEnd(HIP_B, a1B, a2B, PARTS.thighB.pivot, PARTS.shinB.pivot, PARTS.shinB.pivot, SOLE_B);
    const probeF = legEnd(HIP_F, a1F, a2F, PARTS.thighF.pivot, PARTS.shinF.pivot, PARTS.shinF.pivot, SOLE_F);
    let hipY;
    if (P.hipY != null && !vehicle) hipY = P.hipY * OLD;
    else if (vehicle && vehicle.kind === 'bike') hipY = -40 * OLD;
    else hipY = -Math.max(probeB.sole[1], probeF.sole[1]);
    const hip = [0, hipY + P.bob * OLD];
    const hb = [hip[0] + HIP_B[0], hip[1]], hf = [hip[0] + HIP_F[0], hip[1]];
    const kB = [hb[0] + probeB.knee[0] - HIP_B[0], hb[1] + probeB.knee[1]];
    const kF = [hf[0] + probeF.knee[0] - HIP_F[0], hf[1] + probeF.knee[1]];

    const lean = P.lean;
    const tr = (v) => { const r = rot(v, lean); return [hip[0] + r[0], hip[1] + r[1]]; };
    const neck = tr(NECK), shB = tr(SH_B), shF = tr(SH_F);
    const armAng = (sv, ev) => -(lean + (sv + ev * 0.3) * 0.8);

    // backpack peeking behind the torso
    if (O.backpack) {
      ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(lean);
      const b = O.backpack;
      const g = ctx.createLinearGradient(-140, 0, 140, 0);
      g.addColorStop(0, U.shadeHex(b.main, -0.4)); g.addColorStop(0.5, b.main); g.addColorStop(1, U.shadeHex(b.main, -0.4));
      ctx.fillStyle = g;
      U.rr(ctx, -128, -350, 256, 270, 50); ctx.fill();
      ctx.fillStyle = b.accent; ctx.fillRect(-128, -300, 256, 14);
      ctx.restore();
    }

    part(ctx, parts.armB, 'armB', shB[0], shB[1], armAng(P.sB, P.eB) + 0.04);
    part(ctx, parts.thighB, 'thighB', hb[0], hb[1], -a1B);
    part(ctx, parts.shinB, 'shinB', kB[0], kB[1], -a2B);
    part(ctx, parts.thighF, 'thighF', hf[0], hf[1], -a1F);
    part(ctx, parts.shinF, 'shinF', kF[0], kF[1], -a2F);
    part(ctx, parts.torso, 'torso', hip[0], hip[1], lean);

    // head (expression heads come from the 3D expression sheet)
    ctx.save();
    ctx.translate(neck[0], neck[1]);
    ctx.rotate(lean * 0.45 + P.head);
    const ex = P.expr === 'focus' ? 'focus' : P.expr === 'shock' ? 'shock' : P.expr === 'joy' ? 'smile' : null;
    if (ex && heads[ex]) {
      const H = heads[ex];
      const k = 172 / H.bw;
      ctx.drawImage(H.img, -H.bx * k - 86, -H.h * k + 4, H.img.width * k, H.h * k);
    } else {
      const B = base.head, PP = PARTS.head;
      ctx.drawImage(parts.head, B.x - PP.pivot[0], B.y - PP.pivot[1], B.w, B.h);
    }
    accessories(ctx, O, P.expr);
    if (state === 'lose') {
      ctx.fillStyle = '#ffd54f';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        PK.Character.star(ctx, Math.cos(a) * 140, -220 + Math.sin(a) * 30, 30);
      }
    }
    ctx.restore();

    const aF = armAng(P.sF, P.eF) - 0.04;
    part(ctx, parts.armF, 'armF', shF[0], shF[1], aF);
    if (O.wrist) {
      const w = rot([335 - 292, 505 - 290], aF);
      ctx.save(); ctx.translate(shF[0] + w[0], shF[1] + w[1]); ctx.rotate(aF);
      ctx.fillStyle = O.wrist.a; U.rr(ctx, -34, -9, 68, 18, 8); ctx.fill();
      if (O.wrist.b !== O.wrist.a) { ctx.fillStyle = O.wrist.b; ctx.fillRect(-34, -3, 68, 6); }
      ctx.restore();
    }
    ctx.restore();
  }

  if (!U.shadeHex) {
    U.shadeHex = (hex, amt) => {
      const m = U.shade(hex, amt).match(/\d+/g).map(Number);
      return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('');
    };
  }

  const procedural = PK.Character.draw;
  PK.Character.drawProcedural = procedural;
  PK.Character.draw = function () {
    if (ready) return draw.apply(null, arguments);
    return procedural.apply(null, arguments);
  };
  PK.Character3D = { isReady: () => ready };
  load();
})();
