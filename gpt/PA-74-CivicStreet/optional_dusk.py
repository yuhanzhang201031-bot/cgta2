"""Optional photographic balance experiment on the generated local scene only."""
import bpy,json
from pathlib import Path
p=Path(__file__).resolve().parent;out=p/'output'
bpy.ops.wm.open_mainfile(filepath=str(p/'work/PA74-assembled-local.blend'),use_scripts=False)
s=bpy.context.scene;s.camera=bpy.data.objects['Shared front oblique hero']
summary=json.loads((out/'placement-and-geometry.json').read_text())
for r in summary:
 factor=3 if r['key']=='arcstep' else 12
 for em in r['emissive_materials']:
  m=bpy.data.materials[em['name']];m.node_tree.nodes[em['node']].inputs['Emission Strength'].default_value=em['original_strength']*factor
bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.36,.51,.83,1);bg.inputs['Strength'].default_value=.20
sun=bpy.data.objects['Common sunlight'];sun.data.energy=.27;sun.data.color=(.75,.85,1)
fill=bpy.data.objects['Common large sky-direction fill'];fill.data.energy=.16;fill.data.color=(.72,.81,1)
s.cycles.samples=20;s.render.resolution_x=1240;s.render.resolution_y=730
layer=s.view_layers[0];layer.use_pass_emit=True;s.use_nodes=True
nt=s.node_tree;nt.nodes.clear();rl=nt.nodes.new('CompositorNodeRLayers');comp=nt.nodes.new('CompositorNodeComposite');nt.links.new(rl.outputs['Image'],comp.inputs['Image'])
emf=nt.nodes.new('CompositorNodeOutputFile');emf.base_path=str(out);emf.file_slots[0].path='optional-emission-';emf.format.file_format='PNG';emf.format.color_mode='RGB';emf.format.color_depth='8';nt.links.new(rl.outputs['Emit'],emf.inputs[0])
s.render.filepath=str(out/'04-dusk-stage-only-balance-OPTIONAL.png')
bpy.ops.render.render(write_still=True)
# Do not save any altered asset blend/GLB.
