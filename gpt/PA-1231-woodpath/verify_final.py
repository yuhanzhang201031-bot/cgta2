import bpy, pathlib, json,struct,hashlib
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'final'
glb=p/'Woodpath.glb';b=glb.read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);assert all(not x.get('uri') for k in ['buffers','images'] for x in j.get(k,[]))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];bb=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box]
s=0
for o in obs:o.data.calc_loop_triangles();s+=len(o.data.loop_triangles)
out={'glb':{'mesh_objects':len(obs),'unique_mesh_data':len(set(o.data for o in obs)),'world_instance_triangles':s,'images':len(j['images']),'picture_embedded':all('bufferView' in x for x in j['images']),'bounds_min':[min(v[i] for v in bb) for i in range(3)],'bounds_max':[max(v[i] for v in bb) for i in range(3)],'nonempty':all(len(o.data.polygons)>0 for o in obs),'no_external_uri':True}}
bpy.ops.wm.open_mainfile(filepath=str(p/'Woodpath.blend'));out['blend']={'image_pack':{i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'},'scene':bpy.context.scene.name};assert all(out['blend']['image_pack'].values())
for f in [glb,p/'Woodpath.blend']:out[f.name+'_sha256']=hashlib.sha256(f.read_bytes()).hexdigest()
(p/'verification.json').write_text(json.dumps(out,indent=2));print(out)
