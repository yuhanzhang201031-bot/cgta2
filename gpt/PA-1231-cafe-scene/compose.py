import bpy, pathlib, hashlib, json, math, statistics, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
P=pathlib.Path(__file__).resolve().parent
base=P.parent/'PA-1231-ferry-scene/Oriel-at-Blue-Kiln.linked.blend'
cafe=P.parent/'PA-1231-cafe-shade/Sage-Cafe-Shade.blend'
expected={base:'373f87b3367d6853146acd569536d2c016c53725c28f9f0affe69fbb535e170e',cafe:'bf8887c3c615b69260e3d2f7e1dccfb81b31beab0cd192246ee28b5a42b8bf0d',P.parent/'PA-1231-quayworks-lod/Blue-Kiln-Quayside-MidFar.blend':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440',P.parent/'PA-1231-ferry/Oriel-ferry.blend':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(p)==h for p,h in expected.items())
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene
# Original lights, medium-far scene, boat, local cameras are kept. Only two new proof
# cameras and one linked collection instance are created.
with bpy.data.libraries.load(str(cafe),link=True) as (a,b):b.collections=['L0 | detailed table-chair and canopy']
new=b.collections[0];assert new.library
c=bpy.data.collections.new('PA118 | linked civilian cafe and art proof cameras');s.collection.children.link(c)
o=bpy.data.objects.new('PA109 static cafe art instance',None);c.objects.link(o);o.instance_type='COLLECTION';o.instance_collection=new;o.location=(-43.6,2.2,.08);o.rotation_euler[2]=math.radians(-12)
bpy.context.view_layer.update()
g=bpy.context.evaluated_depsgraph_get()
def bounds(pts):return [[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
def assetpts():return [o.matrix_world@ob.matrix_world@Vector(v) for ob in new.all_objects if ob.type=='MESH' for v in ob.bound_box]
ground=bpy.data.collections['Original continuous waterfront ground']
walk=[ob for ob in ground.objects if ob.type=='MESH' and ('pav' in ob.name.lower() or 'apron' in ob.name.lower() or 'substrate' in ob.name.lower())]
trees=[(ob,BVHTree.FromObject(ob,g)) for ob in walk]
# sample the actual support vertices: low points of source seat/table feet and base.
spots={}
for ob in new.all_objects:
 if ob.type!='MESH':continue
 if not any(q in ob.name for q in ('outdoor_table_chair_set_01','weighted base')):continue
 local=[ob.matrix_world@v.co for v in ob.data.vertices];mn=min(v.z for v in local)
 if mn>.02:continue
 for v in local:
  if v.z<mn+.0025:
   w=o.matrix_world@v;spots[(round(w.x,3),round(w.y,3))]=(w.x,w.y,w.z-.08,ob.name)
def height(x,y):
 heights=[]
 for ob,t in trees:
  inv=ob.matrix_world.inverted();a=inv@Vector((x,y,10));d=inv.to_3x3()@Vector((0,0,-1));pos,n,i,dist=t.ray_cast(a,d,20)
  if pos is not None:heights.append((ob.matrix_world@pos).z)
 return max(heights) if heights else None
contact=[]
for x,y,z,n in spots.values():
 h=height(x,y)
 if h is not None:contact.append([x,y,z,h,n])
assert len(contact)==len(spots) and len(contact)>15
anchor=statistics.median([t[3]-t[2] for t in contact]);o.location.z=anchor
bpy.context.view_layer.update();pts=assetpts();bb=bounds(pts)
# Fixture/art overlap broad + exact geometry triangle intersection for the few candidates.
def overlaps(a,b):
 return all(a[0][i]<=b[1][i] and b[0][i]<=a[1][i] for i in range(3))
candidate=[]
for ob in s.objects:
 if ob.type!='MESH' or ob in ground.objects[:]: continue
 b=bounds([ob.matrix_world@Vector(v) for v in ob.bound_box])
 if overlaps(bb,b):candidate.append(ob)
def worldtree(ob,m):
 ob.data.calc_loop_triangles();return BVHTree.FromPolygons([m@v.co for v in ob.data.vertices],[tuple(t.vertices) for t in ob.data.loop_triangles],all_triangles=True)
intersections=[]
for ob in candidate:
 old=worldtree(ob,ob.matrix_world)
 for p in new.all_objects:
  if p.type!='MESH':continue
  pb=bounds([o.matrix_world@p.matrix_world@Vector(v) for v in p.bound_box])
  if not overlaps(pb,bounds([ob.matrix_world@Vector(v) for v in ob.bound_box])):continue
  count=len(old.overlap(worldtree(p,o.matrix_world@p.matrix_world)))
  if count:intersections.append([ob.name,p.name,count])
metrics={'source_dependencies':{p.name:{'sha256':h,'bytes':p.stat().st_size} for p,h in expected.items()},'scale':list(o.scale),'pose':list(o.location),'yaw_degrees':-12,'asset_bounds':bb,'art_support_samples':len(contact),'art_support_z_deviation_min':min(t[2]+anchor-t[3] for t in contact),'art_support_z_deviation_max':max(t[2]+anchor-t[3] for t in contact),'art_support_z_deviation_median':statistics.median(t[2]+anchor-t[3] for t in contact),'broad_overlap_candidates':[q.name for q in candidate],'non_paving_surface_intersections':intersections,'cafes_linked_mesh_objects':sum(ob.type=='MESH' for ob in new.all_objects),'preserved_ferry_pose':list(s.objects['Oriel static art instance'].location),'contact_sample_values':contact}
assert not intersections
def cam(n,pos,tar,lens):
 d=bpy.data.cameras.new(n);ob=bpy.data.objects.new(n,d);c.objects.link(ob);ob.location=pos;ob.rotation_euler=(Vector(tar)-ob.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=480;return ob
mid=cam('PA118 01 ordinary mid view',(-37,-12,4.4),(-39.25,4.6,2.35),32)
close=cam('PA118 02 local cafe view',(-46.6,-2.5,2.6),(-42.8,2.3,1.45),29)
s.render.resolution_x=1000;s.render.resolution_y=630;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.cycles.samples=32;s.cycles.use_denoising=False
bpy.context.view_layer.update()
# Static artwork-only sightline checks for the central shop sign and entrance in the mid view.
asset_tree=BVHTree.FromPolygons([o.matrix_world@p.matrix_world@v.co for p in [] for v in p.data.vertices],[]) if False else [worldtree(p,o.matrix_world@p.matrix_world) for p in new.all_objects if p.type=='MESH']
def occlusion(ob,cam):
 p=[ob.matrix_world@Vector(v) for v in ob.bound_box];B=bounds(p);points=[Vector(((B[0][0]+(B[1][0]-B[0][0])*u),B[0][1],B[0][2]+(B[1][2]-B[0][2])*w)) for u in (.15,.5,.85) for w in (.15,.5,.85)]
 tests=[]
 for v in points:
  a=cam.location;d=(v-a);dist=d.length;d.normalize()
  tests.append(any(t.ray_cast(a,d,dist-.005)[0] is not None for t in asset_tree))
 return {'sampled_points':len(points),'occluded_by_cafe':sum(tests)}
metrics['mid_shop_visual_samples']={n:occlusion(s.objects[n],mid) for n in ('Signboard','Double entry timber surround')}
metrics['framing']={}
for camera in (mid,close):
 q=[world_to_camera_view(s,camera,v) for v in pts]
 metrics['framing'][camera.name]={'xy_min':[min(v[i] for v in q) for i in (0,1)],'xy_max':[max(v[i] for v in q) for i in (0,1)],'outside_corners':sum(not(0<=v.x<=1 and 0<=v.y<=1 and v.z>0) for v in q)}
print('PLACEMENT',json.dumps({k:v for k,v in metrics.items() if k!='contact_sample_values'}))
assert all(q['occluded_by_cafe']==0 for q in metrics['mid_shop_visual_samples'].values())
assert all(q['outside_corners']==0 for q in metrics['framing'].values())
for lib in bpy.data.libraries:
 absolute=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve();lib.filepath='//'+os.path.relpath(absolute,P).replace(os.sep,'/')
assert not any(m.library is None for m in bpy.data.meshes)
s.camera=mid
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Sage-at-Blue-Kiln.linked.blend'),compress=True,relative_remap=False)
(P/'placement-check.json').write_text(json.dumps(metrics,indent=2))
s.render.filepath=str(P/'01-mid.png');bpy.ops.render.render(write_still=True)
s.camera=close;s.cycles.samples=36;s.render.filepath=str(P/'02-local.png');bpy.ops.render.render(write_still=True)
print('DONE')
