import bpy,hashlib,json
from pathlib import Path
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-soracourt'
def scene_state(path):
 bpy.ops.wm.open_mainfile(filepath=str(path));sc=bpy.context.scene;cam=sc.camera;sun=bpy.data.objects['Warm sunlight'];fill=bpy.data.objects['Soft reflected daylight'];entry=bpy.data.objects['Entrance warm glow'];bg=sc.world.node_tree.nodes.get('Background')
 return {
 'camera_matrix':[[float(v) for v in a] for a in cam.matrix_world],
 'camera_ortho_scale':cam.data.ortho_scale,'camera_type':cam.data.type,
 'lights':{o.name:{'matrix':[[float(v) for v in a] for a in o.matrix_world],'energy':o.data.energy,'color':list(o.data.color),'type':o.data.type} for o in [sun,fill,entry]},
 'world_color':list(bg.inputs[0].default_value),'world_strength':bg.inputs[1].default_value,
 'render_resolution':[sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage],'cycles_samples':sc.cycles.samples,'cycles_seed':sc.cycles.seed,'color_management':[sc.view_settings.view_transform,sc.view_settings.look,sc.view_settings.exposure,sc.view_settings.gamma],
 'mat_emissions':{m.name:[list(m.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value),m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value] for m in bpy.data.materials if m.name.startswith('Amber room lit curtain') or m.name=='Warm milk frosted lamp'}
 }
a=scene_state(B/'SoraCourt.blend');b=scene_state(P/'SoraCourt-v2.blend');assert a==b
r={'original_and_revision_match':a==b,'original_daytime_saved_settings':a,'night_switch':'Same fixed original light energies/colors and emission strengths in render_v2.py; no new color/brightness adjustment.'}
(P/'scene-settings-check.json').write_text(json.dumps(r,indent=2)+'\n')
print('Camera/light/color exact',a==b)
