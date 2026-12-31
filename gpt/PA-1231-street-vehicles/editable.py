from pathlib import Path
import bpy
R=Path(__file__).resolve().parent;N=['Willow-Petrol-SUV','Mica-Silver-MPV','Redwood-Parked-Bicycle','Decorative-Cycle-Stand']
for n in N:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
 for k in ([0] if n=='Decorative-Cycle-Stand' else [0,1]):
  p=R/'models'/(n+'.glb' if n=='Decorative-Cycle-Stand' else n+f'-LOD{k}.glb')
  before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(p));new=[o for o in S.objects if o not in before]
  c=bpy.data.collections.new(n+' | '+('near' if not k else 'far'));S.collection.children.link(c)
  for o in new:
   if o.type=='MESH':
    w=o.matrix_world.copy();o.parent=None;o.matrix_world=w
    for a in list(o.users_collection):a.objects.unlink(o)
    c.objects.link(o)
   else:bpy.data.objects.remove(o,do_unlink=True)
  if k:c.hide_render=True;c.hide_viewport=True
 bpy.ops.file.pack_all()
 bpy.ops.wm.save_as_mainfile(filepath=str(R/'models'/(n+'-editable.blend')),compress=True)
