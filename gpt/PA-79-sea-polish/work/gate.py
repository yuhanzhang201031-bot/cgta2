import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent
p=o/'Northglass-Cape-sea-polish.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;ob=next(a for a in s.objects if a.name.startswith('Sea |'));nt=ob.data.materials[0].node_tree;nodes=nt.nodes;links=nt.links;blend=nodes['PA79 horizon blend'];old=blend.inputs[0].links[0].from_socket
lp=nodes.new('ShaderNodeLightPath');lp.label='Camera-only painterly wash; not emitting into surrounding art'
n=nodes.new('ShaderNodeMath');n.operation='MULTIPLY';n.label='Only visible camera rays use horizon art wash'
links.new(old,n.inputs[0]);links.new(lp.outputs['Is Camera Ray'],n.inputs[1]);links.new(n.outputs[0],blend.inputs[0])
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
print('GATE_ADDED',flush=True)
