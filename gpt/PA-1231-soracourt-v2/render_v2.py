import bpy,sys,math
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'SoraCourt-v2.blend'));sc=bpy.context.scene
c0=bpy.data.collections['LOD0 / Sora Court'];c1=bpy.data.collections['LOD1 / Sora Court'];patch=bpy.data.collections['Optional decorative corner closure - OFF by default']
sun=bpy.data.objects['Warm sunlight'];fill=bpy.data.objects['Soft reflected daylight'];en=bpy.data.objects['Entrance warm glow'];bg=sc.world.node_tree.nodes.get('Background')
warm=[m for m in bpy.data.materials if m.name.startswith('Amber room lit curtain')];opal=bpy.data.materials['Warm milk frosted lamp']
def show(c,with_patch=False):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
 patch.hide_render=not with_patch;patch.hide_viewport=not with_patch
def lightmode(night):
 # Exactly same as PA59 baseline, no exposure/material color adjustment.
 sun.data.energy=.50 if night else 3.1;sun.data.color=(.92,.66,.46) if night else (1,.87,.71)
 fill.data.energy=250 if night else 2500;bg.inputs[0].default_value=(.17,.27,.44,1) if night else (.65,.73,.77,1);bg.inputs[1].default_value=.31 if night else .54;en.data.energy=350 if night else 15
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.05 if m in warm else 2.6) if night else .060
def render(c,night,name,p=False):
 show(c,p);lightmode(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
if '--first' in sys.argv:
 render(c1,True,'04-Revised-far-night.jpg')
else:
 for c,night,n in [(c1,False,'02-Revised-far-day.jpg')]:
  render(c,night,n)
 # Close-up corner patch with fixed camera and fixed lighting, separate from near/far test.
 cam=sc.camera;cam.data.type='PERSP';cam.data.lens=48;cam.location=(18.1,-18.6,5.65);cam.rotation_euler=(Vector((10.8,-7.14,2.90))-cam.location).to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_x=1080;sc.render.resolution_y=800;sc.cycles.samples=24
 render(c0,False,'06-Corner-before.jpg',False);render(c0,False,'07-Corner-optional-overlay.jpg',True)
