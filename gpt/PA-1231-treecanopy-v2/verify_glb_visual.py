import bpy,pathlib
from mathutils import Vector,Matrix
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';orig=P.parent/'PA-1231-treecanopy'/'pack'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
world=bpy.data.worlds.new('Soft outdoor sky');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.69,.80,1,1);bg.inputs[1].default_value=.73
sunD=bpy.data.lights.new('Low afternoon sun','SUN');sun=bpy.data.objects.new('Low afternoon sun',sunD);sc.collection.objects.link(sun);sunD.energy=2.65;sunD.color=(1,.91,.76);sunD.angle=.14;sun.rotation_euler=Vector((.67,.39,-.77)).to_track_quat('-Z','Y').to_euler()
D=bpy.data.lights.new('Soft near shadow lift','AREA');D.energy=1450;D.shape='DISK';D.size=10;D.color=(.74,.83,1);area=bpy.data.objects.new('Soft near shadow lift',D);sc.collection.objects.link(area);area.location=(-8,-7,12);area.rotation_euler=(Vector((0,0,3))-area.location).to_track_quat('-Z','Y').to_euler()
d=bpy.data.cameras.new('Exact PA-41 front mask');cam=bpy.data.objects.new('Exact PA-41 front mask',d);sc.collection.objects.link(cam);sc.camera=cam;cam.location=(0,-34,8);cam.rotation_euler=(Vector((0,0,8))-cam.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO';d.ortho_scale=25;d.lens=40
sc.render.engine='CYCLES';sc.render.resolution_x=700;sc.render.resolution_y=500;sc.render.resolution_percentage=100;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.cycles.samples=6;sc.cycles.use_adaptive_sampling=False;sc.cycles.transparent_max_bounces=7;sc.cycles.max_bounces=5;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=.12
for tag,base,lod,suffix in [('near',orig,0,''),('oldfar',orig,2,''),('newfar',O,2,'-v2')]:
 objs=[]
 for k,location in [('Maple',(-5.4,0,-.028)),('Pine',(5.3,.35,-.025))]:
  before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(base/(k+f'-LOD{lod}'+suffix+'.glb')))
  for o in bpy.data.objects:
   if o not in before and o.type=='MESH':objs.append(o);o.matrix_world=Matrix.Translation(Vector(location))@o.matrix_world
 bpy.context.view_layer.update();sc.render.filepath=str(O/(f'glb-mask-{tag}.png'));bpy.ops.render.render(write_still=True)
 for o in objs:bpy.data.objects.remove(o,do_unlink=True)
