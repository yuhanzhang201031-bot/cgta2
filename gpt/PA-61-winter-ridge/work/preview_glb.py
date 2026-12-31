import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Slate-Needle-final.blend'));s=bpy.context.scene
for o in list(s.objects):
 if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(out/'Slate-Needle-art-proxy.glb'))
s.render.resolution_percentage=70;s.cycles.samples=28;s.cycles.adaptive_threshold=.10
s.render.filepath=str(out/'glb-art-proxy-preview.jpg');bpy.ops.render.render(write_still=True)
print('GLB_ACTUAL_RENDER',flush=True)
