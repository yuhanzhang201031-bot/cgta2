import bpy,math,random,json
from pathlib import Path
from math import sin,cos,exp,pi,sqrt
from mathutils import Vector,Matrix,noise
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Amber Path | fictional coastal autumn'
base=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend'
weather=root/'PA-48-weather'/'Northglass-Weather.blend'
# Existing scenic backdrop only; no changes to original source or its geology.
with bpy.data.libraries.load(str(base),link=False) as (a,b):
 b.objects=[n for n in a.objects if n.startswith('West Reed |') or n.startswith('Sea |')]
for ob in b.objects:
 s.collection.objects.link(ob);ob.location+=Vector((26,-15,-3.5));ob['role']='reused PA37-v2 scenic background, not new rock count'
with bpy.data.libraries.load(str(weather),link=False) as (a,b):
 b.worlds=[n for n in a.worlds if n in ('01-Daybreaks','02-Overcast')]
for ww in bpy.data.worlds:ww.use_fake_user=True
s.world=bpy.data.worlds['01-Daybreaks']
R=random.Random(51)
def smooth(a,b,v):
 t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)
def pathx(y):return -1.0+1.45*sin(.21*y+.8)+.063*y+.35*sin(.46*y-1.1)
def pathw(y):return .70+.11*sin(.55*y)+.09*cos(.24*y+.4)
def trail(x,y):
 d=abs(x-pathx(y));j=.11*noise.noise_vector(Vector((x*2.2,y*1.4,2.9))).x
 return 1-smooth(pathw(y)-.13,pathw(y)+.25,d+j)
def height(x,y):
 n=noise.fractal(Vector((x*.42,y*.36,5.1)),.92,2,4)
 h=.32*sin(x*.3+.7)+.21*sin(.37*y)+.037*y+.65*exp(-((y-10)/10)**2)+.08*n
 h+=.032*sin(x*3.4+y*2.2)+.018*cos(x*4.7-y*2.1)
 d=x-pathx(y);m=trail(x,y);h-=.065*m
 # Artistically worn footpath slight center hollow, not a physical or navigational surface.
 h+=.022*sin(y*3.8+.72*d)*m
 return h
def newmesh(name,v,f,mat=None,uvfunc=None):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);s.collection.objects.link(o)
 if mat:m.materials.append(mat)
 if uvfunc:
  uv=m.uv_layers.new()
  for lp in m.loops:uv.data[lp.index].uv=uvfunc(v[lp.vertex_index])
 for p in m.polygons:p.use_smooth=True
 return o
def category(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
grasscol=category('01 | medium grass kit instances');shrubscol=category('02 | static shrubs');stonecol=category('03 | gravel stones');stalkcol=category('04 | original dry stems')
def move_to(ob,c):
 for k in list(ob.users_collection):k.objects.unlink(ob)
 c.objects.link(ob)
# Ground material blended by painted path attributes, real tile textures.
mt=bpy.data.materials.new('Autumn slope | withered grass and gravel');mt.use_nodes=True;nt=mt.node_tree;ns=nt.nodes;lk=nt.links;bs=ns.get('Principled BSDF')
def tex(a,t,non=False):
 node=ns.new('ShaderNodeTexImage');node.image=bpy.data.images.load(str(w/'assets'/a/(t+'.jpg')),check_existing=True)
 if non:node.image.colorspace_settings.name='Non-Color'
 return node
def map_uv(scale):
 uv=ns.new('ShaderNodeTexCoord');m=ns.new('ShaderNodeMapping');m.inputs['Scale'].default_value=(scale,scale,scale);lk.new(uv.outputs['UV'],m.inputs['Vector']);return m
maps=[map_uv(1.32),map_uv(.98)]
alpha=ns.new('ShaderNodeVertexColor');alpha.layer_name='Trail transition'
color=ns.new('ShaderNodeVertexColor');color.layer_name='Soil tone'
def mixedmaps(key,non):
 g=tex('withered_grass',key,non);p=tex('gravel_ground_01',key,non)
 lk.new(maps[0].outputs[0],g.inputs['Vector']);lk.new(maps[1].outputs[0],p.inputs['Vector'])
 mix=ns.new('ShaderNodeMixRGB');lk.new(alpha.outputs['Color'],mix.inputs[0]);lk.new(g.outputs['Color'],mix.inputs[1]);lk.new(p.outputs['Color'],mix.inputs[2]);return mix.outputs[0]
al=mixedmaps('Diffuse',False);tone=ns.new('ShaderNodeMixRGB');tone.blend_type='MULTIPLY';tone.inputs[0].default_value=1;lk.new(al,tone.inputs[1]);lk.new(color.outputs['Color'],tone.inputs[2]);lk.new(tone.outputs[0],bs.inputs['Base Color'])
norm=mixedmaps('nor_gl',True);nn=ns.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=.63;lk.new(norm,nn.inputs['Color']);lk.new(nn.outputs['Normal'],bs.inputs['Normal'])
bs.inputs['Roughness'].default_value=.83
# Mesh sculpt: gentle curve, varying texture transition, stones not just painted.
nx=151;ny=192;vs=[];fs=[];mask=[];tones=[]
for j in range(ny+1):
 y=-13+j*40/ny
 for i in range(nx+1):
  x=-17+i*34/nx;z=height(x,y);t=trail(x,y)
  vs.append((x,y,z));mask.append((t,t,t,1))
  a=noise.fractal(Vector((x*.31,y*.31,7.3)),.87,2,4);vary=.91+.10*a
  tones.append((vary*(1.02+.03*t),vary*(.91+.07*t),vary*.81,1))
for j in range(ny):
 for i in range(nx):
  a=j*(nx+1)+i;fs.append((a,a+1,a+nx+2,a+nx+1))
land=newmesh('Sculpted trail | varied autumn slope',vs,fs,mt,lambda v:(v[0]/2.1,v[1]/2.1))
for name,cols in (('Trail transition',mask),('Soil tone',tones)):
 a=land.data.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(cols):a.data[i].color=c
# Model-kit imports retain original texture UVs. Normalize base and instance shared meshes.
def loadkit(asset):
 bpy.ops.import_scene.gltf(filepath=str(w/'assets'/asset/(asset+'.gltf')))
 obs=sorted([o for o in bpy.context.selected_objects if o.type=='MESH'],key=lambda o:o.name)
 mes=[]
 for o in obs:
  m=o.data.copy();m.transform(o.matrix_world);mi=[min(v.co[k] for v in m.vertices) for k in range(3)];ma=[max(v.co[k] for v in m.vertices) for k in range(3)]
  m.transform(Matrix.Translation(Vector((-(ma[0]+mi[0])/2,-(ma[1]+mi[1])/2,-mi[2]))))
  mes.append(m)
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 return mes
def alpha_link(mat,path):
 if not path.exists():return
 nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');n=nt.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(path),check_existing=True);n.image.colorspace_settings.name='Non-Color'
 nt.links.new(n.outputs['Color'],bs.inputs['Alpha'])
 try:mat.surface_render_method='DITHERED'
 except:pass
def color_tint(mat,rgba):
 nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');links=bs.inputs['Base Color'].links
 if not links:return
 prev=links[0].from_socket;n=nt.nodes.new('ShaderNodeMixRGB');n.blend_type='MULTIPLY';n.inputs[0].default_value=1;n.inputs[2].default_value=rgba;nt.links.new(prev,n.inputs[1]);nt.links.new(n.outputs[0],bs.inputs['Base Color'])
gras=loadkit('grass_medium_02');gm=gras[0].materials[0];gm.name='Grass | olive late season';alpha_link(gm,w/'assets/grass_medium_02/Alpha.jpg');color_tint(gm,(.90,.80,.57,1))
dry=gm.copy();dry.name='Grass | author dry diffuse, alpha cutout'
# Assign source dry photo to the original diffuse node, preserve same alpha/map/geometry.
for n in dry.node_tree.nodes:
 if n.type=='TEX_IMAGE' and n.image and '_diff_' in n.image.name.lower():
  n.image=bpy.data.images.load(str(w/'assets/grass_medium_02/dry_diff.jpg'),check_existing=True)
dry.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.92
grass_dry=[]
for m in gras:
 m2=m.copy();m2.materials.clear();m2.materials.append(dry)
 # Static wind-shaped variation: gentle lean and natural uneven blade silhouette. Not an animation or physical model.
 h=max(v.co.z for v in m2.vertices)
 for v in m2.vertices:v.co.x+=.15*h*max(0,v.co.z/h)**1.7
 m2.update();grass_dry.append(m2)
shr=loadkit('shrub_02');sm=shr[0].materials[0];sm.name='Shrub | muted coastal foliage';ap=next((w/'assets'/'shrub_02').glob('Alpha.*'));alpha_link(sm,ap);color_tint(sm,(.87,.79,.58,1))
for m in shr:
 h=max(v.co.z for v in m.vertices)
 for v in m.vertices:v.co.x+=.19*h*(v.co.z/h)**1.8
 m.update()
rocks=loadkit('rock_moss_set_01')
# Detail stones use actual source scans, re-scaled to small gravel. Share decimated meshes across instances.
for idx,m in enumerate(rocks):
 span=max(max(v.co[k] for v in m.vertices)-min(v.co[k] for v in m.vertices) for k in (0,1))
 m.transform(Matrix.Scale(1/span,4));o=bpy.data.objects.new('temporary stone',m);s.collection.objects.link(o);bpy.context.view_layer.objects.active=o
 mod=o.modifiers.new('Static pebble mesh budget','DECIMATE');mod.ratio=min(1,1600/max(1,len(m.polygons)));bpy.ops.object.modifier_apply(modifier=mod.name);rocks[idx]=o.data;bpy.data.objects.remove(o,do_unlink=True)
def place(mesh,name,col,x,y,k,rz=None,lean=.0,zoff=0,sy=1.0,sz=1.0):
 ob=bpy.data.objects.new(name,mesh);col.objects.link(ob);ob.location=(x,y,height(x,y)+zoff);ob.scale=(k,k*sy,k*sz);ob.rotation_euler=(lean*R.uniform(-.6,.6),lean*R.uniform(-.5,.5),R.uniform(0,2*pi) if rz is None else rz)
 return ob
# Clumped vegetation: dense nearer path shoulders, patchy in autumn interior, sparse in distance. No regular grid.
points=[]
for i in range(3200):
 y=R.uniform(-12.4,24)
 # more visible detail near ground camera
 if R.random()<.68:y=R.uniform(-11.7,11)
 x=R.uniform(-13,13);d=abs(x-pathx(y));h=pathw(y)
 if d<h+.10 and R.random()>.025:continue
 patch=.5+.32*noise.noise_vector(Vector((x*.47,y*.34,5))).x+.14*sin(y*.73+x*.24)
 if R.random()>max(.13,min(.90,patch+.22*exp(-abs(d-h-.48)*.75))):continue
 points.append((x,y,d))
for i,(x,y,d) in enumerate(points):
 b=R.random();m=R.choice(grass_dry if b<.74 else gras)
 scale=R.uniform(.85,1.86)*(1.08 if y<3 else .86);scale*=.70 if d<pathw(y)+.20 else 1
 place(m,f'Grass tuft {i:04d}',grasscol,x,y,scale,lean=.14,sy=R.uniform(.78,1.26),sz=R.uniform(.75,1.26),zoff=-.015)
# Tall low-growing shrub silhouette groups away from footpath, placed in natural uneven clusters.
for i in range(25):
 y=R.uniform(-6,21);side= -1 if i%2==0 else 1;x=pathx(y)+side*R.uniform(2.05,8.6);k=R.uniform(.48,.95)
 place(R.choice(shr),f'Low shrub {i+1:02d}',shrubscol,x,y,k,rz=R.uniform(-1.1,.9),lean=.21,sz=R.uniform(.67,.93),sy=R.uniform(.9,1.3),zoff=-.02)
# Rock pebbles placed on trail edges and in worn channel; no pointless exact repeats.
for i in range(255):
 y=R.uniform(-12.5,24);side= -1 if R.random()<.5 else 1;d=R.uniform(.18,1.45);x=pathx(y)+side*d;k=R.uniform(.045,.145) if i<215 else R.uniform(.15,.38)
 if d<.60:k*=.56
 place(R.choice(rocks),f'Scree {i+1:03d}',stonecol,x,y,k,lean=.5,sy=R.uniform(.72,1.27),sz=R.uniform(.56,.99),zoff=-.009)
# Original hand-shaped dry stalks / bent seedhead details, no species or wind simulation.
def simplemat(name,c):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*c,1);m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.80;return m
stemmat= simplemat('Dry stem | straw ochre',(.42,.285,.10));seedmat= simplemat('Dried seed | muted biscuit',(.52,.38,.145))
def stalkmesh(seed):
 rr=R.Random(seed) if hasattr(R,'Random') else random.Random(seed)
 vs=[];fs=[];mi=[]
 def tube(path,radii,n,material):
  off=len(vs)
  for j,p in enumerate(path):
   for i in range(n):
    a=2*pi*i/n;vs.append((p[0]+radii[j]*cos(a),p[1]+radii[j]*sin(a),p[2]))
  for j in range(len(path)-1):
   for i in range(n):
    fs.append((off+j*n+i,off+j*n+(i+1)%n,off+(j+1)*n+(i+1)%n,off+(j+1)*n+i));mi.append(material)
 for i in range(21):
  a=rr.uniform(0,2*pi);r=rr.uniform(.02,.18);xx=r*cos(a);yy=r*sin(a);h=rr.uniform(.39,.94);bend=rr.uniform(.11,.33)
  pa=[]
  for q in range(9):
   t=q/8;pa.append((xx+.05*cos(a)*t+bend*t*t,yy+.09*sin(a)*t+.06*t*t,h*t))
  tube(pa,[.0033*(1-.73*j/8) for j in range(9)],5,0)
  if i%4!=0:
   x,y,z=pa[-1];length=rr.uniform(.055,.13);r0=rr.uniform(.008,.016);sh=[(x+.035*j/5,y+.012*j/5,z+.015+length*j/5) for j in range(6)]
   tube(sh,[r0*(.14+.86*sin(pi*j/5)**.62) for j in range(6)],6,1)
 m=bpy.data.meshes.new('Dry stems wind-sculpted '+str(seed));m.from_pydata(vs,[],fs);m.materials.append(stemmat);m.materials.append(seedmat);m.update()
 for p,i in zip(m.polygons,mi):p.material_index=i;p.use_smooth=True
 return m
stalks=[stalkmesh(i+51) for i in range(4)]
for i in range(34):
 y=R.uniform(-10,14);side=-1 if i%2==0 else 1;x=pathx(y)+side*R.uniform(.91,2.8)
 place(R.choice(stalks),f'Original dry seed cluster {i+1:02d}',stalkcol,x,y,R.uniform(.61,1.16),rz=R.uniform(-.28,.28),lean=.13,zoff=-.015)
# Camera near ground, trail leading into coast backdrop; no navigation function.
camd=bpy.data.cameras.new('Amber path camera');cam=bpy.data.objects.new('Camera | low autumn footpath',camd);s.collection.objects.link(cam);s.camera=cam
cam.location=(-2.7,-10.7,height(-2.7,-10.7)+1.66);cam.rotation_euler=(Vector((.9,10.8,1.35))-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=34;camd.clip_end=2000
# Day and overcast true same camera; original sky source from checked PA48.
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False;s.cycles.max_bounces=3;s.cycles.adaptive_threshold=.14;s.cycles.seed=51;s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0.08
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
(out/'model-counts.json').write_text(json.dumps({'grass_kit':len(gras),'dry_variants':len(grass_dry),'grass_instances':len(points),'shrubs':25,'rock_variants':len(rocks),'scree_instances':255,'original_stalk_kit':len(stalks),'stalk_instances':34,'reused_background_meshes':2},indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Amber-Path.blend'),compress=True)
s.render.resolution_percentage=54;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
