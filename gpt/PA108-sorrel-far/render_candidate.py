import bpy
from pathlib import Path
r=Path.cwd();bpy.ops.wm.open_mainfile(filepath=str(r/'work/PA108-review-stage.blend'));s=bpy.context.scene
assert s.camera.name=='Wet woodland ground view'and s.cycles.samples==44 and s.render.resolution_x==1000 and s.render.resolution_y==650
assert bpy.data.collections['LOD0 woodland edge vegetation'].hide_render
assert not bpy.data.collections['PA108 Sorrel distant candidate — optional LOD2'].hide_render
assert all(o.hide_render for o in bpy.data.collections['LOD1 woodland edge vegetation'].objects if o.name.startswith('shrub_sorrel_01/'))
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93;s.render.filepath=str(r/'pack/02-candidate-LOD2-same-angle.jpg');bpy.ops.render.render(write_still=True)
