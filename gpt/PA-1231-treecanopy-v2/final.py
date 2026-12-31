import bpy,pathlib,json,hashlib,struct
from mathutils import Vector,Matrix
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';sc=bpy.context.scene
lods=[bpy.data.collections[f'LOD{i} mature tree pair'] for i in range(3)];stage=bpy.data.collections['Root beds / presentation']
for c in lods:c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
# Density alone reconciled pine's color; only the still slightly bright maple far foliage gets a subtle linear-light tint.
tint=(.84,.85,.80,1.0)
f=bpy.data.objects['Maple_LOD2_Foliage'];orig=f.data.materials[0];m=orig.copy();m.name='Maple far – source foliage / restrained linear tint';f.data.materials[0]=m
nd=m.node_tree.nodes;lk=m.node_tree.links;pr=next(n for n in nd if n.type=='BSDF_PRINCIPLED');inp=pr.inputs['Base Color'];old=inp.links[0].from_socket;mult=nd.new('ShaderNodeMixRGB');mult.name='Far Canopy Luminance Compensation';mult.label='Uniform subtle far tint, same original atlas';mult.blend_type='MULTIPLY';mult.inputs[0].default_value=1;mult.inputs[2].default_value=tint;lk.new(old,mult.inputs[1]);lk.new(mult.outputs[0],inp)
# Verify near/middle exact geometry, transforms, UVs and source packed texture fingerprints.
def fp(o):
 m=o.data;b=bytearray()
 for v in m.vertices:b.extend(struct.pack('<3f',*v.co))
 for v in m.loops:b.extend(struct.pack('<I',v.vertex_index))
 for uv in m.uv_layers:
  for x in uv.data:b.extend(struct.pack('<2f',*x.uv))
 for row in o.matrix_world:b.extend(struct.pack('<4f',*row))
 for mat in m.materials:
  b.extend(mat.name.encode())
  for node in mat.node_tree.nodes:
   if node.type=='TEX_IMAGE' and node.image and node.image.packed_file:b.extend(hashlib.sha256(node.image.packed_file.data).digest())
 return hashlib.sha256(b).hexdigest()
d=json.loads((O/'geometry-adjustment.json').read_text());assert all(fp(bpy.data.objects[n])==v for n,v in d['near_middle_fingerprints'].items());d['maple_far_linear_material_multiplier']=list(tint);d['pine_far_linear_material_multiplier']=[1,1,1,1];d['pine_note']='No arbitrary tint: extra leaf overlap restored comparable self-shadow.';(O/'geometry-adjustment.json').write_text(json.dumps(d,indent=2))
stats={}
for kind,center in [('Maple',(-5.4,0,-.028)),('Pine',(5.3,.35,-.025))]:
 objs=[o for o in lods[2].objects if o.name.startswith(kind+'_')];before=[o.matrix_world.copy() for o in objs];T=Matrix.Translation(-Vector(center))
 for o in bpy.context.selected_objects:o.select_set(False)
 for o,M in zip(objs,before):o.matrix_world=T@M;o.select_set(True)
 bpy.context.view_layer.update()
 bpy.ops.export_scene.gltf(filepath=str(O/f'{kind}-LOD2-v2.glb'),use_selection=True,export_yup=True,export_normals=True,export_texcoords=True)
 for o,M in zip(objs,before):o.matrix_world=M
 bpy.context.view_layer.update()
 for o in objs:o.data.calc_loop_triangles()
 stats[kind]={'far_triangles':sum(len(o.data.loop_triangles) for o in objs),'objects':len(objs),'root_world_translation':[(o.name,list(o.matrix_world.translation)) for o in objs if ('Wood' in o.name or 'RootButtress' in o.name)]}
(O/'far-counts.json').write_text(json.dumps(stats,indent=2))
def show(L,kind=None,ground=True):
 stage.hide_render=not ground;stage.hide_viewport=not ground
 for i,c in enumerate(lods):c.hide_render=(i!=L);c.hide_viewport=(i!=L)
 for i,c in enumerate(lods):
  for o in c.objects:o.hide_render=bool(kind and not o.name.startswith(kind+'_'))
 bpy.context.view_layer.update()
def pose(loc,aim,mm=40,ortho=None):
 c=sc.camera;d=c.data;c.location=loc;c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO' if ortho else 'PERSP';d.ortho_scale=ortho or d.ortho_scale;d.lens=mm
show(0,ground=True);pose((0,-31.5,9.2),(0,0,7.7),37,26.0)
sc.render.film_transparent=False;sc.render.resolution_x=980;sc.render.resolution_y=650;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.cycles.samples=44;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_min_samples=14;sc.cycles.adaptive_threshold=.045;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'TreeCanopy-v2.blend'),compress=True)
# Fast exact mask first, same PA-41 measurement geometry and camera, after tint.
show(2,ground=False);pose((0,-34,8),(0,0,8),40,25);sc.render.film_transparent=True;sc.render.resolution_x=700;sc.render.resolution_y=500;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.cycles.samples=6;sc.cycles.use_adaptive_sampling=False;sc.render.filepath=str(O/'mask-far-v2.png');bpy.ops.render.render(write_still=True)
# Independent tree review per kind, near vs far locked to the same camera and original light.
sc.render.film_transparent=False;sc.render.resolution_x=720;sc.render.resolution_y=840;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.cycles.samples=40;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.047;sc.cycles.adaptive_min_samples=14
for kind,center,height,width in [('Maple',(-5.4,0),11.8,13.6),('Pine',(5.3,.35),15.82,15.8)]:
 pose((center[0],-34,height*.5),(center[0],center[1],height*.5),40,width)
 for i,L in [('near',0),('far-v2',2)]:
  show(L,kind,False);sc.render.filepath=str(O/(kind+'-'+i+'.jpg'));bpy.ops.render.render(write_still=True)
# Alternate oblique scene with actual ground and tree shadows, no geometric or lighting change to existing root bedding.
show(2,None,True);pose((12,-23,7.6),(0,0,7.4),39,27.4);sc.render.resolution_x=980;sc.render.resolution_y=650;sc.cycles.samples=48;sc.render.filepath=str(O/'Ground-oblique-far-v2.jpg');bpy.ops.render.render(write_still=True)
