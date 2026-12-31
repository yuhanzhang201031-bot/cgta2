from pathlib import Path
import bpy,sys
R=Path(__file__).resolve().parent
# Keep old PA15-v2 dusk image separate from the updated unbatched/batched pair.
# The latter isolates the batch operation.
pairs=[('unbatched-reference-local.blend','01-updated-unbatched-dusk.jpg'),('Morrow-Folio-Arcstep-batched.blend','02-updated-batched-dusk.jpg')]
requested=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
for fn,out in (pairs if not requested else [pairs[int(requested[0])]]):
 bpy.ops.wm.open_mainfile(filepath=str(R/fn));S=bpy.context.scene;S.frame_set(2);S.camera=bpy.data.objects['02 • Blue hour at cross-street']
 S.cycles.samples=56;S.cycles.use_denoising=False;S.cycles.max_bounces=5
 S.render.resolution_x=1120;S.render.resolution_y=710;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
 S.render.filepath=str(R/out);bpy.ops.render.render(write_still=True)
