import bpy
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Rainline-Curb-PA82.blend'));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
s.frame_set(2);bpy.context.view_layer.update()
m=bpy.data.materials['PA82 flush worn crossing paint art'];n=m.node_tree.nodes;r=next(q for q in n if q.type=='VALTORGB');r.color_ramp.elements[0].position=.22;r.color_ramp.elements[0].color=(.61,.61,.61,1);r.color_ramp.elements[1].position=.70;r.color_ramp.elements[1].color=(.99,.99,.99,1);n.get('Principled BSDF').inputs['Base Color'].default_value=(.61,.59,.53,1)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Rainline-Curb-PA82.blend'),compress=True)
s.render.resolution_x=1180;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=20;s.render.threads_mode='FIXED';s.render.threads=4
for name,fn in [('PA82 local visual close','02-after-local.jpg'),('PA82 wider contextual angle','04-after-context.jpg')]:
 s.camera=bpy.data.objects[name];s.render.filepath=str(P/'renders'/fn);bpy.ops.render.render(write_still=True)
# Additional actual close of reused grate integrated in purely visual roadway sample; original main model remains unchanged.
c=bpy.data.cameras.new('PA82 grate art detail');o=bpy.data.objects.new('PA82 grate art detail',c);s.collection.objects.link(o);o.location=(22.65,-12.82,1.12);o.rotation_euler=(Vector((21.20,-14.18,.13))-o.location).to_track_quat('-Z','Y').to_euler();c.lens=36;s.camera=o;s.render.resolution_x=1120;s.render.resolution_y=760;s.cycles.samples=20;s.render.filepath=str(P/'renders'/'05-grate-detail.jpg');bpy.ops.render.render(write_still=True)
