import bpy, sys
from pathlib import Path
root=Path.cwd()
for label,p,ks in [('before',root.parent/'PA-1231-greenery/pack/CreekGarden-editable.blend',[0,1,2]),('after',root/'pack/CreekGarden-editable-v2.blend',[1,2])]:
 bpy.ops.wm.open_mainfile(filepath=str(p))
 scene=bpy.context.scene
 cols=sorted([c for c in bpy.data.collections if c.name.startswith('Botanical strip')],key=lambda c:c.name)
 for c in cols:
  for o in c.objects:o.hide_render=not o.name.split('.')[0].endswith('__twig_sprays')
 for c in bpy.data.collections:
  if c.name.startswith('STUDIO STREET'):
   for o in c.objects:o.hide_render=(o.type in ['MESH','LIGHT'])
 # We render original authored alpha textures as silhouette emission (identical camera).
 for m in bpy.data.materials:
  if m.name.startswith(('ASH ·','OAK ·')):
   n=m.node_tree.nodes; l=m.node_tree.links; t=next(x for x in n if x.type=='TEX_IMAGE')
   out=next(x for x in n if x.type=='OUTPUT_MATERIAL')
   em=n.new('ShaderNodeEmission');em.inputs['Color'].default_value=(1,1,1,1)
   transp=n.new('ShaderNodeBsdfTransparent');mix=n.new('ShaderNodeMixShader')
   l.new(t.outputs['Alpha'],mix.inputs[0]);l.new(transp.outputs[0],mix.inputs[1]);l.new(em.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs[0])
 scene.render.engine='CYCLES';scene.render.film_transparent=True;scene.cycles.samples=12;scene.cycles.use_denoising=False
 scene.render.threads_mode='FIXED';scene.render.threads=2;scene.render.resolution_x=700;scene.render.resolution_y=420
 scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
 for k in ks:
  for i,c in enumerate(cols):c.hide_render=i!=k;c.hide_viewport=i!=k
  scene.render.filepath=str(root/'pack'/f'mask-{label}-L{k}.png');bpy.ops.render.render(write_still=True)
