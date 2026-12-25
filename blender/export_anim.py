"""Xuất animation từ couple.blend ra site/characters/groom/anim.glb và site/characters/bride/anim.glb (chỉ xương, không mesh).
     blender -b blender/couple.blend -P blender/export_anim.py
Quy ước tên action: groom_sit, bride_kiss... Action có "_goc_" là clip tham khảo, mặc định bỏ qua; thêm "-- --goc" để xuất cả chúng."""
import bpy, os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); GOC = '--goc' in sys.argv
OUT = next((a.split('=')[1] for a in sys.argv if a.startswith('--out=')), os.path.join(ROOT, 'site', 'characters'))
for k in ('groom', 'bride'):
    rig = bpy.data.objects[f'{k}_rig']; acts = [a for a in bpy.data.actions if a.name.startswith(k + '_') and (GOC or '_goc_' not in a.name)]
    if not acts: print(k, 'chưa có action nào để xuất'); continue
    ad = rig.animation_data_create(); keep = ad.action; ad.action = None
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    for a in acts:
        t = ad.nla_tracks.new(); t.name = a.name[len(k) + 1:]; s = t.strips.new(t.name, int(a.frame_range[0]), a)
        if a.slots: s.action_slot = a.slots[0]
    for o in bpy.data.objects: o.select_set(o is rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, k, 'anim.glb'), use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_materials='NONE', export_def_bones=False, export_rest_position_armature=True)
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    ad.action = keep; print('XUAT', k, [a.name for a in acts])
