import bpy,bmesh,json,hashlib,math,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
def stats():
 ob=[o for o in bpy.context.scene.objects if o.type=='MESH']
 tri=sum(len(o.data.loop_triangles) if o.data.loop_triangles else sum(max(0,len(p.vertices)-2) for p in o.data.polygons) for o in ob)
 pts=[o.matrix_world@Vector(c) for o in ob for c in o.bound_box]
 return {'mesh_instances':len(ob),'triangles':tri,'bounds':[[min(v[k] for v in pts) for k in range(3)],[max(v[k] for v in pts) for k in range(3)]],'images_packed':[i.name for i in bpy.data.images if i.packed_file]}
bpy.ops.wm.open_mainfile(filepath=str(P/'Tideline.blend'));blend=stats()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'Tideline.glb'));g=stats()
raw=(P/'Tideline.glb').read_bytes();sz=struct.unpack('<I',raw[12:16])[0];doc=json.loads(raw[20:20+sz]);u=[(k,x['uri']) for k in ['images','buffers'] for x in doc.get(k,[]) if x.get('uri')]; gtri=sum((doc['accessors'][p['indices']]['count']//3) for m in doc['meshes'] for p in m['primitives'])
assert not u and len(doc.get('images',[]))>=1 and all('bufferView' in v for v in doc['images'])
d=max(abs(a-b) for aa,bb in zip(g['bounds'],blend['bounds']) for a,b in zip(aa,bb));assert d<.002 and g['triangles']>5000
v={'Blender':bpy.app.version_string,'GLB_bytes':len(raw),'GLB_sha256':hashlib.sha256(raw).hexdigest(),'file_triangles_without_instancing':gtri,'embedded_images':len(doc['images']),'external_URIs':u,'bounds_difference_max':d,'original':blend,'clean_reimport':g};(P/'verify.json').write_text(json.dumps(v,indent=2)+'\n');print('VERIFY',v)
