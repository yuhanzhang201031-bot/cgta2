import bpy,pathlib,json
from mathutils import Matrix,Vector
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';sc=bpy.context.scene
lods=[bpy.data.collections['LOD'+str(i)+' mature tree pair'] for i in range(3)];staging=bpy.data.collections['Root beds / presentation']
center=Vector((-5.4,0,-.028))
for c in lods:c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
for L in range(3):
 o=bpy.data.objects[f'Maple_LOD{L}_RootButtress'];o.matrix_world=Matrix.Translation(center);o.location=center
bpy.context.view_layer.update()
for L in range(3):
 o=bpy.data.objects[f'Maple_LOD{L}_RootButtress'];assert (o.matrix_world.translation-center).length<1e-5
 for z in bpy.context.selected_objects:z.select_set(False)
 obs=[o for o in lods[L].objects if o.name.startswith('Maple_')];M=[o.matrix_world.copy() for o in obs];T=Matrix.Translation(-center)
 for o,m in zip(obs,M):o.matrix_world=T@m;o.select_set(True)
 bpy.context.view_layer.update()
 root=next(o for o in obs if 'RootButtress' in o.name);assert root.matrix_world.translation.length<1e-5
 bpy.ops.export_scene.gltf(filepath=str(O/f'Maple-LOD{L}.glb'),use_selection=True,export_yup=True,export_normals=True,export_texcoords=True)
 for o,m in zip(obs,M):o.matrix_world=m
 bpy.context.view_layer.update()
 assert (root.matrix_world.translation-center).length<1e-5
def show(L):
 for i,c in enumerate(lods):c.hide_render=(i!=L);c.hide_viewport=(i!=L)
 bpy.context.view_layer.update()
def pose(loc,aim,mm,ortho=None):
 c=sc.camera;d=c.data;c.location=loc;c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO' if ortho else 'PERSP';d.ortho_scale=ortho or d.ortho_scale;d.lens=mm
show(0);pose((0,-31.5,9.2),(0,0,7.7),37,26.0)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'TreeCanopy.blend'),compress=True)
sc.render.resolution_x=850;sc.render.resolution_y=560;sc.cycles.samples=48;pose((-7.2,-3.9,.80),(-5.2,-.2,.50),39);sc.render.filepath=str(O/'04-maple-root.jpg');bpy.ops.render.render(write_still=True)
pose((0,-31.5,9.2),(0,0,7.7),37,26.0);sc.cycles.samples=44;sc.render.resolution_x=980;sc.render.resolution_y=650
for L in range(3):
 show(L);sc.render.filepath=str(O/f'0{L+1}-LOD{L}-pair.jpg');bpy.ops.render.render(write_still=True)
staging.hide_render=True;sc.render.film_transparent=True;sc.render.resolution_x=700;sc.render.resolution_y=500;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.cycles.samples=6;sc.cycles.use_adaptive_sampling=False;pose((0,-34,8),(0,0,8),40,25)
for L in range(3):
 show(L);sc.render.filepath=str(O/f'mask-LOD{L}.png');bpy.ops.render.render(write_still=True)
