"""Static art source island inspection for precise removable old backdrop facade objects."""
from pathlib import Path
import bpy,numpy as np,json,collections
from mathutils import Vector
R=Path(__file__).resolve().parent;F=R.parent/'PA-1231-parking-composition/PA154-parked-street-art.blend';bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene
def comp(o):
 m=o.data;v=np.array([tuple(o.matrix_world@p.co) for p in m.vertices]);q=np.round(v/1e-5).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True);par=np.arange(len(np.unique(inv)),dtype=np.int32)
 def find(i):
  while par[i]!=i:par[i]=par[par[i]];i=par[i]
  return i
 def union(i,j):
  a=find(i);b=find(j)
  if a!=b:par[b]=a
 for f in m.polygons:
  ids=inv[list(f.vertices)];a=ids[0]
  for b in ids[1:]:union(a,b)
 gr=collections.defaultdict(list)
 for f in m.polygons:gr[find(inv[f.vertices[0]])].append(f.index)
 out=[]
 for k,ps in gr.items():
  ids=np.unique(np.concatenate([np.array(m.polygons[i].vertices[:]) for i in ps]));a=v[ids];lo=a.min(0);hi=a.max(0);out.append({'id':int(k),'n_faces':len(ps),'lo':lo.tolist(),'hi':hi.tolist(),'poly_ids':ps})
 return out
rec={}
for o in S.objects:
 if o.type!='MESH':continue
 match=('ROAD | Distant streetscape / ' in o.name and any(t in o.name for t in ['Facade ','Roof and slab flashing','Recessed glass'])) or ('West background endwall' in o.name) or ('W-side existing brown building' in o.name) or ('BATCH | Kiln fixed architecture |' in o.name)
 if not match:continue
 groups=comp(o);rec[o.name]={'total_faces':len(o.data.polygons),'groups':groups,'collections':[c.name for c in o.users_collection]}
 print(o.name,'islands',len(groups))
 for a in groups:
  lo=np.array(a['lo']);hi=np.array(a['hi'])
  if ('Facade ' in o.name and lo[0]<-30 and hi[0]>-83 and lo[1]>8 and hi[1]<22) or ('West background endwall' in o.name or 'W-side existing brown building' in o.name) or ('BATCH | Kiln fixed architecture |' in o.name and hi[0]>-11.55):print(' ',a['id'],a['n_faces'],np.round(lo,4),np.round(hi,4))
(R/'source-art-islands.json').write_text(json.dumps(rec,indent=1,ensure_ascii=False))
print('ISLAND_PASS')
