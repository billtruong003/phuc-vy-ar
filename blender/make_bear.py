"""Dựng nhân vật mẫu "gau": thú bông gấu tối giản, để thử việc cắm model lạ vào app.
     blender -b -P blender/make_bear.py
Xương đặt tên kiểu Blender (upper_arm.L), cao 1,7 m, không texture: khác hẳn hai nhân vật chính."""
import bpy, os, math
from mathutils import Vector as V
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); OUT = os.path.join(ROOT, 'site', 'characters', 'gau'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
B = {'pelvis': ((0, 0, .62), (0, 0, .74), None), 'spine': ((0, 0, .74), (0, 0, .86), 'pelvis'), 'chest': ((0, 0, .86), (0, 0, .98), 'spine'), 'neck': ((0, 0, .98), (0, 0, 1.04), 'chest'), 'head': ((0, 0, 1.04), (0, 0, 1.62), 'neck')}
for s, x in (('L', 1), ('R', -1)):
    B |= {f'shoulder.{s}': ((x*.05, 0, .95), (x*.19, 0, .95), 'chest'), f'upper_arm.{s}': ((x*.19, 0, .95), (x*.33, 0, .82), f'shoulder.{s}'), f'forearm.{s}': ((x*.33, 0, .82), (x*.46, 0, .69), f'upper_arm.{s}'), f'hand.{s}': ((x*.46, 0, .69), (x*.53, 0, .62), f'forearm.{s}'),
          f'thigh.{s}': ((x*.13, 0, .60), (x*.14, 0, .36), 'pelvis'), f'shin.{s}': ((x*.14, 0, .36), (x*.14, 0, .10), f'thigh.{s}'), f'foot.{s}': ((x*.14, 0, .10), (x*.14, -.15, .05), f'shin.{s}')}
arm = bpy.data.objects.new('gau_rig', bpy.data.armatures.new('gau_rig')); bpy.context.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for n, (h, t, p) in B.items():
    e = arm.data.edit_bones.new(n); e.head, e.tail = h, t
    if p: e.parent = arm.data.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
def srgb(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in bytes.fromhex(h)] + [1]
M = {}
for n, h in dict(long='b9794a', kem='f3d9b4', den='3a2723', no='d6524f', hong='ef9a86').items():
    M[n] = bpy.data.materials.new(n); M[n].use_nodes = True; next(q for q in M[n].node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = srgb(h)
parts = []
def ball(mat, c, r, chain, rot=(0, 0, 0), seg=28):      # quả cầu kéo dãn; chain: các xương từ đầu này tới đầu kia theo trục dài
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=c, scale=r, rotation=rot); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.shade_smooth(); o.data.materials.append(M[mat])
    for n in chain: o.vertex_groups.new(name=n)
    for v in o.data.vertices:
        if len(chain) == 1: o.vertex_groups[0].add([v.index], 1, 'REPLACE'); continue
        d = []
        for n in chain:
            a, b = V(B[n][0]), V(B[n][1]); t = max(0, min(1, (v.co - a).dot(b - a) / (b - a).length_squared)); d.append((v.co - a.lerp(b, t)).length)
        lo = min(d); w = [math.exp(-(x - lo) / .035) for x in d]
        for n, x in zip(chain, w): o.vertex_groups[n].add([v.index], x / sum(w), 'REPLACE')
    parts.append(o)
def limb(mat, a, b, r, chain):
    a, b = V(a), V(b); ball(mat, (a + b) / 2, (r, r, (b - a).length / 2 + r * .55), chain, (b - a).to_track_quat('Z', 'Y').to_euler())
ball('long', (0, 0, .77), (.25, .21, .27), ['pelvis', 'spine', 'chest']); ball('kem', (0, -.075, .75), (.17, .15, .19), ['pelvis', 'spine', 'chest'])
ball('long', (0, 0, 1.32), (.37, .32, .32), ['head'], seg=36); ball('kem', (0, -.27, 1.23), (.15, .10, .11), ['head']); ball('den', (0, -.362, 1.275), (.045, .025, .032), ['head'], seg=16)
ball('no', (0, -.02, 1.01), (.20, .18, .05), ['chest']); ball('long', (0, .20, .62), (.07, .07, .07), ['pelvis'], seg=16)
for s, x in (('L', 1), ('R', -1)):
    ball('long', (x*.26, .02, 1.60), (.12, .07, .12), ['head']); ball('hong', (x*.26, -.03, 1.60), (.07, .035, .07), ['head'], seg=16)
    ball('den', (x*.145, -.285, 1.37), (.036, .022, .046), ['head'], seg=16); ball('hong', (x*.24, -.235, 1.25), (.05, .02, .034), ['head'], (0, 0, x*.7), seg=16)
    limb('long', (x*.19, 0, .95), (x*.50, 0, .65), .085, [f'upper_arm.{s}', f'forearm.{s}', f'hand.{s}'])
    limb('long', (x*.13, 0, .58), (x*.14, 0, .12), .115, [f'thigh.{s}', f'shin.{s}']); ball('long', (x*.14, -.05, .085), (.10, .15, .085), [f'foot.{s}']); ball('kem', (x*.14, -.165, .10), (.065, .04, .055), [f'foot.{s}'], seg=16)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = 'gau_mesh'; o.parent = arm; o.modifiers.new('rig', 'ARMATURE').object = arm; arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'model.glb'), use_selection=True, export_animations=False, export_texcoords=False)
print('GAU', len(o.data.vertices), 'dinh')
