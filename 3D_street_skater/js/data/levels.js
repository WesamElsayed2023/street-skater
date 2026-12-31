/* =========================================================
   Level definitions.
   Chapter 1 (City) is hand-designed: 10 levels, each different.
   Chapters 2–6 use a seeded designer that follows the same
   difficulty curve with chapter-flavoured obstacles, so every
   chapter is fully playable and easy to replace by hand later.

   Difficulty curve per chapter:
     1–2 tutorial · 3–4 basic · 5–6 intermediate · 7–8 advanced
     9 very hard · 10 chapter finale
   ========================================================= */
(function () {
  const U = PK.U;

  const CITY = [
    { name: 'الخطوة الأولى', seed: 101, ops: [
      ['start'],
      ['sign', 'W / ↑ للأمام  ·  A D يسار ويمين'],
      ['run', 520, 5],
      ['sign', 'المسافة للقفز'],
      ['hurdle', 46],
      ['run', 300, 3],
      ['gap', 130],
      ['run', 380, 4],
      ['sign', 'C أو X للانزلاق تحت العوائق'],
      ['slide', 220],
      ['run', 300, 3],
      ['sign', 'اضغط القفز مرتين = قفزة مزدوجة'],
      ['up', 190, 380, 4],
      ['run', 260, 2],
      ['gap', 170],
      ['run', 260, 3],
      ['finish'],
    ]},
    { name: 'سطح المدينة', seed: 102, ops: [
      ['start'],
      ['run', 300, 3],
      ['sign', 'استمر بالتقدم نحو الجدار المخطط لتتسلقه'],
      ['run', 200, 0],
      ['wall', 330, 420],
      ['run', 240, 3],
      ['sign', 'Shift للركض السريع والقفز أبعد'],
      ['run', 320, 3],
      ['gap', 250],
      ['checkpoint'],
      ['sign', 'تجنّب الأسلاك الشائكة!'],
      ['spikes', 120],
      ['slide', 300],
      ['down', 130, 320],
      ['gap', 180],
      ['hurdle', 60],
      ['finish'],
    ]},
    { name: 'قفزات الأسطح', seed: 103, ops: [
      ['start'],
      ['roofs', 4, 120, 180, 60],
      ['run', 260],
      ['sign', 'منصة متحركة – انتظر اللحظة المناسبة'],
      ['mover', 400, 'h', 0, 3.2, 150],
      ['run', 300],
      ['high', 4],
      ['slide', 260],
      ['gap', 200],
      ['up', 120, 320],
      ['roofs', 2, 140, 190, 50],
      ['finish'],
    ]},
    { name: 'موقع البناء', seed: 104, ops: [
      ['start'],
      ['wall', 340, 360],
      ['roofs', 3, 130, 190, 70],
      ['sign', 'المنصات المتشققة تسقط بعد لمسها!'],
      ['falling', 2, 110],
      ['run', 300],
      ['sign', 'انتظر انطفاء الكهرباء'],
      ['zone', 150, 2.4],
      ['checkpoint'],
      ['spikes', 160],
      ['up', 100, 300],
      ['down', 140, 280],
      ['mover', 380, 'v', 200, 3.0, 140],
      ['run', 300],
      ['hurdle', 70],
      ['finish'],
    ]},
    { name: 'الكرة الهدّامة', seed: 105, tint: 'sunset', ops: [
      ['start'],
      ['sign', 'اعبر بعد مرور الكرة'],
      ['pendulum', 320, 1.0, 2.6],
      ['run', 240],
      ['mover', 380, 'v', 210, 3.2, 140],
      ['gap', 210],
      ['slide', 320],
      ['spinner', 120, 2.0],
      ['checkpoint'],
      ['roofs', 4, 140, 200, 80],
      ['wall', 360, 340],
      ['falling', 3, 120],
      ['run', 260],
      ['hurdle', 60],
      ['finish'],
    ]},
    { name: 'الجسور المتحركة', seed: 106, ops: [
      ['start'],
      ['ride', 1100],
      ['bridge', 560, 4.0],
      ['zone', 140, 2.2, 0],
      ['zone', 140, 2.2, 1.1],
      ['spikes', 200],
      ['checkpoint'],
      ['beam', 195, 1.1],
      ['mover', 430, 'h', 0, 2.8, 140],
      ['stairs', 3, 80, 180],
      ['gap', 240],
      ['high', 5],
      ['roofs', 2, 150, 200, 60],
      ['finish'],
    ]},
    { name: 'رياح الأبراج', seed: 107, ops: [
      ['start'],
      ['roofs', 5, 160, 240, 100],
      ['spinner', 125, 2.4],
      ['pendulum', 330, 1.05, 2.4],
      ['checkpoint'],
      ['falling', 4, 130],
      ['run', 200],
      ['wall', 380, 320],
      ['zone', 200, 2.0],
      ['mover', 400, 'v', 230, 2.8, 130],
      ['slide', 360],
      ['spikes', 180],
      ['checkpoint'],
      ['bridge', 620, 3.6],
      ['gap', 230],
      ['finish'],
    ]},
    { name: 'ليلة النيون', seed: 108, tint: 'night', ops: [
      ['start'],
      ['zone', 150, 1.8, 0],
      ['zone', 150, 1.8, 0.9],
      ['falling', 3, 140],
      ['spinner', 130, 2.8],
      ['checkpoint'],
      ['beam', 200, 1.3],
      ['gap', 260],
      ['wall', 400, 300],
      ['roofs', 4, 160, 230, 90],
      ['checkpoint'],
      ['pendulum', 320, 1.1, 2.2],
      ['pendulum', 320, 1.1, 2.0],
      ['mover', 440, 'h', 0, 2.4, 130],
      ['slide', 300],
      ['spikes', 220],
      ['finish'],
    ]},
    { name: 'التحدي الأصعب', seed: 109, tint: 'storm', ops: [
      ['start'],
      ['roofs', 5, 180, 260, 110],
      ['falling', 5, 140],
      ['checkpoint'],
      ['spinner', 130, 2.9],
      ['spinner', 130, -3.1],
      ['wall', 420, 300],
      ['zone', 210, 1.7],
      ['mover', 420, 'v', 240, 2.6, 120],
      ['checkpoint'],
      ['pendulum', 330, 1.15, 2.0],
      ['beam', 200, 1.4],
      ['gap', 280],
      ['bridge', 700, 3.2],
      ['checkpoint'],
      ['falling', 4, 150],
      ['high', 5],
      ['slide', 400],
      ['spikes', 240],
      ['finish'],
    ]},
    { name: 'قمة البرج – النهائي', seed: 110, tint: 'sunset', ops: [
      ['start'],
      ['sign', 'النهائي! أثبت أنك بطل الباركور'],
      ['ride', 900],
      ['roofs', 4, 160, 230, 90],
      ['wall', 360, 320],
      ['checkpoint'],
      ['pendulum', 330, 1.1, 2.3],
      ['spinner', 130, 2.6],
      ['falling', 4, 140],
      ['checkpoint'],
      ['beam', 200, 1.3],
      ['zone', 160, 1.9, 0],
      ['zone', 160, 1.9, 0.95],
      ['mover', 420, 'v', 240, 2.7, 130],
      ['wall', 420, 300],
      ['checkpoint'],
      ['bridge', 640, 3.4],
      ['gap', 260],
      ['slide', 340],
      ['high', 6],
      ['finish'],
    ]},
  ];

  const NAMES = {
    2: ['أمواج الصباح', 'الممشى الخشبي', 'قفزات المظلات', 'المسبح الكبير', 'جزيرة النخيل', 'الأرصفة العائمة', 'برج المنقذ', 'عاصفة استوائية', 'المد العالي', 'نهائي الشاطئ'],
    3: ['أول الكثبان', 'الجسر الخشبي', 'بوابة الآثار', 'وادي الصخور', 'معبد الشمس', 'البساط الطائر', 'ممر المسلات', 'سراب الظهيرة', 'عاصفة رملية', 'نهائي الهرم'],
    4: ['درب الأشجار', 'الجسر المعلّق', 'ضفة النهر', 'جذوع متأرجحة', 'الشلال الكبير', 'قمم الأشجار', 'كهف الطحالب', 'غابة الضباب', 'الغابة المظلمة', 'نهائي الغابة'],
    5: ['أول الثلوج', 'منتجع التزلج', 'الجسر الجليدي', 'منحدر الصنوبر', 'الكهف المتجمد', 'التلفريك', 'الشلال المتجمد', 'رياح القمة', 'العاصفة الثلجية', 'نهائي القمة'],
    6: ['جرس الصباح', 'ساحة المدرسة', 'ممر الفصول', 'حصة الرياضة', 'المكتبة الكبيرة', 'مختبر العلوم', 'سطح المدرسة', 'رحلة الباص', 'يوم الاختبار', 'نهائي حفل التخرّج'],
  };

  // Chapter flavour: weights for obstacle types
  const FLAVOR = {
    2: { mover: 3, bridge: 2, zone: 2, slide: 2, gap: 2, roofs: 2, falling: 1, pendulum: 1, spinner: 1, spikes: 2, wall: 1, hurdle: 2, high: 1 },
    3: { falling: 3, spikes: 3, zone: 2, wall: 2, roofs: 2, gap: 2, pendulum: 2, beam: 1, mover: 1, slide: 2, hurdle: 2, stairs: 2 },
    4: { bridge: 3, pendulum: 3, falling: 2, wall: 2, gap: 2, roofs: 2, mover: 2, spinner: 1, zone: 1, slide: 2, stairs: 1, high: 1 },
    5: { slide: 2, gap: 3, roofs: 3, falling: 2, mover: 2, spinner: 2, beam: 2, wall: 2, zone: 1, spikes: 2, bridge: 1, high: 1 },
    6: { hurdle: 3, slide: 3, stairs: 2, gap: 2, roofs: 2, mover: 2, falling: 2, zone: 2, spikes: 2, spinner: 2, wall: 1, pendulum: 1, beam: 1, bridge: 1, high: 1 },
  };
  const MIN_LV = { gap: 1, hurdle: 1, slide: 1, up: 1, spikes: 2, roofs: 2, wall: 2, mover: 3, falling: 3, zone: 3, stairs: 3, high: 3, spinner: 5, pendulum: 5, bridge: 5, beam: 6 };

  // Moving through the landscape: hills, groves and winding trails
  function natural(i, l, r) {
    const kinds = l < 2 ? ['hills', 'grove'] : ['hills', 'grove', 'trail'], kind = kinds[i % kinds.length];
    if (kind === 'hills') return ['hills', 2 + (l > 5 ? 1 : 0), 90 + l * 5 + Math.round(r() * 25)];
    if (kind === 'grove') return ['grove', 4 + Math.round(l * 0.35), 215 - l * 5];
    return ['trail', 3 + Math.round(l * 0.2), 270];
  }
  // The hand-made city levels: every second jump becomes a natural section, and some are added
  const JUMPS = { gap: 1, roofs: 1, falling: 1, up: 1, stairs: 1, mover: 1, bridge: 1 };
  function greener(def, l) {
    const r = U.rng(def.seed * 3 + 1), ops = []; let n = 0, jumps = 0, since = 0;
    def.ops.forEach((op, i) => {
      const taught = i > 0 && def.ops[i - 1][0] === 'sign';
      if (JUMPS[op[0]] && !taught && ++jumps % 2 === 0) { ops.push(natural(n++, l, r)); since = 0; return; }
      if (since >= 4 && !taught && op[0] !== 'finish') { ops.push(natural(n++, l, r)); since = 0; }
      ops.push(op); since++;
    });
    while (n < 3) ops.splice(ops.length - 1, 0, natural(n++, l, r));
    return Object.assign({}, def, { ops });
  }

  function opFor(kind, d, r) {
    const k = d / 10; // 0.1 .. 1
    const R = (a, b) => Math.round(a + (b - a) * (k * 0.75 + r() * 0.25));
    switch (kind) {
      case 'gap': return ['gap', R(120, 270)];
      case 'hurdle': return ['hurdle', R(40, 75)];
      case 'slide': return ['slide', R(200, 400)];
      case 'up': return ['up', R(80, 200), 320];
      case 'spikes': return ['spikes', R(100, 230)];
      case 'roofs': return ['roofs', 2 + Math.round(k * 3), R(110, 170), R(160, 250), R(40, 110)];
      case 'wall': return ['wall', R(320, 420), 320];
      case 'mover': return ['mover', R(360, 440), r() < 0.5 ? 'h' : 'v', R(180, 240), U.lerp(3.4, 2.4, k), R(160, 120)];
      case 'falling': return ['falling', 2 + Math.round(k * 3), R(100, 150)];
      case 'zone': return ['zone', R(130, 210), U.lerp(2.6, 1.7, k), r() * 2];
      case 'stairs': return ['stairs', 3, R(60, 95), 180];
      case 'high': return ['high', 4 + Math.round(k * 2)];
      case 'spinner': return ['spinner', R(110, 130), (r() < 0.5 ? 1 : -1) * U.lerp(1.9, 3.0, k)];
      case 'pendulum': return ['pendulum', 320, U.lerp(0.95, 1.15, k), U.lerp(2.7, 2.0, k)];
      case 'bridge': return ['bridge', R(520, 700), U.lerp(4.2, 3.2, k)];
      case 'beam': return ['beam', R(185, 200), U.lerp(1.0, 1.4, k)];
    }
    return ['run', 300];
  }

  function generate(c, l) {
    const r = U.rng(c * 1000 + l * 37 + 5);
    const ops = [['start']];
    const fl = FLAVOR[c] || FLAVOR[2];
    const pool = [];
    for (const kind in fl) if ((MIN_LV[kind] || 1) <= l) for (let i = 0; i < fl[kind]; i++) pool.push(kind);
    if (l <= 2) pool.push('gap', 'hurdle', 'up', 'slide');
    const count = l === 10 ? 18 : 6 + l;
    const tutorial = {
      1: [['sign', 'مرحباً بك في ' + PK.Chapters[c - 1].name + '!']],
      2: [['sign', 'تذكّر: القفزة المزدوجة والتسلق']],
    };
    if (tutorial[l]) ops.push(...tutorial[l]);
    if (l === 10 || l === 6) ops.push(['ride', 900]);
    let last = '', nat = c + l;
    for (let i = 0; i < count; i++) {
      if (i % 2 === 0) { ops.push(natural(nat++, l, r)); continue; } // half of every level is hills, groves and trails
      let kind;
      let guard = 0;
      do {
        kind = pool[Math.floor(r() * pool.length)];
      } while (kind === last && guard++ < 8);
      last = kind;
      ops.push(opFor(kind, l, r));
      if (r() < 0.45) ops.push(['run', 220 + Math.round(r() * 200)]);
      if (l >= 2 && i % 4 === 3 && i < count - 2) ops.push(['checkpoint']);
    }
    ops.push(['run', 260]);
    ops.push(['finish']);
    const tints = { 5: 'sunset', 8: 'night', 9: 'storm', 10: 'sunset' };
    return { name: NAMES[c][l - 1], seed: c * 100 + l, ops, tint: tints[l] || null };
  }

  // Every level goes on after its original course: hills, groves and winding trails to steer
  // through, a riding road for the vehicles, a golden gift and a few familiar obstacles.
  const EXTRA = { hurdle: 1, slide: 1, gap: 1, spikes: 1, zone: 1, falling: 1, spinner: 1, pendulum: 1 };
  function longer(def, c, l) {
    const r = U.rng(def.seed * 13 + 9), ops = def.ops.filter((o) => o[0] !== 'finish'), pool = [];
    const fl = FLAVOR[c] || FLAVOR[2];
    for (const kind in fl) if (EXTRA[kind] && MIN_LV[kind] <= l) for (let i = 0; i < fl[kind]; i++) pool.push(kind);
    const n = 5 + Math.round(l * 0.55), mid = n >> 1;
    let last = '';
    ops.push(['checkpoint'], ['ride', 1000 + l * 40]);
    for (let i = 0; i < n; i++) {
      ops.push(natural(c + l + i, l, r));
      if (i % 2) {
        let kind, guard = 0;
        do kind = pool[Math.floor(r() * pool.length)]; while (kind === last && guard++ < 8);
        last = kind; ops.push(opFor(kind, l, r));
      }
      if (i === mid) ops.push(...(l <= 2 ? [['sign', '🎁 الهدية الذهبية تضاعف رصيدك!']] : []), ['gift']);
      else if (i % 3 === 2 && i < n - 1) ops.push(['checkpoint']);
    }
    ops.push(['run', 560], ['finish']); // a clear view of the name banner
    return Object.assign({}, def, { ops });
  }

  // Parkour that belongs to one chapter only, harder and longer from level to level.
  // [op, its sign the first time it appears]
  const lerpL = (a, b, l) => Math.round(U.lerp(a, b, (l - 1) / 9));
  const SPECIAL = {
    1: [
      [(l) => ['fans', l > 6 ? 2 : 1, lerpL(230, 310, l)], 'قف على المروحة لتقذفك إلى الأعلى'],
      [(l) => ['girders', 2 + Math.round(l / 3), lerpL(70, 120, l), lerpL(110, 74, l)], 'عوارض ضيقة – وجّه خطواتك'],
    ],
    2: [[(l) => ['sea', lerpL(2900, 4700, l), lerpL(95, 145, l)], null]],
    3: [
      [(l) => ['boulders', lerpL(1200, 1700, l), lerpL(190, 330, l), l > 6 ? 3 : l > 3 ? 1 : 0], 'صخور متدحرجة! بدّل مسارك'],
      [(l) => ['pillars', 3 + Math.round(l / 2.5), lerpL(85, 135, l), lerpL(125, 88, l)], 'اقفز فوق الأعمدة القديمة'],
    ],
    4: [
      [(l) => ['mushrooms', 2 + Math.round(l / 4), lerpL(140, 215, l), lerpL(100, 190, l)], 'الفطر العملاق يقفز بك عالياً'],
      [(l) => ['lilies', 4 + Math.round(l / 2), lerpL(75, 115, l), lerpL(50, 110, l)], 'أوراق الزنبق تغرق – لا تتوقف!'],
    ],
    5: [
      [(l) => ['floes', 3 + Math.round(l / 2.5), lerpL(70, 115, l), U.lerp(6, 3.8, (l - 1) / 9)], 'الجليد يطفو ويتحرك – وقّت قفزتك'],
      [(l) => ['icicles', 3 + Math.round(l / 2.5), U.lerp(3.2, 2.3, (l - 1) / 9)], 'ابتعد عن الظل الأحمر!'],
    ],
    6: [
      [(l) => ['books', 3 + Math.round(l / 2), lerpL(75, 120, l), lerpL(130, 96, l)], 'اقفز فوق الكتب واعبر جسور الأقلام'],
      [(l) => ['balls', lerpL(1200, 1700, l), lerpL(210, 330, l), l > 6 ? 3 : l > 3 ? 1 : 0], 'كرات سلة! مرّ من تحتها أو بدّل مسارك'],
    ],
  };
  function special(def, c, l) {
    const list = SPECIAL[c]; if (!list) return def;
    const n = c === 2 ? (l > 5 ? 2 : 1) : l === 1 ? 2 : l < 5 ? 3 : 4, ops = def.ops.slice(), len = ops.length;
    // spread over the level, last one first so that the places stay right
    for (let i = n - 1; i >= 0; i--) {
      const s = list[(i + l) % list.length], first = i < list.length;
      let at = Math.max(3, Math.round(((i + 0.45) / n) * (len - 5)));
      while (ops[at - 1][0] === 'sign' || ops[at - 1][0] === 'gift') at++; // a sign belongs to what follows it
      const add = c === 2 ? [['run', 240]] : [['checkpoint'], ...(first && l < 4 ? [['sign', s[1]]] : []), ['run', 260, 2]];
      ops.splice(at, 0, ...add, s[0](l), ['run', 260, 2]);
    }
    return Object.assign({}, def, { ops });
  }

  const DIFF = ['تدريبي', 'تدريبي', 'أساسي', 'أساسي', 'متوسط', 'متوسط', 'متقدم', 'متقدم', 'صعب جداً', 'النهائي'];

  PK.Levels = {
    difficulty: (l) => DIFF[l - 1],
    get(c, l) {
      return special(longer(c === 1 ? greener(CITY[l - 1], l) : generate(c, l), c, l), c, l);
    },
  };
})();
