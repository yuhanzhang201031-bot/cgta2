import bpy
from mathutils import Vector
from pathlib import Path
p=Path(__file__).resolve().parent;s=bpy.context.scene;c=s.camera;c.location=(-14.0,-30.0,7.3);c.rotation_euler=(Vector((0,-6,3.5))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=36;s.render.resolution_x=950;s.render.resolution_y=570;s.cycles.samples=14;s.cycles.use_denoising=False;s.render.filepath=str(p/'03-doorway.jpg');bpy.ops.render.render(write_still=True)
