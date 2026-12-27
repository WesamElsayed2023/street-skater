# باركور ياسين – مغامرة حول العالم

A browser parkour adventure game. The menus are in Arabic.
فكرة وتصميم اللعبة: **ياسين وسام السيد**

## How to run

**Option 1 (simplest):** double-click `index.html`. The game opens in your browser. No install and no internet needed. The Cairo font loads when you're online; otherwise a system Arabic font is used.

**Option 2 (local server):**
```
node serve.js
```
Then open http://localhost:8123

## Controls

| Action | Keyboard | Mobile |
|---|---|---|
| Move forward / back | → / D, ← / A | ▶ ◀ |
| Jump (press twice for a double jump) | Space / ↑ / W | ⤒ |
| Slide | ↓ / S | ⤓ |
| Sprint | Shift | ⚡ |
| Ride / get off vehicle | E | 🛹 |
| Climb | Hold toward the striped wall | Hold ▶ |
| Pause | Esc / P | ⏸ |

## Features
- 5 chapters with 10 levels each. Chapter 1 (the City) is hand-designed; chapters 2–5 are generated from the same difficulty curve, each with its own obstacles.
- Obstacles: gaps, moving platforms (horizontal and vertical), moving bridges, falling platforms, spinning bars, rotating beams, wrecking balls, electric/danger zones, spikes, low barriers you slide under, and walls you climb. Longer levels have checkpoints.
- Coins (including big 5-coin ones), stars, completion bonuses and a performance rating at the end of each level.
- A shop with 9 vehicles that work in gameplay (speed, coin magnet, boost pads) and 50+ clothing items and accessories, with a live preview before buying.
- Synthesized sound effects and music for each chapter, with volume and mute settings.
- Everything is saved in localStorage.

## Code structure
```
index.html            entry point
css/style.css         design system and screens
js/core/              util, save (storage), audio, input
js/data/              chapters, shop items, level definitions
js/game/              levelBuilder, player physics, engine (loop, hazards, camera)
js/render/            character, vehicles, environment, icons, preview
js/ui/ui.js           Arabic menus, shop, HUD, overlays
js/main.js            boot
```

**To add a chapter:**
1. Add an entry in `js/data/chapters.js`.
2. Add its painters in `PAINT` in `js/render/environment.js`.
3. Add its levels in `js/data/levels.js` (hand-written `ops`, or the generator).

Levels are written as short lists of segments, for example `['gap', 180]`, `['wall', 340]` or `['pendulum', 320, 1.0, 2.6]`.

## الشخصية ثلاثية الأبعاد
- صورة الشخصية الأصلية في `assets/character/` (`sheet.webp` هي الصورة الكاملة، ومنها قُصَّت `body.png` و`head_*.png` بخلفية شفافة).
- هذه الصور مضمّنة داخل `js/data/charAssets.js` حتى تعمل اللعبة بفتح `index.html` مباشرة.
- `js/render/character3d.js` يقسّم الصورة إلى أجزاء (رأس، جذع، ذراعان، فخذان، ساقان) تتحرك عند المفاصل لعمل كل الحركات، ويلوّن الملابس حسب ما تشتريه من المتجر مع الحفاظ على الإضاءة والتظليل ثلاثي الأبعاد.
- تعابير الوجه (ابتسامة، تركيز، دهشة) مأخوذة من الصورة الأصلية.

## العملات
تُضاف العملات إلى رصيدك فور جمعها وتُحفظ، حتى لو خسرت أو خرجت من المرحلة. مكافآت إنهاء المرحلة تُضاف فوقها.

## الهاتف والتابلت والكمبيوتر
- **الهاتف والتابلت:** تظهر أزرار التحكم تلقائياً (يسار، يمين، قفز، انزلاق، سرعة، ركوب). يمكن الضغط بإصبعين معاً، وتحريك الإصبع من ◀ إلى ▶ بدون رفعه. زر ⛶ يفتح ملء الشاشة ويحاول قلب الشاشة أفقياً.
- **الكمبيوتر:** التحكم بلوحة المفاتيح. إذا كانت الشاشة تعمل باللمس تظهر الأزرار عند أول لمسة. يمكن تشغيلها أو إخفاؤها من الإعدادات.
- حجم اللعبة والقوائم والأزرار يتغير حسب حجم الشاشة، أفقياً أو عمودياً.

## الموسيقى
تبدأ موسيقى شاشة البداية تلقائياً عند فتح اللعبة إذا سمح المتصفح بذلك. وإذا منعها المتصفح (كما تفعل معظم المتصفحات في أول زيارة) تظهر شاشة "اضغط في أي مكان للبدء"، وتبدأ الموسيقى مع أول لمسة.
