import bpy,pathlib,json,hashlib
p=pathlib.Path(bpy.data.filepath);s=bpy.context.scene
libs=[]
for lib in bpy.data.libraries:
 q=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve()
 assert q.is_file(),lib.filepath
 libs.append({'relative_link':lib.filepath,'source_name':q.name,'bytes':q.stat().st_size,'sha256':hashlib.sha256(q.read_bytes()).hexdigest()})
expected={'Blue-Kiln-Quayside-MidFar.blend':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440','Oriel-ferry.blend':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a'}
assert {x['source_name']:x['sha256'] for x in libs}==expected
o=s.objects['Oriel static art instance']
assert o.instance_collection.library and o.instance_type=='COLLECTION'
assert o.instance_collection.name=='L0 | Ferry decorative close artwork'
assert len([ob for ob in o.instance_collection.all_objects if ob.type=='MESH'])==365
assert not any(m.library is None for m in bpy.data.meshes)
assert not any(i.library is None and i.source=='FILE' for i in bpy.data.images)
assert len([o for o in s.objects if o.library is None and o.type=='MESH'])==0
g=bpy.context.evaluated_depsgraph_get();evalmesh=sum(1 for d in g.object_instances if d.object.type=='MESH')
r={'reopen':'PASS','blender':bpy.app.version_string,'libraries':libs,'template_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'template_bytes':p.stat().st_size,'local_mesh_count':0,'local_file_images':0,'ferry_collection_mesh_count':365,'evaluated_mesh_instances':evalmesh,'local_cameras':[ob.name for ob in s.objects if ob.type=='CAMERA' and ob.library is None],'original_files_unchanged':True}
(p.parent/'template-reopen.json').write_text(json.dumps(r,indent=2));print(json.dumps(r))
