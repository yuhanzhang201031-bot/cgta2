import bpy,struct,hashlib,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
def stats():
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];t=0
 pts=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return {'instances':len(obs),'triangles':t,'bounds':[[min(v[k] for v in pts) for k in range(3)],[max(v[k] for v in pts) for k in range(3)]],'packed_images':[x.name for x in bpy.data.images if x.packed_file]}
bpy.ops.wm.open_mainfile(filepath=str(P/'Harbour-View.blend'));blend=stats()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'Harbour-View.glb'));glb=stats()
raw=(P/'Harbour-View.glb').read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]]);ex=[(key,x['uri']) for key in ['buffers','images'] for x in d.get(key,[]) if x.get('uri')];delta=max(abs(a-b) for aa,bb in zip(blend['bounds'],glb['bounds']) for a,b in zip(aa,bb));assert delta<.002 and not ex and all('bufferView' in i for i in d.get('images',[]))
assert blend['triangles']==glb['triangles'] and len(d.get('images',[]))>=4
result={'Blender':bpy.app.version_string,'GLB_SHA256':hashlib.sha256(raw).hexdigest(),'GLB_bytes':len(raw),'external_URIs':ex,'embedded_images':len(d['images']),'maximum_bound_difference':delta,'blend':blend,'clean_GLTF_reimport':glb}
(P/'verify.json').write_text(json.dumps(result,indent=2)+'\n')
print('verified GLB',result)
