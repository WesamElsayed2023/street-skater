/* =========================================================
   Shop catalog — vehicles, clothing and accessories.
   Every item has an id, category (cat), slot, Arabic name,
   price and the colours the character renderer uses.
   ========================================================= */
(function () {
  const list = [];
  const add = (o) => list.push(o);

  // ---------------- Vehicles (usable in game: press E) ----------------
  const V = (id, kind, tier, name, price, colors, speed, magnet, jump, desc) =>
    add({ id, cat: 'vehicles', slot: 'vehicle', kind, tier, name, price, colors, speed, magnet, jump, desc });
  V('skate_basic', 'skate', 1, 'لوح تزلج أساسي', 100, { deck: '#e53935', accent: '#ffffff', wheel: '#ffe082' }, 1.25, 0, 1.0, 'لوح خفيف للانطلاق في الشوارع.');
  V('skate_pro', 'skate', 2, 'لوح تزلج احترافي', 200, { deck: '#1e88e5', accent: '#ffca28', wheel: '#ffffff' }, 1.35, 70, 1.04, 'عجلات أسرع وجاذبية للعملات القريبة.');
  V('skate_premium', 'skate', 3, 'لوح تزلج فاخر', 350, { deck: '#212121', accent: '#00e5ff', wheel: '#00e5ff' }, 1.45, 120, 1.08, 'إضاءة نيون وجاذبية قوية للعملات.');
  V('bike_basic', 'bike', 1, 'دراجة أساسية', 250, { frame: '#43a047', accent: '#ffffff', tire: '#2b2b2b' }, 1.4, 40, 0.95, 'دراجة مدينة متينة وسريعة.');
  V('bike_sport', 'bike', 2, 'دراجة رياضية', 400, { frame: '#e53935', accent: '#212121', tire: '#1b1b1b' }, 1.52, 90, 0.98, 'إطار خفيف لسرعات عالية.');
  V('bike_mtb', 'bike', 3, 'دراجة جبلية احترافية', 650, { frame: '#ff6f00', accent: '#263238', tire: '#111111' }, 1.62, 140, 1.05, 'إطارات عريضة وتعليق أمامي لكل التضاريس.');
  V('scooter_basic', 'scooter', 1, 'سكوتر أساسي', 300, { body: '#8e24aa', accent: '#e0e0e0', wheel: '#ffffff' }, 1.32, 50, 1.0, 'سكوتر عملي للمسافات الطويلة.');
  V('scooter_sport', 'scooter', 2, 'سكوتر رياضي', 500, { body: '#00897b', accent: '#ffeb3b', wheel: '#212121' }, 1.48, 100, 1.04, 'قفزات أعلى وتحكم ممتاز.');
  V('scooter_premium', 'scooter', 3, 'سكوتر فاخر', 800, { body: '#ffb300', accent: '#212121', wheel: '#ff3d00' }, 1.62, 160, 1.1, 'سكوتر سريع مع مغناطيس عملات ضخم.');
  // motor vehicles: the rider sits (see SEATED in gfx/hero.js)
  V('moto_street', 'moto', 2, 'دراجة نارية', 900, { body: '#d32f2f', accent: '#ffffff', tire: '#17171a' }, 1.7, 150, 1.02, 'محرك قوي وانطلاق سريع على كل الطرق.');
  V('moto_race', 'moto', 3, 'دراجة نارية للسباق', 1400, { body: '#1565c0', accent: '#ffca28', tire: '#111113' }, 1.8, 190, 1.06, 'أسرع مركبة في اللعبة.');
  V('buggy_beach', 'buggy', 2, 'باجي الشاطئ', 1100, { body: '#ff8f00', accent: '#00acc1', tire: '#1b1b1d' }, 1.6, 200, 1.08, 'عجلات عريضة للرمال ومغناطيس عملات واسع.');
  V('buggy_dune', 'buggy', 3, 'باجي الكثبان الذهبي', 1700, { body: '#c62828', accent: '#ffc107', tire: '#141416' }, 1.7, 240, 1.14, 'أقوى مغناطيس عملات وأعلى قفزة بين المركبات.');
  V('jetski_ice', 'jetski', 2, 'جت سكي الجليد', 1000, { body: '#00b8d4', accent: '#ffffff', tire: '#1c2126' }, 1.65, 160, 1.04, 'زلاجات حادة: لا ينزلق أبداً على الجليد.');
  V('jetski_storm', 'jetski', 3, 'جت سكي العاصفة', 1500, { body: '#283593', accent: '#ff4081', tire: '#15181c' }, 1.75, 210, 1.1, 'سرعة عالية وثبات كامل على الجليد.');

  V('plane_small', 'plane', 3, 'طائرة صغيرة', 2500, { body: '#e53935', accent: '#ffca28', tire: '#17171a' }, 1.75, 220, 1.14, 'حلّق فوق كل العوائق! اضغط مطولاً على القفز لترتفع، واتركه لتهبط بهدوء، وC للنزول السريع.');
  // sea jet skis: no ice blades. Every jet ski can cross the sea in the beach levels
  const sea = (...a) => { V(...a); Object.assign(list[list.length - 1], { sea: true, icon: '🚤' }); };
  sea('jetski_sea', 'jetski', 1, 'جت سكي البحر', 300, { body: '#ff7043', accent: '#ffffff', tire: '#1c2126' }, 1.55, 90, 1.0, 'اعبر به البحر في مستويات الشاطئ واجمع العملات فوق الأمواج.');
  sea('jetski_wave', 'jetski', 3, 'جت سكي الأمواج الذهبي', 1200, { body: '#ffb300', accent: '#00acc1', tire: '#15181c' }, 1.78, 200, 1.1, 'أسرع جت سكي على البحر مع مغناطيس عملات قوي.');

  // ---------------- Tops: hoodies (with vest) & t-shirts ----------------
  const H = (id, name, price, main, vest, sleeve, logo) =>
    add({ id, cat: 'hoodie', slot: 'top', name, price, colors: { main, vest, sleeve, logo, type: 'hoodie' } });
  H('hoodie_classic', 'الهودي الأحمر الأصلي', 0, '#d32f2f', '#1c1c22', '#d9d9de', '#ffffff');
  H('hoodie_ocean', 'هودي المحيط', 100, '#1e88e5', '#0d1b2a', '#e3f2fd', '#ffffff');
  H('hoodie_jungle', 'هودي الغابة', 100, '#2e7d32', '#1b1b1b', '#c8e6c9', '#ffffff');
  H('hoodie_sunset', 'هودي الغروب', 140, '#fb8c00', '#263238', '#fff3e0', '#ffffff');
  H('hoodie_royal', 'الهودي الملكي', 180, '#6a1b9a', '#151515', '#ffd54f', '#ffd54f');
  H('hoodie_shadow', 'هودي الظل', 240, '#232326', '#b71c1c', '#45454a', '#e53935');
  H('hoodie_pharaoh', 'هودي الفرعون', 320, '#0d47a1', '#f9a825', '#ffe082', '#f9a825');
  H('hoodie_gold', 'الهودي الذهبي الأسطوري', 480, '#ffb300', '#3e2723', '#fff8e1', '#3e2723');

  const T = (id, name, price, main, logo, stripe) =>
    add({ id, cat: 'tshirt', slot: 'top', name, price, colors: { main, logo, stripe, type: 'tee', sleeve: main } });
  T('tee_white', 'تيشيرت أبيض رياضي', 60, '#f4f4f4', '#e53935');
  T('tee_red', 'تيشيرت أحمر', 60, '#e53935', '#ffffff');
  T('tee_sky', 'تيشيرت سماوي', 70, '#4fc3f7', '#0d47a1');
  T('tee_lime', 'تيشيرت ليموني', 80, '#c0ca33', '#1b5e20');
  T('tee_black', 'تيشيرت أسود', 80, '#1f1f24', '#ffca28');
  T('tee_stripe', 'تيشيرت مخطط', 130, '#ffffff', '#1565c0', '#1565c0');

  // ---------------- Pants (joggers) ----------------
  const P = (id, name, price, main, stripe) => add({ id, cat: 'pants', slot: 'pants', name, price, colors: { main, stripe } });
  P('pants_black', 'جوجر أسود بخطوط حمراء', 0, '#1d1d22', '#e53935');
  P('pants_grey', 'جوجر رمادي', 80, '#7a7a80', '#222222');
  P('pants_navy', 'جوجر كحلي', 90, '#1a237e', '#ffffff');
  P('pants_red', 'جوجر أحمر', 120, '#b71c1c', '#111111');
  P('pants_camo', 'جوجر عسكري', 140, '#556b2f', '#c5b358');
  P('pants_white', 'جوجر أبيض', 170, '#eceff1', '#1e88e5');

  // ---------------- Sneakers ----------------
  const SH = (id, name, price, upper, accent, sole, dark) => add({ id, cat: 'shoes', slot: 'shoes', name, price, colors: { upper, accent, sole, dark } });
  SH('shoes_classic', 'حذاء رياضي كلاسيكي', 0, '#f1f1f3', '#e53935', '#ffffff', '#2b2b30');
  SH('shoes_blue', 'حذاء أزرق سريع', 100, '#e3f2fd', '#1e88e5', '#ffffff', '#0d47a1');
  SH('shoes_red', 'حذاء أحمر ناري', 120, '#e53935', '#ffffff', '#ffffff', '#7f0000');
  SH('shoes_purple', 'حذاء بنفسجي', 120, '#ede7f6', '#7e57c2', '#ffffff', '#311b92');
  SH('shoes_neon', 'حذاء نيون', 150, '#212121', '#76ff03', '#76ff03', '#000000');
  SH('shoes_gold', 'حذاء أسود ذهبي', 260, '#1b1b1b', '#ffc107', '#ffc107', '#000000');

  // ---------------- Caps ----------------
  const C = (id, name, price, main, brim, reverse) => add({ id, cat: 'caps', slot: 'cap', name, price, colors: { main, brim, reverse: !!reverse } });
  C('cap_red', 'كاب أحمر', 50, '#d32f2f', '#1c1c22');
  C('cap_black', 'كاب أسود', 60, '#1f1f24', '#e53935', true);
  C('cap_blue', 'كاب أزرق', 60, '#1e88e5', '#ffffff');
  C('cap_camo', 'كاب عسكري مقلوب', 100, '#556b2f', '#33421c', true);
  C('cap_gold', 'كاب ذهبي', 160, '#ffb300', '#3e2723');

  // ---------------- Backpacks ----------------
  const B = (id, name, price, main, accent) => add({ id, cat: 'bags', slot: 'backpack', name, price, colors: { main, accent } });
  B('bag_black', 'حقيبة سوداء', 0, '#1c1c22', '#e53935');
  B('bag_red', 'حقيبة حمراء', 80, '#c62828', '#212121');
  B('bag_blue', 'حقيبة زرقاء', 80, '#1565c0', '#ffca28');
  B('bag_neon', 'حقيبة نيون', 120, '#2b2b2b', '#76ff03');
  B('bag_gold', 'حقيبة ذهبية', 280, '#ffb300', '#4e342e');

  // ---------------- Sunglasses ----------------
  const G = (id, name, price, lens, frame, style) => add({ id, cat: 'glasses', slot: 'glasses', name, price, colors: { lens, frame, style } });
  G('glasses_black', 'نظارة شمسية سوداء', 60, '#111111', '#222222', 'round');
  G('glasses_aviator', 'نظارة طيار ذهبية', 120, '#5d4037', '#ffc107', 'aviator');
  G('glasses_sport', 'نظارة رياضية حمراء', 100, '#ff5252', '#212121', 'visor');
  G('glasses_neon', 'نظارة نيون زرقاء', 120, '#00e5ff', '#1a237e', 'visor');

  // ---------------- Gloves ----------------
  const GL = (id, name, price, main, accent) => add({ id, cat: 'gloves', slot: 'gloves', name, price, colors: { main, accent } });
  GL('gloves_black', 'قفازات سوداء', 0, '#1d1d22', '#e53935');
  GL('gloves_red', 'قفازات حمراء', 50, '#d32f2f', '#212121');
  GL('gloves_white', 'قفازات بيضاء', 60, '#f5f5f5', '#1e88e5');
  GL('gloves_blue', 'قفازات زرقاء', 60, '#1565c0', '#ffffff');
  GL('gloves_gold', 'قفازات ذهبية', 160, '#ffb300', '#3e2723');

  // ---------------- Wristbands ----------------
  const W = (id, name, price, a, b, c) => add({ id, cat: 'wrist', slot: 'wrist', name, price, colors: { a, b: b || a, c: c || a } });
  W('band_red', 'سوار أحمر', 30, '#e53935');
  W('band_blue', 'سوار أزرق', 30, '#1e88e5');
  W('band_green', 'سوار أخضر', 30, '#43a047');
  W('band_egypt', 'سوار علم مصر', 60, '#ce1126', '#ffffff', '#000000');
  W('band_gold', 'سوار ذهبي', 100, '#ffc107');

  // ---------------- Headphones ----------------
  const HP = (id, name, price, band, ring) => add({ id, cat: 'phones', slot: 'phones', name, price, colors: { band, ring } });
  HP('phones_red', 'سماعات حمراء وسوداء', 0, '#1c1c22', '#e53935');
  HP('phones_white', 'سماعات بيضاء', 90, '#f5f5f5', '#90a4ae');
  HP('phones_blue', 'سماعات زرقاء', 90, '#0d47a1', '#4fc3f7');
  HP('phones_gold', 'سماعات ذهبية', 200, '#212121', '#ffc107');

  const byId = {};
  list.forEach((i) => (byId[i.id] = i));

  PK.Items = {
    list,
    byId,
    get: (id) => (id ? byId[id] || null : null),
    categories: [
      { id: 'vehicles', name: 'المركبات', icon: '🛹' },
      { id: 'hoodie', name: 'هوديز', icon: '🧥' },
      { id: 'tshirt', name: 'تيشيرتات', icon: '👕' },
      { id: 'pants', name: 'جوجر', icon: '👖' },
      { id: 'shoes', name: 'أحذية', icon: '👟' },
      { id: 'caps', name: 'قبعات', icon: '🧢' },
      { id: 'bags', name: 'حقائب', icon: '🎒' },
      { id: 'glasses', name: 'نظارات', icon: '🕶️' },
      { id: 'gloves', name: 'قفازات', icon: '🧤' },
      { id: 'wrist', name: 'أساور', icon: '⌚' },
      { id: 'phones', name: 'سماعات', icon: '🎧' },
    ],
    /** Slots that may be left empty. */
    optional: { cap: 1, glasses: 1, wrist: 1, vehicle: 1, backpack: 1 },
    kindName: { skate: 'لوح تزلج', bike: 'دراجة', scooter: 'سكوتر', moto: 'دراجة نارية', buggy: 'باجي', jetski: 'جت سكي', plane: 'طائرة' },
    kindIcon: { skate: '🛹', bike: '🚲', scooter: '🛴', moto: '🏍️', buggy: '🚙', jetski: '🛷', plane: '✈️' },
    /** Vehicles with an engine; the hero sits on them. */
    motor: { moto: 1, buggy: 1, jetski: 1, plane: 1 },

    /** Resolve an equipped map {slot:id} into the colour sets the renderer needs. */
    outfit(eq) {
      const g = (id, fb) => (byId[id] || byId[fb] || {}).colors || null;
      return {
        top: g(eq.top, 'hoodie_classic'),
        pants: g(eq.pants, 'pants_black'),
        shoes: g(eq.shoes, 'shoes_classic'),
        cap: eq.cap ? g(eq.cap) : null,
        backpack: eq.backpack ? g(eq.backpack) : null,
        glasses: eq.glasses ? g(eq.glasses) : null,
        gloves: g(eq.gloves, 'gloves_black'),
        wrist: eq.wrist ? g(eq.wrist) : null,
        phones: eq.phones ? g(eq.phones) : null,
      };
    },
  };
})();
