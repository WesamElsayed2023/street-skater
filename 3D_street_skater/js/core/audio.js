/* =========================================================
   Audio — synthesized sound effects + procedural chapter music
   (Web Audio API, no external files needed)
   ========================================================= */
(function () {
  const U = PK.U;

  // ---- Music themes: each chapter has its own mood/scale/rhythm ----
  const THEMES = {
    menu: {
      // start-screen theme: warm pads, arpeggio, melody and a light groove
      bpm: 100, root: 57, scale: [0, 3, 5, 7, 10], chords: [0, 8, 3, 10],
      lead: 'triangle', bass: 'triangle', seed: 5, density: 0.6, pad: true, bell: true,
      kick: '1000001010000000', snare: '0000100000001000', hat: '0010001000100010', arp: true,
    },
    city: {
      bpm: 118, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 8, 3, 10],
      lead: 'square', bass: 'sawtooth', seed: 11, density: 0.6,
      kick: '1000001010000000', snare: '0000100000001000', hat: '1010101010101010', arp: false,
    },
    beach: {
      bpm: 104, root: 60, scale: [0, 2, 4, 7, 9], chords: [0, 9, 5, 7],
      lead: 'triangle', bass: 'triangle', seed: 21, density: 0.55,
      kick: '1000000010000000', snare: '0000100000001000', hat: '0010001000100010', arp: true,
    },
    desert: {
      // Hijaz-flavoured scale with a Maqsum-style rhythm
      bpm: 100, root: 62, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 10],
      lead: 'sawtooth', bass: 'triangle', seed: 31, density: 0.65,
      kick: '1000000010000000', snare: '0010001000001000', hat: '0000100000000010', arp: false,
    },
    forest: {
      bpm: 88, root: 62, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 5, 3, 7],
      lead: 'sine', bass: 'triangle', seed: 41, density: 0.5,
      kick: '1000000000100000', snare: '0000000010000000', hat: '0010001000100010', arp: true,
    },
    snow: {
      bpm: 80, root: 64, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 2, 9, 7],
      lead: 'sine', bass: 'sine', seed: 51, density: 0.4,
      kick: '1000000000000000', snare: '0000000000000000', hat: '0000001000000010', arp: true,
    },
    school: {
      // a cheerful march, with bells like the school bell
      bpm: 112, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 7, 0],
      lead: 'triangle', bass: 'triangle', seed: 61, density: 0.62, bell: true,
      kick: '1000000010000000', snare: '0000100000001010', hat: '1000100010001000', arp: true,
    },
  };

  function buildTrack(key) {
    const th = THEMES[key] || THEMES.menu;
    const r = U.rng(th.seed * 7919);
    const bars = th.chords.length * 2;
    const len = bars * 16;
    const lead = new Array(len).fill(null);
    let idx = th.scale.length + 1;
    for (let i = 0; i < len; i += 2) {
      // A short rest at the end of each phrase gives the melody shape
      if (i % 32 >= 28) continue;
      if (r() > th.density) continue;
      idx += Math.round((r() - 0.5) * 4);
      idx = U.clamp(idx, 2, th.scale.length * 2 + 2);
      const n = th.scale[idx % th.scale.length] + 12 * Math.floor(idx / th.scale.length);
      lead[i] = n;
    }
    // Phrase B (second half) repeats phrase A with variation, so it sounds composed
    const half = len / 2;
    for (let i = half; i < len; i++) if (r() < 0.6) lead[i] = lead[i - half];
    const pat = (s) => s.split('').map((c) => c === '1');
    return {
      ...th,
      len,
      leadNotes: lead,
      kickP: pat(th.kick),
      snareP: pat(th.snare),
      hatP: pat(th.hat),
      bassP: [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 1, 0, 1, 0],
    };
  }

  const A = (PK.Audio = {
    ctx: null,
    current: null,
    pending: null,
    timer: null,

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain();
      const comp = c.createDynamicsCompressor();
      this.master.connect(comp);
      comp.connect(c.destination);
      this.music = c.createGain();
      this.sfx = c.createGain();
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      // Noise buffer reused for percussion & whooshes
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      this.apply();
      if (this.pending) {
        const p = this.pending;
        this.pending = null;
        this.playMusic(p);
      }
      if (this.place) this.ambience(this.place);
    },

    // ---------------- Forest ambience: wind in the leaves and bird song (follows the effects volume) ----------------
    ambience(key) {
      this.place = key === 'forest' ? key : null;
      if (!this.ctx) return;
      const c = this.ctx;
      if (this.place && !this.wind) {
        const n = c.sampleRate * 5, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let q = 0;
        for (let i = 0; i < n; i++) { q = q * 0.96 + (Math.random() * 2 - 1) * 0.2; d[i] = q; }
        for (let i = 0; i < 8000; i++) { const k = i / 8000; d[i] = d[i] * k + d[n - 8000 + i] * (1 - k); } // no click where it repeats
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 8000) / c.sampleRate; f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.5; g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(this.sfx); s.start(); this.wind = { f, g };
      }
      if (this.place && !this.birdT) { this.nextBird = 2; this.birdT = setInterval(() => this.live(0.4), 400); }
    },
    live(dt) {
      const on = this.place && PK.Game.state === 'playing', k = PK.Wind ? PK.Wind.uni.uWK.value : 1, t = this.ctx.currentTime;
      this.wind.g.gain.setTargetAtTime(on ? 0.05 + 0.07 * k : 0, t, 0.7); this.wind.f.frequency.setTargetAtTime(420 + 420 * k, t, 1);
      if (!this.place && this.wind.g.gain.value < 0.001) { clearInterval(this.birdT); this.birdT = null; }
      if (!on || (this.nextBird -= dt) > 0) return;
      this.nextBird = 3 + Math.random() * 6;
      const f = 2300 + Math.random() * 1700, v = 0.012 + Math.random() * 0.02, kind = Math.floor(Math.random() * 3);
      if (kind === 0) for (let i = 0; i < 4; i++) this.tone(f * (1 + 0.06 * (i % 2)), 0.09, 'sine', v, f * 1.35, i * 0.14);
      else if (kind === 1) { this.tone(f, 0.22, 'sine', v, f * 0.72); this.tone(f * 0.86, 0.3, 'sine', v, f * 1.05, 0.3); }
      else for (let i = 0; i < 7; i++) this.tone(f * 1.1, 0.045, 'sine', v * 0.8, f * 0.9, i * 0.07);
    },

    // ---------------- Riding: one running sound, following the speed (effects volume) ----------------
    // engine: [pitch at rest, how rough, brightness, loudness]; roll: [noise pitch, gain]; tick: clicks of a free wheel
    RIDE_VOL: 0.4, // loudness of all vehicle sounds; 1 = as loud as they were at first
    MOTOR_VOL: 0.45, // motors only (motorbike, buggy, jet ski, airplane), on top of RIDE_VOL; 1 = as loud as before
    RIDE: {
      moto: { engine: [46, 7, 520, 0.2], roll: [900, 0.03] },
      buggy: { engine: [33, 5, 360, 0.24], roll: [420, 0.09] },
      jetski: { engine: [62, 11, 900, 0.13], roll: [3600, 0.07] },
      plane: { engine: [52, 9, 640, 0.17], roll: [700, 0.05] },
      skate: { roll: [620, 0.2] },
      scooter: { roll: [1250, 0.17] },
      bike: { roll: [1700, 0.09], tick: 0.09 },
    },
    /** Called every frame. kind = null when nobody is riding; speed 1 = running speed. */
    ride(kind, speed = 0, ground = true, boost = false) {
      const c = this.ctx; if (!c) return;
      let R = this.riding; const t = c.currentTime;
      if (R && R.kind !== kind) { // fade out and let go
        R.out.gain.cancelScheduledValues(t); R.out.gain.setTargetAtTime(0, t, 0.07); for (const s of R.src) s.stop(t + 0.6);
        R = this.riding = null;
      }
      if (!kind || !this.RIDE[kind]) return;
      const K = this.RIDE[kind];
      if (!R) {
        R = this.riding = { kind, src: [], out: c.createGain() }; R.out.gain.setValueAtTime(0, t); R.out.gain.setTargetAtTime(this.RIDE_VOL * (K.engine ? this.MOTOR_VOL : 1), t, 0.12); R.out.connect(this.sfx);
        const node = (type, f, q) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }, gain = (v) => { const g = c.createGain(); g.gain.value = v; return g; };
        const osc = (type, f, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); R.src.push(o); return o; };
        if (K.engine) {
          const [f, rough, bright] = K.engine; R.lp = node('lowpass', bright, 1.6); R.eng = gain(0); R.lp.connect(R.eng); R.eng.connect(R.out);
          const a = gain(0.55), b = gain(0.4), d = gain(0.3); for (const g of [a, b, d]) g.connect(R.lp);
          R.osc = [[osc('sawtooth', f, a), 1], [osc('square', f / 2, b), 0.5], [osc('sawtooth', f * 2.02, d), 2.02]];
          R.wob = gain(rough); osc('triangle', 11, R.wob); R.wob.connect(R.osc[0][0].detune); // never perfectly even
        }
        const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; R.nf = node('bandpass', K.roll[0], 0.8); R.ng = gain(0); n.connect(R.nf); R.nf.connect(R.ng); R.ng.connect(R.out); n.start(t); R.src.push(n);
        if (K.tick) { R.tg = gain(0); const hp = node('highpass', 2400, 0.7); R.tick = osc('sawtooth', 6, hp); hp.connect(R.tg); R.tg.connect(R.out); }
      }
      const v = Math.max(0, Math.min(2.2, speed)), set = (p, x, k = 0.06) => p.setTargetAtTime(x, t, k);
      if (K.engine) {
        // three gears: the pitch climbs, drops a little at each change and climbs on; it races in the air
        const [f, , bright, loud] = K.engine, g = Math.min(2, Math.floor(v / 0.62)), k = Math.min(1.2, (v - g * 0.62) / 0.62);
        const rpm = v < 0.05 ? 1 : 1.25 + g * 0.42 + k * 0.95 + (ground ? 0 : 0.35) + (boost ? 0.4 : 0);
        for (const [o, m] of R.osc) set(o.frequency, f * rpm * m);
        set(R.lp.frequency, bright * (0.7 + rpm * 0.6)); set(R.eng.gain, loud * (0.5 + Math.min(1, v * 0.45)));
      }
      set(R.nf.frequency, K.roll[0] * (0.7 + v * 0.35)); set(R.ng.gain, ground ? K.roll[1] * Math.min(1.4, v) : 0, 0.03);
      if (K.tick) { set(R.tick.frequency, 4 + v * 11); set(R.tg.gain, v > 0.05 ? K.tick : 0); }
    },

    apply() {
      if (!this.ctx) return;
      const s = PK.Save.data.settings;
      this.master.gain.value = s.muted ? 0 : 1;
      this.music.gain.value = s.music * 0.45;
      this.sfx.gain.value = s.sfx * 0.8;
    },

    tone(f, d, type = 'square', v = 0.3, f2 = null, delay = 0, dest) {
      const c = this.ctx;
      if (!c) return;
      const t = c.currentTime + delay;
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(dest || this.sfx);
      o.start(t);
      o.stop(t + d + 0.05);
    },

    noise(d, freq = 1000, v = 0.3, type = 'lowpass', f2 = null, delay = 0, dest, at) {
      const c = this.ctx;
      if (!c) return;
      const t = at != null ? at : c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d);
      const g = c.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(f);
      f.connect(g);
      g.connect(dest || this.sfx);
      src.start(t, Math.random() * 0.5);
      src.stop(t + d + 0.02);
    },

    play(name, opt) {
      if (!this.ctx) return;
      switch (name) {
        case 'jump': this.tone(330, 0.15, 'square', 0.1, 660); break;
        case 'djump':
          this.tone(500, 0.2, 'triangle', 0.18, 1200);
          this.noise(0.18, 2500, 0.06, 'highpass');
          break;
        case 'coin': {
          const p = (opt || 0) % 10;
          const b = 988 * Math.pow(2, p / 12);
          this.tone(b, 0.07, 'square', 0.07);
          this.tone(b * 1.335, 0.18, 'square', 0.07, null, 0.06);
          break;
        }
        case 'bigcoin':
          [988, 1319, 1568, 1976].forEach((f, i) => this.tone(f, 0.15, 'square', 0.07, null, i * 0.05));
          break;
        case 'land': this.noise(0.1, 420, 0.3); break;
        case 'gift':
          [659, 880, 1109, 1319, 1760].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, null, i * 0.06));
          this.noise(0.35, 5000, 0.05, 'highpass');
          break;
        case 'engineOff': this.tone(150, 0.45, 'sawtooth', 0.1 * this.RIDE_VOL * this.MOTOR_VOL, 38); this.noise(0.25, 500, 0.1 * this.RIDE_VOL * this.MOTOR_VOL, 'lowpass', 120, 0.3); break;
        case 'bell': [2093, 2637, 2093, 2637].forEach((f, i) => this.tone(f, 0.28, 'sine', 0.09 * this.RIDE_VOL, null, i * 0.09)); break;
        case 'board': this.noise(0.07, 900, 0.35 * this.RIDE_VOL, 'bandpass'); this.noise(0.08, 700, 0.3 * this.RIDE_VOL, 'bandpass', null, 0.1); break;
        case 'pop': this.noise(0.05, 1500, 0.4 * this.RIDE_VOL, 'bandpass'); this.tone(190, 0.07, 'triangle', 0.2 * this.RIDE_VOL, 90); break;
        case 'vland': this.noise(0.14, 260, 0.45 * this.RIDE_VOL); this.tone(95, 0.16, 'sine', 0.3 * this.RIDE_VOL, 45); break;
        case 'engine': // two twists of the throttle
          this.tone(70, 0.35, 'sawtooth', 0.12 * this.RIDE_VOL * this.MOTOR_VOL, 170); this.tone(85, 0.6, 'sawtooth', 0.12 * this.RIDE_VOL * this.MOTOR_VOL, 230, 0.3);
          this.noise(0.8, 300, 0.12 * this.RIDE_VOL * this.MOTOR_VOL, 'lowpass', 900);
          break;
        case 'splash': this.noise(0.5, 900, 0.4, 'lowpass', 220); this.noise(0.35, 3200, 0.14, 'bandpass', 900, 0.05); break;
        case 'bounce': this.tone(150, 0.32, 'sine', 0.35, 620); this.tone(300, 0.2, 'triangle', 0.12, 900, 0.03); break;
        case 'slide': this.noise(0.38, 2200, 0.12, 'bandpass', 500); break;
        case 'climb': this.noise(0.05, 1500, 0.05, 'bandpass'); break;
        case 'complete':
          [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.22, null, i * 0.11));
          this.tone(1319, 0.7, 'triangle', 0.16, null, 0.5);
          this.tone(1568, 0.7, 'sine', 0.1, null, 0.5);
          break;
        case 'fail':
          this.tone(440, 0.55, 'sawtooth', 0.1, 80);
          this.noise(0.3, 800, 0.15);
          break;
        case 'click': this.tone(700, 0.05, 'triangle', 0.12); break;
        case 'tab': this.tone(520, 0.04, 'sine', 0.1); break;
        case 'buy':
          [784, 988, 1319, 1760].forEach((f, i) => this.tone(f, 0.16, 'square', 0.07, null, i * 0.06));
          break;
        case 'error': this.tone(200, 0.22, 'square', 0.08, 130); break;
        case 'checkpoint':
          [660, 880, 1175].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, null, i * 0.08));
          break;
        case 'mount': this.tone(260, 0.15, 'triangle', 0.15, 520); break;
        case 'boost':
          this.tone(180, 0.4, 'sawtooth', 0.07, 900);
          this.noise(0.4, 600, 0.08, 'bandpass', 4000);
          break;
        case 'crack': this.noise(0.15, 1800, 0.12, 'bandpass'); break;
        case 'star': this.tone(1200 + (opt || 0) * 300, 0.25, 'triangle', 0.15); break;
        case 'unlock':
          [523, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.15, null, i * 0.09));
          break;
      }
    },

    // ---------------- Music sequencer ----------------
    playMusic(key) {
      if (!this.ctx) {
        this.pending = key;
        return;
      }
      if (this.current === key) return;
      this.stopMusic();
      this.current = key;
      this.track = buildTrack(key);
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 30);
    },
    stopMusic() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.current = null;
    },
    schedule() {
      const c = this.ctx;
      if (!c || !this.track) return;
      const dur = 60 / this.track.bpm / 4;
      if (this.nextTime < c.currentTime - 0.5) this.nextTime = c.currentTime + 0.05; // tab was hidden
      while (this.nextTime < c.currentTime + 0.15) {
        this.playStep(this.step, this.nextTime, dur);
        this.nextTime += dur;
        this.step++;
      }
    },
    padChord(root, t, d, third) {
      // soft sustained chord (minor triad + octave) with slow attack and release
      const c = this.ctx;
      [0, third || 3, 7, 12].forEach((iv, k) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = k === 3 ? 'sine' : 'triangle';
        o.frequency.value = 440 * Math.pow(2, (root + iv - 69) / 12);
        o.detune.value = (k - 1.5) * 6;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.03, t + d * 0.3);
        g.gain.linearRampToValueAtTime(0.022, t + d * 0.8);
        g.gain.linearRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(this.music);
        o.start(t); o.stop(t + d + 0.05);
      });
    },
    note(m, t, d, wave, v) {
      const c = this.ctx;
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = wave;
      o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + d + 0.05);
    },
    playStep(s, t, dur) {
      const tr = this.track;
      const i = s % tr.len;
      const bar = Math.floor(i / 16),
        b = i % 16;
      const chord = tr.chords[bar % tr.chords.length];
      if (tr.pad && b === 0) this.padChord(tr.root - 12 + chord, t, dur * 16, chord === 0 || chord === 5 || chord === 7 ? 3 : 4);
      if (tr.bell && b === 0 && bar % 2 === 1) this.note(tr.root + 24 + chord + 7, t, dur * 6, 'sine', 0.05);
      if (tr.bassP[b]) this.note(tr.root - 24 + chord, t, dur * tr.bassP[b] * 1.6, tr.bass, 0.2);
      const ln = tr.leadNotes[i];
      if (ln != null) this.note(tr.root + ln, t, dur * 1.9, tr.lead, tr.lead === 'square' || tr.lead === 'sawtooth' ? 0.045 : 0.09);
      if (tr.arp && b % 2 === 1) {
        const arpN = [0, 4, 7, 12][(b >> 1) % 4];
        const minor = tr.scale.indexOf(3) >= 0 && tr.scale.indexOf(4) < 0 ? -1 : 0;
        this.note(tr.root + chord + arpN + (arpN === 4 ? minor : 0), t, dur * 0.9, 'sine', 0.035);
      }
      if (tr.kickP[b]) this.kickAt(t);
      if (tr.snareP[b]) this.noise(0.13, 1800, 0.12, 'bandpass', null, 0, this.music, t);
      if (tr.hatP[b]) this.noise(0.04, 7000, 0.05, 'highpass', null, 0, this.music, t);
    },
    kickAt(t) {
      // tone() schedules at currentTime; schedule a precise kick at t instead
      const c = this.ctx;
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g);
      g.connect(this.music);
      o.start(t);
      o.stop(t + 0.2);
    },
  });

  // Browsers only allow audio after a user gesture
  const unlock = () => A.init();
  ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click'].forEach((ev) =>
    window.addEventListener(ev, unlock, { capture: true, passive: true }));
  // Try to start the music as soon as the game opens. Browsers that allow
  // autoplay for this site will play right away; the others wait for the
  // first tap (the start screen asks for it).
  A.tryAutoStart = function () {
    try { A.init(); } catch (_) {}
    if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    return new Promise((res) => setTimeout(() => res(!!A.ctx && A.ctx.state === 'running'), 350));
  };
  A.isRunning = () => !!A.ctx && A.ctx.state === 'running';
  document.addEventListener('visibilitychange', () => {
    if (!A.ctx) return;
    if (document.hidden) A.ctx.suspend();
    else A.ctx.resume();
  });
})();
