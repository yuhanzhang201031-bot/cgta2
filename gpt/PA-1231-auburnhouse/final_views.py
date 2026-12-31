from pathlib import Path
import bpy
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'AuburnHouse.blend'));sc=bpy.context.scene
c0=bpy.data.collections['LOD0 / Auburn House'];c1=bpy.data.collections['LOD1 / Auburn House'];sun=bpy.data.objects['Warm sunlight'];fill=bpy.data.objects['Soft reflected daylight'];entry=bpy.data.objects['Entrance warm glow'];bg=sc.world.node_tree.nodes.get('Background');warm=[m for m in bpy.data.materials if m.name.startswith('Guest curtains')];opal=bpy.data.materials['Milk glass wall lantern']
def show(c):
 for ob in [c0,c1]:ob.hide_render=ob!=c;ob.hide_viewport=ob!=c
def lighting(night):
 sun.data.energy=.52 if night else 3.2;sun.data.color=(1,.58,.34) if night else (1,.83,.64);fill.data.energy=240 if night else 2600;bg.inputs[0].default_value=(.17,.27,.46,1) if night else (.62,.71,.77,1);bg.inputs[1].default_value=.32 if night else .54;entry.data.energy=390 if night else 11
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.1 if m in warm else 2.8) if night else .055
for c,night,n in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
