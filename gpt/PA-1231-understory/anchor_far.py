import bpy,pathlib,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=pathlib.Path(__file__).resolve().parent;sc=bpy.context.scene;near=bpy.data.collections['LOD0 woodland edge vegetation'];far=bpy.data.collections['LOD1 woodland edge vegetation'];common=bpy.data.collections['Damp earth • shared ground and litter']
for c in [near,far]:c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
g=bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions'];v=[g.matrix_world@v.co for v in g.data.vertices];f=[tuple(q.vertices) for q in g.data.polygons];b=BVHTree.FromPolygons(v,f)
delta={}
for o in far.objects:
 vs=[o.matrix_world@v.co for v in o.data.vertices];lo=min(v.z for v in vs);hi=max(v.z for v in vs);h=max(.001,hi-lo);root=[v for v in vs if v.z<=lo+max(.008,h*.08)];ds=[]
 for a in root:
  hit,*_=b.ray_cast(Vector((a.x,a.y,3)),Vector((0,0,-1)),6)
  if hit is not None:ds.append(a.z-hit.z)
 if ds:
  d=min(ds)
  if d>.008:
   change=d+.002;o.location.z-=change;delta[o.name]=change
bpy.context.view_layer.update()
(P/'pack/LOD1-contact-correction.json').write_text(json.dumps({'only_far_vertical_root_positions_changed':len(delta),'largest_downward_m':max(delta.values()) if delta else 0.,'changes_m':delta,'method':'lower each reduced plant until at least one former exposed root vertex is slightly in sculpted ground; no near translation or mesh topology change'},indent=2))
for o in bpy.context.selected_objects:o.select_set(False)
for o in [*far.objects,*common.objects]:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'far-corrected-full.glb'),use_selection=True,export_yup=True,export_normals=True,export_texcoords=True)
def show(l):
 near.hide_render=l!=0;near.hide_viewport=l!=0;far.hide_render=l!=1;far.hide_viewport=l!=1;bpy.context.view_layer.update()
def pose(loc,aim,mm):
 c=sc.camera;c.location=loc;c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=mm
show(0);pose((.62,-3.15,.69),(.22,.85,.49),32);bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'revised/WoodlandEdge.blend'),compress=True)
show(1);pose((3.02,-3.55,1.92),(.15,1.02,.42),31);sc.cycles.samples=44;sc.cycles.adaptive_threshold=.05;sc.cycles.adaptive_min_samples=14;sc.render.filepath=str(P/'far-corrected.jpg');bpy.ops.render.render(write_still=True)
# Detail framing from source scene; both ground and full plants unchanged in near.
show(0);pose((2.98,-2.60,.34),(2.63,-2.12,.15),40);sc.render.resolution_x=800;sc.render.resolution_y=520;sc.cycles.samples=40;sc.cycles.adaptive_threshold=.043;sc.render.filepath=str(P/'detail-final.jpg');bpy.ops.render.render(write_still=True)
