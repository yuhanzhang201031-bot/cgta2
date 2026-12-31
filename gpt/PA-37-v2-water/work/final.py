import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Northglass-Cape-water-v2.blend'));s=bpy.context.scene
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1120,720,100)
bpy.ops.export_scene.gltf(filepath=str(out/'Northglass-Cape-water-v2.glb'),export_format='GLB',export_texcoords=True,export_normals=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
for world,tag in [('01-Daybreaks','day-after'),('02-Overcast','overcast-after')]:
 s.world=bpy.data.worlds[world];s.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('RENDER_DONE',tag,flush=True)
