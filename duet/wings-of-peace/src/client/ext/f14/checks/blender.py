import bpy, os, sys
from mathutils import Vector
from pathlib import Path
if not bpy.app.background: raise RuntimeError("Use a fresh background process only")
Path(".work").mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=28
scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.resolution_x=1136;scene.render.resolution_y=718
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Gallery')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.67,.786,.98,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.7
def point(obj,at):
 obj.rotation_euler=(Vector(at)-obj.location).to_track_quat('-Z','Y').to_euler()
def area(p,power,color,size):
 bpy.ops.object.light_add(type='AREA',location=p)
 o=bpy.context.object
 o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;point(o,(0,0,0))
area((3,-7,10),1650,(1,.913,.789),6.1)
area((-4,6,5),1280,(.677,.833,1),5)
area((1,2,10),540,(.87,.929,1),8)
bpy.ops.mesh.primitive_plane_add(size=125,location=(0,0,-1.64))
base=bpy.context.object
mat=bpy.data.materials.new('Stage')
mat.diffuse_color=(.342,.395,.446,1);base.data.materials.append(mat)
bpy.ops.object.camera_add(location=(11,-9,4.9))
cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=13.75
point(cam,(0,0,1.10))
args=sys.argv[sys.argv.index('--')+1:]
for glb in args:
 scene.cycles.samples=30 if "near" in glb else 12
 prev=set(scene.objects)
 bpy.ops.import_scene.gltf(filepath=str(Path(glb).absolute()))
 objs=set(scene.objects)-prev
 count=sum(len(o.data.polygons) for o in objs if o.type=='MESH')
 print('F14_GLTF',glb,count,flush=True)
 scene.render.filepath=str(Path('.work',Path(glb).stem+'-blender.png').absolute())
 bpy.ops.render.render(write_still=True)
 for o in objs:bpy.data.objects.remove(o,do_unlink=True)
 bpy.ops.outliner.orphans_purge(do_recursive=True)
