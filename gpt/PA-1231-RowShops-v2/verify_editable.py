import bpy,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
rows=[]
for n in ['Rill','Loom','Aster','Harbor']:
 allm=[]
 for path,glb in [(P/'editable'/(n+'-Far.blend'),False),(P/'models'/(n+'-Far.glb'),True)]:
  bpy.ops.wm.read_factory_settings(use_empty=True)
  if glb:bpy.ops.import_scene.gltf(filepath=str(path))
  else:bpy.ops.wm.open_mainfile(filepath=str(path))
  bpy.context.view_layer.update()
  o=[x for x in bpy.context.scene.objects if x.type=='MESH'];pt=[x.matrix_world@Vector(v) for x in o for v in x.bound_box]
  lo=[min(p[k] for p in pt) for k in range(3)];hi=[max(p[k] for p in pt) for k in range(3)]
  imgs=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
  assert not imgs
  allm.append({'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'triangles':sum(sum(len(f.vertices)-2 for f in x.data.polygons) for x in o),'objects':len(o),'bounds':[lo,hi],'externalImages':imgs})
 a,b=allm
 assert a['triangles']==b['triangles']
 assert max(abs(x-y) for q,r in zip(a['bounds'],b['bounds']) for x,y in zip(q,r))<.001
 rows.append(dict(name=n,editable=a,glb=b))
(P/'editable-check.json').write_text(json.dumps(rows,indent=2))
