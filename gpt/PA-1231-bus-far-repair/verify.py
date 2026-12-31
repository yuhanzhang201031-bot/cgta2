"""Reimport static art, inspect exact source-preserving geometry and sampled exterior occlusion."""
from pathlib import Path
import bpy,numpy as np,json,collections,hashlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;old=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb';new=R/'Harbor-Teal-City-Bus-LOD1-PA136.glb'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def open(p):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();return bpy.context.scene
def vertices(o):return np.array([tuple(o.matrix_world@x.co) for x in o.data.vertices])
def audit(p):
 sc=open(p);obs=[o for o in sc.objects if o.type=='MESH'];assert len(obs)==6;dep=bpy.context.evaluated_depsgraph_get();total=0
 for o in obs:o.data.calc_loop_triangles();total+=len(o.data.loop_triangles)
 a=np.concatenate([vertices(o) for o in obs]);bounds=[a.min(0).tolist(),a.max(0).tolist()]
 wheels=[w for w in obs if 'wheel_' in w.name];assert len(wheels)==4;ends=[]
 for w in wheels:
  v=vertices(w);lo=v.min(0);hi=v.max(0);sign=1 if (lo[0]+hi[0])>0 else -1
  assert abs(lo[2])<.004
  own=BVHTree.FromPolygons(v.tolist(),[tuple(f.vertices) for f in w.data.polygons],all_triangles=True)
  counts=collections.Counter();cabin_front=0
  # Orthogonal viewing rays across the silhouette. Only count samples where
  # the isolated original wheel mesh itself has a visible front surface.
  for y in np.linspace(lo[1],hi[1],65):
   for z in np.linspace(lo[2],hi[2],65):
    origin=Vector((sign*3.3,float(y),float(z)));direct=Vector((-sign,0,0))
    wp,_,_,wd=own.ray_cast(origin,direct,5)
    if wp is None:continue
    counts['wheel_only_sample_hits']+=1
    hit,loc,n,i,obj,M=sc.ray_cast(dep,origin,direct,distance=5)
    if hit:
     if obj==w:counts['wheel_is_scene_first_hit']+=1
     elif obj.name.endswith(' | cabin') and (loc-origin).length<wd-.0001:counts['cabin_occludes_wheel']+=1
     elif obj.name.endswith(' | bodywork') and (loc-origin).length<wd-.0001:counts['bodywork_occludes_wheel']+=1
     else:counts['other']+=1
    else:counts['miss']+=1
  # Same principle at a slanted photographic view, closer to the matched render.
  ob=collections.Counter();cy=(lo[1]+hi[1])/2;cz=(lo[2]+hi[2])/2;outer=sign*max(abs(lo[0]),abs(hi[0]))
  org=Vector((sign*3.95,float(cy+(-1.22 if cy<0 else 1.22)),1.05))
  for y in np.linspace(lo[1],hi[1],49):
   for z in np.linspace(lo[2],hi[2],49):
    d=(Vector((float(outer),float(y),float(z)))-org).normalized()
    wp,_,_,wd=own.ray_cast(org,d,7)
    if wp is None:continue
    ob['wheel_only_sample_hits']+=1
    hit,loc,n,i,obj,M=sc.ray_cast(dep,org,d,distance=7)
    if hit and obj.name.endswith(' | cabin') and (loc-org).length<wd-.0001:ob['cabin_occludes_wheel']+=1
  ends.append({'oblique_sample_counts':dict(ob),'wheel':w.name,'bbox':[lo.tolist(),hi.tolist()],'tire_ground_bottom':float(lo[2]),'sampled_view_counts':dict(counts)})
 return {'file':p.name,'sha256':sha(p),'mesh_objects':len(obs),'triangles':total,'global_bbox':bounds,'wheels':ends}
r1=audit(old);r2=audit(new)
assert r1['triangles']==28374 and r2['triangles']==28750
assert r1['global_bbox']==r2['global_bbox']
for a,b in zip(r1['wheels'],r2['wheels']):
 assert a['wheel']==b['wheel'] and a['bbox']==b['bbox'] and a['tire_ground_bottom']==b['tire_ground_bottom']
 assert b['sampled_view_counts'].get('cabin_occludes_wheel',0)<a['sampled_view_counts'].get('cabin_occludes_wheel',0),b
 assert a['sampled_view_counts'].get('cabin_occludes_wheel',0)>0,a
 assert b['oblique_sample_counts'].get('cabin_occludes_wheel',0)<a['oblique_sample_counts'].get('cabin_occludes_wheel',0),(a,b)
# Check independent exported corrected decorative solids are closed when
# reimported and triangulated, welding only positional identity for audit.
sc=open(R/'only-corrected-cabin-islands.glb');closed=[]
for o in sc.objects:
 if o.type!='MESH':continue
 mesh=o.data;a=np.array([tuple(x.co) for x in mesh.vertices]);q=np.round(a/1e-5).astype(np.int64);_,iv=np.unique(q,axis=0,return_inverse=True)
 edges=collections.Counter();degen=0
 for f in mesh.polygons:
  ids=iv[list(f.vertices)];degen+=len(set(ids))<3
  for i,j in zip(ids,np.roll(ids,-1)):
   if i!=j:edges[tuple(sorted((int(i),int(j))))]+=1
 rec={'component':o.name,'triangles':len(mesh.polygons),'boundary_edges':sum(n==1 for n in edges.values()),'nonmanifold_edges':sum(n>2 for n in edges.values()),'degenerate_triangles':int(degen)}
 assert rec['boundary_edges']==rec['nonmanifold_edges']==rec['degenerate_triangles']==0,rec
 closed.append(rec)
assert len(closed)==17
out={'blender':bpy.app.version_string,'before':r1,'after':r2,'closed_reimported_components':closed,'scope':'Sampled static exterior ray occlusion only; no whole-source topology claim or game/performance verification.'}
(R/'独立重导与遮挡抽查.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
print('PASS',[(a['wheel'].split('|')[-1],a['sampled_view_counts'].get('cabin_occludes_wheel',0),b['sampled_view_counts'].get('cabin_occludes_wheel',0)) for a,b in zip(r1['wheels'],r2['wheels'])],'oblique',[(a['wheel'].split('|')[-1],a['oblique_sample_counts'].get('cabin_occludes_wheel',0),b['oblique_sample_counts'].get('cabin_occludes_wheel',0)) for a,b in zip(r1['wheels'],r2['wheels'])],'closed components',len(closed))
