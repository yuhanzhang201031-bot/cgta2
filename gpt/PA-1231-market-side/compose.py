import bpy,pathlib,hashlib,json,os,shutil
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
P=pathlib.Path(__file__).resolve().parent
files={'PA-1231-postbox-scene/Stillpost-Blue-Kiln.linked.blend':'00d094fc0399a80ee87e2a3f0224542970bcf1b8182bce96ed9ec9ed6f6a7be8','PA-1231-quayworks-lod/Blue-Kiln-Quayside-MidFar.blend':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440','PA-1231-ferry/Oriel-ferry.blend':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a','PA-1231-cafe-shade/Sage-Cafe-Shade.blend':'bf8887c3c615b69260e3d2f7e1dccfb81b31beab0cd192246ee28b5a42b8bf0d','PA-1231-postbox/Stillpost.blend':'3413837c56d082005001642851c8ed2322244fb806a6e3660e279ff669f207fc','PA-1231-postbox-scene/02-after.png':'3e62ee0d6dc7f5d388b09167d34a4d415858d1b1260ff1a0a06c5736016059e2','PA-1231-market/sources/market-timber.png':'7b7f00dbb029272389e7e00b6a52a7eb6456bd61635a7b11bae0a90a98ba10b8'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(P.parent/n)==v for n,v in files.items())
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.open_mainfile(filepath=str(P.parent/'PA-1231-postbox-scene/Stillpost-Blue-Kiln.linked.blend'))
s=bpy.context.scene;cam=s.camera
old_wall=s.objects['Recessed masonry shell'];assert old_wall.library
def bounds(p):return [[min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)]]
def pts(o,M=None):return [(M if M is not None else o.matrix_world)@Vector(v) for v in o.bound_box]
oldbb=bounds(pts(old_wall))
assert all(abs(oldbb[i][j]-(((-41.72,5.94,.035),(-37.08,11.02,3.155))[i][j]))<.0001 for i in range(2) for j in range(3))
local_patch=P/'Tideline-left-side-decor.blend'
with bpy.data.libraries.load(str(local_patch),link=True) as (a,b):b.collections=['PA129 | Tideline removable artwork cladding']
patch=b.collections[0];assert patch.library
c=bpy.data.collections.new('PA129 | removable visual cladding instance');s.collection.children.link(c)
instance=bpy.data.objects.new('PA129 TideLine left side decoration only',None);c.objects.link(instance);instance.instance_type='COLLECTION';instance.instance_collection=patch;instance.location=oldbb[0]
bpy.context.view_layer.update()
world_patch_pts=[p for o in patch.all_objects if o.type=='MESH' for p in pts(o,instance.matrix_world@o.matrix_world)]
patchbb=bounds(world_patch_pts)
assert patchbb[1][0] < oldbb[0][0] and patchbb[0][1]>=oldbb[0][1] and patchbb[1][1]<=oldbb[1][1] and patchbb[0][2]>=oldbb[0][2] and patchbb[1][2]<=oldbb[1][2]
def overlap(a,b):return all(a[0][i]<=b[1][i] and b[0][i]<=a[1][i] for i in range(3))
def tree(o,M):
 o.data.calc_loop_triangles();return BVHTree.FromPolygons([M@v.co for v in o.data.vertices],[tuple(t.vertices) for t in o.data.loop_triangles],all_triangles=True)
patch_trees=[(o,tree(o,instance.matrix_world@o.matrix_world),bounds(pts(o,instance.matrix_world@o.matrix_world))) for o in patch.all_objects if o.type=='MESH']
cand=[]
for o in s.objects:
 if o.type!='MESH':continue
 bb=bounds(pts(o)); 
 if overlap(patchbb,bb):cand.append((o,o.matrix_world,bb))
insts=[s.objects[n] for n in ['Oriel static art instance','PA109 static cafe art instance','PA120 ordinary static postbox']]
for o in insts:
 for p in o.instance_collection.all_objects:
  if p.type!='MESH':continue
  M=o.matrix_world@p.matrix_world;bb=bounds(pts(p,M))
  if overlap(patchbb,bb):cand.append((p,M,bb))
intersections=[]
for o,M,B in cand:
 T=tree(o,M)
 for p,t,b in patch_trees:
  if overlap(B,b):
   n=len(T.overlap(t))
   if n:intersections.append([o.name,p.name,n])
def visible(p,T):
 a=cam.location;v=p-a;l=v.length;v.normalize();return all(t.ray_cast(a,v,max(0,l-.007))[0] is None for t in T)
t=[t for o,t,b in patch_trees]
def facepoints(o):
 bb=bounds(pts(o));return [Vector((bb[0][0]+(bb[1][0]-bb[0][0])*u,bb[0][1],bb[0][2]+(bb[1][2]-bb[0][2])*v)) for u in (.15,.5,.85) for v in (.15,.5,.85)]
occ={n:sum(not visible(p,t) for p in facepoints(s.objects[n])) for n in ['Signboard','Double entry timber surround','Seafood counter box']}
post=insts[2]
post_points=[post.matrix_world@Vector((x,-.272,z)) for x in (-.17,0,.17) for z in (.19,.48,.7,.87,1.11)]
post_occ=sum(not visible(p,t) for p in post_points)
assert not intersections and not any(occ.values()) and not post_occ
# Record true source art rectangle projection for same-camera picture comparison.
wall_corners=[Vector((oldbb[0][0],y,z)) for y,z in [(oldbb[0][1],oldbb[0][2]),(oldbb[1][1],oldbb[0][2]),(oldbb[1][1],oldbb[1][2]),(oldbb[0][1],oldbb[1][2])]]
uv=[world_to_camera_view(s,cam,p) for p in wall_corners]
r={'dependencies':files,'patch_blend_sha256':sha(local_patch),'original_wall_bounds':oldbb,'decor_bounds':patchbb,'outside_source_shell_only':True,'decoration_collection_linked_meshes':sum(o.type=='MESH' for o in patch.all_objects),'broad_intersections_candidates':[q.name for q,M,B in cand],'actual_surface_crossings_with_old_art':intersections,'occluded_points_of_9':occ,'postbox_face_occluded_points_of_15':post_occ,'postbox_gap_x':patchbb[0][0]-max(q.x for p in post.instance_collection.all_objects if p.type=='MESH' for q in pts(p,post.matrix_world@p.matrix_world)),'wall_projection_normalized':[(q.x,q.y) for q in uv],'original_camera_matrix':[[float(x) for x in row] for row in cam.matrix_world],'camera_lens':cam.data.lens,'render_resolution':[s.render.resolution_x,s.render.resolution_y],'samples':s.cycles.samples,'seed':s.cycles.seed,'light_count':len([o for o in s.objects if o.type=='LIGHT']),'before_picture':files['PA-1231-postbox-scene/02-after.png']}
assert r['render_resolution']==[1080,680] and r['samples']==40 and r['light_count']==16
assert r['postbox_gap_x']>0
# Original camera, world, light, instance poses and all linked data stay intact.
for lib in bpy.data.libraries:
 f=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve();lib.filepath='//'+os.path.relpath(f,P).replace(os.sep,'/')
assert not any(m.library is None for m in bpy.data.meshes)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Tideline-left-side-composition.linked.blend'),compress=True,relative_remap=False)
(P/'placement.json').write_text(json.dumps(r,indent=2))
shutil.copyfile(P.parent/'PA-1231-postbox-scene/02-after.png',P/'01-before-exact.png')
s.render.filepath=str(P/'02-after-same-camera.png');bpy.ops.render.render(write_still=True)
print('DONE')
