import bpy, math, random, os, pathlib, json
from math import sin,cos,pi,exp
from mathutils import Vector
from mathutils.noise import noise_vector
P=pathlib.Path(__file__).resolve().parent; OUT=P/'pack';S=P/'src'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.world=bpy.data.worlds.new("Soft overcast woodland");sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.60,.70,.84,1);sc.world.node_tree.nodes['Background'].inputs[1].default_value=.35
def mat(n,tex=None,vertex=False):
 m=bpy.data.materials.new(n);m.use_nodes=True;nodes=m.node_tree.nodes; links=m.node_tree.links;b=nodes.get('Principled BSDF');b.inputs['Roughness'].default_value=.89
 if tex:
  t=nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(str(S/tex),check_existing=True);links.new(t.outputs['Color'],b.inputs['Base Color'])
 if vertex:
  v=nodes.new('ShaderNodeVertexColor');v.layer_name='pigment';links.new(v.outputs['Color'],b.inputs['Base Color'])
 return m
soil=mat('01 | Beech-floor scan · Rob Tuytel','Diffuse.jpg')
for typ,inp in [('nor_gl','Normal'),('Rough','Roughness')]:
 nd=soil.node_tree.nodes;lk=soil.node_tree.links;t=nd.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(S/(typ+'.jpg')));t.image.colorspace_settings.name='Non-Color'
 if inp=='Normal':
  nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.64;lk.new(t.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs[0],nd.get('Principled BSDF').inputs[inp])
 else:lk.new(t.outputs[0],nd.get('Principled BSDF').inputs[inp])
bark=mat('02 | Splintered bark · ambientCG','bark.jpg');forest=mat('03 | Litter tones, veins, moss and stone',vertex=True)
leafmat=mat('04 | Fallen leaf pigments and veins','dead-leaves.jpg');mossmat=mat('05 | Moss cap detail','moss-detail.jpg');stonemat=mat('06 | Broken mineral grain','stone.jpg')
def z(x,y):return .017*sin(2.8*x+1.6*y)+.012*sin(7.4*y-1.7*x)+.009*cos(x*11.5+y*2.5)+.007*sin(6*x-8*y)
def mod(c,s):return tuple(max(0,min(1,j*s)) for j in c)
class Mesh:
 def __init__(self,n,m,col):self.n=n;self.m=m;self.col=col;self.v=[];self.f=[];self.c=[];self.uv=[]
 def p(self,x,y,z,c=(1,1,1),uv=None):
  self.v.append((x,y,z));self.c.append((*c,1));density=17 if self.m==mossmat else 3.8 if self.m==stonemat else .83;self.uv.append(uv or (x*density,y*density));return len(self.v)-1
 def finish(self,smooth=False):
  d=bpy.data.meshes.new(self.n);d.from_pydata(self.v,[],self.f);d.update();o=bpy.data.objects.new(self.n,d);self.col.objects.link(o);d.materials.append(self.m)
  if self.m==forest:
   at=d.color_attributes.new(name='pigment',type='FLOAT_COLOR',domain='POINT');at.data.foreach_set('color',[a for row in self.c for a in row]);d.color_attributes.active_color=at
  else:
   uv=d.uv_layers.new(name='UVMap');uv.data.foreach_set('uv',[a for l in d.loops for a in self.uv[l.vertex_index]])
  if smooth:
   for f in d.polygons:f.use_smooth=True
  return o
def inside(x,y):return abs(x)<1.92 and abs(y)<1.32
def maken(lev):
 r=random.Random(122701);col=bpy.data.collections.new('LOD'+str(lev));sc.collection.children.link(col)
 ground=Mesh('Soil relief',soil,col); nx,ny=((64,44) if lev==0 else (22,15))
 for a in range(nx+1):
  for j in range(ny+1):
   x=-2+4*a/nx;y=-1.4+2.8*j/ny;ground.p(x,y,z(x,y))
 for a in range(nx):
  for j in range(ny):
   t=a*(ny+1)+j;ground.f.append([t,t+ny+1,t+ny+2,t+1])
 ground.finish(True)
 clusters=[(-1.43,.40),(-.23,.51),(.6,-.62),(1.5,.10),(0,.12),(-.75,-.85)]
 def scatter(i):
  if i%5:
   x,y=r.choice(clusters);return r.gauss(x,.33),r.gauss(y,.24)
  return r.uniform(-1.91,1.91),r.uniform(-1.30,1.30)
 leaf=Mesh('Curled beech and willow litter',leafmat,col);vein=Mesh('Raised midribs',forest,col)
 pal=[(.155,.065,.019),(.255,.112,.030),(.095,.043,.019),(.33,.16,.050),(.18,.11,.049),(.28,.143,.046),(.09,.082,.038)]
 for i in range(360):
  x,y=scatter(i);ang=r.random()*2*pi;l=r.uniform(.05,.118);w=r.uniform(.013,.038);c=r.choice(pal);cu=r.uniform(-.13,.24);bend=r.uniform(-.18,.23); k=r.uniform(.85,1.15)
  if not inside(x,y) or (lev and i%4):continue
  n=9 if not lev else 4;ids=[];base=z(x,y)+.003
  def pt(t,side):
   sy=side*w*(max(0,sin(pi*t))**.85)*(.94+.06*cos(9*pi*t)) +bend*l*sin(pi*t)
   sx=(t-.45)*l;xx=x+sx*cos(ang)-sy*sin(ang);yy=y+sx*sin(ang)+sy*cos(ang)
   return xx,yy,max(z(xx,yy)+.0015+cu*l*(2*t-1)**2*.41+abs(side)*w*.16*sin(pi*t)+max(0,.0013*cos(ang+5*t)),z(xx,yy)+.0012)
  for h in range(n+1):
   t=h/n; row=[]
   for side in (-1,0,1):
    xx,yy,zz=pt(t,side);variant=i%4; row.append(leaf.p(xx,yy,zz,uv=((variant%2+.5+side*.47*max(.01,sin(pi*t)))*.5,(variant//2+.015+.97*t)*.5)))
   ids.append(row)
  for a in range(n):
   for j in range(2):
    # pointed ends use single triangle
    if a==0: leaf.f.append((ids[a][1],ids[a+1][j],ids[a+1][j+1]))
    elif a==n-1: leaf.f.append((ids[a][j],ids[a+1][1],ids[a][j+1]))
    else:leaf.f.append((ids[a][j],ids[a+1][j],ids[a+1][j+1],ids[a][j+1]))
  if not lev:
   vv=[]
   for t in (0,.24,.54,.85):
    xx,yy,zz=pt(t,0);wd=.00044*(1.1-t*.85);vv.append([vein.p(xx-sin(ang)*wd*h,yy+cos(ang)*wd*h,zz+.0005,mod(c,1.65)) for h in (-1,1)])
   for a in range(3):vein.f.append((vv[a][0],vv[a+1][0],vv[a+1][1],vv[a][1]))
   for t in (.22,.46,.62):
    for side in (-1,1):
     xx,yy,zz=pt(t,.02*side);xe,ye,ze=pt(t+.12,.69*side)
     i1=vein.p(xx,yy,zz+.00068,mod(c,1.27));i2=vein.p(xx+cos(ang)*.00058,yy+sin(ang)*.00058,zz+.00069,mod(c,1.27));i3=vein.p(xe,ye,ze+.0007,mod(c,1.1));vein.f.append((i1,i2,i3))
 leaf.finish(True)
 if not lev:vein.finish()
 wood=Mesh('Bark curls and weathered twigs',bark,col)
 for i in range(135):
  x,y=scatter(i); ang=r.uniform(-pi,pi); ln=r.uniform(.045,.14)*(1.8 if i%9==0 else 1);wd=r.uniform(.003,.018);tilt=r.uniform(-.12,.27);u=r.random();v=r.random();zz=z(x,y)+.006
  if not inside(x,y) or lev and i%4:continue
  rows=[];n=4
  for a in range(n+1):
   t=a/n;ss=(t-.5)*ln;radius=wd*(.4+.6*sin(pi*t))
   ring=[]
   for b in range(5):
    ph=2*pi*b/5;ww=cos(ph)*radius+.04*ln*sin(t*pi);xx=x+ss*cos(ang)-ww*sin(ang);yy=y+ss*sin(ang)+ww*cos(ang);height=zz+sin(ph)*radius*.55+radius*.52+max(0,tilt*ln*t)
    ring.append(wood.p(xx,yy,height,uv=(u+ss*2,v+b/16)))
   rows.append(ring)
  for a in range(n):
   for b in range(5):wood.f.append([rows[a][b],rows[a][(b+1)%5],rows[a+1][(b+1)%5],rows[a+1][b]])
  wood.f.extend([tuple(reversed(rows[0])),rows[-1]])
 wood.finish()
 stone=Mesh('Mineral fragments',stonemat,col);moss=Mesh('Cushion moss islands',mossmat,col)
 def dome(me,x,y,rx,ry,ht,c,n,k,stone=False):
  phase=r.random()*6.28; irregular=[r.uniform(.80,1.20) for _ in range(n)]; rings=[];base=z(x,y)+.0004;grain=r.uniform(0,pi)
  for step in range(k):
   phi=(step/k)*pi/2;ring=[]
   for j in range(n):
    angle=2*pi*j/n+phase;rr=irregular[j]*cos(phi)*r.uniform(.97,1.026);xx=x+rx*rr*cos(angle);yy=y+ry*rr*sin(angle);h=base+ht*sin(phi)+.0015*sin(j*1.5+step*3)
    intensity=r.uniform(.69,1.4) if not stone else .84+.34*(.5+.5*sin(angle+grain))
    ring.append(me.p(xx,yy,h,mod(c,intensity*(.74+.26*sin(phi)))))
   rings.append(ring)
  top=me.p(x,y,base+ht,mod(c,1.15)); 
  for a in range(k-1):
   for b in range(n):me.f.append([rings[a][b],rings[a][(b+1)%n],rings[a+1][(b+1)%n],rings[a+1][b]])
  for b in range(n):me.f.append((rings[-1][b],rings[-1][(b+1)%n],top))
 for i in range(175):
  x,y=scatter(i);rx=r.uniform(.008,.041);ry=rx*r.uniform(.55,1.25);ht=rx*r.uniform(.4,.73);c=r.choice([(.12,.114,.11),(.235,.21,.16),(.16,.12,.10),(.16,.158,.145)])
  if inside(x,y) and (not lev or not i%5):dome(stone,x,y,rx,ry,ht,c,8 if not lev else 5,3 if not lev else 2,True)
 for cc in [(-.93,.5),(-.44,-.21),(.32,.45),(1.13,-.25),(-1.42,-.72)]:
  for i in range(84):
   x,y=r.gauss(cc[0],.113),r.gauss(cc[1],.079);rx=r.uniform(.012,.047);ry=rx*r.uniform(.55,1.50);ht=rx*r.uniform(.14,.28);c=r.choice([(.072,.104,.022),(.098,.143,.032),(.12,.159,.036),(.065,.083,.021)])
   if inside(x,y) and (not lev or i%3==0):
    dome(moss,x,y,rx*(1.42 if lev else 1),ry*(1.42 if lev else 1),ht,c,7 if not lev else 5,3 if not lev else 2)
    if not lev:
     gr=random.Random(round((x+3)*1e6)+i)
     for k in range(25):
      ph=gr.random()*2*pi;rr=gr.random()**.5;xx=x+rx*rr*cos(ph);yy=y+ry*rr*sin(ph);zz=z(x,y)+ht*max(.12,1-rr*rr)**.5-.001;blade=gr.uniform(.0011,.003);d=gr.random()*pi;bx=sin(d)*blade;by=cos(d)*blade
      base1=moss.p(xx-bx,yy-by,zz,mod(c,.48));base2=moss.p(xx+bx,yy+by,zz,mod(c,.64));tip=moss.p(xx+bx*.3,yy+by*.4,zz+gr.uniform(.003,.009),mod(c,gr.uniform(1.06,1.95)));moss.f.append((base1,base2,tip))
 stone.finish(True);moss.finish(True)
 for o in bpy.context.selected_objects:o.select_set(False)
 for o in col.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(OUT/f'UnderBeech-LOD{lev}.glb'),use_selection=True,export_yup=True,export_normals=True)
 return col
near=maken(0);far=maken(1);far.hide_render=True;far.hide_viewport=True
def light(n,loc,energy,size,col):
 d=bpy.data.lights.new(n,'AREA'); d.energy=energy;d.shape='DISK';d.size=size;d.color=col;o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
light('Raking amber canopy light',(-2,1.7,3.3),390,3.0,(1,.84,.68))
camdata=bpy.data.cameras.new('Macro and context');cam=bpy.data.objects.new('Camera',camdata);sc.collection.objects.link(cam);sc.camera=cam;camdata.lens=48
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.render.resolution_x=900;sc.render.resolution_y=560;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.render.threads_mode='FIXED';sc.render.threads=3;sc.view_settings.view_transform='AgX'
def pose(loc,target,mm):
 cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camdata.lens=mm
pose((.7,-1.74,1.48),(-.08,.10,.01),38)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UnderBeech.blend'),compress=True)
for name,loc,tgt,mm in [('01-context',(.70,-1.74,1.48),(-.08,.10,.01),38),('02-litter-close',(-.12,-.74,.36),(-.46,-.19,.015),46)]:
 pose(loc,tgt,mm);sc.render.filepath=str(OUT/(name+'.jpg'));bpy.ops.render.render(write_still=True)
