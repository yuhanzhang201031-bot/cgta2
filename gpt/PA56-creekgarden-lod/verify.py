import bpy, json, struct, hashlib, numpy as np
from pathlib import Path
root=Path.cwd();pack=root/'pack';source=root.parent/'PA-1231-greenery/pack'
def digest_file(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def component_fingerprint(o):
 m=o.data; verts=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',verts)
 loops=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',loops)
 uv=[]
 for x in m.uv_layers:
  a=np.empty(len(x.data)*2,np.float32);x.data.foreach_get('uv',a);uv.append(a.tobytes())
 return hashlib.sha256(verts.tobytes()+loops.tobytes()+b''.join(uv)+str(tuple(tuple(r) for r in o.matrix_world)).encode()+str([(x.material.name if x.material else '') for x in o.material_slots]).encode()).hexdigest()
def snapshots(f):
 bpy.ops.wm.open_mainfile(filepath=str(f))
 cols=sorted([c for c in bpy.data.collections if c.name.startswith('Botanical strip')],key=lambda c:c.name)
 ret={}
 for k,c in enumerate(cols):
  ret[str(k)]={o.name.split('.')[0]:component_fingerprint(o) for o in c.objects}
 pks={i.name:bool(i.packed_file) for i in bpy.data.images if i.users and i.source=='FILE'}
 return ret,pks
a,_=snapshots(source/'CreekGarden-editable.blend')
b,packs=snapshots(pack/'CreekGarden-editable-v2.blend')
unchanged={};changed={}
for k in a:
 assert set(a[k])==set(b[k])
 unchanged[k]=[n for n in a[k] if a[k][n]==b[k][n]]
 changed[k]=[n for n in a[k] if a[k][n]!=b[k][n]]
 assert len(changed[k])==(0 if k=='0' else 4)
 assert all(n.endswith('__twig_sprays') or n=='Mixed_hedge__sprays' for n in changed[k])
assert all(packs.values()),packs
assert digest_file(source/'CreekGarden_LOD0.glb')==digest_file(pack/'CreekGarden_LOD0.glb')
def header(p):
 raw=p.read_bytes();magic,ver,length=struct.unpack_from('<4sII',raw);assert magic==b'glTF' and length==len(raw)
 n,kind=struct.unpack_from('<II',raw,12); j=json.loads(raw[20:20+n])
 return j
def reimport(p):
 j=header(p);assert not any('uri' in b for b in j.get('buffers',[]));assert all('bufferView' in i for i in j.get('images',[]))
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p))
 o=[o for o in bpy.data.objects if o.type=='MESH'];vv=[];tris=0
 for x in o:
  x.data.calc_loop_triangles();tris+=len(x.data.loop_triangles)
  vv.extend(x.matrix_world@v.co for v in x.data.vertices)
 a=np.array(vv)
 return {'sha256':digest_file(p),'bytes':p.stat().st_size,'triangles':tris,'mesh_objects':len(o),'bounds': [a.min(0).tolist(),a.max(0).tolist()],'embedded_images':len(j['images']),'masked_two_sided_materials':sum(m.get('alphaMode')=='MASK' and m.get('doubleSided') for m in j['materials'])}
result={'near_sha_unchanged':True,'unchanged_mesh_fingerprints':unchanged,'changed_mesh_fingerprints':changed,'packed_editable_images':packs,'editable_sha256':digest_file(pack/'CreekGarden-editable-v2.blend'),'glb':{}}
for k in range(3):result['glb'][str(k)]=reimport(pack/f'CreekGarden_LOD{k}.glb')
base=np.array(result['glb']['0']['bounds'])
for k in ['1','2']:result['glb'][k]['max_bbox_coordinate_delta_m']=float(np.max(np.abs(np.array(result['glb'][k]['bounds'])-base)))
(pack/'verification.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
