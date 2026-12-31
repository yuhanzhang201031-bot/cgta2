from pathlib import Path
import bpy
r=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(r/'Morrow-Folio-Arcstep.blend'));S=bpy.context.scene
S.render.resolution_x=1120;S.render.resolution_y=710;S.render.resolution_percentage=100
S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94;S.cycles.samples=56;S.cycles.max_bounces=5;S.cycles.use_denoising=False
for frame,name,cam in [(1,'01-block-day.jpg','01 • Whole block from south'),(2,'02-block-blue-hour.jpg','02 • Blue hour at cross-street'),(1,'03-shopfront-walk.jpg','03 • Walking by the storefronts')]:
 S.frame_set(frame);S.camera=bpy.data.objects[cam];S.render.filepath=str(r/name);bpy.ops.render.render(write_still=True)
