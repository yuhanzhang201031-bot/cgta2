"""Image-space proxy of static artistic foreground visibility at the two authored cameras, not a collision/navigation test."""
from pathlib import Path
import bpy,json,collections
from mathutils import Vector
P=Path(__file__).resolve().parent;R=P.parent;d=json.load(open(P/'dependencies.json'))
bpy.ops.wm.open_mainfile(filepath=str(R/d['base_file']));s=bpy.context.scene
names=['01 Art courtyard overview','02 Art lower courtyard eye-level'];W,H=154,104
def sample():
 out={}
 g=bpy.context.evaluated_depsgraph_get()
 for name in names:
  cam=bpy.data.objects[name];s.camera=cam;frame=cam.data.view_frame(scene=s)
  l=min(v.x for v in frame);r=max(v.x for v in frame);b=min(v.y for v in frame);t=max(v.y for v in frame);z=frame[0].z
  rows=[]
  for j in range(H):
   for i in range(W):
    p=cam.matrix_world@Vector((l+(r-l)*(i+.5)/W,b+(t-b)*(j+.5)/H,z))
    ok,loc,n,idx,o,M=s.ray_cast(g,cam.location,(p-cam.location).normalized())
    if not ok:rows.append(('sky',False));continue
    if o.name.startswith('PA162'):rows.append(('new distant art',False))
    else:
     near=loc.x>=-25.0
     q='old foreground art' if near else ('old plain landscape' if any(k in o.name for k in ['Muted exterior scenic','Soft sculpted north','Soft sculpted south'])else 'old distant art')
     rows.append((q,near))
  out[name]=rows
 return out
old=sample()
with bpy.data.libraries.load(str(P/'PA162-Distant-Art-Layer.blend'),link=False)as(a,b):b.collections=['PA162 | removable civilian distant art only']
s.collection.children.link(b.collections[0]);bpy.context.view_layer.update();new=sample()
res={}
for c in names:
 before=collections.Counter(t[0]for t in old[c]);after=collections.Counter(t[0]for t in new[c])
 protected=[j for j,q in enumerate(old[c]) if q[1]];blocked=sum(new[c][j][0]=='new distant art'for j in protected)
 old_plain=before.get('sky',0)+before.get('old plain landscape',0);new_plain=after.get('sky',0)+after.get('old plain landscape',0)
 res[c]={'coarse_visual_samples':W*H,'old_categories':dict(before),'new_categories':dict(after),'old_foreground_samples':len(protected),'old_foreground_first_hit_now_new_layer':blocked,'old_plain_horizon_proxy':old_plain,'new_plain_horizon_proxy':new_plain,'plain_horizon_proxy_reduction':(old_plain-new_plain)/max(1,old_plain),'note':'Only static camera first-hit proxy (transparent foliage may differ); not actual image pixels or collision.'}
 assert blocked==0
(P/'visual-proxy.json').write_text(json.dumps(res,indent=2)+'\n');print(res)
