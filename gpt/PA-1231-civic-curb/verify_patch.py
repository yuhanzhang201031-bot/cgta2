import bpy,pathlib,json,struct,hashlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((P/'patch-metrics.json').read_text())
p=P/'Stone-edge-face-patch.glb';b=p.read_bytes();magic,v,total,jl,jt=struct.unpack_from('<4sIIII',b);j=json.loads(b[20:20+jl])
assert magic==b'glTF' and total==len(b) and v==2 and not j.get('cameras') and not j.get('skins') and not j.get('animations')
assert not any('uri' in o for o in j.get('buffers',[])+j.get('images',[])) and 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
o=[o for o in bpy.context.scene.objects if o.type=='MESH']
for a in o:a.data.calc_loop_triangles()
q=[a.matrix_world@Vector(v) for a in o for v in a.bound_box]
bb=[[min(v[i] for v in q) for i in range(3)],[max(v[i] for v in q) for i in range(3)]]
tr=sum(len(a.data.loop_triangles) for a in o);assert tr==m['export']['triangles'] and len(o)==m['export']['objects'] and max(abs(bb[i][k]-m['export']['bounds'][i][k]) for i in range(2) for k in range(3))<.00001
imgs=[]
for a in j['images']:
 q=j['bufferViews'][a['bufferView']];n=20+jl+8+q.get('byteOffset',0);d=b[n:n+q['byteLength']];imgs.append({'name':a['name'],'bytes':len(d),'sha256':hashlib.sha256(d).hexdigest()})
r={'glb':{'sha256':sha(p),'bytes':p.stat().st_size,'meshes':len(o),'triangles':tr,'bounds':bb,'embedded_images':imgs,'external_uri':0,'draco':False,'animation_skin_camera':0}}
assert len(imgs)==3
p=P/'Stone-edge-face-patch.blend';bpy.ops.wm.open_mainfile(filepath=str(p))
r['blend']={'sha256':sha(p),'bytes':p.stat().st_size,'editable_meshes':sum(o.type=='MESH' for o in bpy.context.scene.objects),'packed_images':sum(i.packed_file is not None for i in bpy.data.images),'external_images':sum(i.source=='FILE' and i.packed_file is None for i in bpy.data.images)}
assert r['blend']['editable_meshes']==23 and r['blend']['packed_images']==3 and r['blend']['external_images']==0
(P/'verified-patch.json').write_text(json.dumps(r,indent=2));print('PASS')
