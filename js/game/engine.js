/* =========================================================
   Game engine — main loop, level lifecycle, hazards, coins,
   checkpoints, camera, particles and world rendering.
   ========================================================= */
(function () {
  const U = PK.U;
  const Env = () => PK.Env;
  const CHAR_SCALE = 0.9;

  const G = (PK.Game = {
    state: 'menu', // menu | playing | paused | dead | won
    t: 0,
    cam: { x: 0, y: 0 },
    particles: [],
    floats: [],
    shake: 0,
    menuCh: 1,
    colliders: [],

    init() {
      this.cv = document.getElementById('game');
      this.ctx = this.cv.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this.last = performance.now();
      requestAnimationFrame((t) => this.frame(t));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === 'playing') PK.UI.pause();
      });
    },

    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth, h = window.innerHeight;
      this.cv.width = Math.round(w * dpr);
      this.cv.height = Math.round(h * dpr);
      this.dpr = dpr;
      // Fit the world to the screen: phones (portrait or landscape), tablets and PCs
      const portrait = h > w * 1.1;
      this.portrait = portrait;
      if (portrait) this.scale = Math.min(w / 480, h / 720);
      else this.scale = Math.min(h / 640, w / 920);
      this.scale = Math.max(0.35, Math.min(this.scale, 2.2));
      this.viewW = w / this.scale;
      this.viewH = h / this.scale;
    },

    // --------------------------------------------------------
    // Level lifecycle
    // --------------------------------------------------------
    startLevel(c, l) {
      const ch = PK.Chapters[c - 1];
      const def = PK.Levels.get(c, l);
      this.L = PK.LevelBuilder.build(def, ch);
      this.ch = ch; this.c = c; this.lv = l;
      this.vehicle = PK.Items.get(PK.Save.data.equipped.vehicle);
      this.outfit = PK.Items.outfit(PK.Save.data.equipped);
      this.player = new PK.Player(this.L.spawn.x, this.L.spawn.y);
      this.respawn = { x: this.L.spawn.x, y: this.L.spawn.y };
      this.cpReached = false;
      this.coins = 0; this.sinceCp = []; this.time = 0; this.deaths = 0;
      this.combo = 0; this.comboT = 0;
      this.particles = []; this.floats = [];
      this.stateT = 0;
      this.snapCamera();
      this.state = 'playing';
      PK.Input.clear();
      PK.Save.data.last = { ch: c, lv: l };
      PK.Save.save();
      PK.UI.enterGame(this);
      PK.Audio.playMusic(ch.key);
    },

    restart() {
      this.startLevel(this.c, this.lv);
    },

    respawnAtCheckpoint() {
      const L = this.L;

      for (const f of L.fallers) { f.state = 'idle'; f.y = f.y0; f.vy = 0; }
      const veh = this.player.riding;
      this.player.reset(this.respawn.x, this.respawn.y);
      this.player.riding = false && veh;
      this.state = 'playing';
      this.snapCamera();
      PK.Input.clear();
      PK.UI.hideOverlays();
      this.floatText(this.player.x + 17, this.player.y - 20, 'هيا مرة أخرى!', '#ffffff');
    },

    die(reason) {
      if (this.state !== 'playing') return;
      const P = this.player;
      if (P.sliding) P.endSlide();
      this.state = 'dead';
      this.stateT = 0;
      P.dead = true;
      P.climbing = false;
      P.riding = false;
      P.vy = reason === 'fall' ? 0 : -620;
      P.vx = reason === 'fall' ? 0 : -P.facing * 120;
      this.deaths++;
      PK.Save.data.stats.deaths++;
      PK.Audio.play('fail');
      PK.Save.save();
      if (PK.Save.data.settings.shake) this.shake = 14;
      this.burst(P.x + P.w / 2, P.y + P.h / 2, 18, ['#ff5252', '#ffffff', '#ffca28'], 360);
    },

    win() {
      if (this.state !== 'playing') return;
      this.state = 'won';
      this.stateT = 0;
      const P = this.player;
      P.won = true;
      if (P.sliding && P.canStand(this)) P.endSlide();
      PK.Audio.play('complete');
      for (let i = 0; i < 4; i++) this.confetti(this.L.finish.x, this.L.finish.y - 220);
    },

    results() {
      const L = this.L;
      const ratio = L.totalCoins ? this.coins / L.totalCoins : 1;
      let stars = 1;
      if (ratio >= 0.5) stars++;
      if (ratio >= 0.8 && this.time <= L.par) stars++;
      const base = 15 + this.lv * 5 + (this.c - 1) * 10;
      const starBonus = stars === 3 ? 40 : stars === 2 ? 15 : 0;
      const noDeath = this.deaths === 0 ? 20 : 0;
      const bonus = base + starBonus + noDeath;
      const total = this.coins + bonus; // collected coins were already banked
      const label = stars === 3 ? 'أداء أسطوري!' : stars === 2 ? 'أداء رائع!' : 'أحسنت!';
      const unlock = PK.Save.complete(this.c, this.lv, stars, this.time, bonus);
      return { stars, ratio, coins: this.coins, totalCoins: L.totalCoins, time: this.time, par: L.par, base, starBonus, noDeath, total, label, deaths: this.deaths, ...unlock, c: this.c, l: this.lv };
    },

    // --------------------------------------------------------
    // Main loop
    // --------------------------------------------------------
    frame(ts) {
      let dt = (ts - this.last) / 1000;
      this.last = ts;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.05) dt = 0.05;
      this.t += dt;

      if (this.state === 'playing') {
        const steps = dt > 1 / 90 ? 2 : 1;
        for (let i = 0; i < steps; i++) {
          this.update(dt / steps);
          if (i === 0) PK.Input.endFrame();
          if (this.state !== 'playing') break;
        }
        PK.Save.data.stats.time += dt;
        this.saveT = (this.saveT || 0) + dt;
        if (this.dirty && this.saveT > 2) { PK.Save.save(); this.dirty = false; this.saveT = 0; }
      } else if (this.state === 'dead' || this.state === 'won') {
        this.stateT += dt;
        this.updateMovers(dt);
        if (this.state === 'won') {
          this.buildColliders();
          this.player.update(dt, PK.Input, this);
          this.updateCamera(dt);
        } else this.player.update(dt, PK.Input, this);
        PK.Input.endFrame();
        if (this.state === 'dead' && this.stateT > 1.0 && !this.overlayShown) {
          this.overlayShown = true;
          PK.UI.showFail(this);
        }
        if (this.state === 'won' && this.stateT > 1.3 && !this.overlayShown) {
          this.overlayShown = true;
          PK.UI.showComplete(this.results());
        }
      } else {
        PK.Input.endFrame();
      }
      if (this.state === 'playing') this.overlayShown = false;
      this.updateFX(dt);
      this.render();
      if (PK.Preview) PK.Preview.tick(dt);
      requestAnimationFrame((t) => this.frame(t));
    },

    buildColliders() {
      const L = this.L, P = this.player;
      const x0 = P.x - 700, x1 = P.x + 700;
      const out = this.colliders;
      out.length = 0;
      for (const s of L.solids) if (s.x < x1 && s.x + s.w > x0) out.push(s);
      for (const m of L.movers) out.push(m);
      for (const f of L.fallers) if (f.state !== 'gone' && f.x < x1 && f.x + f.w > x0) out.push(f);
    },

    updateMovers(dt) {
      const L = this.L;
      if (!L) return;
      L.time = this.time;
      for (const m of L.movers) {
        const k = 0.5 - 0.5 * Math.cos((L.time / m.period + m.phase) * Math.PI * 2);
        const nx = m.x0 + m.ax * k, ny = m.y0 + m.ay * k;
        m.dx = nx - m.x; m.dy = ny - m.y;
        m.x = nx; m.y = ny;
      }
      for (const f of L.fallers) {
        f.dx = 0; f.dy = 0;
        if (f.state === 'shake') {
          f.t -= dt;
          if (f.t <= 0) { f.state = 'fall'; f.vy = 0; }
        } else if (f.state === 'fall') {
          f.vy += 1900 * dt;
          f.dy = f.vy * dt;
          f.y += f.dy;
          if (f.y > L.deathY + 300) { f.state = 'gone'; f.t = 2.6; }
        } else if (f.state === 'gone') {
          f.t -= dt;
          if (f.t <= 0) { f.state = 'idle'; f.y = f.y0; f.vy = 0; }
        }
      }
      for (const s of L.spinners) s.ang += s.speed * dt;
    },

    update(dt) {
      const L = this.L, P = this.player;
      this.time += dt;
      this.updateMovers(dt);
      this.buildColliders();
      P.update(dt, PK.Input, this);
      this.handleEvents();

      // falling platforms trigger when stood on
      if (P.ground && P.ground.kind === 'faller' && P.ground.state === 'idle') {
        P.ground.state = 'shake';
        P.ground.t = 0.55;
        PK.Audio.play('crack');
      }

      // ---- coins ----
      const cx = P.x + P.w / 2, cy = P.y + P.h / 2;
      const mag = P.riding && this.vehicle ? this.vehicle.magnet : 0;
      if (this.comboT > 0) this.comboT -= dt; else this.combo = 0;
      for (const c of L.coins) {
        if (c.taken || Math.abs(c.x - cx) > 260) continue;
        if (mag) {
          const dx = cx - c.x, dy = cy - c.y, d = Math.hypot(dx, dy);
          if (d < mag && d > 1) { const st = Math.min(d, 700 * dt); c.x += (dx / d) * st; c.y += (dy / d) * st; }
        }
        if (Math.abs(c.x - cx) < P.w / 2 + 13 && Math.abs(c.y - cy) < P.h / 2 + 13) this.collect(c);
      }

      // ---- hazards ----
      const hb = P.hurtbox();
      for (const s of L.spikes) if (U.overlap(hb, s)) return this.die('spike');
      for (const z of L.zones) if (U.overlap(hb, z) && Env().zoneState(z, this.time).on) return this.die('zone');
      for (const s of L.spinners) {
        if (Math.abs(s.cx - cx) > s.len + 60) continue;
        const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
        for (let d = -s.len; d <= s.len; d += 8) {
          if (U.circleRect(s.cx + ca * d, s.cy + sa * d, s.thick / 2, hb)) return this.die('spinner');
        }
      }
      for (const p of L.pendulums) {
        const b = Env().pendulumPos(p, this.time);
        if (U.circleRect(b.x, b.y, p.r + 2, hb)) return this.die('pendulum');
      }
      if (P.y > L.deathY) return this.die('fall');

      // ---- checkpoints ----
      for (const cp of L.checkpoints) {
        if (!cp.on && cx > cp.x) {
          cp.on = true;
          this.cpReached = true;
          this.respawn = { x: cp.x - P.w / 2, y: cp.y - 84 };
          this.sinceCp = [];
          PK.Audio.play('checkpoint');
          PK.Save.data.stats.checkpoints++;
          this.floatText(cp.x, cp.y - 130, 'نقطة حفظ ✓', '#43e97b');
          this.burst(cp.x, cp.y - 90, 14, ['#43e97b', '#ffffff'], 220);
        }
      }

      // ---- boost pads (vehicles only) ----
      for (const pd of L.pads) {
        if (P.riding && P.onGround && cx > pd.x && cx < pd.x + pd.w && Math.abs(P.y + P.h - pd.y - pd.h) < 14) {
          if (P.boostT <= 0.2) {
            PK.Audio.play('boost');
            this.floatText(cx, P.y - 20, 'تسارع!', '#00e5ff');
          }
          P.boostT = 1.3;
        }
      }

      // ---- finish ----
      if (L.finish && cx > L.finish.x) this.win();

      // ---- trail particles ----
      if (P.onGround && Math.abs(P.vx) > 380 && Math.random() < 0.5) this.dust(P.x + P.w / 2 - P.facing * 12, P.y + P.h, 1);
      if (P.boostT > 0 && Math.random() < 0.7) this.particles.push({ x: P.x + P.w / 2 - P.facing * 20, y: P.y + P.h - 8, vx: -P.facing * 120, vy: -20, life: 0.4, max: 0.4, size: 4, color: '#00e5ff', g: 0 });

      this.updateCamera(dt);
      PK.UI.hud(this);
    },

    handleEvents() {
      const P = this.player;
      for (const e of P.events) {
        switch (e) {
          case 'jump': PK.Audio.play('jump'); PK.Save.data.stats.jumps++; this.dust(P.x + P.w / 2, P.y + P.h, 4); break;
          case 'djump':
            PK.Audio.play('djump'); PK.Save.data.stats.jumps++;
            this.burst(P.x + P.w / 2, P.y + P.h, 8, ['#ffffff', '#b3e5fc'], 160);
            break;
          case 'land': PK.Audio.play('land'); this.dust(P.x + P.w / 2, P.y + P.h, 7); break;
          case 'slide': PK.Audio.play('slide'); this.dust(P.x + P.w / 2, P.y + P.h, 6); break;
          case 'climb': PK.Audio.play('climb'); break;
          case 'mantle': PK.Audio.play('jump'); break;
          case 'mount': PK.Audio.play('mount'); this.floatText(P.x + 17, P.y - 20, this.vehicle.name, '#ffd54f'); break;
          case 'dismount': PK.Audio.play('mount'); break;
          case 'novehicle':
            PK.Audio.play('error');
            this.floatText(P.x + 17, P.y - 20, 'اشترِ مركبة من المتجر أولاً', '#ffffff');
            break;
        }
      }
      P.events.length = 0;
    },

    collect(c) {
      c.taken = true;
      this.coins += c.value;
      // coins are banked straight away, so they are kept even if the player falls
      PK.Save.data.coins += c.value;
      PK.Save.data.stats.coins += c.value;
      this.dirty = true;
      PK.UI.refreshCoins();
      this.combo++;
      this.comboT = 0.6;
      PK.Audio.play(c.big ? 'bigcoin' : 'coin', this.combo);
      this.floatText(c.x, c.y - 14, '+' + c.value, c.big ? '#ffb300' : '#ffe082');
      for (let i = 0; i < (c.big ? 10 : 5); i++) {
        const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 140;
        this.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, max: 0.45, size: 3, color: '#ffe082', g: 200, star: true });
      }
    },

    // --------------------------------------------------------
    // Camera & FX
    // --------------------------------------------------------
    snapCamera() {
      const P = this.player;
      this.cam.x = P.x - this.viewW * 0.36;
      this.cam.y = P.y + P.h - this.viewH * (this.portrait ? 0.58 : 0.66);
      this.lookX = 0;
    },
    updateCamera(dt) {
      const P = this.player;
      const ahead = P.facing * 70 + U.clamp(P.vx * 0.2, -120, 140);
      this.lookX = U.lerp(this.lookX || 0, ahead, Math.min(1, dt * 2.5));
      const tx = P.x - this.viewW * 0.36 + this.lookX;
      const ty = P.y + P.h - this.viewH * (this.portrait ? 0.58 : 0.66);
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 7);
      this.cam.y += (ty - this.cam.y) * Math.min(1, dt * (P.vy > 600 ? 8 : 4));
      this.cam.x = Math.max(this.cam.x, -200);
      this.cam.y = Math.min(this.cam.y, this.L.deathY - this.viewH + 160);
    },
    dust(x, y, n) {
      const col = { city: '#dfe5ea', beach: '#f5dca0', desert: '#f0cf98', forest: '#b8a27d', snow: '#ffffff' }[this.ch.key];
      for (let i = 0; i < n; i++)
        this.particles.push({ x: x + (Math.random() - 0.5) * 16, y: y - 2, vx: (Math.random() - 0.5) * 140, vy: -Math.random() * 90, life: 0.45, max: 0.45, size: 3 + Math.random() * 4, color: col, g: 120, fade: true });
    },
    burst(x, y, n, cols, sp) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random() * 0.6);
        this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.7, max: 0.7, size: 3 + Math.random() * 3, color: cols[i % cols.length], g: 500 });
      }
    },
    confetti(x, y) {
      const cols = ['#e53935', '#ffca28', '#43a047', '#1e88e5', '#ffffff', '#ab47bc'];
      for (let i = 0; i < 30; i++)
        this.particles.push({ x: x + (Math.random() - 0.5) * 160, y, vx: (Math.random() - 0.5) * 420, vy: -200 - Math.random() * 450, life: 2.2, max: 2.2, size: 5, color: cols[i % cols.length], g: 520, conf: true, rot: Math.random() * 6 });
    },
    floatText(x, y, text, color) {
      this.floats.push({ x, y, text, color, life: 1.0 });
    },
    updateFX(dt) {
      for (const p of this.particles) {
        p.life -= dt;
        p.vy += (p.g || 0) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.conf) { p.vx *= 0.985; p.rot += dt * 8; }
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const f of this.floats) { f.life -= dt; f.y -= 50 * dt; }
      this.floats = this.floats.filter((f) => f.life > 0);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 40);
    },

    // --------------------------------------------------------
    // Rendering
    // --------------------------------------------------------
    render() {
      const ctx = this.ctx, k = this.scale * this.dpr;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.imageSmoothingEnabled = true;
      const vw = this.viewW, vh = this.viewH;

      if (this.state === 'menu' || !this.L) {
        const ch = PK.Chapters[this.menuCh - 1];
        Env().drawBackground(ctx, ch, this.t * 60, 520 - vh * 0.66, vw, vh, this.t, null);
        Env().drawOverlay(ctx, ch, vw, vh, this.t, null, this.t * 60);
        return;
      }
      const L = this.L, ch = this.ch;
      const night = L.tint === 'night';
      let sx = 0, sy = 0;
      if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
      const camX = this.cam.x + sx, camY = this.cam.y + sy;
      Env().drawBackground(ctx, ch, camX, camY, vw, vh, this.t, L.tint);

      ctx.setTransform(k, 0, 0, k, -camX * k, -camY * k);
      const view = { x0: camX - 60, x1: camX + vw + 60, y0: camY - 60, y1: camY + vh + 60 };
      const vis = (x, w) => x + w > view.x0 - 200 && x < view.x1 + 200;
      const t = this.t, time = this.time;

      for (const d of L.decos) if (vis(d.x - 80, 160)) Env().drawDeco(ctx, d, ch, t);
      for (const s of L.pendulums) if (vis(s.px - 160, 320)) Env().drawPendulum(ctx, s, ch, time);
      for (const s of L.solids) if (s.kind !== 'crate' && s.kind !== 'low' && vis(s.x, s.w)) Env().drawSolid(ctx, s, ch, view, t, night);
      for (const s of L.solids) if ((s.kind === 'crate' || s.kind === 'low') && vis(s.x, s.w)) Env().drawSolid(ctx, s, ch, view, t, night);
      for (const m of L.movers) if (vis(m.x, m.w)) Env().drawSmall(ctx, m, ch, t, false);
      for (const f of L.fallers) if (f.state !== 'gone' && vis(f.x, f.w)) Env().drawSmall(ctx, f, ch, t, true);
      for (const s of L.spikes) if (vis(s.x, s.w)) Env().drawSpikes(ctx, s, ch);
      for (const z of L.zones) if (vis(z.x, z.w)) Env().drawZone(ctx, z, ch, time, t);
      for (const s of L.spinners) if (vis(s.cx - s.len, s.len * 2)) Env().drawSpinner(ctx, s, ch);
      for (const p of L.pads) if (vis(p.x, p.w)) Env().drawPad(ctx, p, t);
      for (const s of L.signs) if (vis(s.x - 200, 400)) Env().drawSign(ctx, s, ch);
      for (const c of L.checkpoints) if (vis(c.x - 50, 100)) Env().drawCheckpoint(ctx, c, t);
      if (L.finish && vis(L.finish.x - 100, 200)) Env().drawFinish(ctx, L.finish, t);
      for (const c of L.coins) if (!c.taken && vis(c.x - 20, 40)) Env().drawCoin(ctx, c, t);

      this.drawPlayer(ctx);

      // particles
      for (const p of this.particles) {
        const a = U.clamp(p.life / p.max, 0, 1);
        ctx.globalAlpha = p.fade ? a * 0.7 : a;
        ctx.fillStyle = p.color;
        if (p.conf) {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore();
        } else if (p.star) PK.Character.star(ctx, p.x, p.y, p.size + 1);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.fade ? 1.5 - a * 0.5 : 1), 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      // floating texts
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px Cairo, Tahoma, sans-serif';
      ctx.direction = 'rtl';
      for (const f of this.floats) {
        ctx.globalAlpha = U.clamp(f.life * 1.5, 0, 1);
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.direction = 'ltr';

      ctx.setTransform(k, 0, 0, k, 0, 0);
      Env().drawOverlay(ctx, ch, vw, vh, t, L.tint, camX);
    },

    drawPlayer(ctx) {
      const P = this.player;
      const fx = P.x + P.w / 2, fy = P.y + P.h;
      // shadow on the surface below
      let gy = null;
      for (const s of this.colliders) {
        if (fx > s.x && fx < s.x + s.w && s.y >= fy - 2 && (gy === null || s.y < gy)) gy = s.y;
      }
      if (gy !== null && !P.dead) {
        const d = U.clamp(1 - (gy - fy) / 300, 0.2, 1);
        ctx.fillStyle = `rgba(0,0,0,${0.25 * d})`;
        ctx.beginPath(); ctx.ellipse(fx, gy, 22 * d, 6 * d, 0, 0, Math.PI * 2); ctx.fill();
      }
      const params = {
        phase: P.runPhase,
        speed: Math.abs(P.vx) / PK.Physics.RUN,
        flip: P.flipT >= 0 ? Math.min(1, P.flipT / 0.45) * Math.PI * 2 : 0,
        wheel: P.wheel,
      };
      const veh = P.riding && this.vehicle ? this.vehicle : null;
      PK.Character.draw(ctx, fx, fy, CHAR_SCALE, P.facing, P.anim, P.animT, params, this.outfit, veh);
    },
  });
})();
