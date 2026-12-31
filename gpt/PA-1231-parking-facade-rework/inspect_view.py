"""Read-only camera surface audit of prior fictional civilian static streetscape."""
from pathlib import Path
import bpy,json,collections,numpy as np
from mathutils import Vector
R=Path(__file__).resolve().parent;F=R.parent/'PA-1231-parking-composition/PA154-parked-street-art.blend'
bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene;c=next(x for x in S.objects if x.type=='CAMERA' and x.name.startswith('PA154 01 '));S.camera=c;S.render.resolution_x=1480;S.render.resolution_y=920;S.render.resolution_percentage=100;bpy.context.view_layer.update();D=bpy.context.evaluated_depsgraph_get();f=c.data.view_frame(scene=S);xmin=min(v.x for v in f);xmax=max(v.x for v in f);ymin=min(v.y for v in f);ymax=max(v.y for v in f);z=f[0].z;rot=c.rotation_euler.to_matrix()
def hit(x,y):
 d=rot@Vector((xmin+(x+.5)/1480*(xmax-xmin),ymax-(y+.5)/920*(ymax-ymin),z));d.normalize();h,p,n,i,o,M=S.ray_cast(D,c.location,d,distance=300)
 if not h:return {'pixel':[x,y],'hit':False}
 m=o.data.materials[o.data.polygons[i].material_index].name if o.type=='MESH' and len(o.data.materials) else None
 return {'pixel':[x,y],'hit':True,'object':o.name,'face':i,'location':list(p),'normal':list(n),'material':m,'collections':[t.name for t in o.users_collection]}
# Sample selected visible original blank art surfaces.
samples=[(35,220),(60,290),(99,260),(140,175),(165,180),(220,200),(245,300),(285,220),(310,230),(348,185),(380,260),(425,210),(470,278),(495,300),(510,340),(540,285),(560,330),(570,385),(600,300),(640,310),(1240,370),(1245,390),(1232,374),(1225,355),(1220,395),(1228,420),(1230,440),(1225,465)]
rows=[hit(*p) for p in samples]
for a in rows:print(a)
# list visible mesh objects from left target rectangle via coarse sample grid
rec=collections.defaultdict(list)
for x in range(0,620,20):
 for y in range(80,450,20):
  a=hit(x,y)
  if a['hit']:rec[a['object']].append(a)
summary={}
for k,L in rec.items():
 coords=np.array([a['location'] for a in L]);summary[k]={'count':len(L),'hit_range':[coords.min(0).tolist(),coords.max(0).tolist()],'materials':sorted({str(a['material']) for a in L})}
(R/'camera-blank-surface-audit.json').write_text(json.dumps({'samples':rows,'visible_left_region':summary,'camera':c.name},indent=2))
print('LEFT RANGE',json.dumps(summary,indent=1))
