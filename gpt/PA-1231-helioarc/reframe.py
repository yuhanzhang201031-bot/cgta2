from pathlib import Path
import bpy
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'HelioArc.blend'));bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene;o=sc.camera;cam=o.data
cam.ortho_scale=94;o.rotation_euler=(Vector((0,0,28.8))-o.location).to_track_quat('-Z','Y').to_euler();sc.cycles.samples=22
bg=sc.world.node_tree.nodes.get('Background');sun=bpy.data.objects['Warm daylight'];fill=bpy.data.objects['Cool bounced daylight'];lobby=bpy.data.objects['Lobby warm spill'];warm=[m for m in bpy.data.materials if m.name.startswith('Office interior shade')];opal=bpy.data.materials['Entrance warm glass']
c0=bpy.data.collections['LOD0 / Helio Arc'];c1=bpy.data.collections['LOD1 / Helio Arc']
def show(c):
 for ob in [c0,c1]:ob.hide_render=ob!=c;ob.hide_viewport=ob!=c
def lighting(night):
 sun.data.energy=.50 if night else 3.20;sun.data.color=(1,.57,.36) if night else (1,.83,.66);fill.data.energy=290 if night else 3300;bg.inputs[0].default_value=(.16,.25,.46,1) if night else (.54,.65,.73,1);bg.inputs[1].default_value=.31 if night else .55;lobby.data.energy=460 if night else 12
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.0 if m in warm else 2.9) if night else .06
show(c0);lighting(False);bpy.ops.wm.save_as_mainfile(filepath=str(P/'HelioArc.blend'),compress=True)
for c,night,name in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=36;o.location=(11,-28,5.3);o.rotation_euler=(Vector((0,-5.5,5.0))-o.location).to_track_quat('-Z','Y').to_euler();sc.render.resolution_x=1280;sc.render.resolution_y=820;sc.cycles.samples=24;sc.render.filepath=str(P/'06-Lobby-detail.jpg');bpy.ops.render.render(write_still=True)
