import bpy
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'PA117-WetCobble-editable.blend'));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
m=bpy.data.meshes['PA117 periodic original-source sculpted tile'];wet=bpy.data.materials['PA117 restrained damp artistic cobblestone'];dry=bpy.data.materials['Original CC0 Amal Kumar cobblestone dry appearance']
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
# Avoid the excessive bright broad reflection and irrelevant horizon in first studio swatch.
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.29
key=bpy.data.objects['Large real area light grazing material'];key.location=(1.5,4.8,2.4);aim(key,(1.6,1.6,0));key.data.energy=330;key.data.size=1.9
fill=bpy.data.objects['Quiet warm reflected side light'];fill.data.energy=150
sun=bpy.data.objects['Broad overcast side sun'];sun.data.energy=.64
s.view_settings.exposure=-.25
s.camera.data.type='PERSP';s.camera.data.lens=42;s.camera.location=(1.10,-.15,1.12);aim(s.camera,(1.8,1.8,0))
s.render.resolution_x=1280;s.render.resolution_y=850;s.cycles.samples=34;s.cycles.sample_clamp_indirect=2.5
m.materials[0]=wet;s.render.filepath=str(P/'02-Damp-near.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA117-WetCobble-editable.blend'),compress=True)
for n,M in [('01-Source-dry-near.jpg',dry),('02-Damp-near.jpg',wet)]:
 m.materials[0]=M;s.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
s.camera.data.lens=36;s.camera.location=(5.0,-5.4,5.85);aim(s.camera,(1.8,1.8,0));s.render.resolution_x=1280;s.render.resolution_y=830;s.cycles.samples=30
s.render.filepath=str(P/'03-Damp-medium-repeats.jpg');bpy.ops.render.render(write_still=True)
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=3.6;s.camera.location=(1.8,1.8,8);s.camera.rotation_euler=(0,0,0);s.render.resolution_x=s.render.resolution_y=1024;s.cycles.samples=28
s.render.filepath=str(P/'04-Overhead-seam-actual.jpg');bpy.ops.render.render(write_still=True)
