/* =========================================================
   Shop icons — original procedural artwork for every item.
   ========================================================= */
(function () {
  const U = PK.U;

  function chevron(ctx, x, y, s, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 6.5 * s); ctx.lineTo(x + 6.2 * s, y + 5 * s); ctx.lineTo(x + 3.4 * s, y + 5 * s); ctx.lineTo(x, y - 1.2 * s);
    ctx.lineTo(x - 3.4 * s, y + 5 * s); ctx.lineTo(x - 6.2 * s, y + 5 * s); ctx.closePath(); ctx.fill();
  }

  const DRAW = {
    hoodie(ctx, c) {
      // sleeves
      ctx.fillStyle = c.sleeve;
      ctx.save(); ctx.translate(-30, -14); ctx.rotate(0.35); U.rr(ctx, -9, 0, 18, 46, 8); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(30, -14); ctx.rotate(-0.35); U.rr(ctx, -9, 0, 18, 46, 8); ctx.fill(); ctx.restore();
      ctx.fillStyle = c.main;
      ctx.save(); ctx.translate(-30, -14); ctx.rotate(0.35); ctx.fillRect(-9, 38, 18, 8); ctx.restore();
      ctx.save(); ctx.translate(30, -14); ctx.rotate(-0.35); ctx.fillRect(-9, 38, 18, 8); ctx.restore();
      // body
      U.rr(ctx, -26, -26, 52, 62, 10); ctx.fillStyle = c.main; ctx.fill();
      ctx.fillStyle = U.shade(c.main, -0.3); ctx.fillRect(-26, 28, 52, 8);
      // hood
      ctx.fillStyle = U.shade(c.main, -0.15);
      ctx.beginPath(); ctx.ellipse(0, -26, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
      // vest
      ctx.fillStyle = c.vest;
      U.rr(ctx, -27, -22, 15, 56, 6); ctx.fill();
      U.rr(ctx, 12, -22, 15, 56, 6); ctx.fill();
      ctx.strokeStyle = '#cfd4da'; ctx.setLineDash([2, 2]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-12, -20); ctx.lineTo(-12, 32); ctx.moveTo(12, -20); ctx.lineTo(12, 32); ctx.stroke(); ctx.setLineDash([]);
      chevron(ctx, 0, 2, 1.9, c.logo);
    },
    tshirt(ctx, c) {
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.moveTo(-14, -30); ctx.lineTo(-42, -14); ctx.lineTo(-32, 4); ctx.lineTo(-22, -2); ctx.lineTo(-22, 34); ctx.lineTo(22, 34);
      ctx.lineTo(22, -2); ctx.lineTo(32, 4); ctx.lineTo(42, -14); ctx.lineTo(14, -30); ctx.quadraticCurveTo(0, -20, -14, -30); ctx.fill();
      if (c.stripe) {
        ctx.save(); ctx.clip(); ctx.fillStyle = c.stripe;
        for (let y = -26; y < 34; y += 10) ctx.fillRect(-44, y, 88, 4);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 2; ctx.stroke();
      chevron(ctx, 0, 4, 1.8, c.logo);
    },
    pants(ctx, c) {
      ctx.fillStyle = c.main;
      ctx.beginPath(); ctx.moveTo(-22, -36); ctx.lineTo(22, -36); ctx.lineTo(24, 30); ctx.lineTo(6, 30); ctx.lineTo(0, -6); ctx.lineTo(-6, 30); ctx.lineTo(-24, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = U.shade(c.main, -0.35); ctx.fillRect(-22, -36, 44, 6); ctx.fillRect(-24, 26, 18, 6); ctx.fillRect(6, 26, 18, 6);
      ctx.fillStyle = c.stripe; ctx.fillRect(-23, -28, 3, 54); ctx.fillRect(20, -28, 3, 54);
      ctx.fillStyle = U.shade(c.main, 0.15); U.rr(ctx, -20, -6, 11, 14, 2); ctx.fill(); U.rr(ctx, 9, -6, 11, 14, 2); ctx.fill();
    },
    shoes(ctx, c) {
      ctx.save(); ctx.scale(2.6, 2.6);
      U.rr(ctx, -8, -10, 11, 9, 3); ctx.fillStyle = c.dark; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, -6); ctx.quadraticCurveTo(-10, 3, -9, 4); ctx.lineTo(13, 4); ctx.quadraticCurveTo(15, 0, 9, -2); ctx.lineTo(2, -6); ctx.closePath();
      ctx.fillStyle = c.upper; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(4, -3); ctx.lineTo(8, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fillStyle = c.accent; ctx.fill();
      U.rr(ctx, -10, 3, 24, 4, 2); ctx.fillStyle = c.sole; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.restore();
    },
    caps(ctx, c) {
      ctx.fillStyle = c.main;
      ctx.beginPath(); ctx.ellipse(0, 6, 30, 26, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.brim;
      ctx.beginPath(); ctx.ellipse(c.reverse ? -28 : 28, 6, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-30, 3, 60, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-6, -8, 12, 6, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.brim; ctx.beginPath(); ctx.arc(0, -20, 3, 0, Math.PI * 2); ctx.fill();
    },
    bags(ctx, c) {
      ctx.strokeStyle = U.shade(c.main, -0.2); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -26, 12, Math.PI, Math.PI * 2); ctx.stroke();
      U.rr(ctx, -24, -28, 48, 62, 12); ctx.fillStyle = c.main; ctx.fill();
      U.rr(ctx, -16, 6, 32, 22, 6); ctx.fillStyle = U.shade(c.main, -0.2); ctx.fill();
      ctx.fillStyle = c.accent; ctx.fillRect(-24, -10, 48, 5); ctx.fillRect(-10, 12, 20, 3);
    },
    glasses(ctx, c) {
      ctx.fillStyle = c.lens; ctx.strokeStyle = c.frame; ctx.lineWidth = 3;
      if (c.style === 'visor') {
        ctx.beginPath(); ctx.moveTo(-36, -10); ctx.lineTo(36, -10); ctx.quadraticCurveTo(36, 12, 14, 12); ctx.lineTo(0, 4); ctx.lineTo(-14, 12); ctx.quadraticCurveTo(-36, 12, -36, -10); ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.ellipse(-17, 0, 15, c.style === 'aviator' ? 14 : 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(17, 0, 15, c.style === 'aviator' ? 14 : 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-3, -4); ctx.quadraticCurveTo(0, -8, 3, -4); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(-21, -5, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.ellipse(13, -5, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    },
    gloves(ctx, c) {
      ctx.fillStyle = '#e0a47c';
      for (let i = 0; i < 4; i++) { U.rr(ctx, -16 + i * 9, -30, 7, 14, 3); ctx.fill(); }
      U.rr(ctx, 20, -6, 14, 8, 4); ctx.fill();
      ctx.fillStyle = c.main; U.rr(ctx, -20, -20, 40, 40, 10); ctx.fill();
      ctx.fillRect(-16, 14, 32, 18);
      ctx.fillStyle = c.accent; ctx.fillRect(-16, 22, 32, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-12, -12, 24, 4);
    },
    wrist(ctx, c) {
      ctx.lineWidth = 14;
      ctx.strokeStyle = c.a; ctx.beginPath(); ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2); ctx.stroke();
      if (c.b !== c.a) {
        ctx.lineWidth = 5; ctx.strokeStyle = c.b; ctx.beginPath(); ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = c.c; ctx.beginPath(); ctx.ellipse(0, 0, 33, 23, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-8, -18, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
    },
    phones(ctx, c) {
      ctx.strokeStyle = c.band; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 4, 30, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      [-30, 30].forEach((x) => {
        ctx.fillStyle = c.band; ctx.beginPath(); ctx.ellipse(x, 10, 12, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = c.ring; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, 10, 8, 12, 0, 0, Math.PI * 2); ctx.stroke();
      });
    },
  };

  PK.Icons = {
    draw(cv, item) {
      const { ctx, w, h } = U.fitCanvas(cv);
      ctx.clearRect(0, 0, w, h);
      // soft spotlight
      const g = ctx.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w * 0.55);
      g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2 + 2);
      if (item.cat === 'vehicles') {
        const s = Math.min(w, h) / (item.kind === 'skate' ? 64 : 84);
        ctx.translate(0, (item.kind === 'skate' ? 12 : PK.Items.motor[item.kind] ? 27 : 34) * s);
        ctx.scale(s, s);
        PK.Vehicles.draw(ctx, item, 0.4, 0, 0);
      } else {
        const s = Math.min(w, h) / 96;
        ctx.scale(s, s);
        const fn = DRAW[item.cat];
        if (fn) fn(ctx, item.colors);
      }
      ctx.restore();
    },
  };
})();
