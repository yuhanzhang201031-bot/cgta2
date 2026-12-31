import bpy,pathlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent;sc=bpy.context.scene;c=sc.camera;c.location=(3.25,-2.96,.48);c.rotation_euler=(Vector((2.61,-2.12,.13))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=36;sc.render.resolution_x=800;sc.render.resolution_y=520;sc.cycles.samples=40;sc.cycles.adaptive_threshold=.043;sc.cycles.adaptive_min_samples=14;sc.render.threads_mode='FIXED';sc.render.threads=3;sc.render.filepath=str(P/'revised/04-root-edge-detail.jpg');bpy.ops.render.render(write_still=True)
