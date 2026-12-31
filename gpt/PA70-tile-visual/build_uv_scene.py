import bpy,math,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
root=Path.cwd();tex=root/'textures';out=root/'pack'
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
def coll(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
cols=[coll(n)for n in ['Dry continuity · accepted','Dry one rotated tile · rejected test','Moss periodic · baseline','Moss phase blend · medium LOD candidate']]
g=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');g.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
def mat(name,prefix,res):
 m=bpy.data.materials.new(name);m.use_nodes=True;nodes=m.node_tree.nodes;l=m.node_tree.links;bs=nodes.get('Principled BSDF')
 t={}
 for k,linear in [('color',False),('normal',True),('arm',True)]:
  n=nodes.new('ShaderNodeTexImage');n.label=prefix+' '+k;n.image=bpy.data.images.load(str(tex/f'{prefix}-{k}-{res}.jpg'),check_existing=True);n.image.colorspace_settings.name='Non-Color' if linear else 'sRGB';n.extension='REPEAT';t[k]=n
 l.new(t['color'].outputs['Color'],bs.inputs['Base Color']);nm=nodes.new('ShaderNodeNormalMap');l.new(t['normal'].outputs['Color'],nm.inputs['Color']);l.new(nm.outputs['Normal'],bs.inputs['Normal'])
 ch=nodes.new('ShaderNodeSeparateColor');l.new(t['arm'].outputs['Color'],ch.inputs['Color']);l.new(ch.outputs['Green'],bs.inputs['Roughness']);l.new(ch.outputs['Blue'],bs.inputs['Metallic'])
 oc=nodes.new('ShaderNodeGroup');oc.node_tree=g;l.new(ch.outputs['Red'],oc.inputs['Occlusion']);return m
dry=mat('Dry CC0 source · 1K LOD proxy','dry',1024);moss=mat('Mossy rock CC0 · 1K LOD proxy','moss',1024);mossblend=mat('Mossy rock 2x2 medium LOD phase atlas','moss-blend',2048)
def panel(name,c,size,mat,mode):
 # Four co-planar faces welded in a single topology; UVs can diverge by loop when rejected.
 vv=[((i-1)*size,(j-1)*size,0)for i in range(3)for j in range(3)];faces=[];uv=[]
 for i in range(2):
  for j in range(2):
   a=i*3+j;faces.append((a,a+3,a+4,a+1))
   for u,v in [(0,0),(1,0),(1,1),(0,1)]:
    if mode=='atlas':uv.append(((i+u)/2,(j+v)/2))
    elif mode=='rotate' and i==j==1:uv.append((v,1-u))
    elif mode=='rotate':uv.append((u,v))
    else:uv.append((i+u,j+v))
 m=bpy.data.meshes.new(name);m.from_pydata(vv,[],faces);m.materials.append(mat);m.update();layer=m.uv_layers.new(name='UVMap');layer.data.foreach_set('uv',[x for a in uv for x in a])
 o=bpy.data.objects.new(name,m);c.objects.link(o)
 return o
objs=[panel('Dry continuous 2×2 tile surface',cols[0],1.5,dry,'continuous'),panel('Dry rotated north-east tile rejection',cols[1],1.5,dry,'rotate'),panel('Moss regular four-period preview',cols[2],3.,moss,'continuous'),panel('Moss continuous phase fade 6m atlas',cols[3],3.,mossblend,'atlas')]
# Export only accepted candidate panels, no stage or duplicate rejected GLB.
for k in [0,3]:
 for i,c in enumerate(cols):c.hide_viewport=i!=k;c.hide_render=i!=k
 bpy.ops.object.select_all(action='DESELECT');objs[k].select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/('DryContinuousProxy.glb' if k==0 else 'MossPhaseBlendProxy.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT')
world=bpy.data.worlds.new('Diffuse viewing light');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.73,.83,.94,1);world.node_tree.nodes['Background'].inputs[1].default_value=.45;s.world=world
sunD=bpy.data.lights.new('Low warm-neutral inspection sun','SUN');sunD.energy=1.55;sunD.angle=.09;sunD.color=(1,.94,.84);sun=bpy.data.objects.new('Low warm-neutral inspection sun',sunD);s.collection.objects.link(sun);sun.rotation_euler=(Vector((0,0,0))-Vector((-1.4,.9,1.6))).to_track_quat('-Z','Y').to_euler()
camD=bpy.data.cameras.new('Matched orthographic inspection camera');camD.type='ORTHO';cam=bpy.data.objects.new('Matched orthographic inspection camera',camD);s.collection.objects.link(cam);s.camera=cam
def camera(sz):
 cam.location=(0,-1.6*sz,3.6*sz);cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();camD.ortho_scale=1.95*sz
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=1000;s.render.resolution_y=700;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
s.view_settings.view_transform='AgX';s.view_settings.exposure=-.3
for k,c in enumerate(cols):c.hide_viewport=k!=3;c.hide_render=k!=3
camera(3.)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'TileUV-visual-study.blend'),compress=True)
for k,c in enumerate(cols):
 for j,b in enumerate(cols):b.hide_render=k!=j;b.hide_viewport=k!=j
 camera(1.5 if k<2 else 3.)
 s.render.filepath=str(out/['01-dry-continuous.jpg','02-dry-rotated-rejected.jpg','03-moss-periodic.jpg','04-moss-phase-blend.jpg'][k]);bpy.ops.render.render(write_still=True)
