from pathlib import Path
import bpy,json,collections
from mathutils import Vector
P=Path(__file__).resolve().parent;R=P.parent;d=json.load(open(P/'dependencies.json'))
bpy.ops.wm.open_mainfile(filepath=str(R/d['base_file']));s=bpy.context.scene
with bpy.data.libraries.load(str(P/'PA162-Distant-Art-Layer.blend'),link=False)as(a,b):b.collections=['PA162 | removable civilian distant art only']
s.collection.children.link(b.collections[0]);bpy.context.view_layer.update();g=bpy.context.evaluated_depsgraph_get()
out={}
for name in ['01 Art courtyard overview','02 Art lower courtyard eye-level']:
 cam=bpy.data.objects[name];s.camera=cam;frame=cam.data.view_frame(scene=s);left=min(v.x for v in frame);right=max(v.x for v in frame);bottom=min(v.y for v in frame);top=max(v.y for v in frame);z=frame[0].z;ct=collections.Counter()
 W,H=164,110
 for i in range(W):
  for j in range(H):
   p=cam.matrix_world@Vector((left+(right-left)*(i+.5)/W,bottom+(top-bottom)*(j+.5)/H,z))
   ok,loc,n,dummy,o,M=s.ray_cast(g,cam.location,(p-cam.location).normalized())
   if not ok:ct['sky']+=1
   elif o.name.startswith('PA162 far '):ct[o.name.split(' | ')[0]]+=1
   elif o.name.startswith('PA162'):ct['new decorative stage and trees']+=1
   else:ct['original scene']+=1
 out[name]=dict(ct)
(P/'visibility.json').write_text(json.dumps(out,indent=2)+'\n');print(out)
