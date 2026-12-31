from pathlib import Path
import bpy,math,json
from mathutils import Vector
P=Path(__file__).parent
# check ordinary visual contact only. No physical/structural calculations.
POLY=[(-14.7,-7.45),(13.35,-7.45),(15.70,-5.10),(15.70,5.65),(.5,5.65),(.5,10.18),(-1.02,10.18),(-1.02,18.35),(-14.7,18.35)]
def inside(x,y,p=POLY):
 result=False
 for i,(a,b) in enumerate(p):
  c,d=p[(i+1)%len(p)]
  if ((b>y)!=(d>y)) and x < (c-a)*(y-b)/(d-b)+a:result=not result
 return result
out={}
for t in ['Near','Far']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.wm.open_mainfile(filepath=str(P/('VerdeCorner-'+t+'.blend')))
 r=[]
 for o in bpy.context.scene.objects:
  if o.type=='MESH' and o.name.startswith('CC0'):
   v=[o.matrix_world@x.co for x in o.data.vertices]
   mn=[min(q[i] for q in v) for i in range(3)];mx=[max(q[i] for q in v) for i in range(3)]
   # whole actual XY vertices within the art apron, not just pivot point. 
   count=sum(not inside(q.x,q.y) for q in v)
   r.append(dict(name=o.name,vertices=len(v),bounds=[mn,mx],outsideXY=count,bottomDelta=mn[2]-.17))
 assert len(r)==4,r
 assert all(x['outsideXY']==0 and abs(x['bottomDelta'])<1e-5 for x in r),r
 out[t]=r
(P/'anchors.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
