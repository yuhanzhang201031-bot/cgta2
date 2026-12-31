import bpy,json,hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;S=P/'sources';D=P/'derived';G=json.loads((P/'heightmesh.json').read_text());N=G['N'];L=G['tile_size']
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def material(n,al,rough):
 m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.40,.31,.20,1);p.inputs['Roughness'].default_value=.60;p.inputs['Metallic'].default_value=0
 def tex(path,nonlinear=False):
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(path),check_existing=True);t.image.pack();t.extension='REPEAT'
  if nonlinear:t.image.colorspace_settings.name='Non-Color'
  return t
 A=tex(al);R=tex(rough,True);N=tex(S/'normal-gl.jpg',True);n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.82
 nt.links.new(A.outputs['Color'],p.inputs['Base Color']);nt.links.new(R.outputs['Color'],p.inputs['Roughness']);nt.links.new(N.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],p.inputs['Normal'])
 return m
dry=material('Original CC0 Amal Kumar cobblestone dry appearance',S/'diffuse.jpg',S/'roughness.jpg')
wet=material('PA117 restrained damp artistic cobblestone',D/'damp-diffuse.jpg',D/'damp-roughness.png')
# Source is a photographic-scan tile; geometry samples the original 16-bit height in a periodic and artistic-scaled way.
vs=[(L*i/N,L*j/N,G['z'][j][i]) for j in range(N+1) for i in range(N+1)];fs=[]
for j in range(N):
 for i in range(N):
  k=j*(N+1)+i;fs.append((k,k+1,k+N+2,k+N+1))
m=bpy.data.meshes.new('PA117 periodic original-source sculpted tile');m.from_pydata(vs,[],fs);m.update()
UV=m.uv_layers.new(name='Original repeat coordinates')
for p in m.polygons:
 p.use_smooth=True
 for li in p.loop_indices:
  v=vs[m.loops[li].vertex_index];UV.data[li].uv=(v[0]/L,v[1]/L)
m.normals_split_custom_set_from_vertices([tuple(n) for row in G['normals'] for n in row]);m.materials.append(wet)
co=bpy.data.collections.new('Reusable single 1.8m decorative tile');sc.collection.children.link(co)
o=bpy.data.objects.new('WetCobble-SingleRepeat',m);co.objects.link(o);o['credit']='Amal Kumar / Poly Haven / CC0 1.0, original texture and height; PA117 damp art derivative'
o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.export_scene.gltf(filepath=str(P/'PA117-WetCobble-SingleTile.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_normals=True,export_animations=False)
bpy.ops.object.select_all(action='DESELECT')
# Four by four repeated tile sample, all sharing the same small mesh.
co2=bpy.data.collections.new('Studio tiling proof - linked identical geometry');sc.collection.children.link(co2)
for j in range(-1,3):
 for i in range(-1,3):
  if i==0 and j==0:continue
  q=bpy.data.objects.new('Actual repeat '+str(i)+' '+str(j),m);co2.objects.link(q);q.location=(i*L,j*L,0)
# Thin neutral backdrop underneath the sample prevents meaningless open horizon; no real floor structural assembly.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.014));back=bpy.context.object;back.name='Studio only backdrop below decorative tile field'
bm=bpy.data.materials.new('Neutral sample studio base');bm.use_nodes=True;bm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.17,.16,.15,1);bm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.90;back.data.materials.append(bm)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Soft neutral damp-stone studio light');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.72,.79,.88,1);bg.inputs[1].default_value=.44
key=light('Large real area light grazing material','AREA',(1.7,5.2,3.1),(1.6,1.4,0),(.89,.94,1),700,3.3)
fill=light('Quiet warm reflected side light','AREA',(-3.9,-2.8,3.6),(1.4,1.4,0),(1,.86,.72),300,4.0)
sun=light('Broad overcast side sun','SUN',(-5,4,5),(1,1,0),(1,.91,.78),1.0,.24)
cam=bpy.data.cameras.new('Material review camera');camob=bpy.data.objects.new('Material review camera',cam);sc.collection.objects.link(camob);sc.camera=camob;cam.type='PERSP'
sc.render.engine='CYCLES';sc.cycles.samples=31;sc.cycles.seed=117;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX';sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.resolution_x=1280;sc.render.resolution_y=850;sc.render.resolution_percentage=100
# Save original dry and damp material definitions explicitly in the editable file; main asset chosen wet.
dry.use_fake_user=True;wet.use_fake_user=True
cam.lens=44;camob.location=(1.06,-1.15,.71);aim(camob,(1.58,1.51,.015))
sc.render.filepath=str(P/'02-Damp-near.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA117-WetCobble-editable.blend'),compress=True)
# Same camera and light, source dry texture with unchanged roughness versus modest damp derivative.
for n,M in [('01-Source-dry-near.jpg',dry),('02-Damp-near.jpg',wet)]:
 m.materials[0]=M;sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
# Medium view of continuous 16 identical tiled panels.
cam.lens=35;camob.location=(4.75,-6.0,2.95);aim(camob,(1.65,1.62,0));sc.render.resolution_x=1280;sc.render.resolution_y=830;sc.cycles.samples=28
sc.render.filepath=str(P/'03-Damp-medium-repeats.jpg');bpy.ops.render.render(write_still=True)
# Axis-aligned 2x2 overhead actual seam test. Image center crosses exact tile boundaries x=1.8 and y=1.8.
cam.type='ORTHO';cam.ortho_scale=2*L;camob.location=(L,L,8);camob.rotation_euler=(0,0,0);sc.render.resolution_x=1024;sc.render.resolution_y=1024;sc.cycles.samples=24;sc.render.filepath=str(P/'04-Overhead-seam-actual.jpg');bpy.ops.render.render(write_still=True)
print('DONE',len(vs),len(fs),G['edge_height_delta_max'],G['edge_normal_delta_max'])
