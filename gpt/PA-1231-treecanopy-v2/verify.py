import bpy,pathlib,json,struct,hashlib
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'pack';orig=p.parent.parent/'PA-1231-treecanopy'/'pack'
def readglb(f):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);buf=b[28+n:];assert all(not x.get('uri') for k in ['images','buffers'] for x in j.get(k,[]));return b,j,buf
def imgs(d,b):
 r={}
 for i in d['images']:
  v=d['bufferViews'][i['bufferView']];o=v.get('byteOffset',0);r[i.get('name')]=hashlib.sha256(b[o:o+v['byteLength']]).hexdigest()
 return r
def acc(d,b,a):
 q=d['accessors'][a];v=d['bufferViews'][q['bufferView']];o=v.get('byteOffset',0)
 # In exported Blender GLB these accessor bufferViews are tightly packed. Hash entire view.
 return hashlib.sha256(b[o:o+v['byteLength']]).hexdigest()
out={}
for kind in ['Maple','Pine']:
 f=p/f'{kind}-LOD2-v2.glb';a,d,b=readglb(f);oa,od,ob=readglb(orig/f'{kind}-LOD2.glb')
 assert imgs(d,b)==imgs(od,ob)
 original_nonfoliage={m['name']:m for m in od['meshes'] if 'Foliage' not in m['name']}
 geometry_same=[]
 for m in d['meshes']:
  if 'Foliage' in m['name']:continue
  old=original_nonfoliage.get(m['name'])
  if old:
   for q,t in zip(m['primitives'],old['primitives']):
    for k in q['attributes']:
     assert acc(d,b,q['attributes'][k])==acc(od,ob,t['attributes'][k]);geometry_same.append(m['name']+':'+k)
    assert acc(d,b,q['indices'])==acc(od,ob,t['indices']);geometry_same.append(m['name']+':indices')
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 for o in obs:o.data.calc_loop_triangles()
 material=[m for m in d['materials'] if m.get('alphaMode')=='MASK'][0];factor=material['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1,1]);assert factor==([.84,.85,.80,1] if kind=='Maple' else [1,1,1,1])
 out[kind]={'file':f.name,'sha256':hashlib.sha256(a).hexdigest(),'triangles':sum(len(o.data.loop_triangles) for o in obs),'mesh_objects':len(obs),'bounds_min':[min(v[i] for v in pts) for i in range(3)],'bounds_max':[max(v[i] for v in pts) for i in range(3)],'embedded_images':len(d['images']),'original_compact_texture_byte_hashes_identical':True,'nonfoliage_accessors_unchanged':geometry_same,'alpha':material['alphaMode'],'linear_basecolor_factor':factor}
bpy.ops.wm.open_mainfile(filepath=str(p/'TreeCanopy-v2.blend'))
for L in range(3):c=bpy.data.collections[f'LOD{L} mature tree pair'];c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
def fp(o):
 m=o.data;b=bytearray()
 for v in m.vertices:b.extend(struct.pack('<3f',*v.co))
 for v in m.loops:b.extend(struct.pack('<I',v.vertex_index))
 for uv in m.uv_layers:
  for x in uv.data:b.extend(struct.pack('<2f',*x.uv))
 for row in o.matrix_world:b.extend(struct.pack('<4f',*row))
 for mat in m.materials:
  b.extend(mat.name.encode())
  for node in mat.node_tree.nodes:
   if node.type=='TEX_IMAGE' and node.image and node.image.packed_file:b.extend(hashlib.sha256(node.image.packed_file.data).digest())
 return hashlib.sha256(b).hexdigest()
d=json.loads((p/'geometry-adjustment.json').read_text());assert all(fp(bpy.data.objects[n])==v for n,v in d['near_middle_fingerprints'].items());pi={i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'};assert all(pi.values())
out['near_middle_reopened_unchanged']=True;out['near_middle_mesh_count']=len(d['near_middle_fingerprints']);out['blend_packed_images']=pi
(p/'verification.json').write_text(json.dumps(out,indent=2));print({k:(v['triangles'],v['linear_basecolor_factor'],len(v['nonfoliage_accessors_unchanged'])) for k,v in out.items() if k in ('Maple','Pine')})
