import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent;p=o/'Northglass-Cape-summer-sky.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
assert s.world.name=='PA86 | summer cloud opening - camera only'
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1120,720,100)
s.render.filepath=str(o/'summer-after.jpg');bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',s.cycles.samples,s.cycles.seed,flush=True)
