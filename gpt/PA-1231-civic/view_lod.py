import bpy,os
from mathutils import Vector
ROOT=os.path.dirname(os.path.realpath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT,'Folio-Kiln.blend'))
S=bpy.context.scene
for o in list(S.objects):
 if o.type in ['MESH','FONT','EMPTY']:bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,'Folio-Kiln-LOD1.glb'));S.camera.location=(3.7,-22.4,4.5);S.camera.rotation_euler=(Vector((0,.15,2.35))-S.camera.location).to_track_quat('-Z','Y').to_euler();S.camera.data.ortho_scale=17
S.cycles.samples=38;S.render.resolution_x=840;S.render.resolution_y=510;S.render.filepath=os.path.join(ROOT,'03-distance.jpg');bpy.ops.render.render(write_still=True)
