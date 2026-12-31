# Yassin: game-ready 3D character

A rigged, textured and animated character built from `Reference/character_sheet.webp`.

| | |
|---|---|
| Triangles | 39,873 in total: 38,238 character + 1,635 skateboard |
| Skeleton | 29 joints, humanoid names (`Hips`, `Spine`, `Chest`, `Neck`, `Head`, `LeftArm` ...) plus `Board` for the skateboard |
| Materials | PBR metal/rough, 18 textures: face, fleece, nylon, leather, hair |
| Clips | 17 at 30 fps, in place |
| Size | 1.60 m tall, Y up, faces +Z, origin between the feet |
| File | about 3 MB, no compression extensions needed |

## What is in the folder

| Path | Content |
|---|---|
| `Exports/character.glb` | The finished character: use this one |
| `Exports/character.glb.js` | The same file as a script, so pages also work when opened by double click |
| `Model/character.glb` | Copy of the model |
| `Model/character.blend` | Editable Blender scene, made by `blender_build.py` with Blender 5.3.1. Textures are packed inside |
| `Exports/character_blender.glb` | The GLB exported by Blender, for comparison. The game does not use it |
| `Textures/` | Texture source files |
| `Animations/` | One small GLB per clip (skeleton and motion only) |
| `Preview/index.html` | Three.js viewer |
| `Scripts/` | Everything that builds and checks the asset |

## See it

Open `Preview/index.html` by double click, or run `node serve.js` in the game folder and open
<http://localhost:8124/Character/Preview/index.html>.
Drag to rotate, wheel to zoom, right-drag to move. The panel switches clips, views, accessories, clothing,
outfit colours and expressions, and shows wireframe and skeleton.

## Blender

Open `Model/character.blend`. Each clip is a track in the NLA editor, on `Armature` and on the shape keys of `Face`.
Idle is on; to see another clip, mute Idle and unmute that one in both places. Parts are sorted into the
collections Body, Clothing, Accessories and Props. The other five expressions are the spare materials `Face_Happy`, `Face_Excited` and so on.

To build it again (Blender 4.2 or newer; tested with 5.3.1), in the `Character/Scripts` folder:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python blender_build.py
```

**This overwrites `Model/character.blend`.** If you edit the scene by hand, save it under another name first.

`character_blender.glb` has the same mesh, skeleton and 17 clips as `character.glb`, with these differences:

- it has only the Neutral face picture (the morph targets are there), and no `loop` / `face` / `arc` clip extras, so the viewer and the game need `character.glb`
- a few clips are up to one frame longer or shorter, because Blender keys whole frames
- the skateboard is visible when no clip is playing, because Blender bones cannot be scaled at rest

## Build it again without Blender

Needs Python 3.7+ with `numpy`, `scipy` and `Pillow`, and Node for the check. In `Character/Scripts`:

```powershell
python make_textures.py
```
```powershell
python build_glb.py
```
```powershell
node validate_glb.js
```

`build_glb.py --fast` skips the baked contact shadows while you try things. Where to change what:
`head_shape.py` head and hairline, `character_core.py` clothes, colours, skeleton and weights,
`animations.py` poses and clips, `make_textures.py` face and fabrics.

## Parts

Every part is its own mesh node with `extras.group`, so it can be hidden or replaced.

- **Body**: Face, HeadSkin, Hair, Forearms, Fingers, Ankles
- **Clothing**: Hoodie, Sleeves, Shirt, Hood, Vest, Pants, Shoes, Socks
- **Accessories**: Gloves, Headphones, Backpack
- **Props**: Skateboard

Clothes are recoloured through material colours: `Hoodie`, `Sleeve`, `Vest`, `Pants`, `PantsAccent`, `ShoeMain`,
`ShoeWhite`, `ShoeDark`, `Sole`, `Glove`, `GloveAccent`, `Pack`, `PackAccent`, `Phones`, `PhonesAccent`.
Skin under the clothes is not modelled, so hiding the hoodie or the pants leaves a gap.

## Clips

| Clip | Loops | Clip | Loops |
|---|---|---|---|
| Idle | yes | Climbing | yes |
| Walk | yes | Vaulting | no |
| Run | yes | Skateboarding | yes |
| Jump | no | Skateboard Trick | no |
| Double Jump | no | Falling | yes |
| Landing | no | Getting Up | no |
| Sliding | no | Victory | yes |

Extra clips for the game: Roll, Scooter, Bicycle. Clips stay in place and the game moves the character.
Each clip's `extras` hold `loop`, `face` (the expression that suits it) and sometimes `arc: [start, end, height]`,
the jump path the viewer adds.

## Expressions

- Six painted faces as `KHR_materials_variants`: Neutral, Happy, Excited, Angry, Surprised, Focused.
  The five other than Neutral come from small pictures on the sheet and are softer up close.
- Morph targets on `Face`: `blink`, `browsUp`, `browsDown`, `smile`, `jawOpen`. The clips already use them.

## Use it in Three.js

```js
new GLTFLoader().load('character.glb', (gltf) => {
  scene.add(gltf.scene);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const run = THREE.AnimationClip.findByName(gltf.animations, 'Run');
  mixer.clipAction(run).play();
  // every frame: mixer.update(delta)
});
```

`js/gfx/character3d.js` is the full version used by the game: clip choice, blending, shop colours, cap, glasses and vehicles.

## What was checked

`validate_glb.js` checks the container, buffers, indices, textures, joint names and skin weights, then moves every
vertex through six moments of every clip and looks for torn meshes, sudden jumps and missing clips.
It is our own check, not the official Khronos validator. The file also loads in Three.js in the viewer and in the game.
