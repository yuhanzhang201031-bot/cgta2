"""Second lighting pass only: original scene geometry untouched; adapt nighttime fixture and original amber window color."""
import bpy, math,sys
from pathlib import Path
root=Path(__file__).resolve().parent.parent
if '--' in sys.argv:
 args=sys.argv[sys.argv.index('--')+1:];root=Path(args[0]).resolve();output=Path(args[1]).resolve()
else:output=root
(output/'renders').mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(root/'Amber-Court-day.blend'));s=bpy.context.scene
bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.225,.34,.57,1);bg.inputs[1].default_value=.37
sun=bpy.data.lights['Late afternoon sunshine'];sun.energy=.15;sun.color=(.57,.69,1)
fill=bpy.data.lights['Broad sky reflector'];fill.energy=15000
for d in bpy.data.lights:
 if d.name.startswith('Warm public fixture'):
  # Broad radius reduces excessively concentrated specular noise in the pavement.
  d.energy=500;d.shadow_soft_size=.85
for m in bpy.data.materials:
 if not m.use_nodes:continue
 p=m.node_tree.nodes.get('Principled BSDF')
 if not p:continue
 if m.name.startswith('Residence glazing '):
  i=int(m.name.rsplit(' ',1)[-1]);p.inputs['Emission Color'].default_value=(1,.55,.20,1);p.inputs['Emission Strength'].default_value=[.035,.11,.58,.035,.33][i]
 elif 'Warm entry lamp' in m.name:p.inputs['Emission Strength'].default_value=3
 elif 'Curtained pane amber / ' in m.name:
  i=int(m.name.split('/')[-1].strip()[0]);rgba=[(.71,.47,.19,1),(.72,.59,.37,1),(.51,.31,.13,1)][i];p.inputs['Emission Color'].default_value=rgba;p.inputs['Emission Strength'].default_value=1.22
 elif 'Warm opal lighting' in m.name:
  p.inputs['Emission Color'].default_value=(.97,.67,.34,1);p.inputs['Emission Strength'].default_value=1.4
 elif 'Storefront' in m.name or 'Display ' in m.name:
  p.inputs['Emission Strength'].default_value=max(p.inputs['Emission Strength'].default_value*1.4,.2)
 elif m.name.startswith('Lamps • ivory'):p.inputs['Emission Strength'].default_value=2.1
 elif m.name=='Path lantern glass':p.inputs['Emission Strength'].default_value=2.8
# Keep rendering setup the same as day camera but sample evening more carefully.
s.cycles.samples=88;s.cycles.max_bounces=4;s.cycles.sample_clamp_indirect=1.7;s.cycles.sample_clamp_direct=6
s.camera=bpy.data.objects['01 Overview'];bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(output/'Amber-Court-evening.blend'),compress=True)
for cam,fn in [('01 Overview','03-Overview-evening.jpg'),('03 Fountain benches','04-Basin-evening.jpg')]:
 s.camera=bpy.data.objects[cam];s.render.filepath=str(output/'renders'/fn);bpy.ops.render.render(write_still=True)
