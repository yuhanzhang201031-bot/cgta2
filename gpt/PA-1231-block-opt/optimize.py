"""Standalone static art batching, only on an isolated copy of verified PA15-v2."""
import bpy,math,hashlib,json,struct,collections
from pathlib import Path
from mathutils import Matrix,Vector
R=Path(__file__).resolve().parent
BASE=R.parent;P=BASE/'PA-1231-block-v2';old=P/'Morrow-Folio-Arcstep-v2.blend';replacement=BASE/'PA-1231-Foldlight-v2/Foldlight-Far-v2.glb'
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert hashfile(replacement)=='be89379f7d9f88798a18af199c41a519772174f1ae403f615b4a83304f2e9389'
assert hashfile(P/'PA-1231-Block-v2-perimeter.zip')=='6de1818b5c6925f7a2236c078137093f9273792330131bd28e49458884de59a0'
bpy.ops.wm.open_mainfile(filepath=str(old));S=bpy.context.scene;S.frame_set(1);bpy.context.preferences.filepaths.save_version=0
def bbox(obs):
 points=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box];return [[min(p[i] for p in points) for i in range(3)],[max(p[i] for p in points) for i in range(3)]]
def allmeshes():return [o for o in S.objects if o.type=='MESH']
def counts():
 obs=allmeshes();mats={m for o in obs for m in o.data.materials if m};tris=0;polys=0
 for o in obs:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles);polys+=len(o.data.polygons)
 return {'mesh_objects':len(obs),'unique_mesh_datablocks':len({o.data for o in obs}),'assigned_materials':len(mats),'polygons':polys,'triangles_instanced':tris,'bbox':bbox(obs)}
def object_digest(o):
 h=hashlib.sha256();h.update(o.name.encode());h.update(str(tuple(round(i,7) for row in o.matrix_world for i in row)).encode());h.update(str(tuple(m.name for m in o.data.materials if m)).encode())
 for v in o.data.vertices:h.update(str(tuple(round(i,6) for i in v.co)).encode())
 for f in o.data.polygons:h.update(str((tuple(f.vertices),f.material_index)).encode())
 return h.hexdigest()
old_count=counts();origD={o.name:object_digest(o) for o in allmeshes() if not o.name.startswith('EXT | Existing Foldlight far |')}
prior=[o for o in allmeshes() if o.name.startswith('EXT | Existing Foldlight far |')];assert len(prior)==16
old_box=bbox(prior)
target=prior[0].users_collection[0]
for o in prior:bpy.data.objects.remove(o,do_unlink=True)
prior=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(replacement));new=[o for o in S.objects if o not in prior]
tf=Matrix.Translation(Vector((-54,56,.10)));replacement_objs=[]
for o in new:
 if o.type!='MESH':continue
 M=o.matrix_world.copy();o.parent=None;o.matrix_world=tf@M
 for c in list(o.users_collection):c.objects.unlink(o)
 target.objects.link(o);o.name='EXT | Existing Foldlight far-v2 | '+o.name;replacement_objs.append(o)
for o in new:
 if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
bpy.context.view_layer.update()
assert len(replacement_objs)==18
assert all(object_digest(bpy.data.objects[k])==v for k,v in origD.items())
new_box=bbox(replacement_objs)
assert max(abs(a-b) for aa,bb in zip(old_box,new_box) for a,b in zip(aa[:2],bb[:2]))<.00001
new_count=counts()
assert new_count['mesh_objects']==old_count['mesh_objects']+2
assert new_count['triangles_instanced']==old_count['triangles_instanced']+4820
# Keep this independent unbatched reference for matched render; old PA15-v2
# original file never overwritten. A/B compare isolates batching from asset replacement.
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(R/'unbatched-reference-local.blend'),compress=True)
# Only same material, exact transform/UV schema and ordinary static mesh.
# We do not combine trees, source benches/cycle racks, original road mesh groups,
# multiple assets across lots, vertex colors, linked prototype meshes, animated
# objects or transparent/textured alpha materials.
def opaq(m):
 if not m or not m.use_nodes:return False
 b=m.node_tree.nodes.get('Principled BSDF')
 if not b:return False
 a=b.inputs.get('Alpha');t=b.inputs.get('Transmission Weight')
 return a and not a.is_linked and a.default_value>=.99999 and (not t or (not t.is_linked and t.default_value<=.00001))
def zone(o):
 n=o.name
 if n.startswith('SHOP | Folio |'):return 'Folio fixed architecture'
 if n.startswith('SHOP | Kiln |'):return 'Kiln fixed architecture'
 if n.startswith('OFFICE | ') and not any(s in n for s in ('P01 ','P02 ','P03 ','CC0','Plaza miniature','Stone seating rim','Planter bed')):return 'Arcstep fixed architecture'
 if n.startswith('EXT | Existing Vesper far |') and not any(s in n for s in ('Palm','Planter')):return 'Vesper static tower'
 if n.startswith('EXT | E-side existing white building'):return 'East background endwall'
 if n.startswith('EXT | W-side existing brown building'):return 'West background endwall'
 if n.startswith('EXT | texture-matched road continuation '):return 'Outer road corridor '+n.split('continuation ')[-1].split('.')[0]
 return None
def key(o):
 z=zone(o)
 if not z or len(o.data.materials)!=1 or not opaq(o.data.materials[0]) or o.data.users!=1 or o.data.shape_keys or len(o.modifiers) or o.animation_data or o.parent or o.data.color_attributes or o.hide_render or o.hide_get():return None
 return (z,o.data.materials[0].name,tuple(round(x,7) for row in o.matrix_world for x in row),tuple(a.name for a in o.data.uv_layers),o.data.has_custom_normals)
groups=collections.defaultdict(list)
for o in allmeshes():
 k=key(o)
 if k:groups[k].append(o)
# Per triangle preserve oriented world-space vertices, actual material, split
# corner normals (including hard edges), and UV coordinates. Quantization tolerances
# 10^-5 m for positions, 10^-4 normalized normals, 10^-6 UV. Cyclic triangle order
# is canonicalized without allowing a winding reversal. Counter preserves duplicate faces.
def signature(obs):
 counter=collections.Counter()
 for o in obs:
  me=o.data;me.calc_loop_triangles()
  N=o.matrix_world.to_3x3().inverted().transposed()
  for t in me.loop_triangles:
   records=[]
   for loopidx in t.loops:
    p=o.matrix_world@me.vertices[me.loops[loopidx].vertex_index].co
    v=(N@me.corner_normals[loopidx].vector).normalized()
    uv=tuple(round(q,6) for layer in me.uv_layers for q in layer.data[loopidx].uv)
    records.append((tuple(round(q,5) for q in p),tuple(round(q,4) for q in v),uv))
   cyc=min(tuple(records[i:]+records[:i]) for i in range(3))
   counter[(me.materials[t.material_index].name,cyc)]+=1
 return counter
def sig_hash(c):
 h=hashlib.sha256()
 for k,v in sorted(c.items()):h.update(repr((k,v)).encode())
 return h.hexdigest()
log=[];affected=set()
for k,obs in groups.items():
 if len(obs)<2:continue
 z,mat,*_=k
 origin_names=[o.name for o in obs]
 before=signature(obs);bb=bbox(obs);bf=len(before)
 # Work on private duplicates, commit only if exact canonical signatures equal.
 dup=[]
 for o in obs:
  d=o.copy();d.data=o.data.copy();o.users_collection[0].objects.link(d);dup.append(d)
 bpy.ops.object.select_all(action='DESELECT')
 for o in dup:o.select_set(True)
 a=dup[0];bpy.context.view_layer.objects.active=a;bpy.ops.object.join();bpy.context.view_layer.update()
 after=signature([a]);afterbb=bbox([a]);delta=max(abs(p-q) for row,col in zip(bb,afterbb) for p,q in zip(row,col))
 result={'group':z,'material':mat,'original_objects':origin_names,'before_triangles':sum(before.values()),'after_triangles':sum(after.values()),'bbox_delta_m':delta,'position_normal_uv_material_signature_before':sig_hash(before),'position_normal_uv_material_signature_after':sig_hash(after)}
 if before!=after or delta>1e-5:
  result['accepted']=False;result['reason']='Conservative signature or boundary mismatch; original geometry retained';bpy.data.objects.remove(a,do_unlink=True)
 else:
  result['accepted']=True;affected.update(origin_names)
  for o in obs:bpy.data.objects.remove(o,do_unlink=True)
  a.name='BATCH | '+z+' | '+mat
 log.append(result)
bpy.context.view_layer.update()
after_count=counts()
# The geometry/triangle count cannot change in batching. Input/updated geometry may
# differ intentionally only for the verified Foldlight v2 static LOD.
assert after_count['triangles_instanced']==new_count['triangles_instanced']
assert after_count['assigned_materials']==new_count['assigned_materials']
assert max(abs(a-b) for aa,bb in zip(after_count['bbox'],new_count['bbox']) for a,b in zip(aa,bb))<1e-5
assert all(object_digest(bpy.data.objects[n])==v for n,v in origD.items() if n not in affected)
accepted=[g for g in log if g['accepted']]
assert accepted and new_count['mesh_objects']-after_count['mesh_objects']==sum(len(g['original_objects'])-1 for g in accepted)
# Preserve full source (unbatched reference local). This batched derivative has one
# mesh per accepted material/group, all static scene contents still present.
S.frame_set(1);S.camera=bpy.data.objects['01 • Whole block from south'];bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(R/'Morrow-Folio-Arcstep-batched.blend'),compress=True)
for o in S.objects:o.select_set(o.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(R/'PA15-static-batched.glb'),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
result={'inputs':{str(p.relative_to(BASE)):hashfile(p) for p in [old,P/'PA-1231-Block-v2-perimeter.zip',BASE/'PA-1231-block/PA-1231-Block-Morrow-Folio-Arcstep.zip',replacement,BASE/'PA-1231-Foldlight-v2/PA-7-v2-Foldlight.zip']},'original_scene':old_count,'foldlight_updated_unbatched':new_count,'foldlight_old_world_bound':old_box,'foldlight_new_world_bound':new_box,'other_original_meshes_unchanged_after_update':len(origD),'batched_scene':after_count,'batches_attempted':len(log),'batches_accepted':len(accepted),'batch_geometry_checks':log,'batched_reduction_object_count':new_count['mesh_objects']-after_count['mesh_objects'],'new_building_designs':0,'formal_runtime_performance':False}
(R/'batch-audit.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
print('BATCH_FINAL',old_count,new_count,after_count,len(accepted),len(log))
