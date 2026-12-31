from pathlib import Path
import bpy
from mathutils import Vector
root=Path(__file__).resolve().parent.parent;bpy.ops.wm.open_mainfile(filepath=str(root/'Tidemark-Library.blend'))
s=bpy.context.scene;cam=s.camera;cam.location=(14,-24,4.1)
cam.rotation_euler=(Vector((2.9,-4.8,4.7))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='PERSP';cam.data.lens=37;cam.data.sensor_width=36
s.render.resolution_x=960;s.render.resolution_y=650;s.cycles.samples=72
s.render.filepath=str(root/'renders/03-entry.jpg');bpy.ops.render.render(write_still=True)
