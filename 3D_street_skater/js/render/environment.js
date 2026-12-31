/* =========================================================
   Environment renderer — parallax backgrounds (baked once per
   chapter into off-screen canvases), themed platforms, hazards,
   decorations, coins, checkpoints and the finish gate.
   ========================================================= */
(function () {
  const U = PK.U;
  const LW = 1800, LH = 720;
  const GROUND_SCREEN = 475; // where world ground (y=520) sits inside the baked layers
  const cache = {};

  // ------------------------------------------------------------
  // Shared painting helpers
  // ------------------------------------------------------------
  function wrap(fn, x, w) {
    fn(x);
    if (x + w > LW) fn(x - LW);
    if (x < 0) fn(x + LW);
  }
  function cloud(ctx, x, y, s, col, a) {
    ctx.save();
    ctx.globalAlpha = a == null ? 0.9 : a;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 30 * s, y - 14 * s, 32 * s, 0, Math.PI * 2);
    ctx.arc(x + 66 * s, y - 4 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 92 * s, y + 6 * s, 18 * s, 0, Math.PI * 2);
    ctx.rect(x, y, 92 * s, 24 * s);
    ctx.fill();
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = '#9fb6cc';
    ctx.fillRect(x - 10 * s, y + 18 * s, 112 * s, 6 * s);
    ctx.restore();
  }
  function palm(ctx, x, base, h, col, lean) {
    ctx.strokeStyle = col.trunk; ctx.lineWidth = Math.max(4, h * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + lean * 0.5, base - h * 0.5, x + lean, base - h); ctx.stroke();
    const tx = x + lean, ty = base - h;
    ctx.fillStyle = col.leaf;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.55;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a - 0.3) * h * 0.35, ty + Math.sin(a - 0.3) * h * 0.25 - 6, tx + Math.cos(a) * h * 0.48, ty + Math.sin(a) * h * 0.2 + h * 0.18);
      ctx.quadraticCurveTo(tx + Math.cos(a + 0.2) * h * 0.25, ty + Math.sin(a) * h * 0.1, tx, ty);
      ctx.fill();
    }
    ctx.fillStyle = col.nut;
    ctx.beginPath(); ctx.arc(tx - 3, ty + 4, 4, 0, Math.PI * 2); ctx.arc(tx + 4, ty + 5, 4, 0, Math.PI * 2); ctx.fill();
  }
  function pine(ctx, x, base, h, col, snow) {
    ctx.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const w = h * (0.5 - i * 0.12), y = base - h * 0.2 - i * h * 0.26;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y - h * 0.42); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
      if (snow) {
        ctx.fillStyle = snow;
        ctx.beginPath(); ctx.moveTo(x - w * 0.22, y - h * 0.24); ctx.lineTo(x, y - h * 0.42); ctx.lineTo(x + w * 0.22, y - h * 0.24); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col;
      }
    }
    ctx.fillRect(x - h * 0.03, base - h * 0.2, h * 0.06, h * 0.2);
  }
  function roundTree(ctx, x, base, h, leaf, trunk) {
    ctx.fillStyle = trunk;
    ctx.fillRect(x - h * 0.05, base - h * 0.5, h * 0.1, h * 0.5);
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(x, base - h * 0.65, h * 0.3, 0, Math.PI * 2);
    ctx.arc(x - h * 0.22, base - h * 0.5, h * 0.22, 0, Math.PI * 2);
    ctx.arc(x + h * 0.22, base - h * 0.52, h * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  function mountains(ctx, r, base, n, hMin, hMax, col, snowCol) {
    for (let i = 0; i < n; i++) {
      const x = (i / n) * LW + r() * 120;
      const h = hMin + r() * (hMax - hMin);
      const w = h * (1.6 + r() * 0.8);
      wrap((xx) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(xx - w / 2, base); ctx.lineTo(xx, base - h); ctx.lineTo(xx + w / 2, base); ctx.closePath(); ctx.fill();
        if (snowCol) {
          ctx.fillStyle = snowCol;
          ctx.beginPath(); ctx.moveTo(xx - w * 0.16, base - h * 0.68); ctx.lineTo(xx, base - h); ctx.lineTo(xx + w * 0.16, base - h * 0.68);
          ctx.lineTo(xx + w * 0.07, base - h * 0.62); ctx.lineTo(xx, base - h * 0.7); ctx.lineTo(xx - w * 0.08, base - h * 0.6); ctx.closePath(); ctx.fill();
        }
      }, x - w / 2, w);
    }
  }
  function hills(ctx, base, amp, waves, col, phase) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, LH);
    for (let x = 0; x <= LW; x += 20) {
      const y = base - Math.sin((x / LW) * Math.PI * 2 * waves + phase) * amp - Math.sin((x / LW) * Math.PI * 2 * waves * 2.3 + phase * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(LW, LH); ctx.closePath(); ctx.fill();
  }

  // ------------------------------------------------------------
  // Layer painters per chapter: [far, mid, near]
  // ------------------------------------------------------------
  function schoolHouse(ctx, x, y, wall, roof) {
    ctx.fillStyle = wall; ctx.fillRect(x, y - 170, 360, 190); ctx.fillRect(x + 135, y - 235, 90, 80);
    ctx.fillStyle = roof; ctx.fillRect(x - 8, y - 180, 376, 14);
    ctx.beginPath(); ctx.moveTo(x + 125, y - 235); ctx.lineTo(x + 180, y - 285); ctx.lineTo(x + 235, y - 235); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + 180, y - 206, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 180, y - 220); ctx.lineTo(x + 180, y - 206); ctx.lineTo(x + 190, y - 206); ctx.stroke();
    ctx.fillStyle = '#6fb4dc';
    for (const wy of [y - 145, y - 75]) for (let i = 0; i < 6; i++) if (wy < y - 100 || (i !== 2 && i !== 3)) ctx.fillRect(x + 18 + i * 57, wy, 38, 40);
    ctx.fillStyle = '#8d5c31'; ctx.fillRect(x + 150, y - 70, 60, 90);
  }

  const PAINT = {
    city: [
      (ctx, r) => {
        for (let x = 0; x < LW; ) {
          const w = 40 + r() * 70, h = 140 + r() * 260;
          wrap((xx) => {
            ctx.fillStyle = 'rgba(126,163,204,0.75)';
            ctx.fillRect(xx, 560 - h, w, h + 200);
            if (r() < 0.3) ctx.fillRect(xx + w / 2 - 2, 560 - h - 30, 4, 30);
          }, x, w);
          x += w + r() * 8;
        }
        return 'rgb(126,163,204)';
      },
      (ctx, r) => {
        const cols = ['#5f86b3', '#6d93bf', '#7d8fb0', '#5a7aa3', '#8a9cb8'];
        for (let x = 0; x < LW; ) {
          const w = 70 + r() * 90, h = 150 + r() * 260;
          const col = cols[Math.floor(r() * cols.length)];
          const lit = r();
          wrap((xx) => {
            ctx.fillStyle = col;
            ctx.fillRect(xx, 640 - h, w, h + 100);
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(xx, 640 - h, w * 0.3, h + 100);
            ctx.fillStyle = 'rgba(200,230,255,0.45)';
            for (let wy = 640 - h + 14; wy < 700; wy += 20)
              for (let wx = xx + 8; wx < xx + w - 10; wx += 14) if (U.hash(wx * 3 + wy + lit) > 0.25) ctx.fillRect(wx, wy, 7, 10);
            if (lit > 0.6) {
              ctx.fillStyle = '#4b6487';
              ctx.fillRect(xx + w * 0.3, 640 - h - 26, 18, 26);
              ctx.fillRect(xx + w * 0.3 - 4, 640 - h - 30, 26, 6);
            }
          }, x, w);
          x += w + 4 + r() * 20;
        }
        return '#5f86b3';
      },
      (ctx, r) => {
        const cols = ['#3f5f86', '#4a6b90', '#536e8e', '#3b5576'];
        for (let x = 0; x < LW; ) {
          const w = 120 + r() * 140, h = 60 + r() * 160;
          const col = cols[Math.floor(r() * cols.length)];
          wrap((xx) => {
            ctx.fillStyle = col;
            ctx.fillRect(xx, 720 - h, w, h);
            ctx.fillStyle = 'rgba(160,210,255,0.35)';
            for (let wy = 720 - h + 16; wy < 720; wy += 28) for (let wx = xx + 12; wx < xx + w - 14; wx += 22) ctx.fillRect(wx, wy, 12, 16);
            ctx.fillStyle = 'rgba(0,0,0,0.15)';
            ctx.fillRect(xx, 720 - h, w, 5);
          }, x, w);
          x += w + 60 + r() * 140;
        }
        return '#3f5f86';
      },
    ],
    beach: [
      (ctx, r) => {
        const g = ctx.createLinearGradient(0, 400, 0, 720);
        g.addColorStop(0, '#2bb3e6'); g.addColorStop(1, '#0a7fb8');
        ctx.fillStyle = g; ctx.fillRect(0, 400, LW, 320);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let i = 0; i < 160; i++) ctx.fillRect(r() * LW, 410 + r() * 300, 10 + r() * 30, 2);
        // islands
        for (let i = 0; i < 3; i++) {
          const x = 200 + i * 600 + r() * 100;
          ctx.fillStyle = '#4f9a6a';
          ctx.beginPath(); ctx.ellipse(x, 402, 110, 26, 0, Math.PI, Math.PI * 2); ctx.fill();
        }
        // sailboat
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(900, 395); ctx.lineTo(900, 350); ctx.lineTo(925, 395); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(885, 395, 45, 6);
        return '#0a7fb8';
      },
      (ctx, r) => {
        hills(ctx, 600, 18, 3, '#f1d79a', 0.3);
        for (let i = 0; i < 14; i++) palm(ctx, r() * LW, 600 + r() * 20, 120 + r() * 80, { trunk: '#a8784a', leaf: '#3f9d52', nut: '#6d4c2f' }, (r() - 0.5) * 50);
        for (let i = 0; i < 5; i++) {
          const x = r() * LW;
          ctx.fillStyle = '#c9845a'; ctx.fillRect(x, 560, 46, 40);
          ctx.fillStyle = '#e65a3a'; ctx.beginPath(); ctx.moveTo(x - 8, 562); ctx.lineTo(x + 23, 535); ctx.lineTo(x + 54, 562); ctx.fill();
        }
        return '#f1d79a';
      },
      (ctx, r) => {
        hills(ctx, 690, 14, 2, '#e6c27e', 1.3);
        for (let i = 0; i < 8; i++) {
          const x = r() * LW;
          const col = ['#e53935', '#1e88e5', '#ffb300', '#43a047'][i % 4];
          ctx.strokeStyle = '#eee'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, 690); ctx.lineTo(x, 630); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, 630, 40, 16, 0, Math.PI, Math.PI * 2); ctx.fill();
        }
        return '#e6c27e';
      },
    ],
    desert: [
      (ctx, r) => {
        hills(ctx, 560, 30, 2, '#f3cf94', 0.5);
        // pyramids
        [[350, 230], [620, 300], [860, 170], [1400, 240]].forEach(([x, h]) => {
          ctx.fillStyle = '#e2b26c';
          ctx.beginPath(); ctx.moveTo(x - h, 580); ctx.lineTo(x, 580 - h); ctx.lineTo(x + h, 580); ctx.fill();
          ctx.fillStyle = '#c99550';
          ctx.beginPath(); ctx.moveTo(x, 580 - h); ctx.lineTo(x + h, 580); ctx.lineTo(x + h * 0.25, 580); ctx.fill();
        });
        return '#f3cf94';
      },
      (ctx, r) => {
        hills(ctx, 630, 26, 3, '#e8b874', 2);
        for (let i = 0; i < 6; i++) {
          const x = r() * LW;
          ctx.fillStyle = '#d6a161';
          const n = 2 + Math.floor(r() * 3);
          for (let k = 0; k < n; k++) {
            const h = 70 + r() * 70;
            ctx.fillRect(x + k * 34, 630 - h, 16, h);
            ctx.fillRect(x + k * 34 - 4, 630 - h - 6, 24, 7);
          }
          if (r() < 0.5) ctx.fillRect(x - 4, 630 - 150, n * 34, 10);
        }
        // obelisk
        ctx.fillStyle = '#d19a55';
        ctx.beginPath(); ctx.moveTo(1100, 630); ctx.lineTo(1108, 450); ctx.lineTo(1116, 440); ctx.lineTo(1124, 450); ctx.lineTo(1132, 630); ctx.fill();
        return '#e8b874';
      },
      (ctx, r) => {
        hills(ctx, 700, 20, 2, '#d9a35f', 3);
        for (let i = 0; i < 10; i++) {
          const x = r() * LW, h = 40 + r() * 50;
          ctx.fillStyle = '#5f8a3a';
          U.rr(ctx, x, 700 - h, 12, h, 6); ctx.fill();
          U.rr(ctx, x - 12, 700 - h * 0.7, 10, h * 0.35, 5); ctx.fill();
          U.rr(ctx, x + 12, 700 - h * 0.85, 10, h * 0.4, 5); ctx.fill();
        }
        return '#d9a35f';
      },
    ],
    forest: [
      (ctx, r) => {
        mountains(ctx, r, 590, 7, 160, 300, '#8fb9b4', null);
        return '#8fb9b4';
      },
      (ctx, r) => {
        // waterfall cliff
        ctx.fillStyle = '#5d7d64';
        ctx.fillRect(820, 330, 220, 400);
        const g = ctx.createLinearGradient(0, 330, 0, 640);
        g.addColorStop(0, '#d7f3ff'); g.addColorStop(1, '#7fd0f0');
        ctx.fillStyle = g; ctx.fillRect(880, 330, 90, 310);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (let i = 0; i < 40; i++) ctx.fillRect(882 + r() * 86, 330 + r() * 300, 2, 20 + r() * 30);
        ctx.fillStyle = '#e8fbff'; ctx.beginPath(); ctx.ellipse(925, 640, 80, 18, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 26; i++) roundTree(ctx, r() * LW, 650, 120 + r() * 110, ['#4e9a5b', '#3f8a4e', '#5aa766'][i % 3], '#5b4030');
        return '#3f8a4e';
      },
      (ctx, r) => {
        for (let i = 0; i < 14; i++) roundTree(ctx, r() * LW, 740, 160 + r() * 120, ['#2f6e3b', '#28613a'][i % 2], '#3e2a1d');
        // river
        ctx.fillStyle = '#4fb3d9'; ctx.fillRect(0, 690, LW, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        for (let i = 0; i < 40; i++) ctx.fillRect(r() * LW, 695 + r() * 20, 20, 2);
        return '#4fb3d9';
      },
    ],
    snow: [
      (ctx, r) => {
        mountains(ctx, r, 600, 6, 240, 400, '#a9bfe0', '#ffffff');
        return '#a9bfe0';
      },
      (ctx, r) => {
        hills(ctx, 640, 30, 2, '#e6effa', 0.8);
        for (let i = 0; i < 24; i++) pine(ctx, r() * LW, 640 + r() * 10, 70 + r() * 70, '#4c7a6e', '#ffffff');
        // ski lift
        ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 380); ctx.lineTo(LW, 300); ctx.stroke();
        for (let x = 100; x < LW; x += 300) {
          const y = 380 - (x / LW) * 80;
          ctx.fillStyle = '#666'; ctx.fillRect(x - 3, y, 6, 650 - y);
          ctx.fillStyle = '#e53935'; ctx.fillRect(x + 130, y - 4 + 12, 22, 16);
          ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(x + 141, y - 4); ctx.lineTo(x + 141, y + 8); ctx.stroke();
        }
        return '#e6effa';
      },
      (ctx, r) => {
        hills(ctx, 700, 18, 3, '#f6faff', 2.2);
        for (let i = 0; i < 12; i++) pine(ctx, r() * LW, 705, 110 + r() * 90, '#355e55', '#f4f9ff');
        return '#f6faff';
      },
    ],
    school: [
      (ctx) => {
        hills(ctx, 590, 34, 2, '#a9d8b0', 0.6);
        return '#a9d8b0';
      },
      (ctx, r) => {
        hills(ctx, 640, 10, 2, '#7cc47a', 1.1);
        for (let x = 40; x < LW - 380; x += 500) schoolHouse(ctx, x, 645, ['#ffe6bd', '#f3c9b0', '#fff3dc'][Math.floor(r() * 3)], ['#d84a3a', '#2f80c8', '#e8a020'][Math.floor(r() * 3)]);
        return '#7cc47a';
      },
      (ctx, r) => {
        for (let i = 0; i < 9; i++) roundTree(ctx, r() * LW, 715, 90 + r() * 60, ['#4e9a4b', '#5fae55'][i % 2], '#6b4a30');
        hills(ctx, 700, 6, 2, '#5fae55', 0.4);
        const cols = ['#e53935', '#1e88e5', '#ffb300', '#43a047', '#8e24aa']; // pencil fence
        for (let x = 0, i = 0; x < LW; x += 26, i++) {
          ctx.fillStyle = cols[i % 5]; ctx.fillRect(x + 3, 664, 16, 60);
          ctx.fillStyle = '#f0cfa0'; ctx.beginPath(); ctx.moveTo(x + 3, 664); ctx.lineTo(x + 11, 642); ctx.lineTo(x + 19, 664); ctx.fill();
        }
        return '#5fae55';
      },
    ],
  };
  const PARALLAX = [0.08, 0.22, 0.45];

  function layers(ch) {
    if (cache[ch.key]) return cache[ch.key];
    const r = U.rng(ch.id * 991);
    const painters = PAINT[ch.key] || PAINT.city;
    const out = painters.map((fn, i) => {
      const c = document.createElement('canvas');
      c.width = LW; c.height = LH;
      const bottom = fn(c.getContext('2d'), r);
      return { c, p: PARALLAX[i], bottom };
    });
    cache[ch.key] = out;
    return out;
  }

  const TINTS = {
    sunset: { sky: ['#5b3a8c', '#f2766b', '#ffd59a'], overlay: 'rgba(255,120,60,0.12)', sun: '#ffcf7a' },
    night: { sky: ['#070b24', '#1b2a5a', '#3b4f88'], overlay: 'rgba(10,15,60,0.42)', sun: '#f4f6ff', night: true },
    storm: { sky: ['#2f3a4a', '#5c6b7d', '#8d9aa8'], overlay: 'rgba(30,40,60,0.25)', sun: null },
  };

  // ------------------------------------------------------------
  // Background (screen space, units = world units)
  // ------------------------------------------------------------
  function drawBackground(ctx, ch, camX, camY, vw, vh, t, tintKey) {
    const pal = ch.pal;
    const tint = tintKey ? TINTS[tintKey] : null;
    const sky = tint ? tint.sky : [pal.skyTop, pal.skyMid, pal.skyBot];
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, sky[0]); g.addColorStop(0.55, sky[1]); g.addColorStop(1, sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);

    const refCam = 520 - vh * 0.66;
    const dy = camY - refCam;
    const shift = vh * 0.66 - GROUND_SCREEN;

    // stars at night
    if (tint && tint.night) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 70; i++) {
        const x = (U.hash(i) * vw * 1.3 - camX * 0.01) % vw, y = U.hash(i + 99) * vh * 0.5;
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        ctx.fillRect((x + vw) % vw, y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // sun / moon
    const sunCol = tint ? tint.sun : pal.sun;
    if (sunCol) {
      const sx = vw * 0.78, sy = 110 + shift * 0.4 - dy * 0.03;
      const rg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 160);
      rg.addColorStop(0, U.rgba(sunCol.length === 7 ? sunCol : '#ffffff', 0.9));
      rg.addColorStop(0.3, U.rgba(sunCol.length === 7 ? sunCol : '#ffffff', 0.35));
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(sx - 160, sy - 160, 320, 320);
      ctx.fillStyle = sunCol;
      ctx.beginPath(); ctx.arc(sx, sy, ch.key === 'desert' ? 62 : 48, 0, Math.PI * 2); ctx.fill();
      if (tint && tint.night) {
        ctx.fillStyle = sky[1];
        ctx.beginPath(); ctx.arc(sx + 16, sy - 10, 42, 0, Math.PI * 2); ctx.fill();
      }
    }
    // clouds
    const cc = tint && tint.night ? '#5a6a9a' : tintKey === 'storm' ? '#7d8796' : pal.cloud;
    for (let i = 0; i < 7; i++) {
      const span = vw + 500;
      const x = ((((i * 410 + t * ch.cloudSpeed * (1 + (i % 3) * 0.35) - camX * 0.03) % span) + span) % span) - 250;
      const y = 50 + ((i * 67) % 170) + shift * 0.5 - dy * 0.04;
      cloud(ctx, x, y, 0.7 + (i % 3) * 0.25, cc, tintKey === 'storm' ? 0.95 : 0.85);
    }
    // parallax layers
    for (const L of layers(ch)) {
      const off = -(((camX * L.p) % LW) + LW) % LW;
      const y0 = shift - dy * L.p * 0.7;
      for (let x = off; x < vw; x += LW) ctx.drawImage(L.c, x, y0);
      if (y0 + LH < vh) {
        ctx.fillStyle = L.bottom;
        ctx.fillRect(0, y0 + LH - 1, vw, vh - (y0 + LH) + 1);
      }
    }
    // atmospheric haze
    const hz = ctx.createLinearGradient(0, vh * 0.45, 0, vh);
    hz.addColorStop(0, 'rgba(255,255,255,0)');
    hz.addColorStop(1, U.rgba(pal.fog, 0.35));
    ctx.fillStyle = hz; ctx.fillRect(0, vh * 0.45, vw, vh * 0.55);
  }

  function drawOverlay(ctx, ch, vw, vh, t, tintKey, camX) {
    const tint = tintKey ? TINTS[tintKey] : null;
    // weather particles
    if (ch.key === 'snow' || tintKey === 'storm' || ch.key === 'desert' || ch.key === 'forest') {
      const n = ch.key === 'snow' ? 90 : tintKey === 'storm' ? 80 : 30;
      for (let i = 0; i < n; i++) {
        const sp = 40 + U.hash(i) * 80;
        let x = (U.hash(i * 7) * (vw + 200) - camX * 0.3 + t * (ch.key === 'desert' ? 160 : -20)) % (vw + 200);
        if (x < 0) x += vw + 200;
        const y = (U.hash(i * 3) * vh + t * sp * (ch.key === 'desert' ? 0.2 : 1.3)) % vh;
        if (ch.key === 'snow') {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(x - 100 + Math.sin(t + i) * 10, y, 1.5 + U.hash(i * 11) * 2.5, 0, Math.PI * 2); ctx.fill();
        } else if (tintKey === 'storm') {
          ctx.strokeStyle = 'rgba(200,220,255,0.35)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x - 100, y); ctx.lineTo(x - 108, y + 18); ctx.stroke();
        } else if (ch.key === 'desert') {
          ctx.fillStyle = 'rgba(255,230,180,0.5)'; ctx.fillRect(x - 100, y, 3, 1.5);
        } else {
          ctx.fillStyle = 'rgba(120,180,60,0.7)';
          ctx.save(); ctx.translate(x - 100 + Math.sin(t * 2 + i) * 20, y); ctx.rotate(t + i);
          ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
    }
    if (tint && tint.overlay) {
      ctx.fillStyle = tint.overlay;
      ctx.fillRect(0, 0, vw, vh);
    }
    if (tintKey === 'storm' && Math.sin(t * 0.9) > 0.995) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  // ------------------------------------------------------------
  // Solids (world space)
  // ------------------------------------------------------------
  const CITY_FACADES = ['#6b819b', '#7d8aa0', '#8b7f72', '#647f86', '#7a6f94', '#5f7591'];

  function drawSolid(ctx, s, ch, view, t, night) {
    const key = ch.key, pal = ch.pal;
    const x = s.x, y = s.y, w = s.w;
    const bottom = Math.min(s.y + s.h, view.y1 + 20);
    const h = bottom - y;
    if (h <= 0) return;
    const seed = U.hash(Math.floor(s.x) * 0.013 + 1);

    if (s.kind === 'crate') return drawCrate(ctx, s, ch);
    if (s.kind === 'low') return drawLow(ctx, s, ch, view);

    // ---- body ----
    if (key === 'city') {
      const col = CITY_FACADES[Math.floor(seed * CITY_FACADES.length)];
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, U.shade(col, -0.15)); g.addColorStop(0.5, col); g.addColorStop(1, U.shade(col, -0.25));
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      // windows
      const x0 = Math.max(x + 16, view.x0 - 30), x1 = Math.min(x + w - 30, view.x1 + 30);
      const startCol = Math.max(0, Math.ceil((x0 - (x + 16)) / 34));
      for (let wy = y + 34; wy < bottom - 10; wy += 44) {
        for (let k = startCol, wx = x + 16 + startCol * 34; wx < x1; wx += 34, k++) {
          const hv = U.hash(wx * 0.37 + wy * 0.11 + seed);
          if (night) ctx.fillStyle = hv > 0.55 ? '#ffd96a' : '#24324f';
          else ctx.fillStyle = hv > 0.8 ? '#ffe9a8' : hv > 0.35 ? '#a8d4f5' : '#7fb0d8';
          ctx.fillRect(wx, wy, 18, 26);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(wx, wy, 6, 26);
        }
      }
      if (s.kind === 'wall') {
        // climbable face: hazard stripes + ladder
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, 14, h); ctx.clip();
        for (let sy = y - 14; sy < bottom; sy += 22) {
          ctx.fillStyle = '#ffca28'; ctx.beginPath(); ctx.moveTo(x, sy); ctx.lineTo(x + 14, sy - 11); ctx.lineTo(x + 14, sy); ctx.lineTo(x, sy + 11); ctx.fill();
        }
        ctx.restore();
        drawLadder(ctx, x - 8, y, Math.min(h, 900), '#b0bec5');
      }
      // roof ledge
      ctx.fillStyle = '#d7dce2'; ctx.fillRect(x - 4, y - 2, w + 8, 12);
      ctx.fillStyle = '#9aa4ae'; ctx.fillRect(x - 4, y + 10, w + 8, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 4, y - 2, w + 8, 2);
      if (s.road) {
        ctx.fillStyle = '#3d4450'; ctx.fillRect(x, y - 1, w, 10);
        ctx.fillStyle = '#ffd54f';
        for (let lx = x + 20; lx < x + w - 30; lx += 70) ctx.fillRect(lx, y + 3, 36, 3);
      }
    } else if (key === 'beach') {
      const g = ctx.createLinearGradient(0, y, 0, y + 260);
      g.addColorStop(0, '#e9c385'); g.addColorStop(1, '#b98a52');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < w / 40; i++) { const hx = x + U.hash(i + seed * 99) * w, hy = y + 30 + U.hash(i * 3 + seed) * 200; if (hy < bottom) ctx.fillRect(hx, hy, 5, 3); }
      if (s.kind === 'wall') drawNet(ctx, x - 6, y, Math.min(h, 900), '#f5e6c8');
      // boardwalk planks top
      ctx.fillStyle = '#b07a46'; ctx.fillRect(x - 3, y, w + 6, 14);
      ctx.fillStyle = '#8d5c31';
      for (let px = x; px < x + w; px += 22) ctx.fillRect(px, y, 2, 14);
      ctx.fillStyle = '#f6dfa6'; ctx.fillRect(x - 3, y - 3, w + 6, 4);
    } else if (key === 'desert') {
      ctx.fillStyle = '#c98d4b'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(110,60,20,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let by = y + 26, row = 0; by < bottom; by += 26, row++) {
        ctx.moveTo(x, by); ctx.lineTo(x + w, by);
        for (let bx = x + (row % 2 ? 30 : 0); bx < x + w; bx += 60) { ctx.moveTo(bx, by - 26); ctx.lineTo(bx, by); }
      }
      ctx.stroke();
      if (s.kind === 'wall') {
        ctx.fillStyle = 'rgba(90,50,20,0.5)';
        for (let gy = y + 40; gy < Math.min(bottom, y + 600); gy += 70) glyph(ctx, x + w * 0.5, gy, Math.floor(U.hash(gy) * 4));
        drawRope(ctx, x - 4, y, Math.min(h, 900));
      }
      ctx.fillStyle = '#f0c47c'; ctx.fillRect(x - 3, y - 3, w + 6, 12);
      ctx.fillStyle = '#ffdba0'; ctx.fillRect(x - 3, y - 3, w + 6, 3);
    } else if (key === 'forest') {
      const g = ctx.createLinearGradient(0, y, 0, y + 300);
      g.addColorStop(0, '#80583a'); g.addColorStop(1, '#4e3522');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < w / 50; i++) { const rx = x + U.hash(i + seed * 77) * w, ry = y + 30 + U.hash(i * 5 + seed) * 220; if (ry < bottom) { ctx.beginPath(); ctx.ellipse(rx, ry, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); } }
      if (s.kind === 'wall') drawVines(ctx, x - 2, y, Math.min(h, 900), t);
      ctx.fillStyle = '#4caf50'; ctx.fillRect(x - 3, y - 4, w + 6, 14);
      ctx.fillStyle = '#7ed957';
      ctx.beginPath();
      for (let gx = x - 3; gx < x + w + 3; gx += 10) { ctx.moveTo(gx, y - 3); ctx.lineTo(gx + 5, y - 10 - U.hash(gx) * 4); ctx.lineTo(gx + 10, y - 3); }
      ctx.fill();
    } else if (key === 'school') {
      ctx.fillStyle = '#c9694a'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,235,215,0.45)';
      for (let by = y + 22, i = 0; by < bottom; by += 20, i++) { ctx.fillRect(x, by, w, 2); for (let bx = x + (i % 2 ? 24 : 0); bx < x + w; bx += 48) ctx.fillRect(bx, by, 2, 20); }
      if (s.kind === 'wall') drawHolds(ctx, x, y, Math.min(h, 900));
      ctx.fillStyle = '#e4d3b4'; ctx.fillRect(x - 3, y - 2, w + 6, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 3, y + 14, w + 6, 3);
    } else if (key === 'snow') {
      const ice = s.ice;
      const g = ctx.createLinearGradient(0, y, 0, y + 300);
      if (ice) { g.addColorStop(0, '#bfe6ff'); g.addColorStop(1, '#6aa7d8'); }
      else { g.addColorStop(0, '#7f91ac'); g.addColorStop(1, '#4f6080'); }
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      if (ice) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < w / 60; i++) { const ix = x + 20 + i * 60; ctx.moveTo(ix, y + 20); ctx.lineTo(ix + 20, y + 60); }
        ctx.stroke();
      }
      if (s.kind === 'wall') drawHolds(ctx, x, y, Math.min(h, 900));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(x - 4, y + 10);
      for (let sx = x - 4; sx <= x + w + 4; sx += 16) ctx.quadraticCurveTo(sx + 8, y + 18 + U.hash(sx) * 6, sx + 16, y + 10);
      ctx.lineTo(x + w + 4, y - 4); ctx.lineTo(x - 4, y - 4); ctx.fill();
      // icicles
      ctx.fillStyle = '#e1f5fe';
      for (let ix = x + 10; ix < x + w - 10; ix += 34) {
        const il = 8 + U.hash(ix) * 14;
        ctx.beginPath(); ctx.moveTo(ix, y + 12); ctx.lineTo(ix + 4, y + 12 + il); ctx.lineTo(ix + 8, y + 12); ctx.fill();
      }
      if (ice) { ctx.fillStyle = 'rgba(180,230,255,0.8)'; ctx.fillRect(x, y - 4, w, 4); }
    }
    // inner shadow on edges for depth
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + w - 6, y, 6, h);
  }

  function drawLadder(ctx, x, y, h, col) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 3, h); ctx.fillRect(x + 12, y, 3, h);
    for (let ry = y + 10; ry < y + h; ry += 18) ctx.fillRect(x, ry, 15, 3);
  }
  function drawNet(ctx, x, y, h, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let ry = y; ry < y + h; ry += 16) { ctx.moveTo(x, ry); ctx.lineTo(x + 16, ry + 16); ctx.moveTo(x + 16, ry); ctx.lineTo(x, ry + 16); }
    ctx.stroke();
  }
  function drawRope(ctx, x, y, h) {
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.fillStyle = '#6d4c41';
    for (let ry = y + 20; ry < y + h; ry += 40) { ctx.beginPath(); ctx.arc(x, ry, 5, 0, Math.PI * 2); ctx.fill(); }
  }
  function drawVines(ctx, x, y, h, t) {
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.moveTo(x + 8, y); ctx.lineTo(x + 7, y + h); ctx.stroke();
    ctx.fillStyle = '#66bb6a';
    for (let ly = y + 10; ly < y + h; ly += 22) {
      ctx.beginPath(); ctx.ellipse(x + (ly % 44 ? -3 : 10), ly, 6, 3.5, 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawHolds(ctx, x, y, h) {
    const cols = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a'];
    for (let hy = y + 20, i = 0; hy < y + h; hy += 34, i++) {
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath(); ctx.ellipse(x + 4 + (i % 2) * 8, hy, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  function glyph(ctx, x, y, k) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(90,50,20,0.45)'; ctx.strokeStyle = 'rgba(90,50,20,0.45)'; ctx.lineWidth = 3;
    if (k === 0) { ctx.beginPath(); ctx.arc(0, -10, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(-2, -3, 4, 20); ctx.fillRect(-9, 2, 18, 4); } // ankh
    else if (k === 1) { ctx.beginPath(); ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); } // eye
    else if (k === 2) { ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(0, -10); ctx.lineTo(10, 10); ctx.closePath(); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(-10, -6); ctx.quadraticCurveTo(0, 10, 10, -6); ctx.stroke(); ctx.fillRect(-2, -12, 4, 8); }
    ctx.restore();
  }

  function drawCrate(ctx, s, ch) {
    const { x, y, w, h } = s;
    const k = ch.key;
    if (k === 'city') {
      U.rr(ctx, x, y, w, h, 4); ctx.fillStyle = '#b0bac4'; ctx.fill();
      ctx.fillStyle = '#8a96a3'; ctx.fillRect(x, y + h - 6, w, 6);
      ctx.fillStyle = '#5f6b78'; ctx.beginPath(); ctx.arc(x + w * 0.38, y + h * 0.5, Math.min(w, h) * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c5ccd3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + w * 0.38 - 8, y + h * 0.5); ctx.lineTo(x + w * 0.38 + 8, y + h * 0.5); ctx.moveTo(x + w * 0.38, y + h * 0.5 - 8); ctx.lineTo(x + w * 0.38, y + h * 0.5 + 8); ctx.stroke();
      ctx.fillStyle = '#d7dde3';
      for (let i = 0; i < 3; i++) ctx.fillRect(x + w * 0.7, y + 8 + i * 8, w * 0.22, 3);
    } else if (k === 'forest') {
      ctx.fillStyle = '#7a5332'; U.rr(ctx, x, y, w, h, h / 2.5); ctx.fill();
      ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(x + w - 6, y + h / 2, 6, h / 2 - 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8d6e47'; ctx.beginPath(); ctx.ellipse(x + w - 6, y + h / 2, 3, h / 4, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (k === 'snow') {
      U.rr(ctx, x, y, w, h, 8); ctx.fillStyle = '#eef6ff'; ctx.fill();
      ctx.strokeStyle = '#b3d4f0'; ctx.lineWidth = 2; ctx.stroke();
    } else if (k === 'desert') {
      ctx.fillStyle = '#b97f3f'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d9a35f'; ctx.fillRect(x, y, w, 5);
      glyph(ctx, x + w / 2, y + h / 2 + 2, 1);
    } else {
      ctx.fillStyle = '#c58b4e'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#8d5c31'; ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke();
    }
  }

  function drawLow(ctx, s, ch, view) {
    const { x, y, w, h } = s;
    // cables up to the sky
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 16, y); ctx.lineTo(x + 16, view.y0 - 10); ctx.moveTo(x + w - 16, y); ctx.lineTo(x + w - 16, view.y0 - 10); ctx.stroke();
    const k = ch.key;
    const base = { city: '#546e7a', beach: '#8d5c31', desert: '#a1743f', forest: '#5d4037', snow: '#90a4ae' }[k] || '#546e7a';
    ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y, w, 8);
    // hazard stripe bottom
    ctx.save(); ctx.beginPath(); ctx.rect(x, y + h - 22, w, 22); ctx.clip();
    for (let sx = x - 30; sx < x + w + 30; sx += 28) {
      ctx.fillStyle = '#ffca28'; ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 14, y + h - 22); ctx.lineTo(sx + 28, y + h - 22); ctx.lineTo(sx + 14, y + h); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#263238'; ctx.fillRect(x, y + h - 24, w, 2);
    // slide icon
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 22px Cairo, Tahoma, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⬇', x + w / 2, y + h - 40);
    if (k === 'city') { ctx.fillStyle = '#e53935'; for (let rx = x + 30; rx < x + w - 20; rx += 60) { ctx.beginPath(); ctx.arc(rx, y + 30, 4, 0, Math.PI * 2); ctx.fill(); } }
  }

  // Small platforms: movers, fallers
  function drawSmall(ctx, m, ch, t, faller) {
    let { x, y, w, h } = m;
    if (faller && m.state === 'shake') { x += Math.sin(t * 80) * 2; }
    const k = ch.key;
    ctx.save();
    if (k === 'desert' && !faller) {
      // magic carpet
      const wv = (i) => Math.sin(t * 6 + i * 0.6) * 3;
      ctx.fillStyle = '#b71c1c';
      ctx.beginPath(); ctx.moveTo(x, y + wv(0));
      for (let i = 1; i <= 8; i++) ctx.lineTo(x + (w * i) / 8, y + wv(i));
      for (let i = 8; i >= 0; i--) ctx.lineTo(x + (w * i) / 8, y + 12 + wv(i));
      ctx.fill();
      ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      for (let i = 1; i < 8; i += 2) ctx.fillRect(x + (w * i) / 8 - 3, y + 4 + wv(i), 6, 4);
    } else {
      const top = { city: '#90a4ae', beach: '#b07a46', desert: '#d19a55', forest: '#8d6e47', snow: '#cfefff' }[k];
      const body = { city: '#546e7a', beach: '#8d5c31', desert: '#a1743f', forest: '#5d4037', snow: '#7fb8e0' }[k];
      U.rr(ctx, x, y, w, h, 6); ctx.fillStyle = body; ctx.fill();
      ctx.fillStyle = top; U.rr(ctx, x, y, w, 10, 5); ctx.fill();
      if (faller) {
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + w * 0.3, y); ctx.lineTo(x + w * 0.4, y + h * 0.5); ctx.lineTo(x + w * 0.35, y + h);
        ctx.moveTo(x + w * 0.7, y); ctx.lineTo(x + w * 0.62, y + h * 0.6); ctx.stroke();
      } else if (k === 'city') {
        ctx.save(); ctx.beginPath(); ctx.rect(x, y + 12, w, h - 12); ctx.clip();
        for (let sx = x - 20; sx < x + w + 20; sx += 20) {
          ctx.fillStyle = '#ffca28'; ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 10, y + 12); ctx.lineTo(sx + 20, y + 12); ctx.lineTo(sx + 10, y + h); ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff5252' : '#7f0000';
        ctx.beginPath(); ctx.arc(x + 8, y + 5, 3, 0, Math.PI * 2); ctx.arc(x + w - 8, y + 5, 3, 0, Math.PI * 2); ctx.fill();
      } else if (k === 'beach') {
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(x + 20, y + h + 4, 9, 0, Math.PI * 2); ctx.arc(x + w - 20, y + h + 4, 9, 0, Math.PI * 2); ctx.fill();
      } else if (k === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x + 6, y + 3, w * 0.4, 2);
      } else if (k === 'forest') {
        ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 4, y - 300); ctx.moveTo(x + w - 4, y); ctx.lineTo(x + w - 4, y - 300); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------
  // Hazards
  // ------------------------------------------------------------
  function drawSpikes(ctx, s, ch) {
    const col = ch.pal.spike;
    const n = Math.max(2, Math.round(s.w / 20));
    const sw = s.w / n;
    ctx.fillStyle = U.shade(col, -0.35);
    ctx.fillRect(s.x, s.y + s.h - 5, s.w, 5);
    for (let i = 0; i < n; i++) {
      const sx = s.x + i * sw;
      const g = ctx.createLinearGradient(sx, 0, sx + sw, 0);
      g.addColorStop(0, U.shade(col, 0.3)); g.addColorStop(1, U.shade(col, -0.3));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx, s.y + s.h); ctx.lineTo(sx + sw / 2, s.y); ctx.lineTo(sx + sw, s.y + s.h); ctx.fill();
    }
    ctx.fillStyle = ch.pal.hazard;
    ctx.fillRect(s.x, s.y + s.h - 2, s.w, 2);
  }

  function zoneState(z, time) {
    const ph = (((time + z.phase) % z.period) + z.period) % z.period / z.period;
    return { on: ph < z.on, warn: ph > 0.85 };
  }

  function drawZone(ctx, z, ch, time, t) {
    const st = zoneState(z, time);
    const col = ch.pal.zone;
    // emitters
    ctx.fillStyle = '#37474f';
    U.rr(ctx, z.x - 14, z.y + z.h - 70, 14, 70, 3); ctx.fill();
    U.rr(ctx, z.x + z.w, z.y + z.h - 70, 14, 70, 3); ctx.fill();
    ctx.fillStyle = st.on ? col : st.warn && Math.sin(t * 30) > 0 ? '#ff5252' : '#555';
    ctx.fillRect(z.x - 12, z.y + z.h - 66, 10, 8);
    ctx.fillRect(z.x + z.w + 2, z.y + z.h - 66, 10, 8);
    if (st.on) {
      ctx.save();
      const g = ctx.createLinearGradient(0, z.y, 0, z.y + z.h);
      g.addColorStop(0, U.rgba(col, 0)); g.addColorStop(1, U.rgba(col, 0.45));
      ctx.fillStyle = g; ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = U.shade(col, 0.4); ctx.lineWidth = 2.5; ctx.shadowColor = col; ctx.shadowBlur = 12;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        const yy = z.y + z.h - 20 - k * 45;
        ctx.moveTo(z.x, yy);
        for (let xx = z.x; xx <= z.x + z.w; xx += 15) ctx.lineTo(xx, yy + (U.hash(xx + Math.floor(t * 20) + k) - 0.5) * 22);
        ctx.stroke();
      }
      ctx.restore();
    } else if (st.warn) {
      ctx.fillStyle = U.rgba(col, 0.12);
      ctx.fillRect(z.x, z.y, z.w, z.h);
    }
  }

  function drawSpinner(ctx, s, ch) {
    // pole
    ctx.fillStyle = '#455a64';
    ctx.fillRect(s.cx - 5, s.cy, 10, s.base - s.cy);
    ctx.fillStyle = '#37474f'; ctx.fillRect(s.cx - 18, s.base - 10, 36, 10);
    ctx.save();
    ctx.translate(s.cx, s.cy);
    ctx.rotate(s.ang);
    const L = s.len, T = s.thick;
    U.rr(ctx, -L, -T / 2, L * 2, T, T / 2);
    ctx.fillStyle = '#eceff1'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = ch.pal.hazard;
    for (let x = -L; x < L; x += 28) ctx.fillRect(x, -T / 2, 14, T);
    ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(s.cx, s.cy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b0bec5'; ctx.beginPath(); ctx.arc(s.cx, s.cy, 4, 0, Math.PI * 2); ctx.fill();
  }

  function pendulumPos(p, time) {
    const a = p.amp * Math.sin((time / p.period) * Math.PI * 2 + p.phase);
    return { x: p.px + Math.sin(a) * p.len, y: p.py + Math.cos(a) * p.len, a };
  }
  function drawPendulum(ctx, p, ch, time) {
    const b = pendulumPos(p, time);
    const k = ch.key;
    // support arm
    ctx.fillStyle = k === 'forest' ? '#5d4037' : k === 'city' ? '#ffb300' : '#6d4c41';
    ctx.fillRect(p.px - 140, p.py - 14, 280, 16);
    if (k === 'city') {
      ctx.strokeStyle = '#e09400'; ctx.lineWidth = 2;
      ctx.beginPath(); for (let x = p.px - 140; x < p.px + 140; x += 16) { ctx.moveTo(x, p.py - 14); ctx.lineTo(x + 8, p.py + 2); ctx.lineTo(x + 16, p.py - 14); } ctx.stroke();
    }
    ctx.strokeStyle = '#424242'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    const g = ctx.createRadialGradient(b.x - 10, b.y - 10, 4, b.x, b.y, p.r);
    if (k === 'forest') { g.addColorStop(0, '#a1887f'); g.addColorStop(1, '#4e342e'); }
    else { g.addColorStop(0, '#78909c'); g.addColorStop(1, '#263238'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(b.x, b.y, p.r, 0, Math.PI * 2); ctx.fill();
    // spikes
    ctx.fillStyle = '#cfd8dc';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + b.a;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(a - 0.2) * p.r, b.y + Math.sin(a - 0.2) * p.r);
      ctx.lineTo(b.x + Math.cos(a) * (p.r + 9), b.y + Math.sin(a) * (p.r + 9));
      ctx.lineTo(b.x + Math.cos(a + 0.2) * p.r, b.y + Math.sin(a + 0.2) * p.r);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------
  // Pickups & markers
  // ------------------------------------------------------------
  function drawCoin(ctx, c, t) {
    const r = c.big ? 15 : 10;
    const spin = Math.cos(t * 4 + c.ox * 0.02);
    const w = Math.max(1.5, Math.abs(spin) * r);
    const bob = Math.sin(t * 3 + c.ox * 0.05) * 2;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath(); ctx.ellipse(1.5, 2, w, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = spin > 0 ? '#e0a000' : '#c98c00';
    ctx.beginPath(); ctx.ellipse(0, 0, w, r, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(-w, -r, w, r);
    g.addColorStop(0, '#fff3a0'); g.addColorStop(0.5, c.big ? '#ffb300' : '#ffcc33'); g.addColorStop(1, '#e09a00');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.78, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    if (Math.abs(spin) > 0.35) {
      ctx.fillStyle = 'rgba(160,100,0,0.55)';
      ctx.save(); ctx.scale(Math.abs(spin), 1);
      PK.Character.star(ctx, 0, 0, r * 0.45);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(-w * 0.4, -r * 0.6, Math.max(1, w * 0.2), r * 0.4);
    ctx.restore();
  }

  function drawCheckpoint(ctx, cp, t) {
    const x = cp.x, y = cp.y;
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(x - 2, y - 110, 4, 110);
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(x - 10, y - 6, 20, 6);
    const col = cp.on ? '#43e97b' : '#ff5252';
    const wv = (k) => Math.sin(t * 7 + k) * 3;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x + 2, y - 108);
    ctx.quadraticCurveTo(x + 22, y - 112 + wv(0), x + 42, y - 100 + wv(1));
    ctx.quadraticCurveTo(x + 22, y - 92 + wv(2), x + 2, y - 82);
    ctx.fill();
    if (cp.on) {
      ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 5);
      const g = ctx.createRadialGradient(x, y - 60, 5, x, y - 60, 70);
      g.addColorStop(0, '#43e97b'); g.addColorStop(1, 'rgba(67,233,123,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 70, y - 130, 140, 140);
      ctx.restore();
    }
  }

  function drawFinish(ctx, f, t) {
    const x = f.x, y = f.y;
    ctx.fillStyle = '#37474f';
    ctx.fillRect(x - 70, y - 200, 12, 200); ctx.fillRect(x + 58, y - 200, 12, 200);
    // checkered banner
    const bw = 140, bh = 40, bx = x - 70, by = y - 220;
    for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      ctx.fillRect(bx + i * 10, by + j * 10, 10, 10);
    }
    ctx.fillStyle = '#e53935'; U.rr(ctx, x - 50, by - 34, 100, 30, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Cairo, Tahoma, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('النهاية', x, by - 13);
    // lights
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = Math.sin(t * 8 + i) > 0 ? '#ffeb3b' : '#ff9800';
      ctx.beginPath(); ctx.arc(x - 64, y - 180 + i * 30, 4, 0, Math.PI * 2); ctx.arc(x + 64, y - 180 + i * 30, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawSign(ctx, s, ch) {
    ctx.font = 'bold 17px Cairo, Tahoma, sans-serif';
    ctx.direction = 'rtl';
    const tw = Math.min(380, ctx.measureText(s.text).width + 30);
    const x = s.x, y = s.y;
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 3, y - 70, 6, 70);
    U.rr(ctx, x - tw / 2, y - 118, tw, 50, 12);
    ctx.fillStyle = s.ride ? 'rgba(25,118,210,0.92)' : 'rgba(15,27,51,0.88)'; ctx.fill();
    ctx.strokeStyle = s.ride ? '#90caf9' : '#ffca28'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.text, x, y - 92, tw - 16);
    ctx.textBaseline = 'alphabetic'; ctx.direction = 'ltr';
  }

  function drawPad(ctx, p, t) {
    ctx.fillStyle = '#263238'; U.rr(ctx, p.x, p.y, p.w, p.h + 2, 3); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = (Math.sin(t * 8 - i) + 1) / 2;
      ctx.fillStyle = `rgba(0,229,255,${0.4 + a * 0.6})`;
      const cx = p.x + 20 + i * 25;
      ctx.beginPath(); ctx.moveTo(cx, p.y + 1); ctx.lineTo(cx + 12, p.y + 5); ctx.lineTo(cx, p.y + 9); ctx.lineTo(cx + 4, p.y + 5); ctx.fill();
    }
  }

  // ------------------------------------------------------------
  // Decorations
  // ------------------------------------------------------------
  function drawDeco(ctx, d, ch, t) {
    const x = d.x, y = d.y, s = d.s;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    switch (d.kind) {
      case 'tank':
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-26, -40, 4, 40); ctx.fillRect(22, -40, 4, 40); ctx.fillRect(-2, -40, 4, 40);
        ctx.fillStyle = '#8d6e63'; U.rr(ctx, -32, -100, 64, 62, 6); ctx.fill();
        ctx.fillStyle = '#6d4c41'; for (let i = 0; i < 4; i++) ctx.fillRect(-32, -92 + i * 16, 64, 3);
        ctx.fillStyle = '#795548'; ctx.beginPath(); ctx.moveTo(-36, -100); ctx.lineTo(0, -122); ctx.lineTo(36, -100); ctx.fill();
        break;
      case 'ac':
        ctx.fillStyle = '#cfd8dc'; U.rr(ctx, -26, -36, 52, 36, 3); ctx.fill();
        ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.arc(-6, -18, 12, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(-6, -18); ctx.rotate(t * 10); ctx.fillStyle = '#eceff1';
        ctx.fillRect(-10, -2, 20, 4); ctx.fillRect(-2, -10, 4, 20); ctx.restore();
        ctx.fillStyle = '#78909c'; for (let i = 0; i < 4; i++) ctx.fillRect(12, -30 + i * 7, 10, 3);
        break;
      case 'billboard': {
        ctx.fillStyle = '#455a64'; ctx.fillRect(-36, -70, 5, 70); ctx.fillRect(31, -70, 5, 70);
        U.rr(ctx, -70, -150, 140, 80, 6); ctx.fillStyle = '#263238'; ctx.fill();
        const g = ctx.createLinearGradient(-64, -144, 64, -76);
        g.addColorStop(0, '#e53935'); g.addColorStop(1, '#ff9800');
        ctx.fillStyle = g; ctx.fillRect(-64, -144, 128, 68);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Cairo, Tahoma, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(d.r > 0.5 ? 'باركور!' : 'ياسين', 0, -104);
        ctx.font = '12px Cairo, Tahoma, sans-serif';
        ctx.fillText(d.r > 0.5 ? 'اقفز أعلى' : 'بطل المدينة', 0, -84);
        break;
      }
      case 'antenna':
        ctx.strokeStyle = '#607d8b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -110); ctx.moveTo(-14, -80); ctx.lineTo(14, -80); ctx.moveTo(-9, -96); ctx.lineTo(9, -96); ctx.stroke();
        ctx.fillStyle = Math.sin(t * 3) > 0 ? '#ff1744' : '#5a0000';
        ctx.beginPath(); ctx.arc(0, -112, 4, 0, Math.PI * 2); ctx.fill();
        break;
      case 'lamp':
        ctx.fillStyle = '#37474f'; ctx.fillRect(-3, -110, 6, 110);
        ctx.fillRect(-3, -110, 30, 5);
        ctx.fillStyle = '#fff59d'; U.rr(ctx, 18, -108, 18, 9, 3); ctx.fill();
        break;
      case 'vent':
        ctx.fillStyle = '#90a4ae'; ctx.fillRect(-12, -46, 24, 46);
        ctx.fillStyle = '#607d8b'; ctx.fillRect(-18, -52, 36, 8);
        break;
      case 'dish':
        ctx.fillStyle = '#78909c'; ctx.fillRect(-3, -30, 6, 30);
        ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.ellipse(0, -44, 22, 14, -0.5, 0, Math.PI * 2); ctx.fill();
        break;
      case 'palm': palm(ctx, 0, 0, 150, { trunk: '#a8784a', leaf: '#43a047', nut: '#6d4c2f' }, 20); break;
      case 'umbrella': {
        const col = ['#e53935', '#1e88e5', '#ffb300'][Math.floor(d.r * 3)];
        ctx.strokeStyle = '#eee'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -80); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -80, 52, 22, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-17, -80); ctx.lineTo(0, -102); ctx.lineTo(17, -80); ctx.fill();
        break;
      }
      case 'chair':
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(20, -30); ctx.moveTo(20, 0); ctx.lineTo(-10, -20); ctx.stroke();
        ctx.fillStyle = '#29b6f6'; ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(20, -34); ctx.lineTo(24, -30); ctx.lineTo(-20, -2); ctx.fill();
        break;
      case 'ball':
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -14, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.arc(0, -14, 14, 0, 1.2); ctx.fill();
        ctx.fillStyle = '#1e88e5'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.arc(0, -14, 14, 2.1, 3.3); ctx.fill();
        break;
      case 'tower':
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-14, -70); ctx.moveTo(20, 0); ctx.lineTo(14, -70); ctx.stroke();
        ctx.fillStyle = '#e53935'; ctx.fillRect(-24, -100, 48, 32);
        ctx.fillStyle = '#fff'; ctx.fillRect(-24, -86, 48, 6);
        ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.moveTo(-30, -100); ctx.lineTo(0, -118); ctx.lineTo(30, -100); ctx.fill();
        break;
      case 'pool':
        ctx.fillStyle = '#eceff1'; U.rr(ctx, -60, -10, 120, 10, 3); ctx.fill();
        ctx.fillStyle = '#4fc3f7'; ctx.fillRect(-54, -8, 108, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-40 + Math.sin(t * 2) * 10, -7, 20, 2);
        ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(48, -10); ctx.quadraticCurveTo(48, -40, 60, -40); ctx.stroke();
        break;
      case 'cactus':
        ctx.fillStyle = '#558b2f';
        U.rr(ctx, -8, -80, 16, 80, 8); ctx.fill();
        U.rr(ctx, -26, -56, 12, 30, 6); ctx.fill(); ctx.fillRect(-20, -32, 14, 8);
        U.rr(ctx, 14, -66, 12, 30, 6); ctx.fill(); ctx.fillRect(6, -42, 14, 8);
        break;
      case 'rock':
        ctx.fillStyle = ch.key === 'snow' ? '#78909c' : '#a1887f';
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-22, -26); ctx.lineTo(4, -36); ctx.lineTo(28, -18); ctx.lineTo(32, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(4, -36); ctx.lineTo(0, -20); ctx.fill();
        if (ch.key === 'snow') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(4, -36); ctx.lineTo(28, -18); ctx.lineTo(4, -28); ctx.fill(); }
        break;
      case 'column':
        ctx.fillStyle = '#d7a868'; ctx.fillRect(-14, -120, 28, 120);
        ctx.fillStyle = '#c19050'; for (let i = -10; i < 14; i += 8) ctx.fillRect(i, -116, 3, 112);
        ctx.fillStyle = '#e8c08a'; ctx.fillRect(-20, -128, 40, 10); ctx.fillRect(-18, -6, 36, 6);
        break;
      case 'torch': {
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(-3, -70, 6, 70);
        const f = Math.sin(t * 15) * 3;
        ctx.fillStyle = '#ff9800'; ctx.beginPath(); ctx.moveTo(-8, -70); ctx.quadraticCurveTo(0, -100 + f, 8, -70); ctx.fill();
        ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.moveTo(-4, -70); ctx.quadraticCurveTo(0, -88 - f, 4, -70); ctx.fill();
        break;
      }
      case 'pot':
        ctx.fillStyle = '#bf6b3a'; ctx.beginPath(); ctx.ellipse(0, -18, 16, 18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-8, -42, 16, 8);
        ctx.fillStyle = '#8d4a22'; ctx.fillRect(-16, -20, 32, 3);
        break;
      case 'obelisk':
        ctx.fillStyle = '#d19a55';
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-9, -150); ctx.lineTo(0, -166); ctx.lineTo(9, -150); ctx.lineTo(14, 0); ctx.fill();
        ctx.fillStyle = 'rgba(90,50,20,0.4)'; for (let i = 0; i < 5; i++) ctx.fillRect(-3, -130 + i * 24, 6, 10);
        break;
      case 'tree': roundTree(ctx, 0, 0, 190, '#43a047', '#5d4037'); break;
      case 'bush':
        ctx.fillStyle = '#388e3c'; ctx.beginPath(); ctx.arc(-14, -14, 16, 0, Math.PI * 2); ctx.arc(10, -18, 20, 0, Math.PI * 2); ctx.arc(28, -10, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(6, -26, 3, 0, Math.PI * 2); ctx.arc(-12, -18, 3, 0, Math.PI * 2); ctx.fill();
        break;
      case 'mushroom':
        ctx.fillStyle = '#f5f5f5'; ctx.fillRect(-5, -22, 10, 22);
        ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.ellipse(0, -22, 20, 13, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-8, -28, 3, 0, Math.PI * 2); ctx.arc(6, -31, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      case 'log':
        ctx.fillStyle = '#795548'; U.rr(ctx, -40, -20, 80, 20, 10); ctx.fill();
        ctx.fillStyle = '#bc8f5f'; ctx.beginPath(); ctx.ellipse(38, -10, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
        break;
      case 'flower':
        for (let i = 0; i < 3; i++) {
          ctx.strokeStyle = '#388e3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(i * 14 - 14, 0); ctx.lineTo(i * 14 - 14, -24); ctx.stroke();
          ctx.fillStyle = ['#ff4081', '#ffeb3b', '#7c4dff'][i]; ctx.beginPath(); ctx.arc(i * 14 - 14, -26, 6, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'stump':
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(-18, -30, 36, 30);
        ctx.fillStyle = '#c49a6c'; ctx.beginPath(); ctx.ellipse(0, -30, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        break;
      case 'pine': pine(ctx, 0, 0, 160, '#2e5e4e', '#ffffff'); break;
      case 'snowman':
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, -20, 20, 0, Math.PI * 2); ctx.arc(0, -52, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7043'; ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(18, -50); ctx.lineTo(4, -48); ctx.fill();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-3, -56, 2, 0, Math.PI * 2); ctx.arc(5, -57, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e53935'; ctx.fillRect(-12, -42, 24, 5);
        break;
      case 'skis':
        ctx.fillStyle = '#e53935'; ctx.save(); ctx.rotate(-0.15); ctx.fillRect(-4, -80, 7, 80); ctx.restore();
        ctx.fillStyle = '#1e88e5'; ctx.save(); ctx.rotate(0.12); ctx.fillRect(4, -80, 7, 80); ctx.restore();
        break;
      case 'sign':
        ctx.fillStyle = '#6d4c41'; ctx.fillRect(-3, -70, 6, 70);
        ctx.fillStyle = '#1565c0'; U.rr(ctx, -34, -96, 68, 30, 5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px Cairo, Tahoma, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('تزلج ⛷', 0, -76);
        break;
    }
    ctx.restore();
  }

  /** Paint a static chapter preview into a canvas (used by chapter cards). */
  function drawPreview(cv, ch, tint) {
    const { ctx, w, h } = U.fitCanvas(cv);
    const s = h / 720;
    ctx.save();
    ctx.scale(s, s);
    const vw = w / s, vh = 720;
    drawBackground(ctx, ch, 300 * ch.id, 520 - vh * 0.66, vw, vh, 3, tint);
    // a few sample platforms
    const view = { x0: 0, x1: vw, y0: 0, y1: vh };
    const pts = [[-20, 560, 380], [460, 500, 300], [860, 600, 500]];
    for (const [x, y, ww] of pts) drawSolid(ctx, { x, y, w: ww, h: 400, kind: 'ground' }, ch, view, 0, tint === 'night');
    ctx.restore();
  }

  PK.Env = {
    drawBackground, drawOverlay, drawSolid, drawSmall, drawSpikes, drawZone, drawSpinner, drawPendulum,
    drawCoin, drawCheckpoint, drawFinish, drawSign, drawPad, drawDeco, drawPreview,
    zoneState, pendulumPos, layers,
  };
})();
