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
  V('skate_basic', 'skate', 1, 'لوح تزلج أساسي', 300, { deck: '#e53935', accent: '#ffffff', wheel: '#ffe082' }, 1.25, 0, 1.0, 'لوح خفيف للانطلاق في الشوارع.');
  V('skate_pro', 'skate', 2, 'لوح تزلج احترافي', 700, { deck: '#1e88e5', accent: '#ffca28', wheel: '#ffffff' }, 1.35, 70, 1.04, 'عجلات أسرع وجاذبية للعملات القريبة.');
  V('skate_premium', 'skate', 3, 'لوح تزلج فاخر', 1200, { deck: '#212121', accent: '#00e5ff', wheel: '#00e5ff' }, 1.45, 120, 1.08, 'إضاءة نيون وجاذبية قوية للعملات.');
  V('bike_basic', 'bike', 1, 'دراجة أساسية', 800, { frame: '#43a047', accent: '#ffffff', tire: '#2b2b2b' }, 1.4, 40, 0.95, 'دراجة مدينة متينة وسريعة.');
  V('bike_sport', 'bike', 2, 'دراجة رياضية', 1500, { frame: '#e53935', accent: '#212121', tire: '#1b1b1b' }, 1.52, 90, 0.98, 'إطار خفيف لسرعات عالية.');
  V('bike_mtb', 'bike', 3, 'دراجة جبلية احترافية', 2500, { frame: '#ff6f00', accent: '#263238', tire: '#111111' }, 1.62, 140, 1.05, 'إطارات عريضة وتعليق أمامي لكل التضاريس.');
  V('scooter_basic', 'scooter', 1, 'سكوتر أساسي', 1000, { body: '#8e24aa', accent: '#e0e0e0', wheel: '#ffffff' }, 1.32, 50, 1.0, 'سكوتر عملي للمسافات الطويلة.');
  V('scooter_sport', 'scooter', 2, 'سكوتر رياضي', 2000, { body: '#00897b', accent: '#ffeb3b', wheel: '#212121' }, 1.48, 100, 1.04, 'قفزات أعلى وتحكم ممتاز.');
  V('scooter_premium', 'scooter', 3, 'سكوتر فاخر', 3500, { body: '#ffb300', accent: '#212121', wheel: '#ff3d00' }, 1.62, 160, 1.1, 'أسرع مركبة في اللعبة مع مغناطيس عملات ضخم.');

  // ---------------- Tops: hoodies (with vest) & t-shirts ----------------
  const H = (id, name, price, main, vest, sleeve, logo) =>
    add({ id, cat: 'hoodie', slot: 'top', name, price, colors: { main, vest, sleeve, logo, type: 'hoodie' } });
  H('hoodie_classic', 'الهودي الأحمر الأصلي', 0, '#d32f2f', '#1c1c22', '#d9d9de', '#ffffff');
  H('hoodie_ocean', 'هودي المحيط', 250, '#1e88e5', '#0d1b2a', '#e3f2fd', '#ffffff');
  H('hoodie_jungle', 'هودي الغابة', 250, '#2e7d32', '#1b1b1b', '#c8e6c9', '#ffffff');
  H('hoodie_sunset', 'هودي الغروب', 350, '#fb8c00', '#263238', '#fff3e0', '#ffffff');
  H('hoodie_royal', 'الهودي الملكي', 450, '#6a1b9a', '#151515', '#ffd54f', '#ffd54f');
  H('hoodie_shadow', 'هودي الظل', 600, '#232326', '#b71c1c', '#45454a', '#e53935');
  H('hoodie_pharaoh', 'هودي الفرعون', 800, '#0d47a1', '#f9a825', '#ffe082', '#f9a825');
  H('hoodie_gold', 'الهودي الذهبي الأسطوري', 1200, '#ffb300', '#3e2723', '#fff8e1', '#3e2723');

  const T = (id, name, price, main, logo, stripe) =>
    add({ id, cat: 'tshirt', slot: 'top', name, price, colors: { main, logo, stripe, type: 'tee', sleeve: main } });
  T('tee_white', 'تيشيرت أبيض رياضي', 150, '#f4f4f4', '#e53935');
  T('tee_red', 'تيشيرت أحمر', 150, '#e53935', '#ffffff');
  T('tee_sky', 'تيشيرت سماوي', 180, '#4fc3f7', '#0d47a1');
  T('tee_lime', 'تيشيرت ليموني', 200, '#c0ca33', '#1b5e20');
  T('tee_black', 'تيشيرت أسود', 200, '#1f1f24', '#ffca28');
  T('tee_stripe', 'تيشيرت مخطط', 320, '#ffffff', '#1565c0', '#1565c0');

  // ---------------- Pants (joggers) ----------------
  const P = (id, name, price, main, stripe) => add({ id, cat: 'pants', slot: 'pants', name, price, colors: { main, stripe } });
  P('pants_black', 'جوجر أسود بخطوط حمراء', 0, '#1d1d22', '#e53935');
  P('pants_grey', 'جوجر رمادي', 200, '#7a7a80', '#222222');
  P('pants_navy', 'جوجر كحلي', 220, '#1a237e', '#ffffff');
  P('pants_red', 'جوجر أحمر', 300, '#b71c1c', '#111111');
  P('pants_camo', 'جوجر عسكري', 350, '#556b2f', '#c5b358');
  P('pants_white', 'جوجر أبيض', 420, '#eceff1', '#1e88e5');

  // ---------------- Sneakers ----------------
  const SH = (id, name, price, upper, accent, sole, dark) => add({ id, cat: 'shoes', slot: 'shoes', name, price, colors: { upper, accent, sole, dark } });
  SH('shoes_classic', 'حذاء رياضي كلاسيكي', 0, '#f1f1f3', '#e53935', '#ffffff', '#2b2b30');
  SH('shoes_blue', 'حذاء أزرق سريع', 250, '#e3f2fd', '#1e88e5', '#ffffff', '#0d47a1');
  SH('shoes_red', 'حذاء أحمر ناري', 300, '#e53935', '#ffffff', '#ffffff', '#7f0000');
  SH('shoes_purple', 'حذاء بنفسجي', 300, '#ede7f6', '#7e57c2', '#ffffff', '#311b92');
  SH('shoes_neon', 'حذاء نيون', 380, '#212121', '#76ff03', '#76ff03', '#000000');
  SH('shoes_gold', 'حذاء أسود ذهبي', 650, '#1b1b1b', '#ffc107', '#ffc107', '#000000');

  // ---------------- Caps ----------------
  const C = (id, name, price, main, brim, reverse) => add({ id, cat: 'caps', slot: 'cap', name, price, colors: { main, brim, reverse: !!reverse } });
  C('cap_red', 'كاب أحمر', 120, '#d32f2f', '#1c1c22');
  C('cap_black', 'كاب أسود', 150, '#1f1f24', '#e53935', true);
  C('cap_blue', 'كاب أزرق', 150, '#1e88e5', '#ffffff');
  C('cap_camo', 'كاب عسكري مقلوب', 250, '#556b2f', '#33421c', true);
  C('cap_gold', 'كاب ذهبي', 400, '#ffb300', '#3e2723');

  // ---------------- Backpacks ----------------
  const B = (id, name, price, main, accent) => add({ id, cat: 'bags', slot: 'backpack', name, price, colors: { main, accent } });
  B('bag_black', 'حقيبة سوداء', 0, '#1c1c22', '#e53935');
  B('bag_red', 'حقيبة حمراء', 200, '#c62828', '#212121');
  B('bag_blue', 'حقيبة زرقاء', 200, '#1565c0', '#ffca28');
  B('bag_neon', 'حقيبة نيون', 300, '#2b2b2b', '#76ff03');
  B('bag_gold', 'حقيبة ذهبية', 700, '#ffb300', '#4e342e');

  // ---------------- Sunglasses ----------------
  const G = (id, name, price, lens, frame, style) => add({ id, cat: 'glasses', slot: 'glasses', name, price, colors: { lens, frame, style } });
  G('glasses_black', 'نظارة شمسية سوداء', 150, '#111111', '#222222', 'round');
  G('glasses_aviator', 'نظارة طيار ذهبية', 300, '#5d4037', '#ffc107', 'aviator');
  G('glasses_sport', 'نظارة رياضية حمراء', 250, '#ff5252', '#212121', 'visor');
  G('glasses_neon', 'نظارة نيون زرقاء', 300, '#00e5ff', '#1a237e', 'visor');

  // ---------------- Gloves ----------------
  const GL = (id, name, price, main, accent) => add({ id, cat: 'gloves', slot: 'gloves', name, price, colors: { main, accent } });
  GL('gloves_black', 'قفازات سوداء', 0, '#1d1d22', '#e53935');
  GL('gloves_red', 'قفازات حمراء', 120, '#d32f2f', '#212121');
  GL('gloves_white', 'قفازات بيضاء', 150, '#f5f5f5', '#1e88e5');
  GL('gloves_blue', 'قفازات زرقاء', 150, '#1565c0', '#ffffff');
  GL('gloves_gold', 'قفازات ذهبية', 400, '#ffb300', '#3e2723');

  // ---------------- Wristbands ----------------
  const W = (id, name, price, a, b, c) => add({ id, cat: 'wrist', slot: 'wrist', name, price, colors: { a, b: b || a, c: c || a } });
  W('band_red', 'سوار أحمر', 80, '#e53935');
  W('band_blue', 'سوار أزرق', 80, '#1e88e5');
  W('band_green', 'سوار أخضر', 80, '#43a047');
  W('band_egypt', 'سوار علم مصر', 150, '#ce1126', '#ffffff', '#000000');
  W('band_gold', 'سوار ذهبي', 250, '#ffc107');

  // ---------------- Headphones ----------------
  const HP = (id, name, price, band, ring) => add({ id, cat: 'phones', slot: 'phones', name, price, colors: { band, ring } });
  HP('phones_red', 'سماعات حمراء وسوداء', 0, '#1c1c22', '#e53935');
  HP('phones_white', 'سماعات بيضاء', 220, '#f5f5f5', '#90a4ae');
  HP('phones_blue', 'سماعات زرقاء', 220, '#0d47a1', '#4fc3f7');
  HP('phones_gold', 'سماعات ذهبية', 500, '#212121', '#ffc107');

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
    kindName: { skate: 'لوح تزلج', bike: 'دراجة', scooter: 'سكوتر' },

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
