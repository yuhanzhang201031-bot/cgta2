import bpy,math
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'CrossHeight-Lineup.blend'));sc=bpy.context.scene;cam=sc.camera;cam.location=(110,-369,151);cam.rotation_euler=(Vector((0,0,26))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=37
bpy.data.objects['Art presentation plane (not in asset)'].hide_render=True
for o in sc.objects:
 if o.type=='LIGHT':o.hide_render=True
m=bpy.data.materials.new('Temporary solid-mask white');m.use_nodes=True;n=m.node_tree.nodes;n.clear();e=n.new('ShaderNodeEmission');out=n.new('ShaderNodeOutputMaterial');m.node_tree.links.new(e.outputs[0],out.inputs[0]);bpy.context.view_layer.material_override=m
sc.render.engine='CYCLES';sc.cycles.samples=6;sc.render.resolution_x=710;sc.render.resolution_y=425;sc.render.resolution_percentage=100;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.threads_mode='FIXED';sc.render.threads=2
for l in [1,2]:
 for c in bpy.data.collections:
  if any(c.name.startswith(x) for x in ['PA32-L','PA38-L','PA43-L']):
   show=c.name.startswith('PA43-L'+str(l)+' |');c.hide_render=not show;c.hide_viewport=not show
 sc.render.filepath=str(P/('mask-HelioArc-LOD'+str(l)+'.png'));bpy.ops.render.render(write_still=True)
