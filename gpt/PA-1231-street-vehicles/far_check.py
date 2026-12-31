from pathlib import Path
import bpy,json,math
from mathutils import Matrix,Vector
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Street-Vehicle-PhotoContext.blend'));S=bpy.context.scene
pose=json.loads((R/'stage-placement.json').read_text())['placements']
for key,q in pose.items():
 if key=='Cycle stand':continue
 for o in list(S.objects):
  if o.name.startswith('PHOTO / '+key+' / '):bpy.data.objects.remove(o,do_unlink=True)
 before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(R/'models'/f'{key}-LOD1.glb'));new=[o for o in S.objects if o not in before];T=Matrix.Translation(Vector(q['center']))@Matrix.Rotation(math.radians(q['rotation']),4,'Z')
 for o in new:
  if o.type=='MESH':W=o.matrix_world.copy();o.parent=None;o.matrix_world=T@W
  else:bpy.data.objects.remove(o,do_unlink=True)
S.camera=bpy.data.objects['01 • Parked family vehicles and storefront'];S.render.resolution_x=744;S.render.resolution_y=465;S.render.resolution_percentage=100;S.cycles.samples=16;S.cycles.use_denoising=False;S.render.filepath=str(R/'render/04-far-art-check.jpg');bpy.ops.render.render(write_still=True)
