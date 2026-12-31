import bpy,pathlib,hashlib,json
p=pathlib.Path(bpy.data.filepath)
s=bpy.context.scene
expect={'Blue-Kiln-Quayside-MidFar.blend':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440','Oriel-ferry.blend':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a','Sage-Cafe-Shade.blend':'bf8887c3c615b69260e3d2f7e1dccfb81b31beab0cd192246ee28b5a42b8bf0d'}
libs=[]
for l in bpy.data.libraries:
 f=pathlib.Path(bpy.path.abspath(l.filepath)).resolve()
 libs.append({'relative':l.filepath,'source':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'bytes':f.stat().st_size})
assert {a['source']:a['sha256'] for a in libs}==expect
assert not any(m.library is None for m in bpy.data.meshes)
assert not any(i.library is None and i.source=='FILE' for i in bpy.data.images)
c=s.objects['PA109 static cafe art instance'];boat=s.objects['Oriel static art instance']
assert c.instance_collection.library and boat.instance_collection.library
assert c.instance_type==boat.instance_type=='COLLECTION'
report={'reopen':'PASS','blender':bpy.app.version_string,'libraries':libs,'template_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'template_bytes':p.stat().st_size,'local_mesh_data':0,'local_file_image_data':0,'ferry_linked_mesh_objects':sum(o.type=='MESH' for o in boat.instance_collection.all_objects),'cafe_linked_mesh_objects':sum(o.type=='MESH' for o in c.instance_collection.all_objects),'evaluated_mesh_instances':sum(o.object.type=='MESH' for o in bpy.context.evaluated_depsgraph_get().object_instances),'original_ferry_pose':list(boat.location),'cafe_pose':list(c.location),'original_lights':len([o for o in s.objects if o.type=='LIGHT' and o.library is not None]),'local_cameras':[o.name for o in s.objects if o.type=='CAMERA' and o.library is None]}
assert report['ferry_linked_mesh_objects']==365 and report['cafe_linked_mesh_objects']==53
(p.parent/'template-reopen.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
