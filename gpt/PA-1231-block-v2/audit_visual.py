import bpy,json
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent;BASE=R.parent
# Fixed pixel-coordinate samples on the two problem regions from the actual original wide day render.
areas={'left_gray_lot':(8,398,168,476,5),'right_gray_lot':(903,397,1035,548,5),'right_white_endwall':(1035,395,1118,559,4)}
def samples(path):
 bpy.ops.wm.open_mainfile(filepath=str(path));S=bpy.context.scene;S.frame_set(1);C=bpy.data.objects['01 • Whole block from south']
 f=C.data.view_frame(scene=S);x0=min(x.x for x in f);x1=max(x.x for x in f);y0=min(x.y for x in f);y1=max(x.y for x in f);z=f[0].z;D=bpy.context.evaluated_depsgraph_get()
 result={}
 for n,(a,b,c,d,s) in areas.items():
  rows=[]
  for u in range(a,c,s):
   for v in range(b,d,s):
    p=Vector((x0+(u/1120)*(x1-x0),y0+((710-v)/710)*(y1-y0),z));q=(C.matrix_world.to_3x3()@p).normalized()
    hit,P,N,idx,o,M=S.ray_cast(D,C.location,q,distance=500)
    rows.append({'object':o.name if hit else '', 'hit':list(P),'normal':list(N)})
  result[n]=rows
 return result
A=samples(BASE/'PA-1231-block/Morrow-Folio-Arcstep.blend')
B=samples(R/'Morrow-Folio-Arcstep-v2.blend')
out={}
for n in areas:
 if n.endswith('gray_lot'):
  relevant=lambda a:'Distant bitumen' in a['object']
 else:relevant=lambda a:'Distant streetscape / Facade 4' in a['object'] and abs(a['hit'][0]-52.8)<.02 and a['normal'][0]<-.9
 F=[(a,b) for a,b in zip(A[n],B[n]) if relevant(a)]
 out[n]={'total_fixed_camera_samples':len(A[n]),'samples_on_original_defect':len(F),'resolved_to_new_perimeter_geometry':sum(b['object'].startswith('EXT |') for a,b in F),'still_same_original_object':sum(a['object']==b['object'] for a,b in F)}
(R/'visual-audit.json').write_text(json.dumps(out,indent=2));print(out)
