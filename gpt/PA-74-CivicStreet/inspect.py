from pathlib import Path
import bpy,json
p=Path(__file__).resolve().parent;spec=json.load(open(p/'dependencies.json'))
rr=[]
for r in spec:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/'work'/r['member']))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];rows=[]
 for o in obs:
  xyz=[o.matrix_world@v.co for v in o.data.vertices];o.data.calc_loop_triangles()
  rows.append(dict(name=o.name,triangles=len(o.data.loop_triangles),min=[min(v[i]for v in xyz)for i in range(3)],max=[max(v[i]for v in xyz)for i in range(3)]))
 lo=[min(x['min'][i]for x in rows)for i in range(3)];hi=[max(x['max'][i]for x in rows)for i in range(3)]
 rr.append(dict(key=r['key'],triangles=sum(x['triangles']for x in rows),bounds=[lo,hi],mesh_objects=len(rows),meshes=rows))
 print(r['key'],lo,hi,rr[-1]['triangles'],flush=True)
(p/'work'/'source-bounds.json').write_text(json.dumps(rr,indent=2))
