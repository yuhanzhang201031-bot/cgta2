import bpy,pathlib
P=pathlib.Path(__file__).resolve().parent;sc=bpy.context.scene
sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8';sc.render.resolution_percentage=50;sc.render.threads_mode='FIXED';sc.render.threads=2;sc.cycles.samples=4;sc.cycles.use_adaptive_sampling=False
sc.cycles.max_bounces=2;sc.cycles.transparent_max_bounces=5
label='after' if 'review2' in bpy.data.filepath else 'before'
sc.render.filepath=str(P/f'coverage-{label}.png');bpy.ops.render.render(write_still=True)
