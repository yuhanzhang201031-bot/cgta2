import bpy,pathlib,json,struct,hashlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
r={};base=json.loads((P/'metrics.json').read_text())
for tag in ['near','far']:
 p=P/f'Stillpost-{tag}.glb';b=p.read_bytes();magic,version,sz,jl,jt=struct.unpack_from('<4sIIII',b);j=json.loads(b[20:20+jl])
 assert magic==b'glTF' and len(b)==sz and version==2 and not j.get('animations') and not j.get('skins') and not j.get('cameras')
 assert not any('uri' in v for v in j.get('images',[])+j.get('buffers',[]))
 assert 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 objs=[o for o in bpy.context.scene.objects if o.type=='MESH'];pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 for o in objs:o.data.calc_loop_triangles()
 tr=sum(len(o.data.loop_triangles) for o in objs)
 assert tr==base[tag]['export']['triangles']
 bounds=[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
 assert max(abs(bounds[i][k]-base[tag]['export']['bounds'][i][k]) for i in range(2) for k in range(3))<.00001
 imgs=[]
 for im in j.get('images',[]):
  q=j['bufferViews'][im['bufferView']];offset=20+jl+8+q.get('byteOffset',0);data=b[offset:offset+q['byteLength']];imgs.append({'name':im.get('name'),'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
 r[tag]={'sha256':sha(p),'bytes':p.stat().st_size,'reimported_meshes':len(objs),'triangles':tr,'bounds':bounds,'embedded_images':imgs,'roughness_tex_materials':[m['name'] for m in j['materials'] if 'metallicRoughnessTexture' in m.get('pbrMetallicRoughness',{})],'normal_tex_materials':[m['name'] for m in j['materials'] if 'normalTexture' in m],'external_uri_count':0,'draco':False,'animation_skin_camera_count':0}
 assert len(imgs)>=3 and r[tag]['roughness_tex_materials'] and r[tag]['normal_tex_materials']
assert sorted(x['sha256'] for x in r['near']['embedded_images'])==sorted(x['sha256'] for x in r['far']['embedded_images'])
bpy.ops.wm.open_mainfile(filepath=str(P/'Stillpost.blend'))
r['blend']={'bytes':(P/'Stillpost.blend').stat().st_size,'sha256':sha(P/'Stillpost.blend'),'editable_collections':[(c.name,len(c.objects)) for c in bpy.data.collections if c.users],'packed_images':sum(i.packed_file is not None for i in bpy.data.images),'external_images':sum(i.source=='FILE' and i.packed_file is None for i in bpy.data.images)}
assert r['blend']['packed_images']==3 and r['blend']['external_images']==0
r['source_texture_files']={p.name:sha(p) for p in (P/'textures').glob('*.png')}
(P/'reimport.json').write_text(json.dumps(r,indent=2));print('PASS')
