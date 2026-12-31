import bpy
from pathlib import Path
p=Path(__file__).resolve().parent.parent/'CoveLoop.blend'
bpy.ops.wm.open_mainfile(filepath=str(p))
s=bpy.context.scene;s.render.filepath='//CoveFrames/frame_';s.frame_set(1);bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
print('portable output path',s.render.filepath)
