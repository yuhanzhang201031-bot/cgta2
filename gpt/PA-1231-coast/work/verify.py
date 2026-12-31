import bpy,json,struct,math,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent.parent
j={'blender':bpy.app.version_string,'verification':'independent clean re-open, decode and reimport; no game integration'}
for suffix in ('blend','glb'):
 bz=p/('Intertidal.'+suffix);bpy.ops.wm.read_factory_settings(use_empty=True)
 if suffix=='blend':bpy.ops.wm.open_mainfile(filepath=str(bz))
 else:bpy.ops.import_scene.gltf(filepath=str(bz))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 meshes={o.data for o in obs}; cnt=sum(len(o.data.polygons) for o in obs)
 for m in meshes:m.calc_loop_triangles()
 im=[i for i in bpy.data.images if i.type=='IMAGE' and i.name not in ['Render Result','Viewer Node']]
 assert all(i.packed_file and tuple(i.size)!= (0,0) for i in im);assert len(im)>=8
 assert len(obs)>70 and len(meshes)==3
 j[suffix]={'bytes':bz.stat().st_size,'sha256':hashlib.sha256(bz.read_bytes()).hexdigest(),'placed_meshes':len(obs),'distinct_meshes':len(meshes),'distinct_mesh_triangles':sum(len(m.loop_triangles) for m in meshes),'instanced_triangles':sum(len(o.data.loop_triangles) for o in obs),'materials':sorted({s.name for m in meshes for s in m.materials if s}),'images':[(i.name,i.size[0],i.size[1]) for i in im],'all_images_packed':True,'bounds':[round(min((o.matrix_world@v.co)[i] for m in meshes for o in obs if o.data==m for v in m.vertices),4) for i in range(3)]+[round(max((o.matrix_world@v.co)[i] for m in meshes for o in obs if o.data==m for v in m.vertices),4) for i in range(3)]}
with open(p/'Intertidal.glb','rb') as f:
 h=f.read(12);n,t=struct.unpack('<II',f.read(8));doc=json.loads(f.read(n))
 assert all('bufferView' in i and 'uri' not in i for i in doc['images']);assert all('uri' not in i for i in doc['buffers']);assert not doc.get('extensionsUsed',[]) or 'KHR_draco_mesh_compression' not in doc.get('extensionsUsed',[])
 j['glb']['json_no_external_images_or_buffers']=True;j['glb']['all_materials_have_colour_normal']=all('normalTexture' in m and 'baseColorTexture' in m['pbrMetallicRoughness'] for m in doc['materials'])
assert max(abs(a-b) for a,b in zip(j['blend']['bounds'],j['glb']['bounds']))<.002
(p/'QA.json').write_text(json.dumps(j,ensure_ascii=False,indent=2));print('QA_PASS')
