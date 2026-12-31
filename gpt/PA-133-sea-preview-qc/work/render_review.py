import bpy,hashlib,time,json
from pathlib import Path
w=Path(__file__).resolve().parent; o=w.parent; root=o.parent
src=root/'PA-86-summer-sky/Northglass-Cape-summer-sky.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)=='c251cda2e75c3bae5a0625ee8a8b323a23437eaa8c18a900651b0559fa10a5b7'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1120,720,100)
assert s.cycles.samples==34 and s.cycles.seed==37
original_settings={
'world':s.world.name, 'res':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],
'samples':s.cycles.samples,'seed':s.cycles.seed,'adaptive_threshold':s.cycles.adaptive_threshold,
'adaptive_sampling':s.cycles.use_adaptive_sampling,'denoise':s.cycles.use_denoising,
'camera':[[float(x) for x in r] for r in s.camera.matrix_world],
'camera_lens':s.camera.data.lens, 'format':s.render.image_settings.file_format,'quality':s.render.image_settings.quality,
'view':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure}
print('ORIGINAL',json.dumps(original_settings),flush=True)
# Review only: no source save, no geometry, lights, world, texture, or shader changes.
# Both sample levels have two actual independent random seeds.
records={}
for samples,seed,tag in [(34,71,'34s-seed71'),(128,37,'128s-seed37'),(128,71,'128s-seed71')]:
    s.cycles.samples=samples
    s.cycles.seed=seed
    s.render.filepath=str(o/(tag+'.jpg'))
    t=time.monotonic();bpy.ops.render.render(write_still=True)
    output=o/(tag+'.jpg');assert output.exists()
    record={'samples':samples,'seed':seed,'sha256':sha(output),'bytes':output.stat().st_size,'render_elapsed_seconds':round(time.monotonic()-t,3)}
    records[output.name]=record
    print('ACTUAL',tag,record,flush=True)
    (o/'render-proof.json').write_text(json.dumps({'source_sha256':sha(src),'source_unchanged':True,'original_settings':original_settings,'actual_new_frames':records,'engine_version':bpy.app.version_string},ensure_ascii=False,indent=2))
assert sha(src)=='c251cda2e75c3bae5a0625ee8a8b323a23437eaa8c18a900651b0559fa10a5b7'
