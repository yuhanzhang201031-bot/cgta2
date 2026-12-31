from pathlib import Path
import bpy
R=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-Arch-editable.blend'));S=bpy.context.scene
for o in list(S.objects):
 if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(R/'Creek-Arch-LOD1.glb'));S.camera=bpy.data.objects['01 Creek village wide']
S.render.resolution_x=896;S.render.resolution_y=560;S.render.resolution_percentage=100;S.cycles.samples=28;S.render.filepath=str(R/'04-far-check.jpg');bpy.ops.render.render(write_still=True)
