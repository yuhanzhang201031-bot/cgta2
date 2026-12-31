import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;p=out/'Amber-Path-final.blend'
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
s.world=bpy.data.worlds['01-Daybreaks'];s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.cycles.samples=44;s.cycles.adaptive_threshold=.09;s.cycles.transparent_max_bounces=9;s.cycles.max_bounces=4;s.cycles.seed=51;s.cycles.use_animated_seed=False;s.render.filepath='//Amber-Path-frames/'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
for name,tag in [('01-Daybreaks','day'),('02-Overcast','overcast')]:
 s.world=bpy.data.worlds[name];s.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('FINAL_DONE',tag,flush=True)
