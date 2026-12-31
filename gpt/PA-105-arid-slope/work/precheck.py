import bpy,hashlib,json
from pathlib import Path
from mathutils import Vector
from collections import Counter
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Ochre-Hollow.blend'))
s=bpy.context.scene;obs=[o for o in s.objects if o.type=='MESH'];mem={o.data for o in obs}
for m in mem:m.calc_loop_triangles()
ims=[im for im in bpy.data.images if im.type=='IMAGE']
print('actual mesh',len(obs),len(mem),sum(len(o.data.loop_triangles)for o in obs),'images',[(im.name, bool(im.packed_file),list(im.size)) for im in ims],flush=True)
ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();ge=ground.evaluated_get(dg)
bad=[];k=0
for o in obs:
 if not o.name.startswith('Stone specimen '):continue
 k+=1;mi=float('inf')
 for v in o.data.vertices:
  loc=o.matrix_world@v.co;hit,co,_,_=ge.ray_cast(Vector((loc.x,loc.y,20)),Vector((0,0,-1)))
  if hit:mi=min(mi,loc.z-co.z)
 if mi>.001:bad.append((o.name,mi))
print('contacts',k,'bad',bad,flush=True)
