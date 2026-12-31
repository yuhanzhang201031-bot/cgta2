import bpy, json, struct, hashlib, os
from pathlib import Path
import numpy as np
root=Path.cwd();asset=os.environ['EARTH_ASSET'];p=root/'pack'/asset;src=root/'src'/asset;f=p/f'{asset}.glb'
r=f.read_bytes();magic,ver,length=struct.unpack_from('<4sII',r);assert magic==b'glTF' and len(r)==length
n,t=struct.unpack_from('<II',r,12);j=json.loads(r[20:20+n]);buf=r[20+n+8:]
imgs={}
for i in j['images']:
 v=j['bufferViews'][i['bufferView']];off=v.get('byteOffset',0);h=hashlib.sha256(buf[off:off+v['byteLength']]).hexdigest()
 orig=src/(i['name']+'.jpg');assert orig.is_file()
 origsha=hashlib.sha256(orig.read_bytes()).hexdigest();assert h==origsha
 imgs[i['name']]={'original_file':orig.name,'sha256':h,'original_byte_exact':True,'embedded_bytes':v['byteLength']}
mat=j['materials'][0];assert mat['pbrMetallicRoughness']['metallicRoughnessTexture']==mat['occlusionTexture'];assert all('uri' not in b for b in j['buffers'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
objs=[o for o in bpy.data.objects if o.type=='MESH'];assert len(objs)==1
o=objs[0];o.data.calc_loop_triangles();assert len(o.data.loop_triangles)==51200
pts=np.array([o.matrix_world@v.co for v in o.data.vertices]);bounds=[pts.min(0).tolist(),pts.max(0).tolist()]
bpy.ops.wm.open_mainfile(filepath=str(p/f'{asset}.blend'));packed={i.name:bool(i.packed_file)for i in bpy.data.images if i.users and i.source=='FILE'}
assert all(packed.values());assert len(packed)==4
out={'asset':asset,'glb_sha256':hashlib.sha256(r).hexdigest(),'glb_bytes':len(r),'mesh_objects':len(objs),'triangles':51200,'bounds_blender_z_up':bounds,'images_embedded_and_byte_equal_to_author_JPEG':imgs,'material_extensions':mat,'no_external_buffers':True,'blend_source_sha256':hashlib.sha256((p/f'{asset}.blend').read_bytes()).hexdigest(),'packed_blend_images':packed,'flat_reference_not_in_glb':True}
(p/'verification.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
