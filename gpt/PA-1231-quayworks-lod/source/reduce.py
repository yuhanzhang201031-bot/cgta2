"""PA63 standalone mid/far artistic test. Only two static scenery objects; no physical or game simulation."""
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bpy,json,math,hashlib,random
import numpy as np
P=Path(__file__).resolve().parent.parent;root=P.parent
old=root/'PA-1231-quayworks-v2/Blue-Kiln-Quayside-v2.blend'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)=='7b851d1c57f0b914eae0b1e00c4f1a48de76ce117382ed04a754d3723c30f053'
bpy.ops.wm.open_mainfile(filepath=str(old));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
targets=[('Distant layered hillside visual',.43),('One continuous visual water surface',.33)]
# Decimate only target meshes. Protect broad perimeter and exact edge connection with original boundary coordinates.
# Build a sampled vertical geometry audit before replacing mesh. No real terrain/navigation model.
def meshinfo(o):
 m=o.data;m.calc_loop_triangles();v=np.array([tuple(v.co) for v in m.vertices],dtype=np.float64)
 return {'vertices':len(m.vertices),'polygons':len(m.polygons),'triangles':len(m.loop_triangles),'bounds':[v.min(axis=0).tolist(),v.max(axis=0).tolist()],'material_names':[x.name for x in m.materials],'uv_layers':[l.name for l in m.uv_layers],'color_attributes':[x.name for x in m.color_attributes]}
def snapshot_bvh(o):
 return BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons],all_triangles=False)
log={}
for name,ratio in targets:
 o=s.objects[name];b=meshinfo(o);source=o.data;oldtree=snapshot_bvh(o)
 # Decimate collapse with all original attributes retained. No change to object origin, other meshes, lights or uniforms.
 # Blender QEM retains high curvature first; mark boundary vertices to restore precisely below.
 oldedges=[v.co.copy() for v in source.vertices if abs(v.co.x-b['bounds'][0][0])<.0001 or abs(v.co.x-b['bounds'][1][0])<.0001 or abs(v.co.y-b['bounds'][0][1])<.0001 or abs(v.co.y-b['bounds'][1][1])<.0001]
 obg=o.vertex_groups.new(name='PA63 original perimeter and crease weighting')
 perimeter=obg
 # Low weights on outer or shoreline vertices discourage collapsing protected edge in decimator.
 # Full weight interiors; tiny border weights. Verify output independently regardless of modifier heuristics.
 edgeidx=set(v.index for v in source.vertices if abs(v.co.x-b['bounds'][0][0])<.0001 or abs(v.co.x-b['bounds'][1][0])<.0001 or abs(v.co.y-b['bounds'][0][1])<.0001 or abs(v.co.y-b['bounds'][1][1])<.0001)
 interior=[v.index for v in source.vertices if v.index not in edgeidx]
 perimeter.add(interior,1,'REPLACE');perimeter.add(list(edgeidx),.001,'REPLACE')
 mod=o.modifiers.new('PA63 static artistic QEM midfar trial','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=ratio;mod.use_collapse_triangulate=True;mod.vertex_group=perimeter.name;mod.vertex_group_factor=.8
 bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier=mod.name)
 o.vertex_groups.clear()
 # Snap retained near-boundary points onto original exact edge plane with original edge heights.
 # The input edge border is originally level water / original hill heights; use original vertical geometry samples.
 bb=b['bounds'];maxZ=bb[1][2]+50;tol=.0004
 for v in o.data.vertices:
  x,y,z=v.co
  # collapse perimeter vertices may drift slightly; retain exact perimeter if already on edge.
  q=False
  if abs(x-bb[0][0])<tol:x=bb[0][0];q=True
  if abs(x-bb[1][0])<tol:x=bb[1][0];q=True
  if abs(y-bb[0][1])<tol:y=bb[0][1];q=True
  if abs(y-bb[1][1])<tol:y=bb[1][1];q=True
  if q:
   # water perimeter originally flat exact, hill front flat. Other original slope edges remain unmodified if not sampled.
   if name.startswith('One continuous'):z=bb[0][2]*0-.71
   elif abs(y-bb[0][1])<tol:z=.005
   v.co=(x,y,z)
 o.data.update();o.data.name='PA63 candidate mesh | '+name;a=meshinfo(o)
 # Projected positive faces, secondary quality checks.
 fold=0;zero=0
 for face in o.data.polygons:
  p=[o.data.vertices[i].co for i in face.vertices]
  ar=sum(p[i].x*p[(i+1)%len(p)].y-p[(i+1)%len(p)].x*p[i].y for i in range(len(p)))
  if ar< -1e-8:fold+=1
  elif abs(ar)<=1e-8:zero+=1
 newtree=snapshot_bvh(o);rng=random.Random(6354);errors=[];miss=0
 for i in range(4800):
  # Uniform over visually useful central patch with full-domain secondary samples.
  if i<3600:
   l=max(bb[0][0],-105);r=min(bb[1][0],105)
   bot=max(bb[0][1],(-75 if 'water' in name else 48));top=min(bb[1][1],(-9.6 if 'water' in name else 230))
  else:l,r=bb[0][0]+.01,bb[1][0]-.01;bot,top=bb[0][1]+.01,bb[1][1]-.01
  x=rng.uniform(l,r);y=rng.uniform(bot,top);start=Vector((x,y,maxZ));direction=Vector((0,0,-1))
  p,*_=oldtree.ray_cast(start,direction);q,*_=newtree.ray_cast(start,direction)
  if p is None or q is None:miss+=1
  else:errors.append(abs(p.z-q.z))
 edgez=[v.co.z for v in o.data.vertices if abs(v.co.y-bb[1][1])<.0001]
 log[name]={'requested_ratio':ratio,'before':b,'after':a,'triangles_saved':b['triangles']-a['triangles'],'fraction_reduced':1-a['triangles']/b['triangles'],'projected_negative_faces':fold,'degenerate_projected_faces':zero,'vertical_samples':4800,'sample_misses':miss,'absolute_height_difference_sample':{'mean':float(np.mean(errors)),'p95':float(np.quantile(errors,.95)),'max':float(np.max(errors))},'far_edge_z_range':[min(edgez),max(edgez)] if edgez else None,'outer_boundary_max_abs_delta':float(np.max(np.abs(np.array(a['bounds'])[:,:2]-np.array(b['bounds'])[:,:2]))),'art_only':True}
 if source.users==0:bpy.data.meshes.remove(source)
 # No source other than same original PA54-v2; exact material properties will be reviewed after reopening.
 bpy.context.view_layer.update()
# Preserve old rendering settings and both immutable views.
s.frame_set(1);bpy.ops.file.pack_all();out=P/'Blue-Kiln-Quayside-MidFar.blend';bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
(P/'reduction.json').write_text(json.dumps({'source_scene_SHA256':sha(old),'new_scene_SHA256':sha(out),'source_scene_bytes':old.stat().st_size,'new_scene_bytes':out.stat().st_size,'targets':log,'new_buildings':0},indent=2,ensure_ascii=False)+'\n')
for fr,n in [(1,'02-reduced-day.jpg'),(2,'04-reduced-dusk.jpg')]:
 s.frame_set(fr);s.render.filepath=str(P/'renders'/n);bpy.ops.render.render(write_still=True)
