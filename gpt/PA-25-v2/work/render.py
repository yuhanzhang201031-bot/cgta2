from pathlib import Path
import bpy,math,hashlib,time,json
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
base=root/'PA-25-CoveLoop'/'CoveLoop.blend';expected=json.loads((base.parent/'QA.json').read_text())['candidate_sha256']
assert hashlib.sha256(base.read_bytes()).hexdigest()==expected
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene
ob=next(o for o in s.objects if o.name.startswith('02 | breakers'));mt=ob.data.materials[0]
drivers=[*mt.node_tree.animation_data.drivers,*ob.data.shape_keys.animation_data.drivers]
for f in drivers:
 assert f.driver.is_valid and "%32" in f.driver.expression
 f.driver.expression=f.driver.expression.replace('%32','%48').replace('/32','/48')
s.name='Cove Loop HD · same artistic surf'
s.frame_set(1);s.frame_start=1;s.frame_end=48;s.render.fps=24;s.render.fps_base=1
s.render.resolution_x=1100;s.render.resolution_y=722;s.render.resolution_percentage=100
s.cycles.samples=8;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=4;s.cycles.adaptive_threshold=.135;s.cycles.seed=77;s.cycles.use_animated_seed=False
s.render.image_settings.file_format='PNG';s.render.use_persistent_data=True;s.render.filepath='//CoveLoopHD-frames/'
s['Loop']='48 unique true rendered frames, 24fps: 2 seconds. Endpoint check frame 49 = frame 1. Same shape/phase law resampled.'
s['Changes']='Retimed only 32-phase to 48-phase. Larger raster, fixed seed, per-frame spatial noise cleanup in preview. No external assets. No hydrodynamics.'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(out/'CoveLoop-HD.blend'),compress=True)
for frame in range(1,50):
 t=time.monotonic();s.frame_set(frame);s.render.filepath=str(w/'frames'/f'frame{frame:03d}.png');bpy.ops.render.render(write_still=True)
 print(f'FRAME_DONE {frame} ELAPSED {time.monotonic()-t:.2f}',flush=True)
