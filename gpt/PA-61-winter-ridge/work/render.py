import bpy,math
from pathlib import Path
from mathutils import Vector
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Slate-Needle.blend'));s=bpy.context.scene;maincam=s.camera
sun=bpy.data.objects['Low winter light artistic'];sun.data.energy=1.65
s.cycles.samples=46;s.cycles.adaptive_threshold=.085;s.render.resolution_percentage=100;s.cycles.seed=61;s.cycles.use_animated_seed=False
s.render.filepath='//Slate-Needle-renders/'
# Add a deliberately different camera to inspect actual stone relief and snow edge at closer range.
detail_data=bpy.data.cameras.new('Scree detail portrait lens');detail=bpy.data.objects.new('Camera | low scree and snowy rock detail',detail_data);s.collection.objects.link(detail)
detail.location=(-11.2,-40.8,6.0);detail.rotation_euler=(Vector((-13,-27,5.3))-detail.location).to_track_quat('-Z','Y').to_euler();detail_data.lens=34;detail_data.clip_end=3000
# Compute artistic camera elevation only to keep the rendering viewpoint above the foreground.
near=bpy.data.objects['Granular foreground snow bank'];from mathutils.bvhtree import BVHTree
bv=BVHTree.FromObject(near,bpy.context.evaluated_depsgraph_get());hit,n,idx,d=bv.ray_cast(Vector((detail.location.x,detail.location.y,100)),Vector((0,0,-1)),500)
if hit is not None:detail.location.z=hit.z+1.8
detail.rotation_euler=(Vector((-14,-25,6.8))-detail.location).to_track_quat('-Z','Y').to_euler()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Slate-Needle-final.blend'),compress=True)
for tag,world,energy in [('cold-sun','01-Daybreaks',1.65),('overcast','02-Overcast',.05)]:
 s.camera=maincam;s.world=bpy.data.worlds[world];sun.data.energy=energy;s.render.resolution_x=1280;s.render.resolution_y=760;s.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',tag,flush=True)
s.camera=detail;s.world=bpy.data.worlds['01-Daybreaks'];sun.data.energy=1.65;s.cycles.samples=38;s.render.resolution_x=1120;s.render.resolution_y=700;s.render.filepath=str(out/'scree-detail.jpg');bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER detail',flush=True)
