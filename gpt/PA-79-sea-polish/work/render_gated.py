import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent
p=o/'Northglass-Cape-sea-polish.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;ob=next(ob for ob in s.objects if ob.name.startswith('Sea |'));sel=ob.data.materials[0].node_tree.nodes['PA79 sky artwork selection']
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1120,720,100)
print('Settings',s.cycles.samples,s.cycles.seed,s.cycles.adaptive_threshold,flush=True)
for i,n,tag in [(0,'01-Daybreaks','day-after'),(1,'02-Overcast','overcast-after')]:
 s.world=bpy.data.worlds[n];sel.outputs[0].default_value=i;s.render.filepath=str(o/('gated-'+tag+'.jpg'));bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',tag,flush=True)
