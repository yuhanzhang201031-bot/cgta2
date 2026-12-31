import bpy,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Marigold-Courtyard-linked.blend'));bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
s.camera.data.lens=28;s.camera.location=(-7.8,-14.4,2.35);s.camera.rotation_euler=(Vector((-5.0,-3.3,1.65))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.render.resolution_x=1320;s.render.resolution_y=850;s.cycles.samples=28;s.render.threads_mode='FIXED';s.render.threads=4
s.render.filepath=str(P/'01-Old-Courtyard-near.jpg')
for lib in bpy.data.libraries:
 import os
 path=Path(bpy.path.abspath(lib.filepath)).resolve();lib.filepath='//'+os.path.relpath(path,P).replace(os.sep,'/')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Marigold-Courtyard-linked.blend'),compress=True)
bpy.ops.render.render(write_still=True)

# Improve blue-hour scene lighting: substantially lower the local point hot spots, broader sky light, real extra samples.
world=s.world.node_tree.nodes.get('Background');world.inputs[0].default_value=(.32,.43,.66,1);world.inputs[1].default_value=.42
sun=bpy.data.objects['Low warm afternoon sun'];sun.data.energy=.67;sun.data.color=(.98,.73,.55)
fill=bpy.data.objects['Wide sky-tinted reflected light'];fill.data.energy=280
for o in s.objects:
 if o.type=='LIGHT' and o.name.startswith('Small warm wall-light preview'):o.data.energy=7;o.data.size=.56
for m in bpy.data.materials:
 if m.name.startswith('PA106 scene-only emission preview / '):m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.25 if 'curtain' in m.name.lower() else 1.8
s.camera.data.lens=39;s.camera.location=(10.0,-23.0,5.70);s.camera.rotation_euler=(Vector((0,-2.9,3.1))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.render.resolution_x=1320;s.render.resolution_y=900;s.cycles.samples=44;s.cycles.sample_clamp_indirect=2.0;s.render.filepath=str(P/'02-Old-Courtyard-bluehour.jpg');bpy.ops.render.render(write_still=True)
a=json.loads((P/'assembly.json').read_text())
a['scene_camera_record']['day_first_facade_only_intermediate']=a['scene_camera_record']['day']
a['scene_camera_record']['day']={'position':[-7.8,-14.4,2.35],'look_at':[-5.0,-3.3,1.65],'lens':28,'pixels':[1320,850]}
a['scene_camera_record']['dusk_initial_hotspot_intermediate']=a['scene_camera_record']['dusk']
a['scene_camera_record']['dusk']={'position':[10.,-23.,5.7],'look_at':[0,-2.9,3.1],'lens':39,'pixels':[1320,900],'samples':44,'indirect_clamp':2.0,'wall_fixture_watts':7,'scene_only_window_emission':1.25}
(P/'assembly.json').write_text(json.dumps(a,indent=2,ensure_ascii=False)+'\n')
