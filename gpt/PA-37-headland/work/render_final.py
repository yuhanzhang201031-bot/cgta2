import bpy,math
from mathutils import Vector
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Northglass-Cape-deliver.blend'));s=bpy.context.scene
s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.cycles.samples=34;s.cycles.adaptive_threshold=.095;s.cycles.seed=37;s.cycles.use_animated_seed=False;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
primary=s.camera
cd=bpy.data.cameras.new('Cliff strata close lens');cc=bpy.data.objects.new('Camera | layered cliff texture',cd);s.collection.objects.link(cc);cc.location=(3,-39,8.3);cc.rotation_euler=(Vector((10,4,5.7))-cc.location).to_track_quat('-Z','Y').to_euler();cd.lens=54;cd.clip_end=2200
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
s.world=bpy.data.worlds['01-Daybreaks'];s.camera=primary;s.render.filepath='//Northglass-frames/day.jpg';bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape-deliver.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Northglass-Cape.glb'),export_format='GLB',export_texcoords=True,export_normals=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
for camera,world,tag in [(primary,'01-Daybreaks','day'),(primary,'02-Overcast','overcast'),(cc,'01-Daybreaks','rock-detail')]:
 s.camera=camera;s.world=bpy.data.worlds[world];s.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('RENDER_DONE',tag,flush=True)
