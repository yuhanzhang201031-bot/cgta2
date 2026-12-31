import bpy
from pathlib import Path
from mathutils import Vector
r=Path.cwd();p=r/'revised';f=p/'CreeksidePathEdge-editable.blend'
bpy.ops.wm.open_mainfile(filepath=str(f));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
near=s.camera;near.name='Near inspection camera · matched bank before-after'
data=near.data.copy();data.name='Medium framing';cam=bpy.data.objects.new('Medium inspection camera · cropped to local swatch',data)
bpy.data.collections['Presentation only cameras and lighting'].objects.link(cam)
cam.location=(1.30,-.85,2.40);cam.rotation_euler=(Vector((-.10,.0,.07))-cam.location).to_track_quat('-Z','Y').to_euler();data.lens=49
s.camera=near;bpy.ops.wm.save_as_mainfile(filepath=str(f),compress=True)
s.camera=cam;s.render.filepath=str(p/'03-medium-path-edge.jpg');bpy.ops.render.render(write_still=True)
