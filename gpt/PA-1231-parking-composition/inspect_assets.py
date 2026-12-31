from pathlib import Path
import bpy,json,numpy as np,hashlib
from mathutils import Vector
R=Path(__file__).resolve().parent;files={'bus':R.parent/'PA-1231-bus-far-repair/Harbor-Teal-City-Bus-LOD1-PA136.glb','cargo':R.parent/'PA-1231-cargo-van/Slate-Parcel-LOD0.glb','micro':R.parent/'PA-1231-microvan-review/Sage-Cream-Microvan-LOD0-cabinlight-PA144.glb','bike':R.parent/'PA-1231-bike-refine/CycleRack-v2-LOD0.glb'}
rec={}
for key,p in files.items():
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 allpts=[];detail=[]
 for o in obs:
  a=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]);allpts.append(a);o.data.calc_loop_triangles()
  detail.append({'name':o.name,'bounds':[a.min(0).tolist(),a.max(0).tolist()],'triangles':len(o.data.loop_triangles),'vertices_below_base_minus_001':int((a[:,2]<-.001).sum())})
 a=np.concatenate(allpts);rec[key]={'relative_path':str(p.relative_to(R.parent)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size,'bounds':[a.min(0).tolist(),a.max(0).tolist()],'objects':detail}
 print(key,'bounds',a.min(0),a.max(0),'meshes',len(obs),'triangles',sum(x['triangles'] for x in detail))
 for d in detail:
  if 'wheel' in d['name'].lower() or 'tyre' in d['name'].lower() or d['vertices_below_base_minus_001']:print(' ',d)
(R/'input-asset-inspection.json').write_text(json.dumps(rec,indent=2))
print('ASSET_PASS')
