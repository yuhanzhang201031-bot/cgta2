from pathlib import Path
import bpy,sys
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-v2-editable.blend'));S=bpy.context.scene
far='far' in sys.argv;preview='preview' in sys.argv
if far:
 for o in list(S.objects):
  if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
 bpy.ops.import_scene.gltf(filepath=str(R/'Creek-v2-LOD1.glb'))
S.render.resolution_x=1120 if not far else 896;S.render.resolution_y=700 if not far else 560;S.render.resolution_percentage=55 if preview else 100;S.cycles.samples=9 if preview else 28 if far else 48;S.cycles.use_denoising=False
for i,c in enumerate(['01 Creek village wide'] if far else ['01 Creek village wide','02 Open arch from bank']):
 S.camera=bpy.data.objects[c];S.render.filepath=str(R/((f'preview-{i+1}.jpg') if preview else ('04-far-check.jpg' if far else f'0{i+1}-after-{["wide","arch","shoulder"][i]}.jpg')))
 bpy.ops.render.render(write_still=True)
