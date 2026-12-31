import bpy
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'JuniperMews.blend'));sc=bpy.context.scene
c0=bpy.data.collections['LOD0 / Juniper Mews'];c1=bpy.data.collections['LOD1 / Juniper Mews']
sun=bpy.data.objects['Warm sunlight'];fill=bpy.data.objects['Soft reflected daylight'];entry=bpy.data.objects['Entry warm glow'];bg=sc.world.node_tree.nodes.get('Background');warm=[m for m in bpy.data.materials if m.name.startswith('Lit linen curtain')];opal=bpy.data.materials['Frosted amber exterior lamp']
def show(c):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
def lighting(night):
 sun.data.energy=.49 if night else 3.4;sun.data.color=(1,.65,.43) if night else (1,.84,.66);fill.data.energy=210 if night else 2100;bg.inputs[0].default_value=(.17,.24,.42,1) if night else (.65,.72,.76,1);bg.inputs[1].default_value=.32 if night else .57;entry.data.energy=260 if night else 13
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.02 if m in warm else 2.55) if night else .055
for c,night,n in [(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
