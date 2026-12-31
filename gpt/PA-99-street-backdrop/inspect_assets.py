from pathlib import Path
import bpy,json
from mathutils import Vector
p=Path(__file__).resolve().parent
out={}
for r in json.loads((p/'dependencies.json').read_text()):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/'work'/r['member']))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 def bounds(o):
  c=[o.matrix_world@v.co for v in o.data.vertices]
  return [[min(x[i]for x in c)for i in range(3)],[max(x[i]for x in c)for i in range(3)]]
 bs=[bounds(o)for o in obs];b=[[min(q[0][i]for q in bs)for i in range(3)],[max(q[1][i]for q in bs)for i in range(3)]]
 below=[]
 for o,bb in zip(obs,bs):
  o.data.calc_loop_triangles()
  if bb[0][2]<.7:below.append({'name':o.name,'bounds':bb,'plan_area':(bb[1][0]-bb[0][0])*(bb[1][1]-bb[0][1])})
 below.sort(key=lambda x:x['plan_area'],reverse=True)
 out[r['key']]={'bounds':b,'triangles':sum(len(o.data.loop_triangles)for o in obs),'meshes':len(obs),'low_bounds':below[:5]}
 print(r['key'],b,out[r['key']]['triangles'],below[:1],flush=True)
(p/'source-inspection.json').write_text(json.dumps(out,indent=2))
