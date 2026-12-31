import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Amber-Path-LOD.blend'));s=bpy.context.scene
for name,tag in [('01-Daybreaks','day'),('02-Overcast','overcast')]:
 s.world=bpy.data.worlds[name];s.render.filepath=str(out/(tag+'-LOD.jpg'));bpy.ops.render.render(write_still=True);print('RENDER_DONE',tag,flush=True)
