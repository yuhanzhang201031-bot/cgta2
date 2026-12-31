import bpy, json, struct, hashlib
from pathlib import Path
import numpy as np
p=Path.cwd()/'dense-final'
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def jdata(f):
 raw=f.read_bytes();n=struct.unpack_from('<I',raw,12)[0];h=json.loads(raw[20:20+n]);buf=raw[20+n+8:];assert len(raw)==struct.unpack_from('<I',raw,8)[0]
 assert all('bufferView' in i for i in h.get('images',[]));assert all('uri' not in x for x in h.get('buffers',[]))
 images={}
 for i in h['images']:
  v=h['bufferViews'][i['bufferView']];o=v.get('byteOffset',0);images[i['name']]=hashlib.sha256(buf[o:o+v['byteLength']]).hexdigest()
 return h,images
r={}
for k in range(2):
 f=p/f'SummerVerge_LOD{k}.glb';j,imgs=jdata(f)
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
 obs=[o for o in bpy.data.objects if o.type=='MESH'];t=0;vv=[]
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles);vv.extend(o.matrix_world@v.co for v in o.data.vertices)
 a=np.array(vv)
 r[str(k)]={'sha256':sha(f),'bytes':f.stat().st_size,'triangles':t,'mesh_objects':len(obs),'actual_gltf_primitives':sum(len(i['primitives'])for i in j['meshes']),'materials':len(j['materials']),'images':imgs,'bounds':[a.min(0).tolist(),a.max(0).tolist()],'scan_mask':[{'name':m['name'],'alphaMode':m.get('alphaMode'),'cutoff':m.get('alphaCutoff'),'doubleSided':m.get('doubleSided')}for m in j['materials']if m['name']=='grass_medium_01'],'external_buffers':False,'optional_flowers_present':any(o.name.startswith('Optional low wildflowers')for o in obs)}
 assert t>0 and len(obs)==(19 if k==0 else 18) and r[str(k)]['optional_flowers_present']
 assert r[str(k)]['scan_mask'][0]['alphaMode']=='MASK'
assert r['0']['images']==r['1']['images']
bpy.ops.wm.open_mainfile(filepath=str(p/'SummerVerge-editable.blend'));ims={i.name:bool(i.packed_file)for i in bpy.data.images if i.users>0 and i.source=='FILE'}
assert all(ims.values()),ims
r['editable']={'sha256':sha(p/'SummerVerge-editable.blend'),'packed_images':ims,'author_library_meshes':len(bpy.data.collections['Reusable normalized author grass meshes · not exported'].objects)}
(p/'verification.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
