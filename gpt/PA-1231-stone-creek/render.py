from pathlib import Path
import bpy,sys
R=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-Arch-editable.blend'));S=bpy.context.scene
preview='preview' in sys.argv
S.render.resolution_x=1120;S.render.resolution_y=700;S.render.resolution_percentage=55 if preview else 100;S.cycles.samples=8 if preview else 48;S.cycles.use_denoising=False
for i,c in enumerate(['01 Creek village wide','02 Open arch from bank','03 Stone road shoulder']):
 S.camera=bpy.data.objects[c]
 S.render.filepath=str(R/((f'preview-{i+1}.jpg') if preview else f'0{i+1}-{["village-wide","arch-close","road-shoulder"][i]}.jpg'))
 bpy.ops.render.render(write_still=True)
