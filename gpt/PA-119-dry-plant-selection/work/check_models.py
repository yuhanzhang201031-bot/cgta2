import bpy,json,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent;root=w.parents[1];out=w.parent
paths=[root/'PA-51-autumn-slope/Amber-Path-final.blend',root/'PA-51-v2-lod/Amber-Path-LOD.blend']
for p in paths:
 print('FILE',p.name,hashlib.sha256(p.read_bytes()).hexdigest(),flush=True);bpy.ops.wm.open_mainfile(filepath=str(p))
 for g in ['01 | medium grass kit instances','02 | static shrubs','04 | original dry stems']:
  co=bpy.data.collections[g];d={}
  for o in co.objects:
   m=o.data
   if m.name in d:continue
   m.calc_loop_triangles();v=[v.co for v in m.vertices];lo=[min(c[k] for c in v)for k in range(3)];hi=[max(c[k]for c in v)for k in range(3)]
   d[m.name]=({'mesh':m.name,'tri':len(m.loop_triangles),'materials':[x.name for x in m.materials],'bounds':[lo,hi],'example':o.name,'scale':list(o.scale)})
  print(g,len(d),flush=True)
  for rec in d.values():print(rec,flush=True)
