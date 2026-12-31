import bpy,math,json
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Transit-PhotoContext.blend'));s=bpy.context.scene
s.cycles.samples=40;s.render.resolution_percentage=100;s.render.resolution_x=1120;s.render.resolution_y=700
c=bpy.data.objects['02 • Opposite side'];c.location=(-4.4,-6.6,3.6);c.rotation_euler=(Vector((-16.4,4.5,1.6))-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=27
# Two actual full-size pictures, same static context; additional matched LOD comparison.
for cam,out in [('01 • Street from front','01-front-near.jpg'),('02 • Opposite side','02-rear-near.jpg')]:
 s.camera=bpy.data.objects[cam];s.render.filepath=str(R/'render'/out);bpy.ops.render.render(write_still=True)
params=json.loads((R/'stage-placement.json').read_text())
for n,v in params['placements'].items():
 for o in list(s.objects):
  if o.name.startswith('PA60_NEAR / '+n):bpy.data.objects.remove(o,do_unlink=True)
 before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(R/'models'/f'{n}-LOD1.glb'));new=set(s.objects)-before
 T=Matrix.Translation(Vector(v['center']))@Matrix.Rotation(math.radians(v['rotation']),4,'Z')
 for o in new:
  if o.type=='MESH':
   w=o.matrix_world.copy();o.parent=None;o.matrix_world=T@w
 for o in new:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
s.camera=bpy.data.objects['01 • Street from front'];s.cycles.samples=32;s.render.filepath=str(R/'render'/'03-front-far-matched.jpg');bpy.ops.render.render(write_still=True)
