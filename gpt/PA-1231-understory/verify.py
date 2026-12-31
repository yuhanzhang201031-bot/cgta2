import bpy,pathlib,json,struct,hashlib
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'pack';results={}
for f in sorted(p.glob('*.glb')):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);buf=b[28+n:];assert all(not t.get('uri') for k in ['images','buffers'] for t in j.get(k,[]));imgs={}
 for t in j.get('images',[]):
  v=j['bufferViews'][t['bufferView']];o=v.get('byteOffset',0);imgs[t.get('name')]=hashlib.sha256(buf[o:o+v['byteLength']]).hexdigest()
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];data=set(o.data for o in obs);bb=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box]
 for m in data:m.calc_loop_triangles()
 d={'mesh_objects':len(obs),'unique_mesh_data':len(data),'instance_triangles':sum(len(o.data.loop_triangles) for o in obs),'unique_triangles':sum(len(m.loop_triangles) for m in data),'images_embedded':len(imgs),'image_SHA256':imgs,'bounds':[list(map(lambda i:round(min(v[i] for v in bb),6),range(3))),list(map(lambda i:round(max(v[i] for v in bb),6),range(3)))],'foliage_materials_masked':[(m.get('name'),m.get('alphaMode'),m.get('alphaCutoff'),m.get('doubleSided')) for m in j['materials'] if m.get('alphaMode')],'background_tree_excluded':all(not ('Maple' in o.name or 'Context' in o.name or 'Backdrop' in o.name) for o in obs),'sha256':hashlib.sha256(b).hexdigest()}
 assert d['background_tree_excluded'];assert len(d['foliage_materials_masked'])==4 and all(x[1]=='MASK' for x in d['foliage_materials_masked'])
 results[f.name]=d
assert results['WoodlandEdge-LOD0.glb']['image_SHA256']==results['WoodlandEdge-LOD1.glb']['image_SHA256']
bpy.ops.wm.open_mainfile(filepath=str(p.parent/'revised'/'WoodlandEdge.blend'));pi={i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'};assert all(pi.values());results['blend']={'packed_images':pi,'sha256':hashlib.sha256((p.parent/'revised'/'WoodlandEdge.blend').read_bytes()).hexdigest(),'background_stage_objects':len(bpy.data.collections['Reused background trees / presentation only'].objects)}
(p/'verification.json').write_text(json.dumps(results,indent=2));print({k:(v['instance_triangles'],v['unique_triangles'],v['images_embedded']) for k,v in results.items() if 'instance_triangles'in v})
