import bpy,pathlib,struct,json,hashlib
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'pack'
f=p/'OcherRim.glb';b=f.read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);assert all(not x.get('uri') for k in ['buffers','images'] for x in j.get(k,[]));assert all('bufferView' in x for x in j['images'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];bb=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box]
for o in obs:o.data.calc_loop_triangles()
d={'glb':{'mesh_objects':len(obs),'triangles':sum(len(o.data.loop_triangles) for o in obs),'embedded_images':len(j['images']),'image_resolution':{i.name:list(i.size) for i in bpy.data.images if i.type=='IMAGE'},'min_xyz':[min(v[i] for v in bb) for i in range(3)],'max_xyz':[max(v[i] for v in bb) for i in range(3)],'external_uris':False,'mesh_names':[(o.name,len(o.data.loop_triangles)) for o in obs],'all_nonempty':all(len(o.data.polygons)>0 for o in obs)}}
bpy.ops.wm.open_mainfile(filepath=str(p/'OcherRim.blend'));d['blend']={'packed_images':{i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'},'render_engine':bpy.context.scene.render.engine,'max_samples':bpy.context.scene.cycles.samples,'adaptive_min':bpy.context.scene.cycles.adaptive_min_samples,'adaptive_threshold':bpy.context.scene.cycles.adaptive_threshold,'denoise':bpy.context.scene.cycles.use_denoising};assert all(d['blend']['packed_images'].values())
for f in [p/'OcherRim.glb',p/'OcherRim.blend']:d[f.name+'_sha256']=hashlib.sha256(f.read_bytes()).hexdigest()
(p/'verification.json').write_text(json.dumps(d,indent=2));print(d['glb']['mesh_objects'],d['glb']['triangles'])
