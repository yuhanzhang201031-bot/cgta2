"""PA114 optional scenic background continuation for the existing fictional PA108 review camera."""
import bpy,math,os,json,hashlib
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;pack=r/'pack';work=r/'work';pack.mkdir(exist_ok=True);work.mkdir(exist_ok=True)
src=Path(os.environ.get('PA114_BASE_BLEND',str(p/'PA108-sorrel-far/work/PA108-review-stage.blend')))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src)=='b4900a0373e2f48239cf62da28f86ddbc9a41c627f2d30353573ad43c95522e7'
bpy.ops.wm.open_mainfile(filepath=str(src));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;bpy.context.view_layer.update()
def geometry(o):
 m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo)
 h=[v.tobytes(),lo.tobytes(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str([m.name for m in m.materials]).encode()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);h.append(a.tobytes())
 return hashlib.sha256(b''.join(h)).hexdigest()
# Snapshot source geometry with hidden collection viewports briefly enabled; restore visibility settings immediately.
flags={c.name:c.hide_viewport for c in bpy.data.collections};oflags={o.name:o.hide_viewport for o in bpy.data.objects}
for c in bpy.data.collections:c.hide_viewport=False
for o in bpy.data.objects:o.hide_viewport=False
bpy.context.view_layer.update();original={o.name:geometry(o)for o in bpy.data.objects if o.type=='MESH'}
for c in bpy.data.collections:c.hide_viewport=flags[c.name]
for o in bpy.data.objects:o.hide_viewport=oflags[o.name]
bpy.context.view_layer.update()
g=bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions'];back=bpy.data.objects['Backdrop soil extension / stage only'];far=bpy.data.collections['LOD1 woodland edge vegetation'];stage=bpy.data.collections['Reused background trees / presentation only']
def pts(o):return [o.matrix_world@v.co for v in o.data.vertices]
mainpts=pts(g);backpts=pts(back)
leftmain=sorted((float(q.y),float(q.z))for q in mainpts if abs(q.x+5.6)<.00001)
leftback=sorted((float(q.y),float(q.z))for q in backpts if abs(q.x+8.3)<.00001)
frontback=sorted((float(q.x),float(q.z))for q in backpts if abs(q.y-6.97)<.00001)
def interp(a,z):return float(np.interp(z,[v[0]for v in a],[v[1]for v in a]))
def sm(z):z=max(0,min(1,z));return z*z*(3-2*z)
def rise(d,y,span):
 q=sm(d/span);return q*(.94+.23*math.sin(y*.38+.30)+.17*math.cos(y*.62-.48))+(1-math.exp(-d*d*.44))*(.052*math.sin(1.43*y-.87*d)+.035*math.sin(2.2*y+.63*d))
def front_ref(x,y):
 basez=interp(leftmain,y);d=max(0,-5.6-x);return basez+rise(d,y,7.2)
def back_ref(x,y):
 basez=interp(leftback,y);d=max(0,-8.3-x);return basez+rise(d,y,5.4)
def bridge_height(x,y):
 a=front_ref(x,y)
 # Fade the rear row into the existing backdrop's front edge and the new continuation.
 if x<-8.3:b=back_ref(x,6.97)
 else:b=interp(frontback,x)
 t=sm((y-6.30)/.67)*sm((-5.6-x)/2.25)
 return a*(1-t)+b*t
def uv1(x,y):return ((-5.6-x)/11.2,(y+5.1)/12.4)
def uv2(x,y):return ((-8.3+(-8.3-x))*.36,y*.36)
def front_uv(x,y):
 a=uv1(x,y);b=uv2(x,y)if x<=-8.3 else(x*.36,y*.36);w=sm((y-6.3)/.67)*sm((-5.6-x)/2.25)
 return (a[0]*(1-w)+b[0]*w,a[1]*(1-w)+b[1]*w)
# Two contiguous decorative strips matching true existing edge samples; no actual geography or gameplay.
c=bpy.data.collections.new('PA114 western scenic continuation — presentation only');s.collection.children.link(c)
xs1=list(np.linspace(-14.6,-8.3,20))+list(np.linspace(-8.3,-5.6,9))[1:]
xs2=list(np.linspace(-14.6,-8.3,20))
ys1=[y for y,h in leftmain if y<6.97-1e-6]+[6.97]
ys2=[6.97]+[y for y,h in leftback if y>6.97001 and y<12.1]+[12.1]
verts=[];faces=[];uvs=[];seen={}
def index(x,y,z):
 k=(round(x,6),round(y,6))
 if k in seen:return seen[k]
 i=len(verts);seen[k]=i;verts.append((float(x),float(y),float(z)));return i
def strip(xs,ys,H,UV):
 for i in range(len(xs)-1):
  for j in range(len(ys)-1):
   xy=[(xs[i],ys[j]),(xs[i+1],ys[j]),(xs[i+1],ys[j+1]),(xs[i],ys[j+1])]
   f=[index(x,y,H(x,y))for x,y in xy];faces.append(f);uvs.extend(UV(x,y)for x,y in xy)
strip(xs1,ys1,bridge_height,front_uv);strip(xs2,ys2,back_ref,uv2)
m=bpy.data.meshes.new('PA114 linked scenic slope art');m.from_pydata(verts,[],faces);m.materials.append(g.data.materials[0]);m.update();u=m.uv_layers.new(name='UVMap');u.data.foreach_set('uv',[v for a in uvs for v in a]);soil=bpy.data.objects.new('PA114 left boundary soft rise',m);c.objects.link(soil)
for q in m.polygons:q.use_smooth=True
bv=BVHTree.FromPolygons([Vector(v)for v in verts],faces,all_triangles=False)
def gz(x,y):
 q,_,_,_=bv.ray_cast(Vector((x,y,5)),Vector((0,0,-1)),10);return None if q is None else float(q.z)
# Source original PA49 tree variants already licensed, preserve shared mesh-data. Two new placements, zero new tree identity.
oldtree=[bpy.data.objects[n]for n in ['Maple_LOD2_Foliage','Maple_LOD2_Wood','Maple_LOD2_RootButtress']]
root=oldtree[-1];anchor=root.matrix_world.translation.copy();tree_positions=[(-9.9,3.0,.68,1.95),(-11.7,7.5,.80,-.73)]
trees=[]
for i,(x,y,sc,angle)in enumerate(tree_positions):
 z=gz(x,y);assert z is not None;T=Matrix.Translation((x,y,z))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(sc,4)@Matrix.Translation(-anchor)
 rpts=[T@root.matrix_world@v.co for v in root.data.vertices];lo=min(v.z for v in rpts);hi=max(v.z for v in rpts);supports=[]
 for v in rpts:
  if v.z>lo+(hi-lo)*.18:continue
  h=gz(v.x,v.y)
  if h is not None:supports.append(h-v.z)
 assert supports
 dz=float(np.median(supports))-.018;T=Matrix.Translation((0,0,dz))@T
 names=[]
 for ob in oldtree:
  q=ob.copy();q.name=f'PA114 reused maple placement {i+1} · {ob.name}';c.objects.link(q);q.matrix_world=T@ob.matrix_world;names.append(q.name)
 trees.append({'placement_xy':[x,y],'scale_relative_to_original_tree':sc,'angle':angle,'visual_root_support_points':len(supports),'vertical_contact_adjustment_m':dz,'median_root_clearance_m':-0.018,'new_objects':names,'original_geometry_shared':True})
# A few irregular modest licensed shrub/fern clusters on the left rise, avoiding a repeated full forest.
def find_data(prefix):
 d=[m for m in bpy.data.meshes if m.name==prefix];assert len(d)==1,prefix;return d[0]
plant_specs=[
 ('shrub_04_0_far',-6.51,2.82,2.45,.42),('shrub_04_2_far',-6.69,2.96,2.05,1.8),('shrub_04_1_far',-6.83,2.66,2.15,-.9),
 ('fern_02_a_far',-6.36,3.74,1.18,.33),('fern_02_d_far',-6.72,3.88,1.12,-.61),
 ('shrub_04_3_far',-8.03,4.25,2.7,1.62),('shrub_04_2_far',-8.36,4.47,2.35,-1.2),('shrub_04_0_far',-8.10,4.65,2.1,2.7),
 ('shrub_04_1_far',-10.0,5.88,2.48,.72),('shrub_04_3_far',-10.24,6.03,2.2,1.43),('shrub_04_2_far',-9.73,6.09,2.58,-2.0),
 ('fern_02_c_far',-8.74,5.12,1.25,1.24),
 ('grass_medium_01_small_a_LOD0_far',-6.48,3.48,1.3,-1.0),('grass_medium_01_mid_b_LOD0_far',-6.89,3.53,1.42,.55),
 ('grass_medium_01_small_b_LOD0_far',-7.07,4.29,1.26,2.2),('grass_medium_01_mid_c_LOD0_far',-8.65,4.83,1.34,-.3)]
plants=[]
for i,(mn,x,y,sc,angle)in enumerate(plant_specs):
 mm=find_data(mn);h=gz(x,y);assert h is not None
 T=Matrix.Translation((x,y,h))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((sc,sc*.94,sc*(.90+.10*math.sin(i*1.56)),1))
 v=[T@q.co for q in mm.vertices];lo=min(a.z for a in v);hi=max(a.z for a in v);sup=[]
 for q in v:
  if q.z>lo+max(.008,(hi-lo)*.12):continue
  z=gz(q.x,q.y)
  if z is not None:sup.append(z-q.z)
 assert sup;dz=float(np.median(sup))-.012;T=Matrix.Translation((0,0,dz))@T
 ob=bpy.data.objects.new(f'PA114 sparse background plant {i+1:02} · {mn}',mm);c.objects.link(ob);ob.matrix_world=T
 plants.append({'variant':mn,'xy':[x,y],'scale':sc,'rotation':angle,'visual_root_support_points':len(sup),'median_root_clearance_m':-.012,'existing_shared_source':True})
bpy.context.view_layer.update()
# Exact seam and continuity of first visible boundary, plus rear strip connection.
edge_errors=[]
for yy,zz in leftmain:
 if yy<=ys1[-1]+1e-6:
  y=min(yy,6.97);h=bridge_height(-5.6,y);edge_errors.append(abs(h-zz))
back_errors=[abs(back_ref(-8.3,y)-z)for y,z in leftback if y<=12.1]
seam_errors=[abs(bridge_height(x,6.97)-back_ref(x,6.97))for x in xs2]
assert max(edge_errors)<.0001 and max(back_errors)<.0001 and max(seam_errors)<.0001
# Verify all original geometry exact with temporary visibility restored for matrix updates.
for cc in bpy.data.collections:cc.hide_viewport=False
for o in bpy.data.objects:o.hide_viewport=False
bpy.context.view_layer.update();assert all(geometry(bpy.data.objects[k])==v for k,v in original.items())
for cc in bpy.data.collections:
 if cc.name in flags:cc.hide_viewport=flags[cc.name]
for o in bpy.data.objects:
 if o.name in oflags:o.hide_viewport=oflags[o.name]
bpy.context.view_layer.update()
stats={'scope':'only presentation continuity outside existing fictional scenic sample; not actual landscape map','source_review_stage_sha':sha(src),'all_original_mesh_geometry_uv_mat_transform_unchanged':len(original),'original_hashes':original,'original_camera_lights_not_modified':True,'main_edge_height_match_max_m':max(edge_errors),'back_edge_height_match_max_m':max(back_errors),'new_shared_strip_joint_max_m':max(seam_errors),'new_tree_placements_existing_maple':trees,'sparse_background_plant_placements':plants,'added_mesh_objects':len(c.objects),'added_expanded_triangles':0,'added_unique_mesh_data':len(set(o.data for o in c.objects)),'new_geometry_only_one_static_sculpted_slope':True}
for ob in c.objects:ob.data.calc_loop_triangles();stats['added_expanded_triangles']+=len(ob.data.loop_triangles)
stats['slope_triangles']=len(soil.data.loop_triangles);stats['unique_new_tree_identities']=0
(pack/'composition-and-seam.json').write_text(json.dumps(stats,indent=2))
# Self-contained additive collection library, exact original reused materials and textures.
bpy.ops.file.pack_all();bpy.data.libraries.write(filepath=str(pack/'PA114-BoundaryAdditions.blend'),datablocks={c},fake_user=True,compress=True)
bpy.ops.wm.save_as_mainfile(filepath=str(work/'PA114-review-stage.blend'),compress=True)
# Internal before-final proof at the same camera, resized only for the draft review.
s.cycles.samples=16;s.cycles.adaptive_min_samples=8;s.render.resolution_x=700;s.render.resolution_y=455;s.render.image_settings.quality=92;s.render.threads_mode='FIXED';s.render.threads=2;s.render.filepath=str(work/'draft-after.jpg');bpy.ops.render.render(write_still=True)
