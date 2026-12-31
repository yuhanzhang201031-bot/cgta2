"""Sample which decorative local art collection is first visible in each final camera. Read-only photo composition check, no simulation."""
from pathlib import Path
import bpy,json,collections
from mathutils import Vector
R=Path(__file__).resolve().parent;F=R/'PA154-parked-street-art.blend'
bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene;D=bpy.context.evaluated_depsgraph_get()
W,H=1480,920;S.render.resolution_x=W;S.render.resolution_y=H;S.render.resolution_percentage=100
rec={}
for c in [x for x in S.objects if x.type=='CAMERA' and x.name.startswith('PA154 0')]:
 S.camera=c;bpy.context.view_layer.update();frame=c.data.view_frame(scene=S);xmin=min(v.x for v in frame);xmax=max(v.x for v in frame);ymin=min(v.y for v in frame);ymax=max(v.y for v in frame);z=frame[0].z;rot=c.rotation_euler.to_matrix()
 counts=collections.Counter();groups=collections.defaultdict(collections.Counter)
 for y in range(4,H,8):
  for x in range(4,W,8):
   v=rot@Vector((xmin+(x+.5)/W*(xmax-xmin),ymax-(y+.5)/H*(ymax-ymin),z));v.normalize();h,p,n,i,o,M=S.ray_cast(D,c.location,v,distance=300)
   if not h:counts['background_sky']+=1;continue
   if not o.name.startswith('PA154 ') or ' | ' not in o.name:counts['linked_backdrop']+=1;continue
   k=o.name.split(' | ')[0].split()[-1];counts[k]+=1
   groups[k][o.name.split(' | ')[-1]]+=1
 rec[c.name]={'sample_stride':8,'total_sampled_pixels':sum(counts.values()),'visible_first_surface_counts':dict(counts),'visible_local_mesh_name_counts':{k:dict(v) for k,v in groups.items()},'note':'Visible geometric first-hit only. Transparent surfaces can obscure further visible surfaces; not a render or physical collision metric.'}
(R/'camera-visible-art-samples.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print('VISIBLE_PASS',[(k,v['visible_first_surface_counts']) for k,v in rec.items()])
