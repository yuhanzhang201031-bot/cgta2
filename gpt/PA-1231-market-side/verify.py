import bpy,pathlib,hashlib,json,struct
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent
m=json.loads((P/'patch-metrics.json').read_text())
r0=json.loads((P/'placement.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
base=P/'Tideline-left-side-decor.blend';g=P/'Tideline-left-side-decor.glb'
b=g.read_bytes();magic,v,total,jl,jt=struct.unpack_from('<4sIIII',b);j=json.loads(b[20:20+jl])
assert magic==b'glTF' and len(b)==total and not j.get('animations') and not j.get('skins') and not j.get('cameras')
assert 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[]) and not any('uri' in q for q in j.get('images',[])+j.get('buffers',[]))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(g));bpy.context.view_layer.update()
O=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in O:o.data.calc_loop_triangles()
V=[o.matrix_world@Vector(v) for o in O for v in o.bound_box]
bounds=[[min(v[i] for v in V) for i in range(3)],[max(v[i] for v in V) for i in range(3)]]
tr=sum(len(o.data.loop_triangles) for o in O)
assert tr==m['export']['triangles'] and len(O)==m['export']['meshes']
assert max(abs(bounds[i][k]-m['export']['bounds'][i][k]) for i in range(2) for k in range(3))<.00001
imgs=[]
for im in j.get('images',[]):
 q=j['bufferViews'][im['bufferView']];offset=20+jl+8+q.get('byteOffset',0);data=b[offset:offset+q['byteLength']]
 imgs.append({'name':im.get('name'),'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
report={'glb':{'sha256':sha(g),'bytes':g.stat().st_size,'reopened_meshes':len(O),'triangles':tr,'bounds':bounds,'embedded_images':imgs,'external_uri_count':0,'draco':False,'animation_skin_camera_count':0,'normal_materials':[m['name'] for m in j['materials'] if 'normalTexture' in m]},'original_texture_retained':any(i['sha256']=='7b7f00dbb029272389e7e00b6a52a7eb6456bd61635a7b11bae0a90a98ba10b8' for i in imgs)}
assert len(imgs)==6 and report['original_texture_retained']
bpy.ops.wm.open_mainfile(filepath=str(base));r={'sha256':sha(base),'bytes':base.stat().st_size,'mesh_count':sum(o.type=='MESH' for o in bpy.context.scene.objects),'embedded_images':sum(i.packed_file is not None for i in bpy.data.images),'external_images':sum(i.source=='FILE' and i.packed_file is None for i in bpy.data.images)}
assert r['mesh_count']==77 and r['embedded_images']==6 and r['external_images']==0
report['editable']=r
p=P/'Tideline-left-side-composition.linked.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
libs=[]
exp={pathlib.Path(n).name:h for n,h in r0['dependencies'].items() if n.endswith('.blend') and 'PA-1231-postbox-scene/' not in n}
exp['Tideline-left-side-decor.blend']=sha(base)
for lib in bpy.data.libraries:
 f=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve();libs.append({'file':f.name,'link':lib.filepath,'sha256':sha(f),'bytes':f.stat().st_size})
assert {l['file']:l['sha256'] for l in libs}==exp
assert not any(m.library is None for m in bpy.data.meshes) and not any(i.library is None and i.source=='FILE' for i in bpy.data.images)
o=s.objects['PA129 TideLine left side decoration only'];assert o.instance_collection.library and sum(q.type=='MESH' for q in o.instance_collection.all_objects)==77
wall=s.objects['Recessed masonry shell'];assert wall.library and len(wall.data.vertices)==24 and len(wall.data.polygons)==12
assert [[float(x) for x in row] for row in s.camera.matrix_world]==r0['original_camera_matrix']
assert len([o for o in s.objects if o.type=='LIGHT'])==16
# Verify existing instances unchanged against earlier actual PA126 reopen report.
orig=json.loads((P.parent/'PA-1231-postbox-scene/template-reopen.json').read_text())['instances']
for n,t in orig.items():
 o=s.objects[n];assert list(o.location)==t['loc'] and list(o.rotation_euler)==t['rot'] and list(o.scale)==t['scale']
report['composition']={'sha256':sha(p),'bytes':p.stat().st_size,'local_mesh':0,'local_file_images':0,'libraries':libs,'original_wall_topology_preserved':True,'original_instance_poses_preserved':True,'unchanged_camera':True,'original_lights':16,'evaluated_mesh_instances':sum(q.object.type=='MESH' for q in bpy.context.evaluated_depsgraph_get().object_instances)}
(P/'verify.json').write_text(json.dumps(report,indent=2));print('PASS')
