import bpy,hashlib,struct,json
from pathlib import Path
P=Path(__file__).resolve().parent;R=P.parent;OLD=R/'PA-1231-cobble-transition';S=json.loads((P/'report.json').read_text());D=json.loads((P/'derivation.json').read_text());lib=P/'PA130-Mineral-Grain-material-only.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(R/k)==v for k,v in S['original_inputs'].items())
assert all(sha(P/k)==v['sha256'] for k,v in D['derivatives'].items())
# Open material library as standalone. No copied geometry, house, old scenes or pebble meshes.
bpy.ops.wm.open_mainfile(filepath=str(lib));assert not list(bpy.context.scene.objects)
assert not [m for m in bpy.data.meshes if m.users]
V={m.name:m for m in bpy.data.materials if m.library is None and m.name.startswith('PA130 Mineral-grain slab ')};assert len(V)==4
img={i.name:{'source_library':i.library.name if i.library else None,'sha256':hashlib.sha256(i.packed_file.data).hexdigest() if i.packed_file else None} for i in bpy.data.images if i.users}
local={k:v for k,v in img.items() if v['source_library'] is None};assert len(local)==2
assert local['scan-mineral-grain-factor.png']['sha256']==sha(P/'derived/scan-mineral-grain-factor.png')
assert local['scan-mineral-micro-normal.png']['sha256']==sha(P/'derived/scan-mineral-micro-normal.png')
linked={k:v for k,v in img.items() if v['source_library'] is not None};assert len(linked)==5
assert all(v['source_library']=='Marigold-Courtyard-linked.blend' for v in linked.values())
paths={i.name:i.filepath for i in bpy.data.libraries};assert len(paths)==1 and list(paths.values())[0].startswith('//')
# Proof reversibility: load material variants by reference onto the exact old PA124 geometry,
# using per-object override slots. Original mesh materials, base, pebble geometry remain intact.
bpy.ops.wm.open_mainfile(filepath=str(OLD/'PA124-StoneEdge-linked.blend'));scene=bpy.context.scene
def geo(o):
 m=o.data;z=hashlib.sha256()
 for v in m.vertices:z.update(struct.pack('<fff',*v.co))
 for p in m.polygons:z.update(struct.pack('<I',len(p.vertices)));z.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for uv in m.uv_layers:
  z.update(uv.name.encode())
  for p in uv.data:z.update(struct.pack('<ff',*p.uv))
 for row in o.matrix_world:z.update(struct.pack('<ffff',*row))
 return z.hexdigest()
def scenefp():return {o.name:geo(o) for o in scene.objects if o.type=='MESH'}
before=scenefp();assert before==S['original_source_mesh_geometry_uv_transform_hashes']
original_slots={o.name:[m.name for m in o.data.materials] for o in scene.objects if o.type=='MESH'}
orig_view_slots={o.name:[s.material.name for s in o.material_slots if s.material] for o in scene.objects if o.type=='MESH'}
with bpy.data.libraries.load(str(lib),link=True,relative=False) as (f,t):
 names=[b['variant_material'] for b in S['bindings']];assert all(n in f.materials for n in names);t.materials=names
variants={m.name:m for m in t.materials}
assert len(variants)==4
for b in S['bindings']:
 o=scene.objects[b['object']];assert o.data.materials[0].name==b['original_data_material'];slot=o.material_slots[0];slot.link='OBJECT';slot.material=variants[b['variant_material']]
assert before==scenefp() and original_slots=={o.name:[m.name for m in o.data.materials] for o in scene.objects if o.type=='MESH'}
assert all(scene.objects[b['object']].material_slots[0].material.name==b['variant_material'] for b in S['bindings'])
for b in S['bindings']:scene.objects[b['object']].material_slots[0].link='DATA'
assert orig_view_slots=={o.name:[s.material.name for s in o.material_slots if s.material] for o in scene.objects if o.type=='MESH'} and before==scenefp()
r={'blender':bpy.app.version_string,'material_only_blend_bytes':lib.stat().st_size,'material_only_blend_sha256':sha(lib),'geometry_objects_in_material_library':0,'four_variant_materials_loadable':list(V),'derived_packed_images_local':local,'original_images_relative_link_not_duplicated':linked,'relative_library_paths':paths,'source_inputs_sha_rechecked':len(S['original_inputs']),'old_geometry_mesh_fingerprints_matched':len(before),'original_data_material_slots_unchanged':True,'four_preview_assignments_verified':True,'four_preview_assignments_reverted_to_original':True,'original_source_sha_after':all(sha(R/k)==v for k,v in S['original_inputs'].items())}
(P/'verify.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n');print(r)
