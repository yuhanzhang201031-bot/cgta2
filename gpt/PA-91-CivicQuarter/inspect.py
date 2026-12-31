import bpy, sys, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
res={}
for r in json.loads((p/'dependencies.json').read_text()):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/'work'/r['member']))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 def bounds(objs):
  co=[o.matrix_world@v.co for o in objs for v in o.data.vertices]
  return [[min(v[i] for v in co)for i in range(3)],[max(v[i]for v in co)for i in range(3)]]
 allb=bounds(obs);lower=[]
 for o in obs:
  b=bounds([o]); d=Vector(b[1])-Vector(b[0]);o.data.calc_loop_triangles()
  if b[0][2]<.55 or ('ground' in o.name.lower() or 'apron' in o.name.lower() or 'pave' in o.name.lower()):
   lower.append({'name':o.name,'bounds':b,'dims':list(d),'tri':len(o.data.loop_triangles)})
 tri=sum(len(o.data.loop_triangles) for o in obs)
 lower.sort(key=lambda x: (x['dims'][0]*x['dims'][1]),reverse=True)
 res[r['key']]={'bounds':allb,'mesh_count':len(obs),'tri':tri,'low_candidates':lower[:16]}
 print(r['key'],allb,tri,[(x['name'],x['bounds']) for x in lower[:5]],flush=True)
(p/'work'/'inspection.json').write_text(json.dumps(res,indent=2))
