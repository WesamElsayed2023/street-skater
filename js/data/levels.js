/* =========================================================
   Level definitions.
   Chapter 1 (City) is hand-designed: 10 levels, each different.
   Chapters 2–5 use a seeded designer that follows the same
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
      ['sign', '← → أو A / D للحركة'],
      ['run', 520, 5],
      ['sign', 'المسافة أو ↑ للقفز'],
      ['hurdle', 46],
      ['run', 300, 3],
      ['gap', 130],
      ['run', 380, 4],
      ['sign', '↓ أو S للانزلاق تحت العوائق'],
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
      ['sign', 'اقترب من الجدار المخطط واستمر بالضغط → للتسلق'],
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
      ['sign', 'انزلق تحت الكرة أو انتظر تأرجحها'],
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
  };

  // Chapter flavour: weights for obstacle types
  const FLAVOR = {
    2: { mover: 3, bridge: 2, zone: 2, slide: 2, gap: 2, roofs: 2, falling: 1, pendulum: 1, spinner: 1, spikes: 2, wall: 1, hurdle: 2, high: 1 },
    3: { falling: 3, spikes: 3, zone: 2, wall: 2, roofs: 2, gap: 2, pendulum: 2, beam: 1, mover: 1, slide: 2, hurdle: 2, stairs: 2 },
    4: { bridge: 3, pendulum: 3, falling: 2, wall: 2, gap: 2, roofs: 2, mover: 2, spinner: 1, zone: 1, slide: 2, stairs: 1, high: 1 },
    5: { slide: 2, gap: 3, roofs: 3, falling: 2, mover: 2, spinner: 2, beam: 2, wall: 2, zone: 1, spikes: 2, bridge: 1, high: 1 },
  };
  const MIN_LV = { gap: 1, hurdle: 1, slide: 1, up: 1, spikes: 2, roofs: 2, wall: 2, mover: 3, falling: 3, zone: 3, stairs: 3, high: 3, spinner: 5, pendulum: 5, bridge: 5, beam: 6 };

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
    const count = l === 10 ? 20 : 6 + Math.round(l * 1.3);
    const tutorial = {
      1: [['sign', 'مرحباً بك في ' + PK.Chapters[c - 1].name + '!']],
      2: [['sign', 'تذكّر: القفزة المزدوجة والتسلق']],
    };
    if (tutorial[l]) ops.push(...tutorial[l]);
    if (l === 10 || l === 6) ops.push(['ride', 900]);
    let last = '';
    for (let i = 0; i < count; i++) {
      let kind;
      let guard = 0;
      do {
        kind = pool[Math.floor(r() * pool.length)];
      } while (kind === last && guard++ < 8);
      last = kind;
      ops.push(opFor(kind, l, r));
      if (r() < 0.45) ops.push(['run', 220 + Math.round(r() * 200)]);
      if (l >= 4 && i > 0 && i % 5 === 4 && i < count - 2) ops.push(['checkpoint']);
    }
    ops.push(['run', 260]);
    ops.push(['finish']);
    const tints = { 5: 'sunset', 8: 'night', 9: 'storm', 10: 'sunset' };
    return { name: NAMES[c][l - 1], seed: c * 100 + l, ops, tint: tints[l] || null };
  }

  const DIFF = ['تدريبي', 'تدريبي', 'أساسي', 'أساسي', 'متوسط', 'متوسط', 'متقدم', 'متقدم', 'صعب جداً', 'النهائي'];

  PK.Levels = {
    difficulty: (l) => DIFF[l - 1],
    get(c, l) {
      if (c === 1) return CITY[l - 1];
      return generate(c, l);
    },
  };
})();
