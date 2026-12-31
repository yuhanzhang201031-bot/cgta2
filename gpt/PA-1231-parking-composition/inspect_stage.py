"""Read-only art scene inspection for static composition; no actual traffic or geographic model."""
from pathlib import Path
import bpy,numpy as np,json,hashlib
from mathutils import Vector
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend'
assert hashlib.sha256(P.read_bytes()).hexdigest()=='4c4ababb099a246b35b1c9a283118c0b8713f9eac1cab7bffba72f4d361f4be9'
bpy.ops.wm.open_mainfile(filepath=str(P));S=bpy.context.scene;S.frame_set(1);bpy.context.view_layer.update()
D=bpy.context.evaluated_depsgraph_get()
def bbox(o):
 a=np.array([tuple(o.matrix_world@Vector(v)) for v in o.bound_box]);return [a.min(0).tolist(),a.max(0).tolist()]
near=[]
for o in S.objects:
 if o.type!='MESH':continue
 b=bbox(o)
 if b[0][0]<-2 and b[1][0]>-43 and b[0][1]<10 and b[1][1]>-7 and b[1][2]>.1:
  near.append({'name':o.name,'bbox':b})
print('focused meshes',len(near))
for z in near[:100]:print(z['name'],np.round(z['bbox'],2))
poses={}
for x in np.arange(-41,-3,2):
 for y in [3.4,3.9,4.2,4.7,5.0,5.5,5.9,6.3,6.8,7.2,8.2,8.7,-3.8,-4.2,-4.8,-5.5,-6.5,-7.2]:
  hit,pos,n,idx,o,m=S.ray_cast(D,Vector((float(x),y,4)),Vector((0,0,-1)),distance=6)
  if hit:poses[f'{x:.1f},{y:.1f}']={'height':pos.z,'entry':o.name}
(R/'stage-supports.json').write_text(json.dumps({'nearby_meshes':near,'support_samples':poses,'scope':'read-only art coordinate support only'},indent=1))
print('STAGE_PASS')
