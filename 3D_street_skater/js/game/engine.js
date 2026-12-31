/* =========================================================
   Game engine — main loop, level lifecycle, hazards, coins,
   checkpoints and particles. Drawing is done by PK.Stage (js/gfx).
   ========================================================= */
(function () {
  const U = PK.U;
  const Env = () => PK.Env;

  const G = (PK.Game = {
    state: 'menu', // menu | playing | paused | dead | won
    t: 0,
    particles: [],
    floats: [],
    shake: 0,
    menuCh: 1,
    colliders: [],

    init() {
      this.cv = document.getElementById('game');
      PK.Stage.init(this.cv);
      // Follow the real size of the canvas: window resize, rotation, split screen,
      // folding phones and browser toolbars sliding in and out all end up here.
      const ask = () => { this.sized = false; };
      ['resize', 'orientationchange'].forEach((ev) => window.addEventListener(ev, ask));
      if (window.visualViewport) window.visualViewport.addEventListener('resize', ask);
      if (window.ResizeObserver) new ResizeObserver(ask).observe(this.cv);
      this.last = performance.now();
      requestAnimationFrame((t) => this.frame(t));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) PK.Audio.ride(null); // no frames will follow to end it
        if (document.hidden && this.state === 'playing') PK.UI.pause();
      });
    },

    resize() { this.sized = true; this.pausedDrawn = false; PK.Stage.resize(true); },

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
      this.earned = 0; this.giftCoins = 0; this.x2 = 0; // money made, part of it from the golden gift, seconds of double coins left
      for (const g of this.L.gifts) g.gold = g.gold && !PK.Save.giftOpened(c, l); // opened before: an ordinary double-coins gift
      this.coins = 0; this.sinceCp = []; this.time = 0; this.deaths = 0;
      this.combo = 0; this.comboT = 0;
      this.particles = []; this.floats = [];
      this.stateT = 0;
      PK.Stage.load(this.L, ch);
      PK.Stage.menuL = null;
      this.docked = null; this.sank = false;
      this.buildColliders();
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
      for (const s of L.sinkers) s.y = s.y0;
      this.leaveDock(); this.sank = false;
      const veh = this.player.riding;
      this.player.reset(this.respawn.x, this.respawn.y);
      this.player.riding = false && veh;
      this.state = 'playing';
      PK.Stage.snap = true;
      PK.Input.clear();
      PK.UI.hideOverlays();
      this.floatText(this.player.x + 17, this.player.y - 20, 'هيا مرة أخرى!', '#ffffff');
    },

    // --------------------------------------------------------
    // Sea crossings: any jet ski the player owns waits at the dock
    // --------------------------------------------------------
    bestJetski() {
      const eq = PK.Items.get(PK.Save.data.equipped.vehicle);
      if (eq && eq.kind === 'jetski') return eq;
      return PK.Items.list.filter((i) => i.kind === 'jetski' && PK.Save.owns(i.id)).sort((a, b) => (b.sea ? 1 : 0) - (a.sea ? 1 : 0) || b.speed - a.speed)[0] || null;
    },
    dock() {
      const P = this.player, cx = P.x + P.w / 2, d = this.L.docks.find((q) => cx > q.x0 && cx < q.x1);
      if (!d) { if (this.docked) this.leaveDock(); return; }
      if (this.docked || !P.onGround || P.sliding || P.climbing) return;
      if (P.riding && this.vehicle.kind === 'plane') return; // flies over the sea
      this.docked = d;
      const ski = this.bestJetski();
      if (!ski) {
        PK.Audio.play('error');
        PK.UI.toast('🌊 اشترِ جت سكي من المتجر لركوب البحر، أو اقفز على العوّامات');
        return;
      }
      this.vehicle = ski; P.riding = true;
      P.events.push('mount');
      PK.UI.vehicleButton(this);
    },
    ownVehicles() { return PK.Items.list.filter((i) => i.slot === 'vehicle' && PK.Save.owns(i.id)); },
    /** Out on the water: from a jet ski to another one or to an airplane, from an airplane only to another. */
    canSwitch(it) {
      const P = this.player, cx = P.x + P.w / 2;
      const atSea = P.riding && this.vehicle && (this.vehicle.kind === 'jetski' || this.vehicle.kind === 'plane') && !(P.ground && P.ground.kind !== 'sea') && this.L.pools.some((p) => p.sea && cx > p.x0 - 20 && cx < p.x1 + 20);
      return !atSea || it.kind === 'plane' || (it.kind === 'jetski' && this.vehicle.kind === 'jetski'); // a jet ski cannot start in the air
    },
    /** Change to another vehicle the player owns, in the middle of a level. */
    switchVehicle(it) {
      const P = this.player;
      if (!it || !PK.Save.owns(it.id) || !this.canSwitch(it)) { PK.Audio.play('error'); return false; }
      PK.Save.equip('vehicle', it.id);
      this.vehicle = it;
      if (!P.riding && P.onGround && !P.sliding && !P.climbing) P.riding = true; // get straight on
      if (P.riding) P.events.push('mount'); else this.floatText(P.x + 17, P.y - 20, it.name, '#ffd54f');
      PK.UI.vehicleButton(this);
      return true;
    },
    nextVehicle() {
      const all = this.ownVehicles(), i = all.indexOf(this.vehicle);
      if (!all.length) { this.player.events.push('novehicle'); return; }
      for (let k = 1; k <= all.length; k++) { const it = all[(i + k) % all.length]; if (it !== this.vehicle && this.canSwitch(it)) { this.switchVehicle(it); return; } }
      PK.UI.toast(all.length > 1 ? 'لا يمكنك تغيير هذه المركبة فوق البحر 🌊' : 'لديك مركبة واحدة فقط — زر المتجر لشراء المزيد');
    },
    leaveDock() {
      if (!this.docked) return;
      this.docked = null;
      const own = PK.Items.get(PK.Save.data.equipped.vehicle);
      if (own !== this.vehicle) { if (this.player.riding) { this.player.riding = false; this.player.events.push('dismount'); } this.vehicle = own; }
      PK.UI.vehicleButton(this);
    },
    splash(x, y, n) {
      for (let i = 0; i < n; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 30, y, z: this.player.z + (Math.random() - 0.5) * 34, vx: (Math.random() - 0.5) * 240, vy: -120 - Math.random() * 330, vz: (Math.random() - 0.5) * 240, life: 0.6, max: 0.6, size: 3 + Math.random() * 4, color: i % 3 ? '#ffffff' : '#bfeaf5', g: 900, fade: true });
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
      const base = 40 + this.lv * 10 + (this.c - 1) * 20;
      const starBonus = stars === 3 ? 100 : stars === 2 ? 40 : 0;
      const noDeath = this.deaths === 0 ? 50 : 0;
      const bonus = base + starBonus + noDeath;
      const total = this.earned + this.giftCoins + bonus; // collected coins were already banked
      const label = stars === 3 ? 'أداء أسطوري!' : stars === 2 ? 'أداء رائع!' : 'أحسنت!';
      const unlock = PK.Save.complete(this.c, this.lv, stars, this.time, bonus);
      return { stars, ratio, coins: this.coins, totalCoins: L.totalCoins, time: this.time, par: L.par, base, starBonus, noDeath, gift: this.giftCoins, total, label, deaths: this.deaths, ...unlock, c: this.c, l: this.lv };
    },

    // --------------------------------------------------------
    // Main loop
    // --------------------------------------------------------
    frame(ts) {
      if (!this.sized) this.resize(); // right before drawing, so resizing never shows an empty frame
      let dt = (ts - this.last) / 1000;
      this.last = ts;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.05) dt = 0.05;
      this.t += dt;

      if (this.state === 'playing') {
        PK.Input.axes(PK.Stage.view);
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
      const P = this.player, on = this.state === 'playing' && P && P.riding && this.vehicle;
      PK.Audio.ride(on ? this.vehicle.kind : null, on ? Math.hypot(P.vx, P.vz) / PK.Physics.RUN : 0, on && P.onGround, on && P.boostT > 0);
      this.updateFX(dt);
      if (this.state !== 'paused' || !this.pausedDrawn) PK.Stage.frame(this.state === 'paused' ? 0 : dt, this);
      this.pausedDrawn = this.state === 'paused';
      if (PK.Preview) PK.Preview.tick(dt);
      requestAnimationFrame((t) => this.frame(t));
    },

    buildColliders() {
      const L = this.L, P = this.player;
      const x0 = P.x - 700, x1 = P.x + 700;
      const out = this.colliders;
      out.length = 0;
      const afloat = P.riding && this.vehicle && this.vehicle.kind === 'jetski'; // only a jet ski rides on water
      for (const s of L.solids) if (s.x < x1 && s.x + s.w > x0 && (s.kind !== 'sea' || afloat)) out.push(s);
      for (const s of L.sinkers) out.push(s);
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
        if (m.az) { const z = m.zc0 + m.az * k; m.dz = z - m.z0; m.z0 = z; m.z1 = m.zc1 + m.az * k; }
      }
      for (const s of L.sinkers) {
        const on = this.player && this.player.ground === s, y = on ? Math.min(s.y0 + 220, s.y + s.sink * dt) : Math.max(s.y0, s.y - 60 * dt);
        s.dy = y - s.y; s.y = y;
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
      this.dock();
      this.handleEvents();
      this.launchers();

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
          const dx = cx - c.x, dy = cy - c.y, dz = P.z - c.z, d = Math.hypot(dx, dy, dz);
          if (d < mag * 1.3 && d > 1) { const st = Math.min(d, 700 * dt); c.x += (dx / d) * st; c.y += (dy / d) * st; c.z += (dz / d) * st; }
        }
        if (Math.abs(c.x - cx) < P.w / 2 + 13 && Math.abs(c.y - cy) < P.h / 2 + 13 && Math.abs(c.z - P.z) < 42) this.collect(c);
      }

      // ---- gifts ----
      if (this.x2 > 0) this.x2 = Math.max(0, this.x2 - dt);
      for (const g of L.gifts) if (!g.taken && Math.abs(g.x - cx) < P.w / 2 + 30 && Math.abs(g.y - cy) < P.h / 2 + 34 && Math.abs(g.z - P.z) < 62) this.openGift(g);

      // ---- hazards ----
      const hb = P.hurtbox();
      for (const s of L.spikes) if (U.overlap(hb, s)) return this.die('spike');
      for (const z of L.zones) if (U.overlap(hb, z) && Env().zoneState(z, this.time).on) return this.die('zone');
      const flat = { x: hb.x, y: hb.z0, w: hb.w, h: hb.z1 - hb.z0 }; // body seen from above
      for (const s of L.spinners) {
        if (Math.abs(s.cx - cx) > s.len + 60) continue;
        if (hb.y > s.cy + s.thick / 2 || hb.y + hb.h < s.cy - s.thick / 2) continue;
        const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
        for (let d = -s.len; d <= s.len; d += 8) if (U.circleRect(s.cx + ca * d, sa * d, s.thick / 2, flat)) return this.die('spinner');
      }
      for (const p of L.pendulums) {
        // the ball swings across the street (z)
        const a = Env().pendulumPos(p, this.time).a, by = p.py + Math.cos(a) * p.len, bz = Math.sin(a) * p.len;
        const dx = p.px - U.clamp(p.px, hb.x, hb.x + hb.w), dy = by - U.clamp(by, hb.y, hb.y + hb.h), dz = bz - U.clamp(bz, hb.z0, hb.z1);
        if (dx * dx + dy * dy + dz * dz < p.r * p.r) return this.die('pendulum');
      }
      for (const r of L.rollers) {
        if (cx < r.x0 - 100 || cx > r.x1 + 100) continue;
        const q = PK.rollerPos(r, this.time); if (q.k < 0.8) continue;
        const dx = q.x - U.clamp(q.x, hb.x, hb.x + hb.w), by = r.y - r.r - q.h, dy = by - U.clamp(by, hb.y, hb.y + hb.h), dz = r.z - U.clamp(r.z, hb.z0, hb.z1);
        if (dx * dx + dy * dy + dz * dz < r.r * r.r * 0.9) return this.die('roller');
      }
      for (const c of L.icicles) {
        if (Math.abs(c.x - cx) > 90) continue;
        const q = PK.icicleState(c, this.time);
        if (q.danger && q.h < hb.y + hb.h && c.y - q.h > hb.y && c.y - q.h - 110 < hb.y + hb.h && Math.abs(c.x - cx) < c.r * 0.7 + hb.w / 2 && Math.abs(c.z - P.z) < c.r * 0.7 + 11) return this.die('icicle');
      }
      for (const p of L.pools) if (cx > p.x0 && cx < p.x1 && P.y + P.h > p.y + (p.look === 'pond' ? 62 : 45) && !(P.riding && P.ground && P.ground.kind === 'sea')) {
        this.sank = !!p.sea; PK.Audio.play('splash'); this.splash(cx, p.y, 26);
        return this.die('fall');
      }
      if (P.y > L.deathY || P.y > L.killY(cx)) return this.die('fall');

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
        if (P.riding && P.onGround && cx > pd.x && cx < pd.x + pd.w && Math.abs(P.z - pd.z) < 58 && Math.abs(P.y + P.h - pd.y - pd.h) < 14) {
          if (P.boostT <= 0.2) {
            PK.Audio.play('boost');
            this.floatText(cx, P.y - 20, 'تسارع!', '#00e5ff');
          }
          P.boostT = 1.3;
        }
      }

      // ---- finish ----
      if (L.finish && cx > L.finish.x) this.win();

      // ---- spray behind the jet ski ----
      if (P.riding && P.ground && P.ground.kind === 'sea' && Math.abs(P.vx) > 120) {
        for (const s of [-1, 1]) if (Math.random() < 0.8) this.particles.push({ x: P.x + P.w / 2 - P.facing * 38, y: P.y + P.h - 4, z: P.z + s * 14, vx: -P.facing * 90, vy: -90 - Math.random() * 130, vz: s * (60 + Math.random() * 110), life: 0.5, max: 0.5, size: 3 + Math.random() * 3, color: '#eefaff', g: 620, fade: true });
        PK.UI.hud(this); return;
      }

      // ---- trail particles ----
      if (P.onGround && Math.abs(P.vx) > 380 && Math.random() < 0.5) this.dust(P.x + P.w / 2 - P.facing * 12, P.y + P.h, 1);
      if (P.boostT > 0 && Math.random() < 0.7) this.particles.push({ x: P.x + P.w / 2 - P.facing * 20, y: P.y + P.h - 8, z: P.z + (Math.random() - 0.5) * 16, vx: -P.facing * 120, vy: -20, vz: 0, life: 0.4, max: 0.4, size: 4, color: '#00e5ff', g: 0 });

      PK.UI.hud(this);
    },

    /** Roof fans, mushrooms and water ramps throw the player into the air. */
    launchers() {
      const P = this.player, L = this.L, cx = P.x + P.w / 2, feet = P.y + P.h;
      if (!P.onGround) return;
      const over = (b) => cx > b.x && cx < b.x + b.w && P.z + 10 > b.z0 && P.z - 10 < b.z1 && Math.abs(feet - b.y) < 14;
      const b = L.bouncers.find(over), r = !b && P.riding && P.vx > 100 && L.ramps.find(over);
      if (!b && !r) return;
      if (P.sliding) P.endSlide();
      P.vy = -(b || r).power; P.onGround = false; P.ground = null; P.coyote = 0; P.buffer = 0; P.jumps = 1; P.jumpCut = true;
      if (r) { P.vx = Math.max(P.vx, 480); PK.Audio.play('boost'); this.splash(cx, feet, 14); }
      else { b.hit = this.time; PK.Audio.play('bounce'); this.dust(cx, feet, 6); }
    },

    handleEvents() {
      const P = this.player;
      for (const e of P.events) {
        switch (e) {
          case 'jump': PK.Audio.play('jump'); if (P.riding && this.vehicle.kind === 'skate') PK.Audio.play('pop'); PK.Save.data.stats.jumps++; this.dust(P.x + P.w / 2, P.y + P.h, 4); break;
          case 'djump':
            PK.Audio.play('djump'); PK.Save.data.stats.jumps++;
            this.burst(P.x + P.w / 2, P.y + P.h, 8, ['#ffffff', '#b3e5fc'], 160);
            break;
          case 'land': PK.Audio.play(P.riding ? 'vland' : 'land'); this.dust(P.x + P.w / 2, P.y + P.h, 7); break;
          case 'slide': PK.Audio.play('slide'); this.dust(P.x + P.w / 2, P.y + P.h, 6); break;
          case 'climb': PK.Audio.play('climb'); break;
          case 'mantle': PK.Audio.play('jump'); break;
          case 'mount': PK.Audio.play(PK.Items.motor[this.vehicle.kind] ? 'engine' : this.vehicle.kind === 'skate' ? 'board' : 'bell'); this.floatText(P.x + 17, P.y - 20, this.vehicle.name, '#ffd54f'); if (this.vehicle.kind === 'plane') PK.UI.toast('✈️ اضغط مطولاً على القفز لترتفع – اتركه لتهبط'); break;
          case 'dismount': PK.Audio.play(this.vehicle && PK.Items.motor[this.vehicle.kind] ? 'engineOff' : 'mount'); break;
          case 'inair':
            PK.Audio.play('error');
            this.floatText(P.x + 17, P.y - 20, 'اهبط على الأرض أولاً', '#ffffff');
            break;
          case 'atsea':
            PK.Audio.play('error');
            this.floatText(P.x + 17, P.y - 20, 'انزل عند الرصيف', '#ffffff');
            break;
          case 'novehicle':
            PK.Audio.play('error');
            this.floatText(P.x + 17, P.y - 20, 'اشترِ مركبة من المتجر أولاً', '#ffffff');
            break;
        }
      }
      P.events.length = 0;
    },

    openGift(g) {
      g.taken = true;
      if (g.gold) {
        const n = PK.Save.openGift(this.c, this.lv);
        this.giftCoins += n;
        PK.UI.refreshCoins();
        this.floatText(g.x, g.y - 60, '🎁 رصيدك تضاعف! +' + n, '#ffd54f');
        this.confetti(g.x, g.y - 120);
      } else {
        this.x2 = 15;
        this.floatText(g.x, g.y - 60, '🎁 عملات ×2 لمدة 15 ثانية', '#80d8ff');
      }
      PK.Audio.play('gift');
      this.burst(g.x, g.y, 20, g.gold ? ['#ffca28', '#fff3c4', '#e53935'] : ['#40c4ff', '#ffffff', '#ffca28'], 320);
    },

    collect(c) {
      c.taken = true;
      const pay = c.value * (this.x2 > 0 ? 2 : 1);
      this.earned += pay;
      if (!c.free) this.coins += c.value; // progress of the level, without the doubling
      // coins are banked straight away, so they are kept even if the player falls
      PK.Save.data.coins += pay;
      PK.Save.data.stats.coins += pay;
      this.dirty = true;
      PK.UI.refreshCoins();
      this.combo++;
      this.comboT = 0.6;
      PK.Audio.play(c.big ? 'bigcoin' : 'coin', this.combo);
      this.floatText(c.x, c.y - 14, '+' + pay, this.x2 > 0 ? '#80d8ff' : c.big ? '#ffb300' : '#ffe082');
      for (let i = 0; i < (c.big ? 10 : 5); i++) {
        const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 140;
        this.particles.push({ x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: (Math.random() - 0.5) * s, life: 0.45, max: 0.45, size: 3, color: '#ffe082', g: 200, star: true });
      }
    },

    // --------------------------------------------------------
    // FX
    // --------------------------------------------------------
    dust(x, y, n) {
      const col = { city: '#dfe5ea', beach: '#f5dca0', desert: '#f0cf98', forest: '#b8a27d', snow: '#ffffff', school: '#e6dcc6' }[this.ch.key];
      for (let i = 0; i < n; i++)
        this.particles.push({ x: x + (Math.random() - 0.5) * 16, y: y - 2, z: this.player.z + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 140, vy: -Math.random() * 90, vz: (Math.random() - 0.5) * 120, life: 0.45, max: 0.45, size: 3 + Math.random() * 4, color: col, g: 120, fade: true });
    },
    burst(x, y, n, cols, sp) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = sp * (0.4 + Math.random() * 0.6);
        this.particles.push({ x, y, z: this.player.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: (Math.random() - 0.5) * s * 1.4, life: 0.7, max: 0.7, size: 3 + Math.random() * 3, color: cols[i % cols.length], g: 500 });
      }
    },
    confetti(x, y) {
      const cols = ['#e53935', '#ffca28', '#43a047', '#1e88e5', '#ffffff', '#ab47bc'];
      for (let i = 0; i < 30; i++)
        this.particles.push({ x: x + (Math.random() - 0.5) * 160, y, z: (Math.random() - 0.5) * 300, vz: (Math.random() - 0.5) * 200, vx: (Math.random() - 0.5) * 420, vy: -200 - Math.random() * 450, life: 2.2, max: 2.2, size: 5, color: cols[i % cols.length], g: 520, conf: true, rot: Math.random() * 6 });
    },
    floatText(x, y, text, color) {
      this.floats.push({ x, y, z: this.player.z, text, color, life: 1.0 });
    },
    updateFX(dt) {
      for (const p of this.particles) {
        p.life -= dt;
        p.vy += (p.g || 0) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z = (p.z || 0) + (p.vz || 0) * dt;
        if (p.conf) { p.vx *= 0.985; p.rot += dt * 8; }
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const f of this.floats) { f.life -= dt; f.y -= 50 * dt; }
      this.floats = this.floats.filter((f) => f.life > 0);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 40);
    },
  });
})();
