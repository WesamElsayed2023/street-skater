"""Builds the finished GLB without Blender:  python build_glb.py
Writes Model/character.glb, Exports/character.glb, Exports/character.glb.js (same file for pages opened from disk)
and one skeleton-only GLB per clip in Animations/."""
import base64, json, os, struct, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import character_core as CC
ROOT = os.path.join(HERE, '..'); TEX = os.path.join(ROOT, 'Textures')
FACES = ['Neutral', 'Happy', 'Excited', 'Angry', 'Surprised', 'Focused']

class Glb:
    def __init__(s): s.bin = bytearray(); s.g = dict(asset=dict(version='2.0', generator='Yassin character scripts'), scene=0, scenes=[], nodes=[], meshes=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], accessors=[], bufferViews=[], skins=[], animations=[]); s.img = {}
    def view(s, data, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = dict(buffer=0, byteOffset=len(s.bin), byteLength=len(data)); s.bin += data
        if target: v['target'] = target
        s.g['bufferViews'].append(v); return len(s.g['bufferViews']) - 1
    def acc(s, a, kind, ctype, target=None, minmax=False, norm=False):
        t = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[ctype]; a = np.asarray(a).astype(t); d = dict(bufferView=s.view(a.tobytes(), target), componentType=ctype, count=len(a), type=kind)
        if minmax: b = a.reshape(len(a), -1); d['min'], d['max'] = [float(x) for x in b.min(0)], [float(x) for x in b.max(0)]
        if norm: d['normalized'] = True
        s.g['accessors'].append(d); return len(s.g['accessors']) - 1
    def texture(s, file):
        if file not in s.img:
            s.g['images'].append(dict(name=file.rsplit('.', 1)[0], mimeType='image/png' if file.endswith('png') else 'image/jpeg', bufferView=s.view(open(os.path.join(TEX, file), 'rb').read())))
            s.g['textures'].append(dict(sampler=0, source=len(s.g['images']) - 1)); s.img[file] = len(s.g['textures']) - 1
        return s.img[file]
    def save(s, *paths):
        g = {k: v for k, v in s.g.items() if v != []}; 
        while len(s.bin) % 4: s.bin.append(0)
        g['buffers'] = [dict(byteLength=len(s.bin))]; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(s.bin)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.bin), 0x004E4942) + bytes(s.bin)
        for p in paths: open(p, 'wb').write(out)
        return out

def skeleton(G):
    base = len(G.g['nodes'])
    for i, n in enumerate(CC.NAMES):
        p = CC.PARENT[i]; t = CC.POS[i] - (CC.POS[p] if p >= 0 else 0); d = dict(name=n, translation=[round(float(x), 6) for x in t]); G.g['nodes'].append(d)
        if n == 'Board': d['scale'] = [.001] * 3  # the skateboard only shows in the skate clips
    for i, p in enumerate(CC.PARENT):
        if p >= 0: G.g['nodes'][base + p].setdefault('children', []).append(base + i)
    m = np.tile(np.eye(4), (len(CC.NAMES), 1, 1)); m[:, 3, :3] = -CC.POS  # column major
    G.g['skins'].append(dict(name='Armature', joints=list(range(base, base + len(CC.NAMES))), skeleton=base, inverseBindMatrices=G.acc(m.reshape(-1, 16), 'MAT4', 5126))); return base

def material(G, name, face=None):
    d = dict(name='Face_' + face if face else name)
    if face: d['pbrMetallicRoughness'] = dict(baseColorTexture=dict(index=G.texture('face_%s_basecolor.jpg' % face.lower())), metallicFactor=0, roughnessFactor=.58)
    else:
        col, tx, r, m, ns = CC.MATS[name]; q = dict(baseColorFactor=[round(float(x), 5) for x in CC.srgb(col)] + [1], metallicFactor=m, roughnessFactor=r); d['pbrMetallicRoughness'] = q
        if tx: q['baseColorTexture'] = dict(index=G.texture(tx + '_basecolor.jpg')); q['metallicRoughnessTexture'] = dict(index=G.texture(tx + '_orm.jpg')); q['metallicFactor'] = 1 if m else 0; d['normalTexture'] = dict(index=G.texture(tx + '_normal.jpg'), scale=ns)
    G.g['materials'].append(d); return len(G.g['materials']) - 1

def animate(G, base, clips):
    for c in clips:
        t = G.acc(c['times'], 'SCALAR', 5126, minmax=True); an = dict(name=c['name'], channels=[], samplers=[], extras=c.get('extras', {}))
        def ch(node, path, a, kind):
            an['samplers'].append(dict(input=t, output=G.acc(a, kind, 5126), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=node, path=path)))
        for i, n in enumerate(CC.NAMES):
            ch(base + i, 'rotation', c['rot'][:, i], 'VEC4')
            if n in ('Hips', 'Board'): ch(base + i, 'translation', c['pos'][n], 'VEC3')
            if n == 'Board': ch(base + i, 'scale', np.full((len(c['times']), 3), 1.0 if c['board'] else .001), 'VEC3')
        if G.face is not None: ch(G.face, 'weights', c['morph'].reshape(-1), 'SCALAR')
        G.g['animations'].append(an)

def main():
    t0 = time.time(); parts = CC.build(ao='--fast' not in sys.argv); G = Glb(); base = skeleton(G); mats = {}; G.face = None; scene = [base]; tris = 0
    try: import animations; clips = animations.all_clips()
    except ImportError: clips = []
    order = {}
    for p in parts:
        m = p['mesh']; ao = p['ao']; pr = []; tris += len(m.f); n = len(m.v)
        at = dict(POSITION=G.acc(m.v, 'VEC3', 5126, 34962, True), NORMAL=G.acc(p['normals'], 'VEC3', 5126, 34962), TEXCOORD_0=G.acc(m.uv, 'VEC2', 5126, 34962), JOINTS_0=G.acc(np.pad(p['joints'], ((0, 0), (0, 0)), 'constant'), 'VEC4', 5121, 34962))
        w = np.round(p['weights'] * 255).astype(int); w[np.arange(n), 0] += 255 - w.sum(1); at['WEIGHTS_0'] = G.acc(w, 'VEC4', 5121, 34962, norm=True)
        c = np.round(np.c_[ao, ao, ao, np.ones(n)] * 255); at['COLOR_0'] = G.acc(c, 'VEC4', 5121, 34962, norm=True)
        mesh = dict(name=p['name'], primitives=pr)
        if p['morphs']: mesh['weights'] = [0.0] * len(p['morphs']); mesh['extras'] = dict(targetNames=list(p['morphs'])); tg = [dict(POSITION=G.acc(d, 'VEC3', 5126, 34962, True)) for d in p['morphs'].values()]
        for k in sorted(set(m.m)):
            f = m.f[m.m == k]; q = dict(attributes=at, indices=G.acc(f.reshape(-1), 'SCALAR', 5123, 34963)); pr.append(q)
            if k == 'Face':
                ids = [material(G, k, e) for e in FACES]; q['material'] = ids[0]; q['targets'] = tg
                q['extensions'] = dict(KHR_materials_variants=dict(mappings=[dict(material=i, variants=[j]) for j, i in enumerate(ids)])); G.g['extensionsUsed'] = ['KHR_materials_variants']; G.g['extensions'] = dict(KHR_materials_variants=dict(variants=[dict(name=e) for e in FACES]))
            else:
                if k not in mats: mats[k] = material(G, k)
                q['material'] = mats[k]
        G.g['meshes'].append(mesh); G.g['nodes'].append(dict(name=p['name'], mesh=len(G.g['meshes']) - 1, skin=0, extras=dict(group=p['group']))); scene.append(len(G.g['nodes']) - 1)
        if p['name'] == 'Face': G.face = len(G.g['nodes']) - 1
    G.g['scenes'] = [dict(name='Character', nodes=scene)]; animate(G, base, clips)
    out = G.save(os.path.join(ROOT, 'Model', 'character.glb'), os.path.join(ROOT, 'Exports', 'character.glb'))
    open(os.path.join(ROOT, 'Exports', 'character.glb.js'), 'w', newline='\n').write('/* Exports/character.glb as text, so pages opened with a double click can load it */\nwindow.YASSIN_GLB = "%s";\n' % base64.b64encode(out).decode())
    for c in clips:
        A = Glb(); A.face = None; b = skeleton(A); A.g['scenes'] = [dict(nodes=[b])]; animate(A, b, [c]); A.save(os.path.join(ROOT, 'Animations', c['name'].replace(' ', '') + '.glb'))
    print('triangles %d (character %d + skateboard), parts %d, joints %d, clips %d, %.2f MB, %.0f s' % (tris, tris - len(parts[-1]['mesh'].f), len(parts), len(CC.NAMES), len(clips), len(out) / 1e6, time.time() - t0))
main()
