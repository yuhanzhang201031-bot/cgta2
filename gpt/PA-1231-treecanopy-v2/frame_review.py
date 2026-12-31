import bpy,pathlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';sc=bpy.context.scene;c=sc.camera;lods=[bpy.data.collections[f'LOD{i} mature tree pair'] for i in range(3)];st=bpy.data.collections['Root beds / presentation']
def pose(loc,aim,scale):
 c.location=loc;c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=scale
def show(L,k=None,ground=True):
 for i,t in enumerate(lods):t.hide_render=i!=L;t.hide_viewport=i!=L
 st.hide_render=not ground;st.hide_viewport=not ground
 for t in lods:
  for o in t.objects:o.hide_render=bool(k and not o.name.startswith(k+'_'))
 bpy.context.view_layer.update()
sc.render.engine='CYCLES';sc.render.film_transparent=False;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.cycles.samples=40;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_min_samples=14;sc.cycles.adaptive_threshold=.047;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4
sc.render.resolution_x=720;sc.render.resolution_y=840;pose((5.3,-34,7.8),(5.3,.35,7.8),18.20)
for name,L in [('Pine-near',0),('Pine-far-v2',2)]:
 show(L,'Pine',False);sc.render.filepath=str(O/(name+'.jpg'));bpy.ops.render.render(write_still=True)
# Higher angle to avoid a razor-thin ground slice; actual forest root bedding and cast shadows visible.
show(2,None,True);pose((10,-23,12.4),(0,0,5.45),29.2);sc.render.resolution_x=980;sc.render.resolution_y=650;sc.cycles.samples=52;sc.render.filepath=str(O/'Ground-oblique-far-v2.jpg');bpy.ops.render.render(write_still=True)
