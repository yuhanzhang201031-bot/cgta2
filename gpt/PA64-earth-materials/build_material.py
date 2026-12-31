import bpy, math, json, hashlib, struct, sys, os
from pathlib import Path
from mathutils import Vector
import numpy as np
root=Path.cwd();name=os.environ['EARTH_ASSET'];src=root/'src'/name;out=root/'pack'/name;out.mkdir(parents=True,exist_ok=True)
md=json.loads((src/'sources.json').read_text());size=tuple(float(x)/1000 for x in md['source_dimensions_mm'])
label={'mud_cracked_dry_03':'Dry cracked earth','brown_mud_03':'Wet brown mud and stones','mossy_rock':'Moss and lichen on weathered rock'}[name]
# Artist static sample displacement amplitude, not a measured physical measurement.
amp={'mud_cracked_dry_03':.031,'brown_mud_03':.031,'mossy_rock':.09}[name]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
m=bpy.data.materials.new(label+' · Poly Haven CC0 2K');m.use_nodes=True;n=m.node_tree.nodes;link=m.node_tree.links;bs=n.get('Principled BSDF');bs.inputs['Metallic'].default_value=0;bs.inputs['Roughness'].default_value=.8
def tex(file,label,loc,linear=False):
 t=n.new('ShaderNodeTexImage');t.label=label;t.name=label;t.location=loc;t.image=bpy.data.images.load(str(src/file));t.image.colorspace_settings.name='Non-Color' if linear else 'sRGB';return t
c=tex('color.jpg','Original 2K diffuse / sRGB',(-650,260));nor=tex('normal.jpg','Original OpenGL normal / linear',(-650,0),True);arm=tex('arm.jpg','Original AO/roughness/metallic RGB / linear',(-650,-270),True);h=tex('height.png','Original 2K height / geometry sampled from this',(-650,-650),True)
link.new(c.outputs['Color'],bs.inputs['Base Color'])
nm=n.new('ShaderNodeNormalMap');nm.label='Source normal strength 1.0';nm.location=(-360,50);nm.inputs['Strength'].default_value=1;link.new(nor.outputs['Color'],nm.inputs['Color']);link.new(nm.outputs['Normal'],bs.inputs['Normal'])
sep=n.new('ShaderNodeSeparateColor');sep.location=(-350,-210);link.new(arm.outputs['Color'],sep.inputs['Color']);link.new(sep.outputs['Green'],bs.inputs['Roughness'])
# Preserve original directly packed AO/Roughness/Metallic; native glTF recognizes image channels.
# The source B channel is physically dielectric (expected approximately zero); set metal from source.
link.new(sep.outputs['Blue'],bs.inputs['Metallic'])
g=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');g.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
gn=n.new('ShaderNodeGroup');gn.node_tree=g;gn.location=(-20,-300);gn.label='Native glTF AO';link.new(sep.outputs['Red'],gn.inputs['Occlusion'])
# Sample original linear height, preserving one UV tile matching source physical dimensions.
arr=np.empty(len(h.image.pixels),dtype=np.float32);h.image.pixels.foreach_get(arr);w,hgt=h.image.size;arr=arr.reshape((hgt,w,4))[:,:,0]
res=160
x=np.linspace(0,w-1,res+1);y=np.linspace(0,hgt-1,res+1)
xx,yy=np.meshgrid(x,y,indexing='ij');x0=np.floor(xx).astype(int);y0=np.floor(yy).astype(int);x1=np.minimum(x0+1,w-1);y1=np.minimum(y0+1,hgt-1);tx=xx-x0;ty=yy-y0
z=arr[y0,x0]*(1-tx)*(1-ty)+arr[y0,x1]*tx*(1-ty)+arr[y1,x0]*(1-tx)*ty+arr[y1,x1]*tx*ty
lo=float(np.percentile(z,2));hi=float(np.percentile(z,98));center=(hi+lo)/2
# Normalize by actual sampled robust range to a modest documented visual relief.
z=(z-center)/max(.01,hi-lo)*amp
verts=[((i/res-.5)*size[0],(j/res-.5)*size[1],float(z[i,j]))for i in range(res+1)for j in range(res+1)]
faces=[];uv=[]
for i in range(res):
 for j in range(res):
  a=i*(res+1)+j;faces.append((a,a+res+1,a+res+2,a+1));uv.extend(((i/res,j/res),((i+1)/res,j/res),((i+1)/res,(j+1)/res),(i/res,(j+1)/res)))
mesh=bpy.data.meshes.new('Displaced sample · 1 source texture repeat');mesh.from_pydata(verts,[],faces);mesh.materials.append(m);mesh.update()
u=mesh.uv_layers.new(name='UVMap');u.data.foreach_set('uv',[x for xy in uv for x in xy])
for p in mesh.polygons:p.use_smooth=True
o=bpy.data.objects.new('Earth sample · '+name,mesh);s.collection.objects.link(o);o.select_set(True);bpy.context.view_layer.objects.active=o
# Save compact plain GLB with original PBR textures. Height represented by actual mesh, not hidden image.
bpy.ops.export_scene.gltf(filepath=str(out/f'{name}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
# Create a second hidden flat reference panel for reusing the material without displacement; never in GLB/render.
base=bpy.data.meshes.new('Flat material inspection UV square');base.from_pydata([(-size[0]/2,-size[1]/2,0),(size[0]/2,-size[1]/2,0),(size[0]/2,size[1]/2,0),(-size[0]/2,size[1]/2,0)],[],[(0,1,2,3)]);base.materials.append(m);uv0=base.uv_layers.new(name='UVMap');uv0.data.foreach_set('uv',[0,0,1,0,1,1,0,1])
b=bpy.data.objects.new('Flat UV material reuse reference · hide by default',base);s.collection.objects.link(b);b.hide_render=True;b.hide_viewport=True
# Matched camera, never change during 3 lighting inspections.
camera=bpy.data.cameras.new('Close-up matched camera');cam=bpy.data.objects.new('Close-up matched camera',camera);s.collection.objects.link(cam);s.camera=cam
# Camera frames roughly 0.65 x source width. No repeated UV tiling or studio plane edge in shot.
a=min(size);cam.location=(.09*a,-.52*a,.58*a);cam.rotation_euler=(Vector((0,.08*a,0))-cam.location).to_track_quat('-Z','Y').to_euler();camera.lens=64
world=bpy.data.worlds.new('Lighting for material inspections');world.use_nodes=True;s.world=world
def light(n,typ):
 d=bpy.data.lights.new(n,typ);o=bpy.data.objects.new(n,d);s.collection.objects.link(o);return o
sun=light('Sun / grazing', 'SUN');soft=light('Soft sky source', 'AREA');spec=light('Area reflection source', 'AREA')
for v in [soft,spec]:v.data.shape='DISK'
def pos(o,loc,target=(0,0,0)):o.location=Vector(loc)*a;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lighting(preset):
 w=s.world.node_tree.nodes.get('Background')
 if preset=='day':
  w.inputs[0].default_value=(.72,.82,.94,1);w.inputs[1].default_value=.55
  pos(sun,(-.7,.65,1.15));sun.data.energy=2.35;sun.data.angle=.075;sun.data.color=(1,.92,.78)
  pos(soft,(.50,-.55,1.4));soft.data.energy=120*a*a;soft.data.color=(.86,.93,1);soft.data.size=1.4*a
  pos(spec,(0,.72,.92));spec.data.energy=45*a*a;spec.data.color=(.93,.97,1);spec.data.size=.65*a
 elif preset=='overcast':
  w.inputs[0].default_value=(.72,.79,.90,1);w.inputs[1].default_value=.95;sun.data.energy=0
  pos(soft,(.36,-.35,1.55));soft.data.energy=180*a*a;soft.data.color=(.86,.94,1);soft.data.size=2.5*a
  pos(spec,(0,.78,.93));spec.data.energy=65*a*a;spec.data.color=(.9,.96,1);spec.data.size=1.5*a
 else:
  w.inputs[0].default_value=(.67,.77,.94,1);w.inputs[1].default_value=.34
  pos(sun,(-1.05,.8,.27));sun.data.energy=1.8;sun.data.angle=.055;sun.data.color=(1,.81,.57)
  pos(soft,(.36,-.45,1.15));soft.data.energy=55*a*a;soft.data.color=(.8,.9,1);soft.data.size=1.8*a
  pos(spec,(0,.75,.8));spec.data.energy=110*a*a;spec.data.color=(1,.93,.78);spec.data.size=.48*a
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2
s.render.resolution_x=1100;s.render.resolution_y=740;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
lighting('day');bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{name}.blend'),compress=True)
mesh.calc_loop_triangles()
record={'asset':name,'source_texture_one_tile_size_m':size,'grid_resolution':res,'triangles':len(mesh.loop_triangles),'height_original_resolution_px':[w,hgt],'source_sample_p2_p98':[lo,hi],'artistic_robust_height_range_m':amp,'baked_mesh_actual_min_max_z_m':[float(z.min()),float(z.max())],'normal_strength':1.0,'roughness':'original ARM green, no arbitrary adjustment','metallic':'original ARM blue','AO':'original ARM red in glTF','camera':{'location':list(cam.location),'rotation_euler':list(cam.rotation_euler),'focal_mm':camera.lens},'lighting_modes':['day','overcast','raking'],'renderer':'Cycles CPU 48 samples 1100x740 no denoiser; same camera'}
(out/'geometry-and-render.json').write_text(json.dumps(record,indent=2))
for k,v in enumerate(['day','overcast','raking']):
 lighting(v);s.render.filepath=str(out/f'{k+1:02}-{v}.jpg');bpy.ops.render.render(write_still=True)
