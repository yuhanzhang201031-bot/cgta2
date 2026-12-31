import bpy
from pathlib import Path
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Morrow-Folio-Arcstep-v2.blend'));S=bpy.context.scene
S.render.resolution_x=1120;S.render.resolution_y=710;S.render.resolution_percentage=100
S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94;S.cycles.samples=56;S.cycles.use_denoising=False;S.cycles.max_bounces=5
for f,n,c in [(1,'after-01-day.jpg','01 • Whole block from south'),(2,'after-02-blue-hour.jpg','02 • Blue hour at cross-street')]:
 S.frame_set(f);S.camera=bpy.data.objects[c];S.render.filepath=str(R/n);bpy.ops.render.render(write_still=True)
