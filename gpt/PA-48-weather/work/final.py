import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;p=out/'Northglass-Weather.blend'
bpy.ops.wm.open_mainfile(filepath=str(p))
names=['01 | SUNBREAK - clear coast','02 | LOW CLOUD - muted coast','03 | ROSE GOLD - luminous dusk']
for name,samples in zip(names,(44,52,48)):
 sc=bpy.data.scenes[name];sc.cycles.samples=samples;sc.cycles.adaptive_threshold=.085;sc.cycles.volume_step_rate=2.5;sc.render.resolution_percentage=100
bpy.context.window.scene=bpy.data.scenes[names[0]];bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
for name,tag in zip(names,('clear','low-cloud','rose-gold')):
 sc=bpy.data.scenes[name];bpy.context.window.scene=sc;sc.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('FINAL_DONE',tag,flush=True)
