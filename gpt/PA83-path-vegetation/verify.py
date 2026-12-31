import bpy,hashlib,struct,json,os,numpy as np
from pathlib import Path
r=Path.cwd();p=r/'pack';orig=Path(os.environ.get('PA83_BASE_DIR',str(r.parent/'PA77-creekside-path/delivery')));p49=Path(os.environ.get('PA83_PLANT_DIR',str(r.parent/'PA-1231-understory/adapted')));a=json.loads((p/'geometry-and-contact.json').read_text());src=json.loads((p/'sources-and-dependencies.json').read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(orig/'CreeksidePathEdge-editable.blend')==src['PA77_original']['base_blend_sha256'];assert sha(orig/'CreeksidePathEdge.glb')==src['PA77_original']['base_glb_sha256']
def fp(o):
 m=o.data;vv=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',vv);loop=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',loop);uv=[]
 for l in m.uv_layers:
  v=np.empty(len(l.data)*2,np.float32);l.data.foreach_get('uv',v);uv.append(v.tobytes())
 return hashlib.sha256(vv.tobytes()+loop.tobytes()+b''.join(uv)+str(tuple(tuple(row)for row in o.matrix_world)).encode()+str([m.material.name if m.material else ''for m in o.material_slots]).encode()).hexdigest()
r0={}
for k in range(2):
 f=p/f'PA83-PlantsOnly-LOD{k}.glb';raw=f.read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);b=raw[20+n+8:];assert all('uri'not in b for b in j['buffers'])
 ims={}
 for im in j['images']:
  v=j['bufferViews'][im['bufferView']];off=v.get('byteOffset',0);hs=hashlib.sha256(b[off:off+v['byteLength']]).hexdigest();match=[x for x,d in src['adapted_source_files'].items()if d['sha256']==hs];ims[im['name']]={'sha256':hs,'size':v['byteLength'],'same_adapted_source':match}
 mats=[(x.get('name'),x.get('alphaMode'),x.get('alphaCutoff'),x.get('doubleSided'))for x in j['materials']]
 assert all(x[1]=='MASK' and x[3]for x in mats),mats
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.data.objects if o.type=='MESH'];tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 assert tri==a['lods'][str(k)]['instance_triangles'] and len(obs)==18
 r0[str(k)]={'sha256':sha(f),'bytes':f.stat().st_size,'mesh_objects':len(obs),'unique_meshes':len(set(o.data for o in obs)),'instance_triangles':tri,'images':ims,'masked_materials':mats,'external_buffers':False}
assert r0['0']['images']==r0['1']['images']
bpy.ops.wm.open_mainfile(filepath=str(p/'CreeksidePathEdge-PA83-editable.blend'));bpy.context.view_layer.update();base=bpy.data.collections['Creekside path edge · static sample'];assert {o.name:fp(o)for o in base.objects}==a['base_objects_unchanged']
packed={i.name:bool(i.packed_file)for i in bpy.data.images if i.users and i.source=='FILE'};assert all(packed.values())
orig_before={c.name:{'location':list(c.location),'rotation':list(c.rotation_euler),'lens':c.data.lens}for c in bpy.data.objects if c.type=='CAMERA'}
r0['editable']={'sha256':sha(p/'CreeksidePathEdge-PA83-editable.blend'),'base_mesh_uv_transform_fingerprints_all_unchanged':len(base.objects),'packed_images':packed,'original_source_file_untouched':True,'cameras':orig_before}
(p/'verification.json').write_text(json.dumps(r0,indent=2));print(json.dumps(r0,indent=2))
