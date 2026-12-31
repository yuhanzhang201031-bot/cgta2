import bpy, json
from pathlib import Path
from mathutils import Vector
root=Path.cwd()
bpy.ops.wm.open_mainfile(filepath=str(root.parent/'PA-1231-greenery/pack/CreekGarden-editable.blend'))
scene=bpy.context.scene
scene.render.resolution_x=850;scene.render.resolution_y=510;scene.cycles.samples=44;scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED';scene.render.threads=2
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=92
cols=sorted([c for c in bpy.data.collections if c.name.startswith('Botanical strip')],key=lambda c:c.name)
for i,c in enumerate(cols):
 for k,b in enumerate(cols):b.hide_render=k!=i;b.hide_viewport=k!=i
 scene.render.filepath=str(root/f'before-L{i}.jpg')
 bpy.ops.render.render(write_still=True)
