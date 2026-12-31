"""Actual final scene preview at smaller size for nightly handoff; state is identical to frame 2."""
import bpy,sys
from pathlib import Path
if '--' in sys.argv:root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
else:root=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(root/'Amber-Court.blend'));s=bpy.context.scene;s.frame_set(2);s.cycles.samples=32;s.cycles.max_bounces=4;s.cycles.sample_clamp_indirect=1.7;s.cycles.sample_clamp_direct=6
s.render.resolution_x=840;s.render.resolution_y=574
for cam,fn in [('03 Fountain benches','04-Basin-evening.jpg'),('01 Overview','03-Overview-evening.jpg')]:
 s.camera=bpy.data.objects[cam];s.render.filepath=str(root/'renders'/fn);bpy.ops.render.render(write_still=True)
