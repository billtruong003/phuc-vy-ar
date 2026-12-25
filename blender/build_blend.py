"""Dựng couple.blend từ model len đang chạy trên web. Chạy từ thư mục gốc của project:
     blender -b -P blender/build_blend.py
Hoặc dán vào Blender MCP sau khi mở Blender với thư mục gốc là project."""
import bpy, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = 30; sc.frame_start = 1; sc.frame_end = 60
OLD = {'groom': 'chu-re-vest', 'bride': 'co-dau-vay-cuoi'}
for i, k in enumerate(('groom', 'bride')):
    def load(path):
        before = set(bpy.data.objects); acts = set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, path), bone_heuristic='BLENDER', disable_bone_shape=True)
        return [o for o in bpy.data.objects if o not in before], [a for a in bpy.data.actions if a not in acts]
    new, _ = load(f'site/characters/{k}/model.glb')
    col = bpy.data.collections.new(k); sc.collection.children.link(col)
    arm = next(o for o in new if o.type == 'ARMATURE'); arm.name = f'{k}_rig'
    mat = bpy.data.materials.new(f'{k}_len'); mat.use_nodes = True; nt = mat.node_tree
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(ROOT, f'site/characters/{k}/knit.webp')); tex.image.alpha_mode = 'CHANNEL_PACKED'; tex.image.pack()
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); bsdf.inputs['Roughness'].default_value = 0.95; nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    for o in new:
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
        if o.type == 'MESH' and o.vertex_groups: o.name = f'{k}_mesh'; o.data.materials.clear(); o.data.materials.append(mat)
    # clip có sẵn trong model gốc: giữ lại để tham khảo, tên <nhân vật>_goc_<clip>
    junk, acts = load(f'models/{OLD[k]}.glb')
    for a in acts: a.name = f'{k}_goc_{a.name.split("|")[-1].split("_Armature")[0]}'; a.use_fake_user = True
    for o in junk: bpy.data.objects.remove(o, do_unlink=True)
    root = arm
    while root.parent: root = root.parent
    root.location.y += (-0.45, 0.45)[i]
    if arm.animation_data: arm.animation_data.action = None
bpy.data.orphans_purge(do_recursive=True)
sun = bpy.data.objects.new('den', bpy.data.lights.new('den', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.7, 0.3, 0.6); sc.collection.objects.link(sun)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', 'couple.blend'), compress=True)
for a in bpy.data.actions: print('ACTION', a.name, [round(x) for x in a.frame_range])
for o in bpy.data.objects: print('OBJ', o.name, o.type, tuple(round(x, 3) for x in o.dimensions), 'scale', tuple(round(x, 3) for x in o.matrix_world.to_scale()))
