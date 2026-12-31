"""Builds the same character inside Blender (4.2 or newer) and saves it as a normal, editable scene:

    blender --background --python blender_build.py

Writes  Model/character.blend  and  Exports/character_blender.glb.
Geometry, weights, shape keys and clips come from character_core.py / animations.py, so both builds match."""
import os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import character_core as CC, animations as AN
ROOT = os.path.normpath(os.path.join(HERE, '..')); TEX = os.path.join(ROOT, 'Textures')
FACES = ['Neutral', 'Happy', 'Excited', 'Angry', 'Surprised', 'Focused']
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # Y up -> Blender Z up
def z_up(a): a = np.asarray(a, float); return np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1)

def image(file, data=False):
    im = bpy.data.images.load(os.path.join(TEX, file), check_existing=True); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im
def material(name, face=None):
    m = bpy.data.materials.new('Face_' + face if face else name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); link = nt.links.new
    def tex(file, y, data=False): n = nt.nodes.new('ShaderNodeTexImage'); n.image = image(file, data); n.location = (-700, y); return n
    def shaded(out):  # baked contact shadows (the AO colour attribute) darken the base colour
        ao = nt.nodes.new('ShaderNodeVertexColor'); ao.layer_name = 'AO'; ao.location = (-350, 520); k = nt.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs[0].default_value = 1; k.location = (-170, 300)
        link(ao.outputs['Color'], k.inputs[7]); link(k.outputs[2], b.inputs['Base Color'])
        if isinstance(out, tuple): k.inputs[6].default_value = out
        else: link(out, k.inputs[6])
    m.use_backface_culling = True
    if face:
        shaded(tex('face_%s_basecolor.jpg' % face.lower(), 300).outputs['Color']); b.inputs['Roughness'].default_value = .58; m.use_fake_user = True; return m
    col, tx, rough, metal, ns = CC.MATS[name]; rgba = (*[float(x) for x in CC.srgb(col)], 1); b.inputs['Base Color'].default_value = rgba; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.diffuse_color = rgba
    if tx:
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1; mix.location = (-350, 300); link(tex(tx + '_basecolor.jpg', 300).outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = rgba; shaded(mix.outputs[2])
        sep = nt.nodes.new('ShaderNodeSeparateColor'); sep.location = (-350, 0); link(tex(tx + '_orm.jpg', 0, True).outputs['Color'], sep.inputs[0]); link(sep.outputs['Green'], b.inputs['Roughness'])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.location = (-350, -300); nm.inputs['Strength'].default_value = ns; link(tex(tx + '_normal.jpg', -300, True).outputs['Color'], nm.inputs['Color']); link(nm.outputs['Normal'], b.inputs['Normal'])
    else: shaded(rgba)
    return m

def armature():
    data = bpy.data.armatures.new('Armature'); arm = bpy.data.objects.new('Armature', data); bpy.context.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); P = z_up(CC.POS)
    tip = {'Head': (0, 0, .28), 'LeftToe': (0, -.08, 0), 'RightToe': (0, -.08, 0), 'Root': (0, 0, .12), 'Board': (0, -.3, 0)}; main = {'Hips': 'Spine', 'Chest': 'Neck', 'LeftHand': 'LeftFingers1', 'RightHand': 'RightFingers1'}
    for i, n in enumerate(CC.NAMES):
        b = data.edit_bones.new(n); b.head = Vector(P[i]); kids = [k for k in range(len(CC.NAMES)) if CC.PARENT[k] == i]
        if n in tip: b.tail = b.head + Vector(tip[n])
        elif n in main: b.tail = Vector(P[CC.IDX[main[n]]])
        elif kids: b.tail = Vector(P[kids[0]])
        else: d = P[i] - P[CC.PARENT[i]]; b.tail = b.head + Vector(d / np.linalg.norm(d) * .035)
        if CC.PARENT[i] >= 0: b.parent = data.edit_bones[CC.NAMES[CC.PARENT[i]]]
        b.use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT'); return arm

def mesh_object(p, arm, mats, coll):
    m = p['mesh']; me = bpy.data.meshes.new(p['name']); me.from_pydata([tuple(v) for v in z_up(m.v)], [], [tuple(int(i) for i in f) for f in m.f]); ob = bpy.data.objects.new(p['name'], me); coll.objects.link(ob); names = sorted(set(m.m))
    for n in names:
        if n not in mats: mats[n] = material(n, 'Neutral') if n == 'Face' else material(n)
        me.materials.append(mats[n])
    slot = {n: i for i, n in enumerate(names)}; me.polygons.foreach_set('material_index', [slot[x] for x in m.m]); me.polygons.foreach_set('use_smooth', [True] * len(m.f)); idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx)
    uv = me.uv_layers.new(name='UVMap'); q = m.uv[idx].copy(); q[:, 1] = 1 - q[:, 1]; uv.data.foreach_set('uv', q.ravel())
    ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); a = p['ao']; ao.data.foreach_set('color', np.stack([a, a, a, np.ones_like(a)], 1).ravel()); me.normals_split_custom_set_from_vertices([tuple(v) for v in z_up(p['normals'])]); me.update()
    for j, n in enumerate(CC.NAMES):
        hit = np.where((p['joints'] == j) & (p['weights'] > 0))
        if len(hit[0]):
            g = ob.vertex_groups.new(name=n)
            for v, k in zip(*hit): g.add([int(v)], float(p['weights'][v, k]), 'REPLACE')
    if p['morphs']:
        ob.shape_key_add(name='Basis')
        for n, d in p['morphs'].items(): k = ob.shape_key_add(name=n); k.data.foreach_set('co', z_up(m.v + d).ravel()); k.value = 0
    ob.parent = arm; md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm; ob['group'] = p['group']; return ob

def animate(arm, face, clips):
    sc = bpy.context.scene; sc.render.fps = AN.FPS; bones = [arm.data.bones[n] for n in CC.NAMES]; rest = [b.matrix_local.copy() for b in bones]; Ci = C.inverted(); ad = arm.animation_data_create(); keys = face.data.shape_keys; kd = keys.animation_data_create()
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for c in clips:
        act = bpy.data.actions.new(c['name']); act.use_fake_user = True; ad.action = act; ka = bpy.data.actions.new(c['name'] + ' face'); ka.use_fake_user = True; kd.action = ka; prev = {}
        for f in range(len(c['times'])):
            W = [None] * len(bones)
            for i, n in enumerate(CC.NAMES):
                x, y, z, w = c['rot'][f, i]; p = CC.PARENT[i]; t = c['pos'][n][f] if n in c['pos'] else CC.POS[i] - (CC.POS[p] if p >= 0 else 0); s = 1 if n != 'Board' or c['board'] else .001
                L = Matrix.Translation(Vector([float(v) for v in t])) @ Matrix(np.array(quat_matrix(x, y, z, w)).tolist()).to_4x4() @ Matrix.Scale(s, 4); W[i] = W[p] @ L if p >= 0 else L
            pose = [C @ W[i] @ Matrix.Translation(-Vector([float(v) for v in CC.POS[i]])) @ Ci @ rest[i] for i in range(len(bones))]
            for i, n in enumerate(CC.NAMES):
                p = CC.PARENT[i]; b = rest[i].inverted() @ pose[i] if p < 0 else (rest[p].inverted() @ rest[i]).inverted() @ (pose[p].inverted() @ pose[i]); pb = arm.pose.bones[n]; loc, q, sca = b.decompose()
                if n in prev and prev[n].dot(q) < 0: q.negate()
                prev[n] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=f)
                if n in ('Hips', 'Board'): pb.location = loc; pb.keyframe_insert('location', frame=f)
                if n == 'Board': pb.scale = sca; pb.keyframe_insert('scale', frame=f)
            for k, n in enumerate(AN.MORPHS): kb = keys.key_blocks[n]; kb.value = float(c['morph'][f, k]); kb.keyframe_insert('value', frame=f)
        for d, a in ((ad, act), (kd, ka)):  # one NLA track per clip, so every exporter sees them by name
            tr = d.nla_tracks.new(); tr.name = c['name']; st = tr.strips.new(c['name'], 0, a); st.name = c['name']; tr.mute = True; d.action = None
def quat_matrix(x, y, z, w): return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]

def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); parts = CC.build(); arm = armature(); mats, colls, face = {}, {}, None
    for p in parts:
        if p['group'] not in colls: colls[p['group']] = bpy.data.collections.new(p['group']); bpy.context.scene.collection.children.link(colls[p['group']])
        ob = mesh_object(p, arm, mats, colls[p['group']]); face = ob if p['name'] == 'Face' else face
    for f in FACES[1:]: material('Face', f)  # the other expressions wait in the file as spare face materials
    animate(arm, face, AN.all_clips()); arm.animation_data.nla_tracks['Idle'].mute = False; face.data.shape_keys.animation_data.nla_tracks['Idle'].mute = False
    for name, loc, power, size in (('Key', (2, -3, 3), 130, 2), ('Rim', (-2.5, 2.5, 2.5), 160, 1.5)):
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA')); l.data.energy = power; l.data.size = size; l.location = loc; l.rotation_euler = (Vector((0, 0, .9)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(l)
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); cam.location = (1.2, -3.6, 1.2); cam.rotation_euler = (Vector((0, 0, .82)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam
    sc = bpy.context.scene; sc.frame_start = 0; sc.frame_end = 96; sc.view_settings.view_transform = 'Standard'; w = sc.world = bpy.data.worlds.new('World'); w.color = (.06, .08, .13); cam.data.lens = 60
    blend = os.path.join(ROOT, 'Model', 'character.blend'); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=blend); out = os.path.join(ROOT, 'Exports', 'character_blender.glb')
    for ob in bpy.data.objects: ob.select_set(ob.type in ('ARMATURE', 'MESH'))
    for tr in list(arm.animation_data.nla_tracks) + list(face.data.shape_keys.animation_data.nla_tracks): tr.mute = False
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animation_mode='NLA_TRACKS', export_morph=True, export_extras=True, export_yup=True); print('saved', blend, 'and', out)
main()
