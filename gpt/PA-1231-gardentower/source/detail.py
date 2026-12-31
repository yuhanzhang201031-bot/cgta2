import bpy
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Cascade-Garden.blend'));s=bpy.context.scene
cam=s.camera;cam.location=(28,-41,15.8);cam.rotation_euler=(Vector((-1,0,7.7))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=37
s.render.resolution_x=1040;s.render.resolution_y=760;s.cycles.samples=64;s.render.resolution_percentage=100;s.render.filepath=str(root/'renders/03-entrance.jpg');bpy.ops.render.render(write_still=True)
