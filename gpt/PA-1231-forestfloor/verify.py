import bpy, pathlib, json, struct
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'pack'; results={}
for f in sorted(p.glob('*.glb')):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);assert not any('uri' in x for typ in ['images','buffers'] for x in j[typ]);assert all('bufferView'in x for x in j['images'])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));objects=[o for o in bpy.context.scene.objects if o.type=='MESH'];bb=[o.matrix_world@Vector(v) for o in objects for v in o.bound_box]
 t=0
 for o in objects:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 results[f.name]={'triangles':t,'objects':len(objects),'embedded_images':len(j['images']),'bounds':[list(map(lambda i:round(min(v[i] for v in bb),6),range(3))),list(map(lambda i:round(max(v[i] for v in bb),6),range(3)))],'nonempty':all(len(o.data.polygons)>0 for o in objects),'image_resolution':[[i.name,list(i.size)] for i in bpy.data.images if i.type=='IMAGE']}
bpy.ops.wm.open_mainfile(filepath=str(p/'UnderBeech.blend')); results['blend_packed']={i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'};assert all(results['blend_packed'].values());(p/'reimport.json').write_text(json.dumps(results,indent=2));print(results)
