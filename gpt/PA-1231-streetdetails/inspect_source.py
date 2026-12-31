import bpy
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
for n in ['lixeira.glb','lixeira_seletiva.glb','bicicletario.glb']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/n))
 print(n)
 for o in bpy.context.scene.objects:
  if o.type=='MESH':
   v=[o.matrix_world@Vector(a) for a in o.bound_box];b=[[round(min(x[k] for x in v),4) for k in range(3)],[round(max(x[k] for x in v),4) for k in range(3)]]
   o.data.calc_loop_triangles()
   print(o.name,o.data.name,b,len(o.data.loop_triangles),[(m.name,tuple(round(x,3) for x in m.diffuse_color)) for m in o.data.materials])
