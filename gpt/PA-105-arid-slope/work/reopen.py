import bpy,hashlib,json
from pathlib import Path
from mathutils import Vector
from collections import Counter
w=Path(__file__).resolve().parent;out=w.parent;p=out/'Ochre-Hollow.blend'
q=json.loads((w/'raw-QA.json').read_text());sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert sha(p)==q['source_blend_sha256'];bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
obs=[o for o in s.objects if o.type=='MESH'];mem={o.data for o in obs}
for m in mem:m.calc_loop_triangles()
assert len(obs)==q['placed_mesh_objects'] and len(mem)==q['number_distinct_mesh_datablocks'] and sum(len(o.data.loop_triangles) for o in obs)==q['expanded_scene_triangles']
ims=[im for im in bpy.data.images if im.type=='IMAGE'];rec={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in ims if im.packed_file};assert len(ims)==11 and rec=={v['name']:v['sha256'] for v in q['packed_images']}
ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];m=ground.data
inc=Counter()
for pp in m.polygons:
 for e in pp.edge_keys:inc[tuple(sorted(e))]+=1
boundary=[e for e,k in inc.items() if k==1];non=[e for e,k in inc.items() if k>2]
# Boundary edges are exactly outer authored panel edges; no internal holes or separate discontinuous tiles.
bd=[v.co for v in m.vertices]
def outer(i):
 x,y=bd[i].x,bd[i].y
 return abs(x+16)<1e-5 or abs(x-16)<1e-5 or abs(y+13)<1e-5 or abs(y-15)<1e-5
assert len(boundary)==600 and not non and all(outer(a) and outer(b) for a,b in boundary)
# Real final static sculpt mesh, not analytical placement approximation: no visibly airborne placed stones.
dg=bpy.context.evaluated_depsgraph_get();ge=ground.evaluated_get(dg)
contact=[]
for ob in obs:
 if not ob.name.startswith('Stone specimen '):continue
 dist=[]
 for v in ob.data.vertices:
  loc=ob.matrix_world@v.co
  hit,co,n,idx=ge.ray_cast(Vector((loc.x,loc.y,20)),Vector((0,0,-1)))
  if hit:dist.append(loc.z-co.z)
 contact.append({'object':ob.name,'final_mesh_min_signed_art_contact':min(dist),'sampled_vertices':len(dist),'actually_touches_or_embeds':min(dist)<=.001})
assert len(contact)==q['placed_rock_count'] and all(c['actually_touches_or_embeds']for c in contact)
res={'actual_reopen':True,'placed_meshes':len(obs),'distinct_meshes':len(mem),'expanded_triangles':sum(len(o.data.loop_triangles)for o in obs),'exact_11_packed_image_hashes':True,'ground_boundary_edges_outer_only':len(boundary),'ground_nonmanifold_internal_edges':len(non),'all_rocks_actual_static_art_contact':all(c['actually_touches_or_embeds']for c in contact),'rock_contact_checks_final_mesh':contact}
(w/'reopened.json').write_text(json.dumps(res,indent=2));print('REOPEN_ACTUAL',len(obs),len(mem),'tri',res['expanded_triangles'],'images',len(ims),'edge',len(boundary),'contacts',len(contact),flush=True)
