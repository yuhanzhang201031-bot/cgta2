from pathlib import Path
import bpy,numpy as np,json
from mathutils import Vector
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R.parent/'PA-1231-parking-composition/PA154-parked-street-art.blend'));S=bpy.context.scene
rows=[]
for o in S.objects:
 if o.type!='MESH' or not any(c.name.startswith('02 • Folio and Kiln') for c in o.users_collection):continue
 v=np.array([tuple(o.matrix_world@p.co) for p in o.data.vertices]);lo=v.min(0);hi=v.max(0)
 if hi[0]>=-11.61 and lo[0]<=-11.2 and hi[1]>=8.1 and lo[1]<=12.7:
  rec={'name':o.name,'bounds':[lo.tolist(),hi.tolist()],'materials':[m.name for m in o.data.materials],'face_count':len(o.data.polygons)}
  rows.append(rec);print(o.name,np.round(lo,3),np.round(hi,3),rec['materials'])
(R/'kiln-right-side-source-objects.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False))
