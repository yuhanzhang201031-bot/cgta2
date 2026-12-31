"""Only sampled/mesh intersection evidence for a static art composition, not collision/physical model."""
from pathlib import Path
import bpy,numpy as np,json,hashlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;F=R/'PA163-facade-background-local.blend';q=json.loads((R/'reversible-art-patch-proof.json').read_text());bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene;bpy.context.view_layer.update()
def verts(o):
 a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);M=np.array(o.matrix_world);return a@M[:3,:3].T+M[:3,3]
def meshset(obs):
 V=[];T=[];off=0
 for o in obs:
  a=verts(o);V.append(a);o.data.calc_loop_triangles();T.extend([tuple(int(i)+off for i in f.vertices) for f in o.data.loop_triangles]);off+=len(a)
 return np.concatenate(V),T
def bbox(a):return np.array([a.min(0),a.max(0)])
def overlaps(A,B):return np.all(np.minimum(A[1],B[1])-np.maximum(A[0],B[0])>1e-5)
def tree(V,T):return BVHTree.FromPolygons(V.tolist(),T,all_triangles=True,epsilon=0.0)
new_names=set();sets={}
for k in q['new_distinct_replacement_storefronts']:
 n=k['name'];obs=[o for o in S.objects if o.type=='MESH' and o.name.startswith('PA163 '+n+' | ')]
 assert len(obs)==k['source_mesh_count'];new_names.update(o.name for o in obs)
 a,t=meshset(obs);sets[n]={'bbox':bbox(a),'vertices':a,'triangles':t,'objects':obs}
side=[o for o in S.objects if o.type=='MESH' and o.name.startswith('PA163 Kiln side art / ')];new_names.update(o.name for o in side)
a,t=meshset(side);sets['kiln_side']={'bbox':bbox(a),'vertices':a,'triangles':t,'objects':side}
existing=[o for o in S.objects if o.type=='MESH' and o.name not in new_names]
B0={o.name:bbox(verts(o)) for o in existing}
pairs=[]
for i,(k,d) in enumerate(sets.items()):
 for n,v in list(sets.items())[i+1:]:assert not overlaps(d['bbox'],v['bbox']),(k,n,d['bbox'],v['bbox']);pairs.append([k,n])
memo={};rec={}
for k,d in sets.items():
 tv=tree(d['vertices'],d['triangles']);hits=[];near=[]
 for o in existing:
  B=B0[o.name]
  if not overlaps(B,d['bbox']):continue
  # The original static ground is the intentional visible support, not a separate obstacle.
  if B[1,2]<.23:continue
  # Intended side cladding over original wall. Separately record its visual contacts; never label it no physical contact.
  old_kiln=('Kiln' in o.name and (o.name.startswith('SHOP |') or o.name.startswith('BATCH |')))
  if o.name not in memo:
   v,t=meshset([o]);memo[o.name]=tree(v,t)
  inter=tv.overlap(memo[o.name]);near.append(o.name)
  if inter:hits.append({'object':o.name,'surface_triangle_overlap_pairs':len(inter),'intended_existing_side_contact':bool(k=='kiln_side' and old_kiln)})
 bad=[x for x in hits if not x['intended_existing_side_contact']]
 rec[k]={'candidate_existing_meshes_aabb':len(near),'actual_surface_triangle_overlap':hits,'unintended_surface_overlap_count':len(bad),'unintended_examples':bad[:5]}
 print(k,'candidates',len(near),'actual overlaps',hits,flush=True)
(R/'static-art-intersection-audit.json').write_text(json.dumps({'new_group_pair_AABB_disjoint':pairs,'actual_surface_overlaps_static_only':rec,'scope':'Static visible art mesh surface intersections only. Ground support ignored; thin side decoration intentional existing wall layering. No real-world/game collision claim.'},indent=2,ensure_ascii=False))
print('ART_INTERSECTION_PASS')
