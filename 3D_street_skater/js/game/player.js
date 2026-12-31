/* =========================================================
   Player — parkour physics & state machine.
   Axis-separated AABB collision against level solids, moving
   platforms and falling platforms. Supports coyote time, jump
   buffering, variable jump height, double jump (with flip),
   sliding under barriers, wall climbing, sprinting, ice and
   riding vehicles.
   ========================================================= */
(function () {
  const U = PK.U;
  const C = (PK.Physics = {
    G: 2300, FALL_G: 2650, MAX_FALL: 1350,
    RUN: 330, SPRINT: 1.42, LIFT: 380, GLIDE: 70, DIVE: 460,
    JUMP: 860, DJUMP: 770, CLIMB: 250,
    W: 34, H: 84, SLIDE_H: 42, D: 34, SIDE: 320,
  });

  // boxes overlap in x, y AND z
  const hit3 = (P, s) => U.overlap(P, s) && P.z + C.D / 2 > s.z0 && P.z - C.D / 2 < s.z1;

  class Player {
    constructor(x, y) {
      this.reset(x, y);
    }
    reset(x, y) {
      this.x = x; this.y = y; this.w = C.W; this.h = C.H;
      this.vx = 0; this.vy = 0; this.z = 0; this.vz = 0; this.yaw = 0;
      this.onGround = false; this.ground = null; this.wasGround = false;
      this.facing = 1; this.jumps = 0; this.coyote = 0; this.buffer = 0; this.jumpCut = false;
      this.sliding = false; this.slideT = 0;
      this.climbing = false; this.climbWall = null;
      this.flipT = -1; this.landT = 0; this.boostT = 0;
      this.anim = 'idle'; this.animT = 0; this.runPhase = 0; this.wheel = 0;
      this.dead = false; this.won = false; this.riding = false;
      this.events = [];
    }

    setAnim(a) {
      if (a !== this.anim) { this.anim = a; this.animT = 0; }
    }

    colliders(W) {
      return W.colliders;
    }

    canStand(W) {
      const r = { x: this.x + 1, y: this.y + this.h - C.H, w: this.w - 2, h: C.H, z: this.z };
      for (const s of W.colliders) if (hit3(r, s)) return false;
      return true;
    }
    startSlide() {
      this.sliding = true;
      this.slideT = 0.55;
      this.y += C.H - C.SLIDE_H;
      this.h = C.SLIDE_H;
      this.vx = this.facing * Math.max(Math.abs(this.vx) + 140, 500);
      this.events.push('slide');
    }
    endSlide() {
      this.sliding = false;
      this.y -= C.H - C.SLIDE_H;
      this.h = C.H;
    }

    update(dt, I, W) {
      this.animT += dt;
      if (this.dead) {
        this.vy = Math.min(this.vy + C.G * dt, C.MAX_FALL);
        this.y += this.vy * dt;
        this.x += this.vx * dt;
        this.setAnim('lose');
        return;
      }
      const veh = this.riding ? W.vehicle : null;
      const fly = !!veh && veh.kind === 'plane' && !this.won;
      // ---- steering: move sideways across the street ----
      const az = this.won ? 0 : (I.isDown('sideR') ? 1 : 0) - (I.isDown('sideL') ? 1 : 0);
      const grip = veh && veh.kind === 'jetski' && !veh.sea; // its blades hold on ice
      const wantZ = az * C.SIDE * (veh ? 1.25 : 1) * (this.sliding ? 0.45 : this.climbing ? 0.4 : 1);
      this.vz = U.approach(this.vz, wantZ, (this.onGround ? (this.ground && this.ground.ice && !grip ? 700 : 2600) : 1500) * dt);
      const pz = this.z;
      this.z = U.clamp(this.z + this.vz * dt, -PK.HW + C.D / 2, PK.HW - C.D / 2);
      this.resolveZ(W, pz);
      let ax = this.won ? 0 : (I.isDown('right') ? 1 : 0) - (I.isDown('left') ? 1 : 0);
      if (this.won) ax = 0;

      this.buffer = I.pressed('jump') && !this.won ? 0.14 : this.buffer - dt;
      this.coyote = this.onGround ? 0.1 : this.coyote - dt;
      if (this.boostT > 0) this.boostT -= dt;
      if (this.landT > 0) this.landT -= dt;

      // ---- vehicle mount / dismount (E) ----
      if (I.pressed('interact') && !this.won) {
        if (this.riding && this.ground && this.ground.kind === 'sea') this.events.push('atsea'); // no getting off in the water
        else if (fly && !this.onGround) this.events.push('inair');
        else if (W.vehicle && this.onGround && !this.sliding && !this.climbing) {
          this.riding = !this.riding;
          this.events.push(this.riding ? 'mount' : 'dismount');
        } else if (!W.vehicle) this.events.push('novehicle');
      }

      // ---- climbing ----
      if (this.climbing) {
        const wl = this.climbWall;
        const dir = this.climbDir;
        this.vx = 0;
        this.x = dir > 0 ? wl.x - this.w : wl.x + wl.w;
        const toward = dir > 0 ? I.isDown('right') : I.isDown('left');
        const away = dir > 0 ? I.isDown('left') : I.isDown('right');
        if (I.pressed('jump')) {
          // wall kick: boost upward if holding toward wall, otherwise jump off
          this.climbing = false;
          if (toward) { this.vy = -C.JUMP * 0.75; }
          else { this.vy = -C.JUMP * 0.8; this.vx = -dir * 320; this.facing = -dir; }
          this.jumps = 1;
          this.buffer = 0;
          this.events.push('jump');
        } else if (away) {
          this.climbing = false;
        } else {
          this.vy = toward || I.isDown('jump') ? -C.CLIMB : 70;
          this.y += this.vy * dt;
          if (this.animT % 0.22 < dt && this.vy < 0) this.events.push('climb');
          // reached the top: mantle over the edge
          if (this.y + this.h <= wl.y + 2) {
            this.climbing = false;
            this.y = wl.y - this.h - 0.5;
            this.vy = -160;
            this.vx = dir * 240;
            this.events.push('mantle');
          }
          // slid off the bottom
          if (this.y > wl.y + wl.h) this.climbing = false;
          this.resolveY(W, this.y - this.vy * dt);
          if (this.onGround && !toward) this.climbing = false;
        }
        if (this.climbing) {
          this.setAnim('climb');
          return;
        }
      }

      // ---- horizontal movement ----
      const sprint = I.isDown('sprint');
      let maxS = C.RUN * (sprint ? C.SPRINT : 1);
      if (veh) maxS = C.RUN * veh.speed * (sprint ? 1.12 : 1);
      if (this.boostT > 0) maxS *= 1.35;
      const ice = this.onGround && this.ground && this.ground.ice && !grip;
      // hills: slower going up, faster coming down
      const slope = this.onGround ? W.L.slope(this.x + this.w / 2, this.z) * (ax || this.facing) : 0;
      maxS *= 1 - U.clamp(slope, -0.7, 0.7) * 0.4;

      if (this.sliding) {
        this.slideT -= dt;
        this.vx = U.approach(this.vx, 0, (ice ? 200 : slope < -0.15 ? 60 : 520) * dt); // slide down a slope and keep the speed
        const blocked = !this.canStand(W);
        if (blocked && Math.abs(this.vx) < 240) this.vx = this.facing * 240;
        const want = this.slideT <= 0 && (!I.isDown('slide') || Math.abs(this.vx) < 130 || !this.onGround);
        if (want && !blocked) this.endSlide();
      } else {
        let accel = this.onGround ? (veh ? 1500 : 2600) : 1700;
        if (ice) accel *= 0.35;
        if (ax) {
          const target = ax * maxS;
          const a = Math.sign(target - this.vx) === ax ? accel : 900;
          this.vx = U.approach(this.vx, target, a * dt);
          this.facing = ax;
        } else if (this.onGround) {
          const fr = ice ? 320 : veh ? 650 : 2800;
          this.vx = U.approach(this.vx, 0, fr * dt);
        } else {
          this.vx = U.approach(this.vx, 0, 260 * dt);
        }
        if (this.boostT > 0 && veh && Math.abs(this.vx) < maxS * 0.9) this.vx = this.facing * maxS * 0.9;
      }

      // ---- slide input ----
      if (I.pressed('slide') && !this.won && !fly) {
        if (this.onGround && !this.sliding && !veh) this.startSlide();
        else if (!this.onGround && !this.sliding) this.vy = Math.max(this.vy, 700); // fast drop
      }

      // ---- jumping ----
      if (fly) { this.buffer = 0; this.jumps = 0; this.flipT = -1; }
      if (this.buffer > 0) {
        const grounded = this.onGround || this.coyote > 0;
        if (grounded && (!this.sliding || this.canStand(W))) {
          if (this.sliding) this.endSlide();
          this.vy = -C.JUMP * (veh ? veh.jump : 1);
          this.onGround = false; this.coyote = 0; this.buffer = 0;
          this.jumps = 1; this.jumpCut = false;
          this.events.push('jump');
        } else if (!grounded && this.jumps < 2 && !this.sliding) {
          this.vy = -C.DJUMP * (veh ? veh.jump : 1);
          this.jumps = 2; this.buffer = 0; this.jumpCut = true;
          this.flipT = 0;
          this.events.push('djump');
        }
      }
      // variable jump height
      if (!I.isDown('jump') && this.vy < -380 && this.jumps === 1 && !this.jumpCut) {
        this.vy *= 0.55;
        this.jumpCut = true;
      }

      // ---- gravity ----
      if (fly) {
        // airplane: hold jump to climb, let go to glide down, slide to dive; it stays below the ceiling
        let want = I.isDown('jump') ? -C.LIFT : I.isDown('slide') ? C.DIVE : C.GLIDE;
        const over = W.L.ceiling(this.x + this.w / 2) - this.y; // > 0: too high
        if (over > -60) want = Math.max(want, over > 0 ? Math.min(C.DIVE, over * 3) : -C.LIFT * (-over / 60));
        this.vy = U.approach(this.vy, want, 1900 * dt);
      } else this.vy += (this.vy > 0 ? C.FALL_G : C.G) * dt;
      if (this.vy > C.MAX_FALL) this.vy = C.MAX_FALL;

      // ---- ride moving platforms ----
      if (this.onGround && this.ground && (this.ground.dx || this.ground.dy)) {
        this.x += this.ground.dx;
        this.y += this.ground.dy;
      }
      if (this.onGround && this.ground && this.ground.dz) {
        this.z = U.clamp(this.z + this.ground.dz, -PK.HW + C.D / 2, PK.HW - C.D / 2);
      }

      // ---- integrate & collide ----
      const px = this.x;
      this.x += this.vx * dt;
      this.hitWall = null;
      this.resolveX(W, px);
      const py = this.y;
      const preVy = this.vy;
      this.y += this.vy * dt;
      this.wasGround = this.onGround;
      this.resolveY(W, py);
      this.followHill(W);

      // an airplane is lifted over whatever it flies into
      if (fly && this.hitWall && (this.hitWall.dir > 0 ? ax > 0 : ax < 0)) this.vy = Math.min(this.vy, -C.LIFT);
      // start climbing when pressing into a climbable wall
      if (!fly && this.hitWall && this.hitWall.s.climb && !this.sliding && !this.won) {
        const dir = this.hitWall.dir;
        const toward = dir > 0 ? I.isDown('right') : I.isDown('left');
        if (toward && this.y + this.h > this.hitWall.s.y + 10) {
          if (this.riding) { this.riding = false; this.events.push('dismount'); }
          this.climbing = true;
          this.climbWall = this.hitWall.s;
          this.climbDir = dir;
          this.jumps = 1;
          this.vy = 0;
          this.setAnim('climb');
          return;
        }
      }

      if (this.onGround && !this.wasGround) {
        if (preVy > 380) { this.landT = 0.14; this.events.push('land'); }
        this.jumps = 0;
        this.flipT = -1;
      }

      if (this.flipT >= 0) this.flipT += dt;
      this.runPhase += dt * (Math.hypot(this.vx, this.vz) / C.RUN) * 11;
      this.wheel += (this.vx * dt) / 6;

      // ---- animation state ----
      if (this.won) this.setAnim(this.onGround ? 'win' : 'jump');
      else if (this.sliding) this.setAnim('slide');
      else if (!this.onGround) {
        if (this.jumps === 2 && this.flipT >= 0 && this.flipT < 0.5) this.setAnim('djump');
        else this.setAnim(this.vy < 0 ? 'jump' : 'fall');
      } else if (this.landT > 0 && !veh) this.setAnim('land');
      else if (Math.hypot(this.vx, this.vz) > 25) this.setAnim('run');
      else this.setAnim('idle');
    }

    resolveZ(W, prevZ) {
      const d = C.D / 2;
      for (const s of W.colliders) {
        if (!hit3(this, s)) continue;
        if (prevZ + d <= s.z0 + 1) { this.z = s.z0 - d; this.vz = Math.min(this.vz, 0); }
        else if (prevZ - d >= s.z1 - 1) { this.z = s.z1 + d; this.vz = Math.max(this.vz, 0); }
      }
    }

    resolveX(W, prevX) {
      for (const s of W.colliders) {
        if (!hit3(this, s)) continue;
        const sPrevX = s.x - (s.dx || 0), step = this.y + this.h - s.y;
        // a jet ski slides up from the water onto docks and rafts
        if (this.riding && step > 0 && step < 46 && (s.kind === 'ground' || s.kind === 'raft') && W.L.pools.some((p) => p.sea && this.x + this.w > p.x0 - 60 && this.x < p.x1 + 60)) { this.y = s.y - this.h; continue; }
        if (prevX + this.w <= sPrevX + 1) {
          this.x = s.x - this.w;
          if (this.vx > 0) this.vx = 0;
          this.hitWall = { s, dir: 1 };
        } else if (prevX >= sPrevX + s.w - 1) {
          this.x = s.x + s.w;
          if (this.vx < 0) this.vx = 0;
          this.hitWall = { s, dir: -1 };
        }
      }
    }

    resolveY(W, prevY) {
      this.onGround = false;
      this.ground = null;
      for (const s of W.colliders) {
        if (!hit3(this, s)) continue;
        const sPrevY = s.y - (s.dy || 0);
        if (prevY + this.h <= sPrevY + 2) {
          this.y = s.y - this.h;
          if (this.vy > 0) this.vy = 0;
          this.onGround = true;
          this.ground = s;
        } else if (prevY >= sPrevY + s.h - 2) {
          this.y = s.y + s.h;
          if (this.vy < 0) this.vy = 0;
        } else {
          // embedded (e.g. pushed by a moving platform): push out sideways
          const left = this.x + this.w - s.x, right = s.x + s.w - this.x;
          if (left < right) this.x -= left; else this.x += right;
        }
      }
    }

    /** Walkable hills are smooth surfaces on top of the flat ground. */
    followHill(W) {
      const top = W.L.surface(this.x + this.w / 2, this.z);
      if (top == null) return;
      const feet = this.y + this.h, stick = this.wasGround && this.vy >= 0 ? 18 : 0;
      if (feet < top - stick || feet > top + 260) return;
      this.y = top - this.h;
      if (this.vy >= 0) { this.vy = 0; this.onGround = true; if (!this.ground) this.ground = W.L.hillBase; }
    }

    /** Hitbox used for hazards (a bit smaller than the body for fairness). */
    hurtbox() {
      return { x: this.x + 6, y: this.y + 8, w: this.w - 12, h: this.h - 10, z0: this.z - 11, z1: this.z + 11 };
    }
  }

  PK.Player = Player;
})();
