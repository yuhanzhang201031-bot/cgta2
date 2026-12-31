import bpy,json,struct,hashlib,os
from pathlib import Path
import numpy as np
r=Path.cwd();p=r/'pack';t=r/'textures';f=p/'CreeksidePathEdge.glb';raw=f.read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);bin=raw[20+n+8:]
assert all('uri' not in b for b in j['buffers']);assert all('bufferView'in a for a in j['images'])
img={}
for i in j['images']:
 v=j['bufferViews'][i['bufferView']];o=v.get('byteOffset',0);hs=hashlib.sha256(bin[o:o+v['byteLength']]).hexdigest()
 match=[q.name for q in list(t.glob('*.jpg'))+list((Path(os.environ.get('PA77_DEPENDENCY_ROOT',str(r.parent)))/'PA-51-autumn-slope/work/assets/rock_moss_set_01/textures').glob('*.jpg'))if hashlib.sha256(q.read_bytes()).hexdigest()==hs]
 img[i['name']]={'sha256':hs,'embedded_bytes':v['byteLength'],'actual_source_match':match}
for f0 in t.glob('*.jpg'):assert any(f0.name in x['actual_source_match']for x in img.values())
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
obs=[o for o in bpy.data.objects if o.type=='MESH'];tri=0;vv=[]
for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles);vv.extend(o.matrix_world@v.co for v in o.data.vertices)
a=np.array(vv);decl=json.loads((p/'geometry-and-contact.json').read_text());assert tri==decl['expanded_triangles'] and len(obs)==decl['mesh_objects']
res={'glb_sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'mesh_objects':len(obs),'unique_mesh_data':len(set(o.data for o in obs)),'expanded_triangles':tri,'bounds_blender_z_up':[a.min(0).tolist(),a.max(0).tolist()],'glTF_images':img,'external_buffers':False}
bpy.ops.wm.open_mainfile(filepath=str(p/'CreeksidePathEdge-editable.blend'));im={i.name:bool(i.packed_file)for i in bpy.data.images if i.users and i.source=='FILE'};assert all(im.values())
res['editable']={'sha256':hashlib.sha256((p/'CreeksidePathEdge-editable.blend').read_bytes()).hexdigest(),'all_used_images_packed':im,'scene_presentation_only':'cameras and lighting not part of GLB'}
(p/'verification.json').write_text(json.dumps(res,indent=2));print(json.dumps(res,indent=2))
