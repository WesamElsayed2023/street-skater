# باركور ياسين 3D – مغامرة حول العالم

A third-person 3D browser parkour adventure (WebGL 2). The original 2D game lives one folder up and is unchanged. The menus are in Arabic.
فكرة وتصميم اللعبة: **ياسين وسام السيد**

## How to run

**Option 1 (simplest):** double-click `index.html`. The game opens in your browser. No install and no internet needed. The Cairo font loads when you're online; otherwise a system Arabic font is used.

**Option 2 (local server):**
```
node serve.js
```
Then open http://localhost:8124

## Controls

| Action | Keyboard / mouse | Mobile |
|---|---|---|
| Run forward / back | W / ↑, S / ↓ | joystick |
| Move across the street | A / ←, D / → | joystick |
| Jump (press twice for a double jump) | Space | ⤒ |
| Slide | C / X | ⤓ |
| Sprint | Shift | ⚡ |
| Ride / get off vehicle | E | 🛹 |
| Change to another vehicle you own | Q (next one) or 🛵 (choose) | 🛵 |
| Fly the airplane | hold Space to climb, let go to glide, C to dive | hold ⤒ / ⤓ |
| Climb | Run into the striped wall | same |
| Change camera (behind / in front / side) | V or 🎥 | 🎥 |
| Look around | drag the mouse | drag |
| Pause | Esc / P | ⏸ |

## Features
- 6 chapters with 10 levels each. Chapter 1 (the City) is hand-designed; chapters 2–6 are generated from the same difficulty curve, each with its own obstacles.
- 3D street built from thousands of instanced copies (bricks, windows, balconies, lamps, railings), PBR stone / rust / scratched metal baked at start-up, glowing signs and windows with bloom, light shafts through the air, and film colour grading.
- Picture quality (auto / low / medium / high) is in the settings; auto follows the frame rate.
- Obstacles: gaps, moving platforms (horizontal and vertical), moving bridges, falling platforms, spinning bars, rotating beams, wrecking balls, electric/danger zones, spikes, low barriers you slide under, and walls you climb. Longer levels have checkpoints.
- Parkour that only one chapter has, harder from level to level:
  - **City:** roof fans that throw you up to high ledges, and narrow steel girders.
  - **Beach:** a sea crossing. Any jet ski from the shop (from 300 coins) rides on the water, with ramps, log booms, buoys and boost pads; you get on by itself at the dock. Without a jet ski, jump along the floating rafts.
  - **Desert:** rolling boulders, and the tops of old columns.
  - **Forest:** bouncy giant mushrooms, and lily pads that sink under you.
  - **Snow:** drifting ice floes, and icicles that fall where the ground glows red.
  - **School:** stacks of giant books joined by pencil bridges, and basketballs that bounce toward you.
- Coins (including big 5-coin ones), stars, completion bonuses and a performance rating at the end of each level.
- A shop with 18 vehicles, one of them a small airplane that flies over everything, that work in gameplay (speed, coin magnet, boost pads) and 50+ clothing items and accessories, with a live preview before buying.
- Synthesized sound effects and music for each chapter, with volume and mute settings.
- Everything is saved in localStorage.

## Code structure
```
index.html            entry point
css/style.css         design system and screens
js/core/              util, save (storage), audio, input
js/data/              chapters, shop items, level definitions
js/game/              levelBuilder, player physics (x, y and z), engine (loop, hazards)
js/gfx/textures.js    procedural PBR materials
js/gfx/world.js       street, buildings, obstacles, weather, per-chapter mood
js/gfx/school.js      the school campus: classrooms, buses, desks, pencil fence, students
js/gfx/extras.js      the parkour that belongs to one chapter (sea, fans, boulders...)
js/gfx/character3d.js the 3D hero in the game: clips, blending, shop outfits
js/gfx/hero.js        vehicles, shared shapes, and a simple stand-in hero
Character/            the rigged character (GLB, scripts, textures, viewer, docs)
js/gfx/post.js        volumetric light, bloom, colour grading
js/gfx/stage.js       renderer, quality levels, camera, menu preview
js/render/            hero poses, 2D art for menus and icons, preview
js/vendor/            three.js r170 (MIT, see three.LICENSE.txt)
js/ui/ui.js           Arabic menus, shop, HUD, overlays
js/main.js            boot
```

**To add a chapter:**
1. Add an entry in `js/data/chapters.js`.
2. Add its painters in `PAINT` in `js/render/environment.js` (menu card) and its look in the tables at the top of `js/gfx/world.js`.
3. Add its levels in `js/data/levels.js` (hand-written `ops`, or the generator).

Levels are written as short lists of segments, for example `['gap', 180]`, `['wall', 340]` or `['pendulum', 320, 1.0, 2.6]`.

## الشخصية ثلاثية الأبعاد
- صورة الشخصية الأصلية في `assets/character/` (`sheet.webp` هي الصورة الكاملة، ومنها قُصَّت `body.png` و`head_*.png` بخلفية شفافة).
- الوجه (ابتسامة، تركيز، دهشة) مأخوذ من نفس الصورة ومضمّن في `js/data/faces.js` حتى تعمل اللعبة بفتح `index.html` مباشرة.
- الشخصية داخل اللعبة موديل حقيقي بهيكل عظمي وحركات: `Character/Exports/character.glb`. شرحها الكامل في `Character/Documentation/README.md`، وللمعاينة افتح `Character/Preview/index.html`.
- `js/gfx/character3d.js` يختار الحركة المناسبة ويلوّن الملابس حسب ما تشتريه من المتجر، و`js/gfx/hero.js` فيه المركبات.

## العملات
تُضاف العملات إلى رصيدك فور جمعها وتُحفظ، حتى لو خسرت أو خرجت من المرحلة. مكافآت إنهاء المرحلة تُضاف فوقها.

## الهاتف والتابلت والكمبيوتر
- **الهاتف والتابلت:** تظهر أزرار التحكم تلقائياً (عصا تحكم، قفز، انزلاق، سرعة، ركوب). يمكن الضغط بإصبعين معاً. زر ⛶ يفتح ملء الشاشة ويحاول قلب الشاشة أفقياً.
- **الكمبيوتر:** التحكم بلوحة المفاتيح. إذا كانت الشاشة تعمل باللمس تظهر الأزرار عند أول لمسة. يمكن تشغيلها أو إخفاؤها من الإعدادات.
- حجم اللعبة والقوائم والأزرار يتغير حسب حجم الشاشة، أفقياً أو عمودياً.

## الموسيقى
تبدأ موسيقى شاشة البداية تلقائياً عند فتح اللعبة إذا سمح المتصفح بذلك. وإذا منعها المتصفح (كما تفعل معظم المتصفحات في أول زيارة) تظهر شاشة "اضغط في أي مكان للبدء"، وتبدأ الموسيقى مع أول لمسة.
