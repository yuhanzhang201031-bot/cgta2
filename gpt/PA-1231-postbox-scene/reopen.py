import bpy,pathlib,json,hashlib
P=pathlib.Path(bpy.data.filepath).parent
s=bpy.context.scene
r=json.loads((P/'visual-placement.json').read_text())
libs=[]
expected={pathlib.Path(n).name:v for n,v in r['source_dependencies'].items() if not n.startswith('PA-1231-cafe-scene/')}
for lib in bpy.data.libraries:
 f=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve()
 libs.append({'relative_link':lib.filepath,'file':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'bytes':f.stat().st_size})
assert {l['file']:l['sha256'] for l in libs}==expected
assert not any(m.library is None for m in bpy.data.meshes)
assert not any(i.library is None and i.source=='FILE' for i in bpy.data.images)
instances={}
for name,n in [('Oriel static art instance',365),('PA109 static cafe art instance',53),('PA120 ordinary static postbox',35)]:
 o=s.objects[name];assert o.instance_collection.library and o.instance_type=='COLLECTION'
 count=sum(p.type=='MESH' for p in o.instance_collection.all_objects);assert count==n
 instances[name]={'linked_meshes':count,'loc':list(o.location),'rot':list(o.rotation_euler),'scale':list(o.scale)}
assert r['original_poses']['boat']=={k:v for k,v in instances['Oriel static art instance'].items() if k!='linked_meshes'}
assert r['original_poses']['cafe']=={k:v for k,v in instances['PA109 static cafe art instance'].items() if k!='linked_meshes'}
assert r['postbox_pose']=={k:v for k,v in instances['PA120 ordinary static postbox'].items() if k!='linked_meshes'}
f=pathlib.Path(bpy.data.filepath);report={'opened':'PASS','blender':bpy.app.version_string,'local_mesh':0,'local_file_image':0,'libraries':libs,'instances':instances,'mesh_instances_eval':sum(x.object.type=='MESH' for x in bpy.context.evaluated_depsgraph_get().object_instances),'lights':len([o for o in s.objects if o.type=='LIGHT']),'template_sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'template_bytes':f.stat().st_size,'camera':s.camera.name,'camera_matrix':[[float(x) for x in row] for row in s.camera.matrix_world]}
assert report['camera_matrix']==r['matched_camera_matrix']
(P/'template-reopen.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
