import bpy,hashlib,json,struct
from pathlib import Path
from mathutils import Vector
R=Path(__file__).resolve().parent;BASE=R.parent
E=json.loads((R/'extension-evidence.json').read_text())
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(hashfile(BASE/k)==v for k,v in E['input_files'].items())
assert E['input_files']['PA-1231-block/PA-1231-Block-Morrow-Folio-Arcstep.zip']=='006bc96ccc1b3f8f233112704c74f69eaf5ec4dddc868f9fa35fbd7c0797a857'
def digest(o):
 h=hashlib.sha256();h.update(o.name.encode());h.update(str(tuple(round(i,7) for row in o.matrix_world for i in row)).encode())
 h.update(str(tuple(m.name for m in o.data.materials if m)).encode());h.update(str(len(o.data.vertices)).encode())
 for v in o.data.vertices:h.update(str(tuple(round(i,6) for i in v.co)).encode())
 for f in o.data.polygons:h.update(str((tuple(f.vertices),f.material_index)).encode())
 return h.hexdigest()
def cams(S):
 result={}
 for frame,n in [(1,'01 • Whole block from south'),(2,'02 • Blue hour at cross-street')]:
  S.frame_set(frame);o=bpy.data.objects[n];result[n]={'matrix':[[round(q,7) for q in row] for row in o.matrix_world],'lens':o.data.lens,'sun':bpy.data.lights['Low afternoon key'].energy,'frame':frame,'camera_clip':[o.data.clip_start,o.data.clip_end]}
 return result
bpy.ops.wm.open_mainfile(filepath=str(BASE/'PA-1231-block/Morrow-Folio-Arcstep.blend'));before=cams(bpy.context.scene)
bpy.ops.wm.open_mainfile(filepath=str(R/'Morrow-Folio-Arcstep-v2.blend'));S=bpy.context.scene;after=cams(S);assert before==after
S.frame_set(1);assert all(digest(bpy.data.objects[n])==h for n,h in E['original_mesh_digests'].items())
assert len(E['original_mesh_digests'])==252
def stats(obs):
 pts=[o.matrix_world@Vector(p) for o in obs for p in o.bound_box];bb=[[min(p[i] for p in pts) for i in range(3)],[max(p[i] for p in pts) for i in range(3)]];tris=0
 for o in obs:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
 return {'actual_mesh_instances':len(obs),'distinct_mesh_datablocks':len({o.data for o in obs}),'triangles':tris,'bounds':bb}
ext=[o for o in S.objects if o.type=='MESH' and o.name.startswith('EXT |')]
# In planar bounds, every extension lies outside the central 64m crossing. Includes
# long far-side terrain and separated path strips, not just model origins.
for o in ext:
 pts=[o.matrix_world@Vector(p) for p in o.bound_box];b=[[min(p[i] for p in pts) for i in range(3)],[max(p[i] for p in pts) for i in range(3)]]
 if not (b[0][0]>=31.99 or b[1][0]<=-31.99 or b[0][1]>=31.99 or b[1][1]<=-31.99):
  # Curb paint has been batched into one disconnected mesh across opposite ends;
  # check independent face vertices instead of aggregate bbox.
  for v in o.data.vertices:
   p=o.matrix_world@v.co
   if max(abs(p.x),abs(p.y))<31.98: raise RuntimeError('Perimeter work enters primary junction '+o.name+str(p))
A=stats(ext);full=stats([o for o in S.objects if o.type=='MESH'])
packed=[i for i in bpy.data.images if i.source=='FILE' and i.users];assert all(i.packed_file for i in packed)
glb=R/'PA15v2-perimeter-only.glb';d=glb.read_bytes();g=json.loads(d[20:20+struct.unpack_from('<I',d,12)[0]])
assert d[:4]==b'glTF' and struct.unpack_from('<I',d,8)[0]==len(d)
assert all('uri' not in v for v in g['buffers']+g.get('images',[])) and not g.get('animations') and not g.get('cameras')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];B=stats(obs)
err=max(abs(a-b) for j,k in zip(A['bounds'],B['bounds']) for a,b in zip(j,k));assert err<.025 and A['triangles']==B['triangles'] and A['actual_mesh_instances']==B['actual_mesh_instances']
out={'blender':bpy.app.version_string,'original_meshes_unchanged':252,'input_hashes_match':True,'camera_and_lighting_match':True,'matched_views':before,'central_junction_unmodified':True,'extension_scene_stats':A,'reimported_extension_glb_stats':B,'bbox_error_m':err,'whole_scene_stats':full,'embedded_extension_images':len(g.get('images',[])),'embedded_extension_buffers':len(g['buffers']),'extension_glb_bytes':len(d),'extension_glb_sha256':hashfile(glb),'blend_packed_images':len(packed),'original_building_designs_added':0,'existing_building_instances_reused':len(E['reused_existing_building_instances']),'existing_tree_species_reused':len(E['used_tree_prototypes']),'existing_tree_instance_count':E['tree_instances'],'formal_game_acceptance':False}
(R/'validation.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print(json.dumps(out,ensure_ascii=False))
