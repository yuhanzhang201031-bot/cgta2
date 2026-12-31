from pathlib import Path
import bpy,json
p=Path(__file__).resolve().parent
spec=json.loads((p/'dependencies.json').read_text())
data={}
for label,f in [('near_editable',spec[0]['files'][0]),('near_glb',spec[0]['files'][1]),('far_glb',spec[1]['files'][1])]:
 if label=='near_editable':bpy.ops.wm.open_mainfile(filepath=str(p/f['file']))
 else:
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/f['file']))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 def bounds(o):
  vs=[o.matrix_world@v.co for v in o.data.vertices]
  return [[min(q[i]for q in vs)for i in range(3)],[max(q[i]for q in vs)for i in range(3)]]
 rows=[]
 for o in obs:
  b=bounds(o);o.data.calc_loop_triangles()
  rows.append({'name':o.name,'bounds':b,'tri':len(o.data.loop_triangles),'materials':[m.name if m else None for m in o.data.materials]})
 data[label]={'mesh_count':len(obs),'triangle_sum':sum(x['tri']for x in rows),'objects':rows,'images':[{'name':im.name,'size':list(im.size),'packed':bool(im.packed_file)}for im in bpy.data.images if im.source=='FILE']}
 print(label,len(obs),data[label]['triangle_sum'])
 for r in rows:
  if any(k in r['name'].lower()for k in ['side wall','lateral','foundation','roof','corner','belt','cornice','slab','paving']):print(r)
(p/'source-inspection.json').write_text(json.dumps(data,indent=2))
