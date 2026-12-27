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

  PK.Vehicles = {
    /** Draws vehicle at origin. rot = wheel rotation (radians). */
    draw(ctx, it, rot, speed, t) {
      ctx.save();
      if (it.kind === 'skate') skate(ctx, it, rot, t || 0);
      else if (it.kind === 'scooter') scooter(ctx, it, rot, t || 0);
      else bike(ctx, it, rot, t || 0);
      ctx.restore();
    },
  };
})();
