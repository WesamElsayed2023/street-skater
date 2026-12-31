/* =========================================================
   Yassin, the rigged GLB from Character/Exports, inside the game.
   Same interface as the old jointed model:
     root, setOutfit(outfit), setVehicle(item), pose(state, t, p, vehicle)
   The game owns the movement; this file only picks the clip and the
   moment in it, blends between clips, and recolours the materials
   with whatever is equipped in the shop.
   ========================================================= */
(function () {
  const T = THREE, U = PK.U, SCALE = 1.06, FADE = 0.13, SIT = 0.25;
  // shop colours of the outfit on the reference sheet: these keep the model's own, matched shades
  const SHEET = { Hoodie: '#d32f2f', Vest: '#1c1c22', Sleeve: '#d9d9de', Pants: '#1d1d22', PantsAccent: '#e53935', ShoeWhite: '#f1f1f3', ShoeMain: '#e53935', Sole: '#e53935', ShoeDark: '#2b2b30', Pack: '#1c1c22', PackAccent: '#e53935', Glove: '#1d1d22', GloveAccent: '#e53935', Phones: '#1c1c22', PhonesAccent: '#e53935' };

  /** The file is decoded once; every hero is a copy that shares geometry and textures. */
  let source;
  const load = () => source || (source = new Promise((ok, no) => {
    if (!window.YASSIN_GLB) return no(new Error('character.glb.js is missing'));
    const raw = atob(window.YASSIN_GLB), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
    window.YASSIN_GLB = null;
    new T.GLTFLoader().parse(b.buffer, '', async (g) => {
      const J = g.parser.json, names = J.extensions.KHR_materials_variants.variants, faces = {};
      for (const m of J.meshes.find((m) => m.name === 'Face').primitives[0].extensions.KHR_materials_variants.mappings) faces[names[m.variants[0]].name] = await g.parser.getDependency('material', m.material);
      const clips = {}; g.animations.forEach((c, i) => { c.face = (J.animations[i].extras || {}).face || 'Neutral'; clips[c.name] = c; });
      ok({ scene: g.scene, clips, faces });
    }, no);
  }));

  /** state -> [clip, time in seconds] */
  function pick(state, t, p, veh, dur) {
    const loop = (n, s = 1) => [n, (t * s) % dur(n)], turn = (n, a) => [n, U.clamp(((a / (Math.PI * 2)) % 1 + 1) % 1, 0, 0.9999) * dur(n)], once = (n, from, to, s = 1) => [n, Math.min(from + t * s, to)];
    if (veh) {
      if (PK.Seated[veh.kind] != null) return ['Bicycle', SIT * dur('Bicycle')]; // sits still, feet level
      if (veh.kind === 'bike') return turn('Bicycle', (p.wheel || 0) * 0.16);
      if (veh.kind === 'scooter') return loop('Scooter');
      if (state === 'jump' || state === 'djump') return once('Skateboard Trick', 0.2, 0.78, 1.25);
      return state === 'fall' ? once('Skateboard Trick', 0.72, 0.8, 0.3) : loop('Skateboarding');
    }
    switch (state) {
      case 'run': return (p.speed == null ? 1 : p.speed) < 0.55 ? turn('Walk', p.phase || t * 7) : turn('Run', p.phase || t * 11);
      case 'jump': return once('Jump', 0.16, 0.62, 1.1);
      case 'djump': return ['Double Jump', U.clamp((p.flip || 0) / (Math.PI * 2), 0, 0.999) * dur('Double Jump')];
      case 'fall': return loop('Falling');
      case 'land': return once('Landing', 0.1, 0.59, 1.3);
      case 'slide': return once('Sliding', 0.1, 0.8);
      case 'climb': return loop('Climbing', 1.5);
      case 'win': return loop('Victory');
      case 'lose': return ['Getting Up', Math.max(0, 1.5 - t * 3.2)]; // the same clip backwards: down on the street
      default: return loop('Idle');
    }
  }

  // bone, the joint after it, direction (up, forward)
  const LEGS = [['UpLeg', 'Leg', 0.05, 1], ['Leg', 'Foot', -0.7, 0.75]];
  class Hero {
    constructor() {
      this.root = new T.Group(); // position = feet, rotation.y = heading, facing +X
      load().then((s) => this.build(s)).catch((e) => {
        console.warn('3D character not loaded, using the simple one:', e);
        const h = (this.simple = new PK.SimpleHero()); this.root.add(h.root); if (this.O) h.setOutfit(this.O);
      });
    }
    build(s) {
      const g = (this.model = T.cloneSkinned(s.scene)), own = new Map(), copy = (m) => own.get(m) || (own.set(m, m.clone()), own.get(m));
      this.mats = {}; this.parts = {}; this.faces = {};
      for (const k in s.faces) { const m = copy(s.faces[k]); m.vertexColors = true; m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.1; this.faces[k] = m; } // a little light of its own, so the face reads at night
      g.traverse((o) => {
        if (o.isBone) { if (o.name === 'Head') this.head = o; if (o.name === 'Board') this.board = o; if (o.name === 'LeftHand') this.wrist = o; }
        if (!o.isMesh) return;
        let q = o; while (q.parent && !(q.userData || {}).group) q = q.parent;
        (this.parts[q.name] = this.parts[q.name] || []).push(o);
        o.frustumCulled = false; o.castShadow = !/^(Socks|Ankles|Shirt|Fingers)$/.test(q.name);
        if (q.name === 'Face') { this.face = o; o.material = this.faces.Neutral; return; }
        const n = o.material.name; o.material = n === 'Logo' && q.name === 'Hoodie' ? (this.logo = o.material.clone()) : copy(o.material); this.mats[n] = this.mats[n] || o.material;
      });
      for (const k in this.mats) this.mats[k].userData.own = this.mats[k].color.clone();
      this.extras = new T.Group(); // cap, glasses: in the space of the resting model, carried by the head
      this.extras.position.copy(this.head.getWorldPosition(new T.Vector3())).negate(); this.head.add(this.extras);
      g.rotation.y = Math.PI / 2; g.scale.setScalar(SCALE); this.root.add(g);
      this.mixer = new T.AnimationMixer(g); this.clips = s.clips; this.acts = {}; this.now = null; this.key = null;
      if (this.O) this.setOutfit(this.O);
    }
    tint(name, hex) { const m = this.mats[name]; if (!m) return; if (SHEET[name] === hex) m.color.copy(m.userData.own); else m.color.set(hex); }
    show(name, on) { for (const o of this.parts[name] || []) o.visible = on; }

    setOutfit(O) {
      this.O = O; if (this.simple) return this.simple.setOutfit(O);
      if (!this.model) return;
      const key = JSON.stringify(O); if (key === this.key) return; this.key = key;
      const tee = O.top.type === 'tee', c = O.top;
      this.tint('Hoodie', c.main); this.tint('Sleeve', tee ? c.stripe || c.main : c.sleeve); if (!tee) this.tint('Vest', c.vest);
      this.show('Vest', !tee); this.show('Hood', !tee); this.logo.color.set(c.logo || '#ffffff');
      this.tint('Pants', O.pants.main); this.tint('PantsAccent', O.pants.stripe);
      this.tint('ShoeWhite', O.shoes.upper); this.tint('ShoeMain', O.shoes.accent); this.tint('ShoeDark', O.shoes.dark); this.tint('Sole', O.shoes.sole === '#ffffff' ? O.shoes.accent : O.shoes.sole);
      this.tint('Glove', O.gloves.main); this.tint('GloveAccent', O.gloves.accent);
      this.show('Backpack', !!O.backpack); if (O.backpack) { this.tint('Pack', O.backpack.main); this.tint('PackAccent', O.backpack.accent); const m = this.mats.PackAccent; m.emissive.copy(m.color); m.emissiveIntensity = 0.5; }
      this.show('Headphones', !!O.phones); if (O.phones) { this.tint('Phones', O.phones.band); this.tint('PhonesAccent', O.phones.ring); }
      this.wear(O);
    }
    /** Cap, glasses and wristband are simple shapes in resting-model metres (chin 1.293, eyes 1.44, crown 1.60). */
    wear(O) {
      const { blob, torus, std } = PK.GeoKit, H = this.extras;
      for (const g of [H, this.band]) if (g) { g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); g.clear(); }
      const add = (p, g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
      this.flatten(!!O.cap);
      if (O.cap) {
        const c = std(O.cap.main, 0.85), b = std(O.cap.brim, 0.8), back = O.cap.reverse, s = back ? -1 : 1;
        c.side = T.DoubleSide;
        add(H, new T.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 1.492, -0.030).scale.set(0.137, 0.122, 0.158);
        add(H, new T.TorusGeometry(1, 0.045, 8, 40), b, 0, 1.494, -0.030, Math.PI / 2).scale.set(0.137, 0.158, 0.16);
        add(H, blob(0.108, 0.007, 0.088, 0.9, 28), b, 0, back ? 1.488 : 1.492, back ? -0.205 : 0.160, s * 0.2);
        add(H, blob(0.012, 0.008, 0.012), b, 0, 1.615, -0.030);
      }
      if (O.glasses) {
        const G = O.glasses, lens = std(G.lens, 0.06, 0.6, { envMapIntensity: 1.6 }), fr = std(G.frame, 0.3, 0.5);
        if (G.style === 'visor') add(H, blob(0.088, 0.024, 0.034, 0.62, 30), lens, 0, 1.446, 0.082);
        else for (const s of [-1, 1]) { add(H, blob(0.032, G.style === 'aviator' ? 0.028 : 0.026, 0.006, 0.9), lens, s * 0.040, 1.442, 0.110, 0, s * 0.28); add(H, torus(0.030, 0.0032), fr, s * 0.040, 1.442, 0.111, 0, s * 0.28); }
        if (G.style !== 'visor') add(H, blob(0.012, 0.003, 0.003), fr, 0, 1.450, 0.120);
        for (const s of [-1, 1]) add(H, new T.BoxGeometry(0.004, 0.007, 0.115), fr, s * 0.092, 1.448, 0.045, 0, -s * 0.36);
      }
      if (O.wrist) {
        if (!this.band) { this.band = new T.Group(); this.wrist.add(this.band); }
        const w = O.wrist, d = new T.Vector3(-0.05, 0.13, 0.0).normalize(); this.band.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
        [w.a, w.b, w.c].forEach((c, i) => add(this.band, new T.CylinderGeometry(0.0305, 0.0305, 0.0105, 20), std(c, 0.6), 0, 0.052 + i * 0.0105, 0));
      }
    }

    /** Under a cap the curls on the crown are pressed down, so none of them poke through. */
    flatten(on) {
      for (const o of this.parts.Hair) {
        const full = o.userData.full || (o.userData.full = o.geometry);
        if (on && !o.userData.flat) {
          const g = (o.userData.flat = full.clone()), p = (g.attributes.position = full.attributes.position.clone());
          for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = U.clamp((y - 1.465) / 0.03, 0, 1), f = 1 - 0.24 * k; p.setXYZ(i, p.getX(i) * f, y - (y - 1.465) * 0.32 * k, -0.03 + (p.getZ(i) + 0.03) * f); }
        }
        o.geometry = on ? o.userData.flat : full;
      }
    }

    setVehicle(it) {
      if (this.simple) return this.simple.setVehicle(it);
      const k = it ? it.id : null; if (k === this.vehKey) return; this.vehKey = k;
      if (this.veh) { this.veh.parent.remove(this.veh); this.veh = null; }
      const skate = !!it && it.kind === 'skate'; this.show('Skateboard', skate);
      if (skate) { // the model's own board, driven by its bone, in the colours of the shop item
        const C = it.colors, G = (this.veh = new T.Group()); this.mats.BoardDeck.color.set(C.deck); this.mats.BoardWood.color.set(C.accent); this.mats.Wheel.color.set(C.wheel);
        if (it.tier === 3) for (const s of [-1, 1]) { const o = new T.Mesh(new T.BoxGeometry(0.008, 0.010, 0.5), PK.GeoKit.glow(C.accent, 5)); o.position.set(s * 0.096, 0.082, 0); G.add(o); }
        this.board.add(G);
      } else if (it) { this.veh = PK.buildVehicle(it); this.root.add(this.veh); }
    }

    /** state / t / p as everywhere in the game: p.phase, p.speed, p.flip, p.wheel */
    pose(state, t, p, vehicle) {
      if (this.simple) return this.simple.pose(state, t, p, vehicle);
      if (!this.model) return;
      this.setVehicle(vehicle || null);
      this.model.position.y = -((vehicle && PK.Seated[vehicle.kind]) || 0);
      if (this.veh && this.veh.userData.wheels) for (const w of this.veh.userData.wheels) if (w[2]) w[0].rotation.z = -(p.wheel || 0) * 0.12 / w[1];
      if (this.veh && this.veh.userData.prop) this.veh.userData.prop.rotation.x = performance.now() * 0.031;
      const [name, time] = pick(state, t, p, vehicle, (n) => this.clips[n].duration), A = this.act(name);
      const clock = performance.now(), dt = Math.min(0.05, (clock - (this.clock || clock)) / 1000); this.clock = clock;
      if (this.now !== name) { for (const k in this.acts) this.acts[k].from = this.acts[k].w; this.mix = this.now ? 0 : 1; this.now = name; if (!A.w) A.from = 0; const c = this.clips[name]; this.face.material = this.faces[c.face]; }
      this.mix = Math.min(1, this.mix + dt / FADE); const k = this.mix * this.mix * (3 - 2 * this.mix);
      A.a.time = Math.min(time, this.clips[name].duration * 0.9999);
      for (const n in this.acts) {
        const q = this.acts[n]; q.w = n === name ? q.from + (1 - q.from) * k : q.from * (1 - k);
        if (q.w > 0.001) { if (!q.on) { const keep = q.a.time; q.a.reset().play(); q.a.time = keep; q.on = true; } q.a.setEffectiveWeight(q.w); } else if (q.on) { q.a.stop(); q.on = false; }
      }
      if (this.isLow) { for (const [b, , q] of this.low) b.quaternion.copy(q); this.isLow = false; } // the mixer only writes what changed
      this.mixer.update(0);
      if (vehicle && (vehicle.kind === 'buggy' || vehicle.kind === 'plane') && A.w > 0.999) this.sitLow();
    }
    /** In the buggy the legs are stretched forward instead of hanging through the floor. Worked out once, then reused. */
    sitLow() {
      if (!this.low) {
        this.low = []; this.root.updateWorldMatrix(true, true);
        const v = () => new T.Vector3(), base = this.model.getWorldQuaternion(new T.Quaternion());
        for (const s of ['Left', 'Right']) for (const [bone, next, y, z] of LEGS) {
          const b = this.model.getObjectByName(s + bone), n = this.model.getObjectByName(s + next); if (!b || !n) continue;
          const was = b.quaternion.clone(), now = n.getWorldPosition(v()).sub(b.getWorldPosition(v())).normalize(), to = new T.Vector3(s === 'Left' ? 0.12 : -0.12, y, z).normalize().applyQuaternion(base);
          const q = new T.Quaternion().setFromUnitVectors(now, to).multiply(b.getWorldQuaternion(new T.Quaternion()));
          b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)); b.updateWorldMatrix(false, true);
          this.low.push([b, b.quaternion.clone(), was]);
        }
      }
      for (const [b, q] of this.low) b.quaternion.copy(q);
      this.isLow = true;
    }
    act(n) { return this.acts[n] || (this.acts[n] = { a: this.mixer.clipAction(this.clips[n]), w: 0, from: 0, on: false }); }
  }
  PK.Hero = Hero;
})();
