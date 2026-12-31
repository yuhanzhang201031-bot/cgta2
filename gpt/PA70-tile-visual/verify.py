import bpy,json,struct,hashlib
from pathlib import Path
import numpy as np
p=Path.cwd()/'pack';tex=p.parent/'textures'
r={}
for n,pref,res in [('DryContinuousProxy','dry',1024),('MossPhaseBlendProxy','moss-blend',2048)]:
 f=p/(n+'.glb');raw=f.read_bytes();size=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+size]);buf=raw[20+size+8:]
 assert all('uri' not in x for x in j['buffers']);assert len(j['images'])==3
 images={}
 for i in j['images']:
  v=j['bufferViews'][i['bufferView']];off=v.get('byteOffset',0);hs=hashlib.sha256(buf[off:off+v['byteLength']]).hexdigest()
  candidates=[x for x in tex.glob(f'{pref}-*-{res}.jpg')if hashlib.sha256(x.read_bytes()).hexdigest()==hs];assert len(candidates)==1,(i['name'],hs)
  images[i['name']]={'derivative_file':candidates[0].name,'embedded_sha256':hs,'byte_exact_derivative':True}
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
 obs=[o for o in bpy.data.objects if o.type=='MESH'];assert len(obs)==1
 o=obs[0];o.data.calc_loop_triangles();assert len(o.data.loop_triangles)==8
 pts=np.array([o.matrix_world@v.co for v in o.data.vertices]);uv=np.array([x.uv for x in o.data.uv_layers.active.data])
 r[n]={'glb_sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'meshes':len(obs),'triangles':len(o.data.loop_triangles),'bounds': [pts.min(0).tolist(),pts.max(0).tolist()],'UV_bounds_blender': [uv.min(0).tolist(),uv.max(0).tolist()],'three_embedded_derivatives':images}
bpy.ops.wm.open_mainfile(filepath=str(p/'TileUV-visual-study.blend'))
im={i.name:bool(i.packed_file)for i in bpy.data.images if i.users and i.source=='FILE'}
assert len(im)==9 and all(im.values()),im
r['editable']={'sha256':hashlib.sha256((p/'TileUV-visual-study.blend').read_bytes()).hexdigest(),'packed_images':im,'scene_meshes':len([o for o in bpy.data.objects if o.type=='MESH']),'scope':'4 toggleable test panels in one scene, both accepted candidates separate GLBs; rejected comparison not exported'}
(p/'verification.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
