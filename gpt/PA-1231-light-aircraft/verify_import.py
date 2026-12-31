import bpy,pathlib,json,struct,hashlib,math
P=pathlib.Path(__file__).resolve().parent
report={}
for tag in ['near','far']:
 path=P/f'Balak-Small-Airplane-{tag}.glb';b=path.read_bytes();magic,v,size,jlen,jtype=struct.unpack_from('<4sIIII',b);de=json.loads(b[20:20+jlen])
 assert magic==b'glTF' and size==len(b) and v==2
 assert not de.get('animations') and not de.get('skins') and not de.get('cameras')
 assert 'Vojtěch Balák' in de['asset']['copyright'] and de['asset']['extras']['License']=='https://creativecommons.org/licenses/by/3.0/'
 assert not any('uri' in x for x in de.get('buffers',[])+de.get('images',[]))
 assert 'KHR_draco_mesh_compression' not in de.get('extensionsUsed',[])
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(path));objects=[o for o in bpy.context.scene.objects if o.type=='MESH'];bpy.context.view_layer.update()
 from mathutils import Vector
 pts=[o.matrix_world@Vector(v) for o in objects for v in o.bound_box]
 bounds=[[min(x[i] for x in pts) for i in range(3)],[max(x[i] for x in pts) for i in range(3)]]
 for o in objects:o.data.calc_loop_triangles()
 tr=sum(len(o.data.loop_triangles) for o in objects)
 count=sum(len(m['primitives']) for m in de.get('meshes',[]))
 report[tag]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'reopened_mesh_objects':len(objects),'triangles':tr,'visual_normalized_aabb':bounds,'material_names':sorted({m.name for o in objects for m in o.data.materials}),'glb_primitives':count,'external_uri_count':0,'draco':False,'extensions':de.get('extensionsUsed',[])}
 bin_start=20+jlen+8
 report[tag]['embedded_images']=[]
 for i in de.get('images',[]):
  v=de['bufferViews'][i['bufferView']];start=bin_start+v.get('byteOffset',0);ib=b[start:start+v['byteLength']]
  report[tag]['embedded_images'].append({'name':i.get('name'),'bytes':len(ib),'sha256':hashlib.sha256(ib).hexdigest(),'mimeType':i.get('mimeType')})
 report[tag]['roughness_texture_materials']=[m['name'] for m in de['materials'] if 'metallicRoughnessTexture' in m.get('pbrMetallicRoughness',{})]
 report[tag]['static_checks']={'animations':len(de.get('animations',[])),'skins':len(de.get('skins',[])),'cameras':len(de.get('cameras',[])),'embedded_author':de['asset']['copyright'],'embedded_license':de['asset']['extras']['License']}
 print(tag,report[tag])
bpy.ops.wm.open_mainfile(filepath=str(P/'Balak-Small-Airplane.static.blend'));report['blend']={'collections':[(c.name,len(c.objects)) for c in bpy.data.collections if c.users],'packed_external_images':sum(1 for i in bpy.data.images if i.packed_file),'external_images':sum(1 for i in bpy.data.images if i.source=='FILE' and not i.packed_file),'objects':len(bpy.context.scene.objects),'sha256':hashlib.sha256((P/'Balak-Small-Airplane.static.blend').read_bytes()).hexdigest(),'bytes':(P/'Balak-Small-Airplane.static.blend').stat().st_size}
(P/'reimport-check.json').write_text(json.dumps(report,indent=2))
print('COMPLETE')
