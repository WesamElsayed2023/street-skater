/* =========================================================
   Vehicle renderer — skateboards, bicycles and scooters.
   Origin = ground contact point under the rider (y = 0).
   Tiers add visual flair (graphics, neon glow, suspension).
   ========================================================= */
(function () {
  const U = PK.U;

  function wheel(ctx, x, y, r, color, hub, rot, spokes) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hub;
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill();
    if (spokes) {
      ctx.strokeStyle = 'rgba(220,225,230,0.9)'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i < spokes; i++) {
        const a = rot + (i * Math.PI * 2) / spokes;
        ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 2.5), y + Math.sin(a) * (r - 2.5));
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(rot) * r * 0.8, y + Math.sin(rot) * r * 0.8); ctx.stroke();
    }
  }

  function skate(ctx, it, rot, t) {
    const C = it.colors;
    if (it.tier === 3) {
      ctx.save();
      ctx.shadowColor = C.accent; ctx.shadowBlur = 14;
      ctx.fillStyle = U.rgba(C.accent, 0.55);
      ctx.beginPath(); ctx.ellipse(0, -2, 26, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // trucks
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(-20, -8, 8, 3); ctx.fillRect(12, -8, 8, 3);
    wheel(ctx, -16, -4.5, 4.5, C.wheel, '#888', rot);
    wheel(ctx, 16, -4.5, 4.5, C.wheel, '#888', rot);
    // deck with kicktails
    ctx.beginPath();
    ctx.moveTo(-27, -15); ctx.quadraticCurveTo(-24, -10, -19, -10);
    ctx.lineTo(19, -10); ctx.quadraticCurveTo(24, -10, 27, -15);
    ctx.lineTo(28, -13); ctx.quadraticCurveTo(25, -7, 19, -7);
    ctx.lineTo(-19, -7); ctx.quadraticCurveTo(-25, -7, -28, -13); ctx.closePath();
    ctx.fillStyle = C.deck; ctx.fill();
    ctx.fillStyle = '#1e1e22';
    ctx.fillRect(-19, -11, 38, 1.6);
    // side graphic
    ctx.fillStyle = C.accent;
    if (it.tier >= 2) {
      ctx.beginPath(); ctx.moveTo(-12, -8.6); ctx.lineTo(-4, -9.6); ctx.lineTo(4, -8.2); ctx.lineTo(12, -9.6); ctx.lineTo(12, -8); ctx.lineTo(-12, -7.6); ctx.fill();
    } else ctx.fillRect(-10, -9, 20, 1.2);
  }

  function scooter(ctx, it, rot, t) {
    const C = it.colors;
    wheel(ctx, -20, -6, 6, C.wheel, '#555', rot);
    wheel(ctx, 22, -6, 6, C.wheel, '#555', rot);
    // deck
    U.rr(ctx, -24, -14, 42, 6, 3); ctx.fillStyle = C.body; ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(-20, -14.5, 34, 1.6);
    // rear fender
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(-20, -6, 8.5, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
    // stem
    ctx.strokeStyle = C.body; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(22, -6); ctx.lineTo(18, -12); ctx.lineTo(24, -62); ctx.stroke();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(23.5, -58); ctx.lineTo(21.5, -40); ctx.stroke();
    // handlebar
    ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(18, -63); ctx.lineTo(31, -63); ctx.stroke();
    if (it.tier >= 2) {
      ctx.fillStyle = '#fff59d';
      ctx.beginPath(); ctx.arc(25.5, -54, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    if (it.tier === 3) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 8);
      ctx.fillStyle = C.wheel; ctx.shadowColor = C.wheel; ctx.shadowBlur = 10;
      ctx.fillRect(-20, -8, 36, 2);
      ctx.restore();
    }
  }

  function bike(ctx, it, rot, t) {
    const C = it.colors;
    const tr = it.tier === 3 ? 21 : 19;
    const tw = it.tier === 3 ? 5 : it.tier === 2 ? 2.6 : 3.4;
    // wheels
    [[-30, -tr], [30, -tr]].forEach(([x, y]) => {
      ctx.strokeStyle = C.tire; ctx.lineWidth = tw;
      ctx.beginPath(); ctx.arc(x, y, tr - tw / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#c0c6cc'; ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = rot + (i * Math.PI) / 4;
        ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (tr - tw), y + Math.sin(a) * (tr - tw));
      }
      ctx.stroke();
      ctx.fillStyle = '#666'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    });
    // frame
    const crank = { x: -2, y: -22 }, seatT = { x: -8, y: -56 }, head = { x: 22, y: -58 };
    ctx.strokeStyle = C.frame; ctx.lineWidth = it.tier === 3 ? 4.5 : 3.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-30, -tr); ctx.lineTo(crank.x, crank.y); ctx.lineTo(seatT.x, seatT.y); ctx.lineTo(-30, -tr);
    ctx.moveTo(seatT.x, seatT.y); ctx.lineTo(head.x, head.y); ctx.lineTo(crank.x, crank.y);
    ctx.stroke();
    // fork (+ suspension for MTB)
    ctx.strokeStyle = it.tier === 3 ? '#cfd8dc' : C.frame;
    ctx.lineWidth = it.tier === 3 ? 4 : 3;
    ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(30, -tr); ctx.stroke();
    if (it.tier === 3) { ctx.fillStyle = '#ffca28'; ctx.fillRect(24, -50, 4, 9); }
    // accent decal
    ctx.strokeStyle = C.accent; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-1, -57); ctx.lineTo(12, -57.6); ctx.stroke();
    // seat & bars
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(seatT.x, seatT.y); ctx.lineTo(-10, -61); ctx.stroke();
    U.rr(ctx, -18, -64, 16, 4.5, 2); ctx.fillStyle = '#1f1f22'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(23, -65); ctx.lineTo(30, -66); ctx.stroke();
    // crank & pedals
    ctx.fillStyle = '#888';
    ctx.beginPath(); ctx.arc(crank.x, crank.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(crank.x + Math.cos(rot) * 8, crank.y + Math.sin(rot) * 8);
    ctx.lineTo(crank.x - Math.cos(rot) * 8, crank.y - Math.sin(rot) * 8);
    ctx.stroke();
    if (it.tier === 1) {
      // basket
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.5;
      ctx.strokeRect(25, -72, 12, 7);
    }
  }

  // ---- motor vehicles (side view, front to the right) ----
  const blobs = (ctx, col, pts) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => (i ? p.length === 4 ? ctx.quadraticCurveTo(...p) : ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill(); };
  const line = (ctx, col, w, pts) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); };
  const dot = (ctx, col, x, y, r) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  function moto(ctx, it, rot) {
    const C = it.colors;
    wheel(ctx, -25, -13, 13, C.tire, '#b8c0c8', rot, 5); wheel(ctx, 27, -13, 13, C.tire, '#b8c0c8', rot, 5);
    line(ctx, '#cfd6dc', 3, [[27, -13], [15, -42]]); line(ctx, '#8f989f', 4, [[-25, -13], [-3, -18]]);
    blobs(ctx, '#3a3d44', [[-10, -30], [12, -30], [10, -13], [-8, -13]]); line(ctx, '#cfd6dc', 4.5, [[4, -12], [-14, -12], [-33, -19]]);
    blobs(ctx, C.body, [[-3, -33], [2, -45, 14, -41], [18, -36], [10, -29]]); blobs(ctx, C.accent, [[4, -29], [15, -33], [11, -20]]);
    blobs(ctx, '#1f2024', [[-24, -36], [-12, -31, -2, -34], [-2, -30], [-20, -30]]); blobs(ctx, C.body, [[-38, -41], [-28, -40, -20, -35], [-20, -30], [-30, -33]]);
    blobs(ctx, C.body, [[13, -44], [22, -46, 25, -37], [15, -33]]); dot(ctx, '#fff3c0', 23, -38, 3); line(ctx, '#2a2a2e', 3.2, [[16, -45], [9, -47]]); dot(ctx, '#ff3b2e', -37, -39, 2);
  }
  function jetski(ctx, it) {
    const C = it.colors;
    if (it.sea) { line(ctx, '#7fd4f0', 3, [[-44, -3], [-30, -5], [-14, -2], [4, -5], [22, -2], [42, -4]]); } else {
    line(ctx, '#aeb8c0', 3, [[-28, -2], [28, -2], [36, -8]]); line(ctx, '#8f989f', 2.5, [[-20, -10], [-20, -2]]); line(ctx, '#8f989f', 2.5, [[18, -10], [18, -2]]); }
    blobs(ctx, C.body, [[-37, -20], [20, -20], [32, -21, 40, -27], [36, -12, 22, -7], [-32, -7]]); line(ctx, C.accent, 3, [[-36, -18], [22, -18], [36, -23]]);
    blobs(ctx, C.body, [[-31, -20], [-29, -31], [-2, -31], [6, -38, 15, -36], [30, -22]]); blobs(ctx, '#1f2226', [[-33, -36], [-16, -31, -1, -35], [-1, -29], [-31, -29]]);
    blobs(ctx, C.accent, [[13, -34], [28, -23], [18, -25]]); line(ctx, '#2a2a2e', 3, [[11, -35], [9, -45], [3, -46]]); blobs(ctx, 'rgba(170,220,250,.75)', [[13, -36], [17, -46], [20, -34]]);
    dot(ctx, '#7fe8ff', -38, -13, 3);
  }
  function plane(ctx, it, rot) {
    const C = it.colors;
    wheel(ctx, 17, -7, 7, C.tire, '#c0c8ce', rot, 0); wheel(ctx, -36, -4, 4, C.tire, '#c0c8ce', rot, 0); line(ctx, '#aeb8c0', 3, [[17, -8], [13, -22]]); line(ctx, '#aeb8c0', 2, [[-36, -5], [-33, -24]]);
    blobs(ctx, C.body, [[-42, -30], [-47, -52], [-37, -52], [-26, -34]]); blobs(ctx, C.accent, [[-42, -32], [-47, -52], [-43, -52], [-36, -32]]);
    blobs(ctx, C.body, [[-42, -33], [-10, -42], [22, -41], [38, -38, 38, -28], [36, -16, 18, -16], [-12, -17]]);
    blobs(ctx, '#24262b', [[-13, -40], [-10, -46], [6, -46], [10, -40]]); blobs(ctx, 'rgba(170,220,250,.8)', [[9, -40], [15, -53], [19, -40]]);
    blobs(ctx, C.accent, [[-15, -25], [18, -26], [24, -21], [-13, -20]]); blobs(ctx, C.accent, [[33, -37], [38, -36, 38, -28], [37, -19, 32, -18]]);
    dot(ctx, C.accent, 41, -28, 4); ctx.fillStyle = 'rgba(40,42,48,.8)'; ctx.beginPath(); ctx.ellipse(42, -28, 2, 18, 0, 0, Math.PI * 2); ctx.fill();
  }
  function buggy(ctx, it, rot) {
    const C = it.colors, bar = it.tier === 3 ? C.accent : '#33363d';
    line(ctx, bar, 3.2, [[-30, -22], [-17, -54], [9, -52], [21, -26]]); line(ctx, bar, 3.2, [[-18, -22], [-17, -54]]);
    blobs(ctx, '#24262b', [[-18, -26], [-15, -44], [-9, -44], [-7, -26]]); blobs(ctx, '#3a3d44', [[-40, -32], [-24, -34], [-22, -16], [-38, -16]]);
    blobs(ctx, C.body, [[-26, -28], [12, -26], [30, -30, 41, -18], [38, -11], [-28, -11]]); line(ctx, C.accent, 3, [[-22, -20], [30, -20]]); line(ctx, '#2a2a2e', 2.6, [[13, -26], [7, -36]]);
    wheel(ctx, -26, -14, 14, C.tire, '#c0c8ce', rot, 5); wheel(ctx, 28, -12, 12, C.tire, '#c0c8ce', rot, 5);
    dot(ctx, '#fff3c0', 39, -20, 3); for (const x of [-2, 3, 8]) dot(ctx, '#fff3c0', x, -55, 2);
  }

  PK.Vehicles = {
    /** Draws vehicle at origin. rot = wheel rotation (radians). */
    draw(ctx, it, rot, speed, t) {
      ctx.save();
      if (it.kind === 'skate') skate(ctx, it, rot, t || 0);
      else if (it.kind === 'scooter') scooter(ctx, it, rot, t || 0);
      else if (it.kind === 'moto') moto(ctx, it, rot);
      else if (it.kind === 'jetski') jetski(ctx, it);
      else if (it.kind === 'plane') plane(ctx, it, rot);
      else if (it.kind === 'buggy') buggy(ctx, it, rot);
      else bike(ctx, it, rot, t || 0);
      ctx.restore();
    },
  };
})();
