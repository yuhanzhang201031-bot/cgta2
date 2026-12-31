from pathlib import Path
import bpy
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'SoraCourt.blend'));sc=bpy.context.scene
cam=sc.camera
# Additional actual view of the full rear and left side, not a new building or camera synthesis.
cam.location=(-56,88,54);cam.rotation_euler=(Vector((0,0,25.1))-cam.location).to_track_quat('-Z','Y').to_euler()
su=bpy.data.objects['Warm sunlight'];su.location=(-20,42,60);su.rotation_euler=(Vector((0,0,20))-su.location).to_track_quat('-Z','Y').to_euler()
fill=bpy.data.objects['Soft reflected daylight'];fill.location=(30,40,35);fill.rotation_euler=(Vector((0,0,20))-fill.location).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x=940;sc.render.resolution_y=1170;sc.cycles.samples=20
sc.render.filepath=str(P/'07-Rear-day.jpg');bpy.ops.render.render(write_still=True)
