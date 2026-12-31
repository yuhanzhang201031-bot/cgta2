import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector
from math import tan,radians
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-61-winter-ridge'
native=base/'Slate-Needle-final.blend';old=root/'PA-61-v2-pbr'/'Slate-Needle-PBR-art.glb';new=o/'Snow-dusted-rock-02-close.glb'
proof=json.loads((o/'bake-proof.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(native)==proof['source_native_sha256'] and sha(old)==proof['old_PBR_proxy_sha256']
target='Snow-dusted loose rock 02';targetnew='PA71 | snow-dusted rock 02'
def open_native():
 bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene;s.world=bpy.data.worlds['01-Daybreaks'];bpy.data.objects['Low winter light artistic'].data.energy=1.65;return s
def bounds(ob):
 vs=[ob.matrix_world@v.co for v in ob.data.vertices];return [[min(v[k] for v in vs) for k in range(3)],[max(v[k] for v in vs) for k in range(3)]]
s=open_native();src=bpy.data.objects[target];B=bounds(src);center=Vector(B[0]).lerp(Vector(B[1]),.5);size=Vector(B[1])-Vector(B[0]);dist=max(size)*2.2
prev=bpy.data.objects['Camera | low scree and snowy rock detail']
direction=prev.location-center;direction.z=max(direction.z,Vector((direction.x,direction.y,0)).length*.48);direction.normalize()
campos=center+direction*dist;camrot=(center-campos).to_track_quat('-Z','Y').to_euler()
record={'native_object_world_bounds':B,'native_object_triangles':len(src.data.polygons),'inspection_camera_art_pose':list(campos),'inspection_camera_target':list(center),'inspection_camera_lens':52,'inspection_object_view_scope':'isolated object only; one neutral matte gray plane added solely for visual inspection shadows; no terrain/behavior','isolated':{}}
def config(s,cam,x,y,samples):
 s.camera=cam;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.adaptive_threshold=.085;s.cycles.seed=71;s.cycles.use_animated_seed=False;s.render.resolution_x=x;s.render.resolution_y=y;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
def select_kind(tag):
 s=open_native()
 if tag=='native':ob=bpy.data.objects[target]
 else:
  for ob in list(s.objects):
   if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
  bpy.ops.import_scene.gltf(filepath=str(old if tag=='old' else new));bpy.context.view_layer.update()
  ob=bpy.data.objects[target if tag=='old' else targetnew]
 for q in list(s.objects):
  if q.type=='MESH' and q!=ob:bpy.data.objects.remove(q,do_unlink=True)
 bpy.context.view_layer.update()
 return s,ob
for tag in ['native','old','new']:
 s,ob=select_kind(tag);bb=bounds(ob);ob.data.calc_loop_triangles();err=max(abs(x-y) for aa,bb0 in zip(B,bb) for x,y in zip(aa,bb0))
 assert err<.0001 and len(ob.data.loop_triangles)==1599
 # Add a visual comparison backdrop only, same for every image.
 bpy.ops.mesh.primitive_plane_add(size=200,location=(center.x,center.y,B[0][2]-.012));pl=bpy.context.object;pl.name='QA only matte gray art backdrop'
 mat=bpy.data.materials.new('QA neutral ground');mat.use_nodes=True;bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.25,.27,.29,1);bs.inputs['Roughness'].default_value=.91;pl.data.materials.append(mat)
 cd=bpy.data.cameras.new('PA71 small art inspection lens');cam=bpy.data.objects.new('PA71 isolated art camera',cd);s.collection.objects.link(cam);cam.location=campos;cam.rotation_euler=camrot;cd.lens=52
 bpy.context.view_layer.update()
 config(s,cam,960,720,36);s.render.filepath=str(o/(tag+'-isolated.jpg'));bpy.ops.render.render(write_still=True)
 record['isolated'][tag]={'bound_delta':err,'triangles':len(ob.data.loop_triangles),'camera_matrix':[list(r) for r in cam.matrix_world],'image':tag+'-isolated.jpg','sha':sha(o/(tag+'-isolated.jpg'))}
 print('ACTUAL_ISOLATED',tag,flush=True)
assert record['isolated']['native']['camera_matrix']==record['isolated']['old']['camera_matrix']==record['isolated']['new']['camera_matrix']
# Same original detail camera, only the target rock mesh/material variant replaced in a temporary art comparison.
s=open_native()
for ob in list(s.objects):
 if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(old))
prior=bpy.data.objects[target];bpy.data.objects.remove(prior,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(new))
ob=bpy.data.objects[targetnew];bpy.context.view_layer.update()
assert max(abs(x-y) for a,b in zip(B,bounds(ob)) for x,y in zip(a,b))<.0001
assert len([a for a in s.objects if a.type=='MESH'])==65
cam=bpy.data.objects['Camera | low scree and snowy rock detail'];config(s,cam,1120,700,38);s.cycles.seed=61;s.render.filepath=str(o/'new-context-detail.jpg');bpy.ops.render.render(write_still=True)
record['context_test']={'only_one_object_changed':True,'number_of_art_meshes':65,'source_detail_camera_matrix':[list(r) for r in cam.matrix_world],'lens':cam.data.lens,'image':'new-context-detail.jpg','sha':sha(o/'new-context-detail.jpg')}
(o/'render-proof.json').write_text(json.dumps(record,indent=2))
print('ACTUAL_CONTEXT_TEST_DONE',flush=True)
