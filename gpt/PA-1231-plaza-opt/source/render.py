"""Render the reopened optimized scene with the published PA40 overview camera and exact comparison sampling presets."""
import bpy
from pathlib import Path
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Amber-Court-optimized.blend'));s=bpy.context.scene
s.camera=bpy.data.objects['01 Overview'];s.render.resolution_percentage=100
for fr,fn,xy,samples,bounces,indirect,direct in [(1,'02-after-day.jpg',(1200,820),48,5,2.6,0),(2,'04-after-evening.jpg',(840,574),32,4,1.7,6)]:
 s.frame_set(fr);s.cycles.samples=samples;s.cycles.max_bounces=bounces;s.cycles.sample_clamp_indirect=indirect;s.cycles.sample_clamp_direct=direct;s.render.resolution_x,s.render.resolution_y=xy;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91;s.render.filepath=str(root/'renders'/fn);bpy.ops.render.render(write_still=True)
