from pathlib import Path
import bpy,json,numpy as np
from mathutils import Vector
R=Path(__file__).resolve().parent
for p in sorted((R/'sources').glob('*.glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 print('ASSET',p.name)
 for o in obs:
  o.data.calc_loop_triangles();a=np.array([tuple(o.matrix_world@Vector(v)) for v in o.bound_box]);print('OBJ',o.name,len(o.data.loop_triangles),np.round(a.min(0),4),np.round(a.max(0),4),len(o.data.uv_layers))
 a=np.array([tuple(o.matrix_world@Vector(v)) for o in obs for v in o.bound_box]);print('BOUNDS',a.min(0),a.max(0),a.max(0)-a.min(0))
