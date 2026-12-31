import bpy, math, random, pathlib
from mathutils import Vector, Matrix
from math import sin,cos,pi
P=pathlib.Path(__file__).resolve().parent;O=P/'final';sc=bpy.context.scene;ART=bpy.data.collections['Woodland walk – composition']
def C(y):return .86*sin((y+3)*.43)+.30*sin(y*.89)
def dist(x,y):return abs(x-C(y))
def W(y):return 1.1+.14*sin(.87*y)+.11*cos(.43*y+.6)
def h(x,y):return .056*sin(x*.68+y*.49)+.037*sin(y*.93)+.023*sin(x*1.87+y*.61)*max(.02,min(1,(dist(x,y)-.7)*2.3))+.025*max(0,min(1,(dist(x,y)-W(y))*.5))
def extra_h(x,y):return h(x,y)+max(0,y-18)*.062+.25*max(0,abs(x)-10)/13*sin(.15*y+.22*x)-.028
m=bpy.data.materials.new('Far extension – licensed forest scan colour');m.use_nodes=True;nodes=m.node_tree.nodes;links=m.node_tree.links;pr=nodes.get('Principled BSDF');pr.inputs['Roughness'].default_value=.89;tx=nodes.new('ShaderNodeTexImage');tx.image=bpy.data.images.load(str(P/'src/ground-color.jpg'));tx.image.colorspace_settings.name='sRGB';links.new(tx.outputs[0],pr.inputs['Base Color'])
def mesh(name,v,f,mats):
 d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.update();o=bpy.data.objects.new(name,d);ART.objects.link(o)
 for m in mats:d.materials.append(m)
 return o
nx,ny=64,72;v=[];f=[]
for a in range(nx+1):
 for b in range(ny+1):
  x=-25+50*a/nx;y=-12+54*b/ny;v.append((x,y,extra_h(x,y)))
for a in range(nx):
 for b in range(ny):
  i=a*(ny+1)+b;f.append((i,i+ny+1,i+ny+2,i+1))
ground=mesh('Rolling forest horizon continuation',v,f,[m]);uv=ground.data.uv_layers.new();uv.data.foreach_set('uv',[a for l in ground.data.loops for a in (v[l.vertex_index][0]*.243,v[l.vertex_index][1]*.357)])
for f in ground.data.polygons:f.use_smooth=True
# Add depth behind path without new source models. These all share the same original LOD2 mesh data.
roots={9:(-7.1,14),10:(-3.3,16.4),11:(1.9,16.8)}
assets={}
for i,(x,y) in roots.items():assets[i]=([o for o in ART.objects if o.name.startswith(f'Tree {i:02} /')],Vector((x,y,h(x,y)-.015)))
r=random.Random(2633)
def tree(i,x,y,scale,angle,label,useh):
 old,root=assets[i];T=Matrix.Translation((x,y,useh(x,y)-.008))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-root)
 for o in old:
  new=o.copy();ART.objects.link(new);new.matrix_world=T@o.matrix_world;new.name=label+(' branch' if 'boughs' in o.name else ' leaves')
for y in [19.1,23.6,28.9,34]:
 for x in [-11,-5.7,-.4,5.2,11.4]:
  x1=x+r.uniform(-1.9,1.9);y1=y+r.uniform(-1.3,1.3);tree(r.choice([9,10,11]),x1,y1,r.uniform(.78,1.32),r.uniform(-pi,pi),f'Far Canopy / {y1:.1f} {x1:.1f}',extra_h)
for j in range(23):
 y=r.uniform(11.9,24);side=r.choice([-1,1]);x=C(y)+side*r.uniform(2.1,11.3);tree(r.choice([9,11]),x,y,r.uniform(.17,.33),r.uniform(-pi,pi),f'Understory coppice {j+1:02}',h if y<17.5 and abs(x)<9.7 else extra_h)
# Soft curving broad fern shapes on the foreground banks add ground-scale distinction.
m=[bpy.data.materials.get(f'Understorey / grass shade {i}') for i in [0,1,2,3,4]]
v=[];f=[];matids=[]
def poly(p,mi):
 i=len(v);v.extend(p);f.append(tuple(range(i,i+len(p))));matids.append(mi)
for j in range(27):
 y=r.uniform(-5.8,8.6);side=r.choice([-1,1]);x=C(y)+side*(W(y)+r.uniform(.25,1.35));z=h(x,y)+.004;origin=Vector((x,y,z));L=r.uniform(.24,.52);H=r.uniform(.16,.36)
 for i in range(r.randint(5,9)):
  theta=2*pi*i/7+r.uniform(-.35,.35);D=Vector((cos(theta),sin(theta),0));S=Vector((-sin(theta),cos(theta),0));length=L*r.uniform(.62,1.18);height=H*r.uniform(.78,1.13)
  def stem(t):return origin+D*length*t+Vector((0,0,height*sin(pi*t*.70)))
  for n in range(13):
   t=(n+1)/14;p=stem(t);q=stem(min(1,t+.087));width=.007*(1-t)+.001;poly([p-S*width*.28,p+S*width*.28,q+S*width*.18,q-S*width*.18],0)
   for side in [-1,1]:
    reach=length*(.063+.25*sin(pi*t))*(1-.58*t)*r.uniform(.78,1.08)
    K=p+S*reach*side*.52+D*length*.067+Vector((0,0,.018*(1-t)));tip=p+S*reach*side+D*length*.13+Vector((0,0,.011));w=.020*(1-t)*r.uniform(.64,1.4)
    poly([p,K-D*w,tip,K+D*w],r.choice([0,1,2,3]))
fern=mesh('Small irregular broad frond ground cover (scene dressing)',v,f,m)
for p,i in zip(fern.data.polygons,matids):p.material_index=i
bg=sc.world.node_tree.nodes['Background'];sun=bpy.data.objects['Sun through foliage'];fill=bpy.data.objects['Sky openings'];rim=bpy.data.objects['Evening clearing']
sc.cycles.samples=18;sc.cycles.transparent_max_bounces=5;sc.cycles.max_bounces=5;sc.render.resolution_x=920;sc.render.resolution_y=610;sc.render.threads=4
cam=sc.camera
def pose(loc,target,mm):cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=mm
def day():
 bg.inputs[0].default_value=(.58,.78,.98,1);bg.inputs[1].default_value=.85;sun.data.color=(1,.91,.75);sun.data.energy=2.85;sun.data.angle=.15;fill.data.energy=1900;rim.data.energy=120;sun.rotation_euler=Vector((.75,.2,-.69)).to_track_quat('-Z','Y').to_euler();sc.view_settings.exposure=.24
def dusk():
 bg.inputs[0].default_value=(.36,.52,.85,1);bg.inputs[1].default_value=.55;sun.data.color=(1,.56,.26);sun.data.energy=1.75;sun.data.angle=.17;fill.data.energy=300;rim.data.energy=720;sun.rotation_euler=Vector((-.79,.46,-.32)).to_track_quat('-Z','Y').to_euler();sc.view_settings.exposure=.1
day();pose((.35,-4.6,.84),(-.13,5.15,1.73),27)
# Far colour map is already used by the visual composition; keep it compact in authoring too.
tx.image.scale(640,448);tx.image.pack()
# Deduplicate identical Blender image bytes across source LODs without touching any texture content.
import hashlib
unique={}
for im in list(bpy.data.images):
 if not im.packed_file:continue
 k=(hashlib.sha256(im.packed_file.data).hexdigest(),im.colorspace_settings.name,im.alpha_mode)
 if k in unique:
  im.user_remap(unique[k]);bpy.data.images.remove(im)
 else:unique[k]=im
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'Woodpath.blend'),compress=True)
for o in bpy.context.selected_objects:o.select_set(False)
for o in ART.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(O/'Woodpath-master.glb'),use_selection=True,export_yup=True)
for name,light,loc,target,mm in [('01-late-morning',day,(.35,-4.6,.84),(-.13,5.15,1.73),27),('02-evening',dusk,(-.7,-3.55,1.36),(-.25,5.05,2.5),28)]:
 light();pose(loc,target,mm);sc.render.filepath=str(O/(name+'.jpg'));bpy.ops.render.render(write_still=True)
