import bpy,pathlib,math,hashlib,json,statistics,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
P=pathlib.Path(__file__).resolve().parent
files={
 'PA-1231-cafe-scene/Sage-at-Blue-Kiln.linked.blend':'9eb6150a8177a35d5801dd20106ef221e7dbbf404141b0fbfc94b49c3cb9f29d',
 'PA-1231-quayworks-lod/Blue-Kiln-Quayside-MidFar.blend':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440',
 'PA-1231-ferry/Oriel-ferry.blend':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a',
 'PA-1231-cafe-shade/Sage-Cafe-Shade.blend':'bf8887c3c615b69260e3d2f7e1dccfb81b31beab0cd192246ee28b5a42b8bf0d',
 'PA-1231-postbox/Stillpost.blend':'3413837c56d082005001642851c8ed2322244fb806a6e3660e279ff669f207fc'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(P.parent/n)==h for n,h in files.items())
base=P.parent/next(iter(files));source=P.parent/'PA-1231-postbox/Stillpost.blend'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene
old_boat=s.objects['Oriel static art instance'];old_cafe=s.objects['PA109 static cafe art instance']
assert old_boat.instance_collection.library and old_cafe.instance_collection.library
def pose(o):return {'loc':list(o.location),'rot':list(o.rotation_euler),'scale':list(o.scale)}
original_pose={'boat':pose(old_boat),'cafe':pose(old_cafe)}
with bpy.data.libraries.load(str(source),link=True) as (a,b):b.collections=['Near | static mail-box artwork']
asset=b.collections[0];assert asset.library
col=bpy.data.collections.new('PA126 | linked postbox and matching artwork camera');s.collection.children.link(col)
o=bpy.data.objects.new('PA120 ordinary static postbox',None);col.objects.link(o);o.instance_type='COLLECTION';o.instance_collection=asset
o.location=(-42.35,5.43,.08);o.rotation_euler[2]=math.radians(-5);bpy.context.view_layer.update();g=bpy.context.evaluated_depsgraph_get()
def bounds(pts):return [[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
def assetpts():return [o.matrix_world@ob.matrix_world@Vector(v) for ob in asset.all_objects if ob.type=='MESH' for v in ob.bound_box]
def overlap(a,b):return all(a[0][i]<=b[1][i] and b[0][i]<=a[1][i] for i in range(3))
ground=bpy.data.collections['Original continuous waterfront ground']
walk=[ob for ob in ground.objects if ob.type=='MESH' and ('pav' in ob.name.lower() or 'apron' in ob.name.lower() or 'substrate' in ob.name.lower())]
trees=[(ob,BVHTree.FromObject(ob,g)) for ob in walk]
def getheight(x,y):
 hs=[]
 for ob,t in trees:
  inv=ob.matrix_world.inverted();a=inv@Vector((x,y,10));d=inv.to_3x3()@Vector((0,0,-1));p,n,i,distance=t.ray_cast(a,d,25)
  if p is not None:hs.append((ob.matrix_world@p).z)
 return max(hs) if hs else None
base_obj=next(p for p in asset.all_objects if p.name.startswith('Broad softened lower cast plinth'))
pts0=[base_obj.matrix_world@v.co for v in base_obj.data.vertices];m=min(v.z for v in pts0)
samples=[]
for v in pts0:
 if v.z <=m+.0001:
  w=o.matrix_world@v;h=getheight(w.x,w.y);assert h is not None;samples.append((w.x,w.y,w.z-.08,h))
# Also sample central footprint to avoid hollow-looking support at center.
for x,y in [(0,0),(-.15,0),(.15,0),(0,.12),(0,-.12)]:
 w=o.matrix_world@Vector((x,y,0));h=getheight(w.x,w.y);assert h is not None;samples.append((w.x,w.y,w.z-.08,h))
delta=statistics.median(t[3]-t[2] for t in samples);o.location.z=delta;bpy.context.view_layer.update()
bb=bounds(assetpts())
def tree(ob,m):
 ob.data.calc_loop_triangles()
 return BVHTree.FromPolygons([m@v.co for v in ob.data.vertices],[tuple(t.vertices) for t in ob.data.loop_triangles],all_triangles=True)
box_trees=[(p,tree(p,o.matrix_world@p.matrix_world),bounds([o.matrix_world@p.matrix_world@Vector(v) for v in p.bound_box])) for p in asset.all_objects if p.type=='MESH']
# Audit actual static exterior surface intersections only, include linked earlier cafe set.
candidate=[]
for ob in s.objects:
 if ob.type!='MESH' or ob in list(ground.objects):continue
 q=bounds([ob.matrix_world@Vector(v) for v in ob.bound_box])
 if overlap(bb,q):candidate.append((ob,ob.matrix_world,q))
for prev in [old_cafe,old_boat]:
 for p in prev.instance_collection.all_objects:
  if p.type!='MESH':continue
  M=prev.matrix_world@p.matrix_world;q=bounds([M@Vector(v) for v in p.bound_box])
  if overlap(bb,q):candidate.append((p,M,q))
cross=[]
for p,M,Q in candidate:
 T=tree(p,M)
 for a,U,B in box_trees:
  if overlap(Q,B):
   n=len(T.overlap(U))
   if n:cross.append((p.name,a.name,n))
# Matched viewpoint ensures actual before/after comparison.
d=bpy.data.cameras.new('PA126 fixed near-corner comparison');cam=bpy.data.objects.new('PA126 fixed near-corner comparison',d);col.objects.link(cam)
cam.location=(-46.8,.25,2.5);cam.rotation_euler=(Vector((-41.25,5.2,1.45))-cam.location).to_track_quat('-Z','Y').to_euler();d.lens=31;d.clip_end=480
s.camera=cam;s.render.resolution_x=1080;s.render.resolution_y=680;s.render.resolution_percentage=100;s.cycles.samples=40;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4;bpy.context.view_layer.update()
# Test principal shop sign/window and door from same photo view, only a visual occlusion measurement.
def blocked(starts,trees):
 hits=[]
 for p in starts:
  a=cam.location;v=p-a;l=v.length;v.normalize()
  hits.append(any(t.ray_cast(a,v,l-.006)[0] is not None for t in trees))
 return sum(hits)
def front_points(ob):
 b=bounds([ob.matrix_world@Vector(v) for v in ob.bound_box])
 return [Vector((b[0][0]+(b[1][0]-b[0][0])*u,b[0][1],b[0][2]+(b[1][2]-b[0][2])*v)) for u in (.15,.5,.85) for v in (.15,.5,.85)]
occ={}
for name in ['Signboard','Double entry timber surround','Seafood counter box']:
 occ[name]=blocked(front_points(s.objects[name]),[t for p,t,b in box_trees])
# Test visibility of the new postbox mid-face points against old cafe geometry (don't hide new asset).
ctrees=[tree(p,old_cafe.matrix_world@p.matrix_world) for p in old_cafe.instance_collection.all_objects if p.type=='MESH']
boxface=[o.matrix_world@Vector((x,-.272,z)) for x in (-.17,0,.17) for z in (.19,.48,.70,.87,1.11)]
occluded_by_cafe=blocked(boxface,ctrees)
q=[world_to_camera_view(s,cam,p) for p in assetpts()]
fr={'x':[min(v.x for v in q),max(v.x for v in q)],'y':[min(v.y for v in q),max(v.y for v in q)],'out_of_frame':sum(not(0<=v.x<=1 and 0<=v.y<=1 and v.z>0) for v in q)}
assert not cross and not fr['out_of_frame']
report={'source_dependencies':files,'active_source':'PA118 (PA95 inherited)','original_poses':original_pose,'postbox_pose':pose(o),'postbox_bounds':bb,'contact_samples':len(samples),'contact_min':min(t[2]+delta-t[3] for t in samples),'contact_max':max(t[2]+delta-t[3] for t in samples),'contact_median':statistics.median(t[2]+delta-t[3] for t in samples),'non_paving_broad_candidates':[p.name for p,m,q in candidate],'surface_intersections':cross,'shop_sign_door_counter_occluded_points_of_9':occ,'postbox_face_points_occluded_by_cafe':occluded_by_cafe,'postbox_face_points':len(boxface),'framing':fr,'matched_camera_matrix':[[float(x) for x in row] for row in cam.matrix_world],'camera_lens':d.lens,'retained_old_light_objects':len([ob for ob in s.objects if ob.type=='LIGHT' and ob.library is not None])}
print('ART CHECK',json.dumps(report))
assert not occ['Signboard'] and not occ['Double entry timber surround'] and occluded_by_cafe<=2
for lib in bpy.data.libraries:
 f=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve()
 lib.filepath='//'+os.path.relpath(f,P).replace(os.sep,'/')
assert not any(m.library is None for m in bpy.data.meshes)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Stillpost-Blue-Kiln.linked.blend'),compress=True,relative_remap=False)
(P/'visual-placement.json').write_text(json.dumps(report,indent=2))
# Same rendering seeds, camera, originals, light. Only local independent visual art instance off/on.
o.hide_render=True;s.render.filepath=str(P/'01-before.png');bpy.ops.render.render(write_still=True)
o.hide_render=False;s.render.filepath=str(P/'02-after.png');bpy.ops.render.render(write_still=True)
print('DONE')
