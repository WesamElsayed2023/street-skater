/* =========================================================
   Chapters — each chapter is a geographical location with its
   own palette, decorations, hazards, music and physics flavour.
   To add a chapter: append an entry here, add a painter set in
   render/environment.js (or reuse one) and levels in levels.js.
   ========================================================= */
PK.Chapters = [
  {
    id: 1, key: 'city', name: 'المدينة', sub: 'ناطحات السحاب والأسطح العالية',
    desc: 'اقفز بين أسطح ناطحات السحاب، تجنّب الكرات الهدّامة في مواقع البناء وتسلّق الجدران.',
    pal: {
      skyTop: '#2f7fd8', skyMid: '#73b7ef', skyBot: '#cdeeff', sun: '#fff4c9',
      cloud: '#ffffff', hazard: '#ff3d3d', accent: '#e53935', zone: '#59d7ff',
      top: '#cfd5dc', body: '#6c8097', spike: '#b8c2cc', fog: '#a9c8e6',
    },
    deco: ['tank', 'ac', 'billboard', 'antenna', 'lamp', 'vent', 'dish'],
    hazards: { zone: 'كهرباء', spike: 'أسلاك شائكة' },
    cloudSpeed: 12,
  },
  {
    id: 2, key: 'beach', name: 'الشاطئ', sub: 'رمال ذهبية ونخيل استوائي',
    desc: 'منصات خشبية فوق البحر، مسابح، مظلات وأمواج متحركة.',
    pal: {
      skyTop: '#1a9be0', skyMid: '#62cbf5', skyBot: '#d8f6ff', sun: '#fff7d6',
      cloud: '#ffffff', hazard: '#ff6b4a', accent: '#ff8f00', zone: '#ffd54f',
      top: '#f5dc9f', body: '#d9ac6b', spike: '#ff8a80', fog: '#9ee2f5',
    },
    deco: ['palm', 'umbrella', 'chair', 'ball', 'tower', 'pool'],
    hazards: { zone: 'بخار ساخن', spike: 'قنافذ بحر' },
    cloudSpeed: 9,
  },
  {
    id: 3, key: 'desert', name: 'الصحراء', sub: 'كثبان رملية وآثار قديمة',
    desc: 'آثار فرعونية، جسور خشبية وصخور متساقطة تحت شمس الصحراء.',
    pal: {
      skyTop: '#e98a3c', skyMid: '#f8c27a', skyBot: '#fff0cf', sun: '#fff3b0',
      cloud: '#fff6e6', hazard: '#ff5722', accent: '#d84315', zone: '#ff7043',
      top: '#f0c47c', body: '#c98d4b', spike: '#e0c9a6', fog: '#f7d7a3',
    },
    deco: ['cactus', 'rock', 'column', 'torch', 'pot', 'obelisk'],
    hazards: { zone: 'لهب', spike: 'أشواك' },
    cloudSpeed: 6,
  },
  {
    id: 4, key: 'forest', name: 'الغابة', sub: 'أشجار عملاقة وشلالات',
    desc: 'جسور معلّقة، أنهار وجذوع أشجار متأرجحة في قلب الغابة الخضراء.',
    pal: {
      skyTop: '#4aa3d8', skyMid: '#9ad4e8', skyBot: '#e4f7e1', sun: '#fffbe0',
      cloud: '#ffffff', hazard: '#8bc34a', accent: '#2e7d32', zone: '#aeea00',
      top: '#5fbf4a', body: '#7a5332', spike: '#a1887f', fog: '#bfe3c8',
    },
    deco: ['tree', 'bush', 'mushroom', 'log', 'flower', 'stump'],
    hazards: { zone: 'غاز سام', spike: 'أوتاد خشبية' },
    cloudSpeed: 8,
  },
  {
    id: 5, key: 'snow', name: 'جبال الثلج', sub: 'قمم مغطاة بالثلوج',
    desc: 'منصات جليدية زلقة، جسور ثلجية ومنتجع تزلج فوق القمم.',
    pal: {
      skyTop: '#4f7fc9', skyMid: '#9cc2ee', skyBot: '#eef6ff', sun: '#ffffff',
      cloud: '#f4f8ff', hazard: '#4fc3f7', accent: '#1565c0', zone: '#b3e5fc',
      top: '#ffffff', body: '#6f819c', spike: '#d6f1ff', fog: '#dceaff',
    },
    deco: ['pine', 'snowman', 'skis', 'sign', 'lamp', 'rock'],
    hazards: { zone: 'عاصفة ثلجية', spike: 'أنياب جليد' },
    cloudSpeed: 14,
    ice: true,
  },
  {
    id: 6, key: 'school', name: 'المدرسة', sub: 'فصول وساحات وملاعب',
    desc: 'اقفز فوق الكتب العملاقة، اعبر جسور الأقلام وتفادَ كرات السلة في ساحة المدرسة.',
    pal: {
      skyTop: '#2b8de0', skyMid: '#7cc6f5', skyBot: '#e6f6ff', sun: '#fff6d0',
      cloud: '#ffffff', hazard: '#ff7a1a', accent: '#f9a825', zone: '#7dff8a',
      top: '#e4d3b4', body: '#c9694a', spike: '#c5ced8', fog: '#bfe0f2',
    },
    deco: ['desk', 'board', 'books', 'globe', 'flag', 'locker'],
    hazards: { zone: 'تجربة كيمياء', spike: 'دبابيس' },
    cloudSpeed: 10,
  },
];
