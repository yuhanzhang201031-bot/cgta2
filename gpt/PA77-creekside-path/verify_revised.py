import bpy,json,struct,hashlib
from pathlib import Path
import numpy as np
r=Path.cwd();p=r/'revised';old=r/'pack';t=r/'textures';f=p/'CreeksidePathEdge.glb';raw=f.read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);bin=raw[20+n+8:];assert all('uri'not in b for b in j['buffers']);assert len(j['images'])==6
initial=json.loads((old/'verification.json').read_text());imgs={}
for i in j['images']:
 v=j['bufferViews'][i['bufferView']];o=v.get('byteOffset',0);hs=hashlib.sha256(bin[o:o+v['byteLength']]).hexdigest();assert hs==initial['glTF_images'][i['name']]['sha256'];imgs[i['name']]={'sha256':hs,'byte_equal_to_pre_regrade':True}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
obs=[o for o in bpy.data.objects if o.type=='MESH'];tri=0;vv=[]
for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles);vv.extend(o.matrix_world@v.co for v in o.data.vertices)
a=np.array(vv);assert tri==initial['expanded_triangles'] and len(obs)==initial['mesh_objects']
res={'glb_sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'mesh_objects':len(obs),'unique_mesh_data':len(set(o.data for o in obs)),'expanded_triangles':tri,'bounds_blender_z_up':[a.min(0).tolist(),a.max(0).tolist()],'glTF_images':imgs,'all_images_same_bytes_as_previous_verified_scene':True,'external_buffers':False}
bpy.ops.wm.open_mainfile(filepath=str(p/'CreeksidePathEdge-editable.blend'));im={i.name:bool(i.packed_file)for i in bpy.data.images if i.users and i.source=='FILE'};assert all(im.values()) and len(im)==6
res['editable']={'sha256':hashlib.sha256((p/'CreeksidePathEdge-editable.blend').read_bytes()).hexdigest(),'all_used_images_packed':im}
(p/'verification.json').write_text(json.dumps(res,indent=2));print(json.dumps(res,indent=2))
