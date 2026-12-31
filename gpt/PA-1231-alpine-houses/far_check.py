import bpy
from pathlib import Path
R=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(R/'Alpine-Lane.blend'));S=bpy.context.scene
for o in list(S.objects):
 if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(R/'Alpine-Lane-far.glb'));S.frame_set(1)
S.render.resolution_x=960;S.render.resolution_y=592;S.render.resolution_percentage=100;S.cycles.samples=32;S.render.filepath=str(R/'03-far-check.jpg');bpy.ops.render.render(write_still=True)
