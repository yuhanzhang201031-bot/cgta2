from pathlib import Path
import bpy,sys
R=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(R/'Street-Vehicle-PhotoContext.blend'));S=bpy.context.scene
preview='preview' in sys.argv
S.render.resolution_percentage=50 if preview else 100;S.cycles.samples=8 if preview else 64;S.cycles.use_denoising=False
for i,n in enumerate(['01 • Parked family vehicles and storefront','02 • Bicycle curb-level and paint detail']):
 S.camera=bpy.data.objects[n];S.render.filepath=str(R/'render'/(f'preview-{i+1}.jpg' if preview else f'0{i+1}-{["street","bicycle","rear-quarter"][i]}.jpg'))
 bpy.ops.render.render(write_still=True)
