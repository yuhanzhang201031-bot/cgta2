from pathlib import Path
import bpy
R=Path(__file__).resolve().parent
for name in ['Harbor-Teal-City-Bus','Sage-Cream-Microvan']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
 for k in [0,1]:
  p=R/'models'/f'{name}-LOD{k}.glb';before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(p));new=[o for o in S.objects if o not in before]
  c=bpy.data.collections.new(name+' | '+('Near artwork' if not k else 'Far artwork'));S.collection.children.link(c)
  for o in new:
   if o.type=='MESH':
    w=o.matrix_world.copy();o.parent=None;o.matrix_world=w
    for a in list(o.users_collection):a.objects.unlink(o)
    c.objects.link(o)
   else:bpy.data.objects.remove(o,do_unlink=True)
  if k:c.hide_render=True;c.hide_viewport=True
 bpy.ops.file.pack_all()
 bpy.ops.wm.save_as_mainfile(filepath=str(R/'models'/f'{name}-editable.blend'),compress=True)
