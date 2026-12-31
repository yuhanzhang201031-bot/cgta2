import bpy
from pathlib import Path
r=Path.cwd();bpy.ops.wm.open_mainfile(filepath=str(r/'work/PA114-review-stage.blend'));s=bpy.context.scene
assert s.camera.name=='Wet woodland ground view'and s.cycles.samples==44 and s.render.resolution_x==1000 and s.render.resolution_y==650
assert not bpy.data.collections['PA114 western scenic continuation — presentation only'].hide_render
s.render.filepath=str(r/'pack/02-boundary-after-actual.jpg');bpy.ops.render.render(write_still=True)
