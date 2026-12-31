"""True visible foliage emission-alpha diagnostic from exact old and candidate stage, same camera."""
import bpy,os
from pathlib import Path
r=Path.cwd();pack=r/'pack';p=r.parent;bpy.ops.wm.open_mainfile(filepath=str(r/'work/PA108-review-stage.blend'));s=bpy.context.scene
near=bpy.data.collections['LOD0 woodland edge vegetation'];far=bpy.data.collections['LOD1 woodland edge vegetation'];group=bpy.data.collections['PA108 Sorrel distant candidate — optional LOD2'];old=[o for o in far.objects if o.name.startswith('shrub_sorrel_01/')]
assert len(old)==len(group.objects)==315
new=list(group.objects);target_mats={m for ob in old+new for m in ob.data.materials}
# Other vegetation remains opacity-correct black occluders; original ground and wood are solid occluders.
for m in {ma for ob in bpy.data.objects if ob.type=='MESH'for ma in ob.data.materials if ma and ma.use_nodes}:
 nd=m.node_tree.nodes;li=m.node_tree.links;output=next((x for x in nd if x.type=='OUTPUT_MATERIAL'),None);bs=next((x for x in nd if x.type=='BSDF_PRINCIPLED'),None)
 if output is None:continue
 em=nd.new('ShaderNodeEmission');em.inputs['Color'].default_value=(1,1,1,1)if m in target_mats else(0,0,0,1)
 if bs and bs.inputs['Alpha'].is_linked:
  alpha=bs.inputs['Alpha'].links[0].from_socket;tr=nd.new('ShaderNodeBsdfTransparent');mix=nd.new('ShaderNodeMixShader');li.new(alpha,mix.inputs[0]);li.new(tr.outputs[0],mix.inputs[1]);li.new(em.outputs[0],mix.inputs[2]);li.new(mix.outputs[0],output.inputs[0])
 else:li.new(em.outputs[0],output.inputs[0])
for o in bpy.data.objects:
 if o.type=='LIGHT':o.hide_render=True
s.world.node_tree.nodes['Background'].inputs['Color'].default_value=(0,0,0,1);s.world.node_tree.nodes['Background'].inputs['Strength'].default_value=0
s.cycles.samples=16;s.cycles.use_adaptive_sampling=False;s.cycles.transparent_max_bounces=16;s.cycles.max_bounces=1;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=1000;s.render.resolution_y=650;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.film_transparent=False;s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1
near.hide_render=near.hide_viewport=True;far.hide_render=far.hide_viewport=False
for use_new in (False,True):
 group.hide_render=group.hide_viewport=not use_new
 for o in old:o.hide_render=o.hide_viewport=use_new
 s.render.filepath=str(pack/('04-candidate-visible-sorrel-mask.png'if use_new else'03-original-visible-sorrel-mask.png'));bpy.ops.render.render(write_still=True)
# Temporary shader changes are never saved.
