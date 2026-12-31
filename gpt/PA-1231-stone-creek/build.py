"""Original decorative fictional mountain creek; one solid open stone barrel vault,
cambered pedestrian village lane, two roadside paths. No engine or construction data."""
from pathlib import Path
import bpy,math,random,json,numpy as np,sys
from mathutils import Vector,Matrix
from math import sin,cos,pi,sqrt
R=Path(__file__).resolve().parent
BASE=R.parent;HOUSE=BASE/'PA-1231-alpine-houses/Alpine-Lane-far.glb'
A=4.2;RISE=2.27;SPRING=.14;OUTA=4.65;OUTR=2.72;BRX=5.82;BW=1.86
FACES=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def deck(x):
 return 2.23+.89*cos(min(abs(x),BRX)*pi/(2*BRX))**2
def zinner(x):return SPRING+RISE*sqrt(max(0,1-(x/A)**2))
def zouter(x):return SPRING+OUTR*sqrt(max(0,1-(x/OUTA)**2)) if abs(x)<=OUTA else -.46
def center(y):return .62*sin(y*.105)+.24*sin(y*.22)+6.5*(max(0,y-11)/18)**1.85
def halfwidth(y):return 3.0+.21*sin(y*.16-.5)+.18*cos(y*.29)-.65*max(0,y-12)/17
def waterz(x,y):return .025+.009*sin(6*x+2.4*y)+.007*cos(y*7.4-x*3.9)
def roadcx(side,y):return center(y)*.54+side*(6.7+.18*sin(y*.17))
def terrain(x,y):
 side=1 if x>center(y) else -1;c=center(y);h=halfwidth(y);r=abs(x-c)-h
 if r<0:return -.37
 t=max(0,min(1,(r-.03)/2.60));z=-.025+2.19*(t*t*(3-2*t))
 # Flat shoulders and deliberately gentle approach surface. Exterior rises into a grass slope.
 rc=roadcx(side,y)
 if abs(x-rc)<1.49 and r>1.28:z=2.18
 if abs(x)>8.25:
  z=2.18+(.095+(.021*sin(y*.31+x*.6)))*max(0,abs(x)-8.25)**1.48
 if abs(y)<=2.20 and abs(x)>=BRX-.3:z=2.18
 # Set two fictional existing cottage scenic plinths level, not a city map.
 if 7.4<y<14.8 and abs(x)>9.15:z=2.32
 if y>15.8 and r>3.4:z+=((y-15.8)/13.2)**1.5*(1.7+1.7*(.5+.5*sin(x*.21+y*.16)))*min(1,(r-3.4)/3.3)
 if abs(x-rc)<1.52 and r>1.20 and y<18.95:z=min(z,2.17)
 # Protect the actual arch aperture. Embankments behind outside abutments meet the masonry.
 if abs(y)<2.10 and abs(x)<A-.05:z=min(z,zinner(x)-.17)
 return z
class Build:
 def __init__(self,far):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
  self.S=bpy.context.scene;self.far=far;self.r=random.Random(421231);self.parts={};self.M={};self.tex={};self.group='Creek terrain';self.c={}
  self.initmat()
 def col(self,n):
  if n not in self.c:
   c=bpy.data.collections.new(n);self.S.collection.children.link(c);self.c[n]=c
  return self.c[n]
 def mat(self,n,c,rough=.7,metal=0):
  m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;self.M[n]=m;return m
 def mapping(self,m,img,norm,strength,scale):
  n=m.node_tree.nodes;L=m.node_tree.links;b=n.get('Principled BSDF')
  for f in [img,norm]:
   if f is None:continue
   I=bpy.data.images.load(str(R/'textures'/f),check_existing=True);I.pack();t=n.new('ShaderNodeTexImage');t.image=I;t.interpolation='Linear';t.extension='REPEAT'
   if f==img:L.new(t.outputs['Color'],b.inputs['Base Color'])
   else:
    I.colorspace_settings.name='Non-Color';nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=strength;L.new(t.outputs['Color'],nm.inputs['Color']);L.new(nm.outputs['Normal'],b.inputs['Normal'])
  self.tex[m]=scale
 def initmat(self):
  M=self.mat
  self.stone=M('Weathered dressed stone',(.40,.38,.32),.81);self.mapping(self.stone,'seaside_rock_dry_640.jpg','seaside_rock_nor_gl_640.jpg',.58,1.35)
  self.cap=M('Pale worn coping',(.56,.53,.48),.76);self.mapping(self.cap,'seaside_rock_cap_640.jpg','seaside_rock_nor_gl_640.jpg',.31,1.85)
  self.wet=M('Rounded wet river stone',(.30,.26,.22),.41);self.mapping(self.wet,'seaside_rock_diff_640.jpg','seaside_rock_nor_gl_640.jpg',.63,.74)
  self.road=M('Square cobblestone paved lane',(.34,.32,.30),.81);self.mapping(self.road,'square_cobblestone_diff_640.jpg','square_cobblestone_nor_gl_640.jpg',.68,2.0)
  self.mortar=M('Lime mortar recessed dark',(.23,.22,.183),.92);self.rock=M('Slate gravel aggregate',(.22,.23,.20),.86)
  self.soil=M('Earth shaded bank',(.30,.26,.17),.94);self.grass=M('Meadow grass vertex palette',(.17,.26,.11),.91)
  N=256;g=np.random.default_rng(4236);h=g.normal(0,1,(N,N));h=(h+np.roll(h,1,0)+np.roll(h,1,1)+np.roll(h,-1,0)+np.roll(h,-1,1))*.2
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.22;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.22;nrm=np.stack((-dx,-dy,np.ones_like(h)),axis=2);nrm/=np.linalg.norm(nrm,axis=2)[:,:,None]
  rgba=np.ones((N,N,4),np.float32);rgba[:,:,:3]=nrm*.5+.5;grassimg=bpy.data.images.new('Original granular bank normal',width=N,height=N,alpha=False);grassimg.colorspace_settings.name='Non-Color';grassimg.pixels.foreach_set(rgba.ravel());grassimg.file_format='PNG';grassimg.pack()
  grain=self.grass.node_tree.nodes.new('ShaderNodeTexImage');grain.image=grassimg;gmap=self.grass.node_tree.nodes.new('ShaderNodeNormalMap');gmap.inputs['Strength'].default_value=.32;self.grass.node_tree.links.new(grain.outputs['Color'],gmap.inputs['Color']);self.grass.node_tree.links.new(gmap.outputs['Normal'],self.grass.node_tree.nodes.get('Principled BSDF').inputs['Normal'])
  self.reed=M('Creek sedge',(.11,.24,.086),.91);self.tip=M('Sedge pale tips',(.26,.33,.12));self.flower=M('Meadow flower accent',(.56,.41,.11))
  self.wood=M('Old wooden post',(.18,.087,.042),.68);self.fir=M('Fir foliage',(.05,.145,.078),.83);self.fir2=M('Fir light foliage',(.077,.20,.115),.84)
  self.water=M('Creek ripple and shallow tint',(.041,.12,.11),.21,.035);b=self.water.node_tree.nodes.get('Principled BSDF');b.inputs['Transmission Weight'].default_value=.23;b.inputs['IOR'].default_value=1.333
  n=self.water.node_tree.nodes;L=self.water.node_tree.links;color=n.new('ShaderNodeVertexColor');color.layer_name='water_tint';L.new(color.outputs['Color'],b.inputs['Base Color'])
  # Physical-looking static normal ripple derived from an original analytic height map.
  N=256;yy,xx=np.mgrid[0:N,0:N];q=2*pi/N
  h=.035*np.sin(xx*q*9+yy*q*16)+.018*np.sin(xx*q*23-yy*q*11)+.015*np.cos(yy*q*36+xx*q*4)
  gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5
  nor=np.stack((-gx*17,-gy*17,np.ones_like(h)),axis=2);nor/=np.linalg.norm(nor,axis=2)[:,:,None]
  RGBA=np.ones((N,N,4),np.float32);RGBA[:,:,:3]=nor*.5+.5
  I=bpy.data.images.new('Original creek ripple tangent normal',width=N,height=N,alpha=False);I.colorspace_settings.name='Non-Color';I.pixels.foreach_set(RGBA.ravel());I.file_format='PNG';I.pack();tex=n.new('ShaderNodeTexImage');tex.image=I;nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.55;L.new(tex.outputs['Color'],nm.inputs['Color']);L.new(nm.outputs['Normal'],b.inputs['Normal'])
  self.foam=M('Thin pale flow streak',(.34,.43,.41),.53);self.foam.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.56
 def p(self,n,V,F,m):
  k=(self.group,n,m);v,f=self.parts.setdefault(k,([],[]));off=len(v);v.extend(V);f.extend(tuple(off+i for i in z) for z in F)
 def box(self,n,x,y,z,w,d,h,m):
  self.p(n,[(x+a*w/2,y+b*d/2,z+c*h/2) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],FACES,m)
 def ext(self,n,poly,y,dep,m):
  N=len(poly);v=[(x,Y,z) for Y in (y-dep*.5,y+dep*.5) for x,z in poly];self.p(n,v,[tuple(range(N)),tuple(range(2*N-1,N-1,-1))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],m)
 def beam(self,n,A,B,r,m,N=8):
  a,b=Vector(A),Vector(B);d=(b-a).normalized();u=d.cross(Vector((1,0,0)) if abs(d.x)<.8 else Vector((0,1,0))).normalized();v=d.cross(u)
  pts=[tuple(p+r*(u*cos(2*pi*i/N)+v*sin(2*pi*i/N))) for p in (a,b) for i in range(N)]
  self.p(n,pts,[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],m)
 def rockshape(self,n,x,y,z,rx,ry,rz,m,seed):
  r=random.Random(seed);N=8 if self.far else 15;rows=4 if self.far else 6;V=[]
  taper=[r.uniform(.82,1.17) for _ in range(N)];phase=r.uniform(0,pi)
  for j in range(rows+1):
   a=pi*(j/rows-.5);c=cos(a);h=sin(a)
   for i in range(N):
    t=2*pi*i/N+phase;tt=taper[i]*(1+.08*sin(j*1.6+i));V.append((x+rx*c*tt*cos(t),y+ry*c*tt*sin(t),z+rz*h+rz*.07*sin(i*2.57+j*3.9)*c))
  f=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(rows) for i in range(N)];self.p(n,V,f,m)
 def bridge(self):
  self.group='01 • Stone arch bridge'
  # Continuous barrel vault and individually dressed arch facing, leaving real aperture.
  N=28 if not self.far else 18
  for i in range(N):
   a=i*pi/N;b=(i+1)*pi/N
   p=[(u*cos(t),SPRING+v*sin(t)) for u,v,t in [(A,RISE,a),(OUTA,OUTR,a),(OUTA,OUTR,b),(A,RISE,b)]]
   self.ext('Continuous open barrel rim',p,0,BW*2-.07,self.stone)
   aa=a+.0025;bb=b-.0025
   p=[(u*cos(t),SPRING+v*sin(t)) for u,v,t in [(A,RISE,aa),(OUTA+.025,OUTR+.035,aa),(OUTA+.025,OUTR+.035,bb),(A,RISE,bb)]]
   for side in (-1,1):self.ext('Independent wedge voussoirs',p,side*(BW-.015),.205,self.stone)
  # Every slice of the solid masonry spandrel starts at the outer ellipse,
  # never across the arch opening.
  xs=sorted(set([-BRX,BRX,-OUTA,OUTA]+[-OUTA+2*OUTA*i/80 for i in range(81)]+[-BRX+i*2*BRX/50 for i in range(51)]))
  for a,b in zip(xs,xs[1:]):
   lo1=zouter(a);lo2=zouter(b);t1=deck(a)-.125;t2=deck(b)-.125
   self.ext('Masonry spandrel core',[(a,lo1),(b,lo2),(b,t2),(a,t1)],0,BW*2-.045,self.stone)
  # Slightly irregular bonded ashlar courses, geometry clipped to the arch
  # outside edge and sloped deck fascia.
  row=0;z0=-.43;step=.28 if not self.far else .52
  while z0<3.05:
   z1=z0+step;x=-BRX+(row%2)*.14
   while x<BRX-.03:
    right=min(BRX,x+self.r.uniform(.46,.76 if not self.far else 1.02));a=x+.013;b=right-.013
    if b-a>.06:
     za=max(z0,zouter(a)+.045 if abs(a)<=OUTA else -.44);zb=max(z0,zouter(b)+.045 if abs(b)<=OUTA else -.44)
     ta=min(z1-.018,deck(a)-.15);tb=min(z1-.018,deck(b)-.15)
     # avoid crossing the open inner envelope or the wedge outer rim at midpoints
     mid=(a+b)*.5;lo_mid=zouter(mid)+.043 if abs(mid)<=OUTA else -.44
     if ta-za>.064 and tb-zb>.064 and min(ta,tb)>lo_mid+.03:
      za=max(za,lo_mid-.03);zb=max(zb,lo_mid-.03)
      for side in (-1,1):self.ext('Cut ashlar spandrel facing',[(a,za),(b,zb),(b,tb),(a,ta)],side*(BW+.035),.105,self.stone)
    x=right
   z0=z1;row+=1
  # Exact cambered deck slab, small crossfall, stone curb and parapet following it.
  N=60 if not self.far else 28
  for i in range(N):
   a=-BRX+2*BRX*i/N;b=-BRX+2*BRX*(i+1)/N
   self.ext('Cambered solid deck fascia',[(a,deck(a)-.16),(b,deck(b)-.16),(b,deck(b)),(a,deck(a))],0,BW*2+.04,self.cap)
   self.p('Paved bridge surface',[(a,-1.49,deck(a)+.006),(b,-1.49,deck(b)+.006),(b,1.49,deck(b)+.006),(a,1.49,deck(a)+.006)],[(0,1,2,3)],self.road)
   for side in (-1,1):
    self.ext('Bridge gutter edge',[(a,deck(a)),(b,deck(b)),(b,deck(b)+.07),(a,deck(a)+.07)],side*1.54,.18,self.cap)
  N=24 if not self.far else 12
  for i in range(N):
   a=-BRX+2*BRX*i/N+.009;b=-BRX+2*BRX*(i+1)/N-.009
   for side in (-1,1):
    for z,h in [(0,.32),(.34,.31)]:
     self.ext('Camber-following parapet blocks',[(a,deck(a)+z),(b,deck(b)+z),(b,deck(b)+z+h),(a,deck(a)+z+h)],side*(BW-.025),.32,self.stone)
    self.ext('Overhung dressed coping',[(a-.008,deck(a)+.65),(b+.008,deck(b)+.65),(b+.008,deck(b)+.78),(a-.008,deck(a)+.78)],side*(BW-.025),.45,self.cap)
  for side in (-1,1):
   for sy in (-1,1):
    self.box('Stone end termination pillar',side*(BRX-.10),sy*(BW-.02),deck(side*(BRX-.10))+.36,.40,.40,.72,self.stone)
    self.box('Pillar slab cap',side*(BRX-.10),sy*(BW-.02),deck(side*(BRX-.10))+.765,.53,.53,.13,self.cap)
 def make_terrain(self):
  self.group='02 • Winding creek banks and footpath'
  # Variable creek cross-section, actual slopes built as two separate banks.
  ny=156 if not self.far else 70;nx=27 if not self.far else 16
  for side in (-1,1):
   V=[];faces=[];cols=[]
   for i in range(ny+1):
    y=-18.0+47*i/ny;shore=center(y)+side*halfwidth(y)
    for j in range(nx+1):
     # finer spacing next to the riparian bank; joins inside the underlying water, no daylight gap
     x=shore+side*(16.0-abs(shore))*(j/nx)**1.32;z=terrain(x,y)
     if j==0:z=-.045
     v=(x,y,z);V.append(v);t=max(0,min(1,(j/nx)*4.0));f=.80+.19*sin(x*.93+y*.87)+.19*cos(x*.41-y*.32)+.095*sin(y*3.2+x*1.8)+.05*sin(x*6.7-y*4.1)
     # a damp exposed gravel toe and irregular grass shoulder colors
     a=np.array((.21,.187,.128))*(1-t)+np.array((.092,.173,.064))*t
     if abs(x-roadcx(side,y))<1.45 and y<18.9 or abs(y)<1.75 and abs(x)>BRX:a=np.array((.27,.26,.21))
     cols.append((*np.clip(a*f,.02,.6),1))
   for i in range(ny):
    for j in range(nx):
     a=i*(nx+1)+j;quad=(a,a+1,a+nx+2,a+nx+1);faces.append(quad if side>0 else tuple(reversed(quad)))
   me=bpy.data.meshes.new('Creek bank continuous slope');me.from_pydata(V,[],faces);me.update();me.materials.append(self.grass);o=bpy.data.objects.new('Creek bank continuous slope '+str(side),me);self.col(self.group).objects.link(o)
   C=me.color_attributes.new(name='bank_vertex_color',type='FLOAT_COLOR',domain='POINT')
   for a,c in zip(C.data,cols):a.color=c
   uv=me.uv_layers.new(name='Grass grain metric UV')
   for p in me.polygons:
    p.use_smooth=True
    for l in p.loop_indices:
     x,y,z=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(x/1.15,y/1.15)
   if not self.grass.node_tree.nodes.get('Bank palette'):
    n=self.grass.node_tree.nodes.new('ShaderNodeVertexColor');n.name='Bank palette';n.layer_name='bank_vertex_color';self.grass.node_tree.links.new(n.outputs['Color'],self.grass.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
  # road strips along each bank, independent continuation each side of junction, no coplanar crossing faces.
  for side in (-1,1):
   for ya,yb in [(-17.95,-1.48),(1.48,18.75)]:
    n=int((yb-ya)/(.25 if not self.far else .57))+1
    for i in range(n):
     a=ya+(yb-ya)*i/n;b=ya+(yb-ya)*(i+1)/n;ca=roadcx(side,a);cb=roadcx(side,b)
     self.p('Continuous cobbled creekside path',[(ca-1.25,a,2.242),(ca+1.25,a,2.242),(cb+1.25,b,2.242),(cb-1.25,b,2.242)],[(0,1,2,3)],self.road)
     for sign in (-1,1):
      # Low shaped stone verge follows the curve; ends tied to bridge paving, not an imaginary floating road.
      aa=ca+sign*1.29;bb=cb+sign*1.29
      v=[(aa-.10,a,2.188),(aa+.10,a,2.188),(bb+.10,b,2.188),(bb-.10,b,2.188),
         (aa-.10,a,2.30),(aa+.10,a,2.30),(bb+.10,b,2.30),(bb-.10,b,2.30)]
      self.p('Segmented natural verge curbstones',v,FACES,self.cap)
   # approach meets curved path on a T-type decorative junction; surface seam at x=±BRX.
   x0,x1=(BRX,16) if side>0 else (-16,-BRX)
   self.p('Approach paving',[(x0,-1.48,2.242),(x1,-1.48,2.242),(x1,1.48,2.242),(x0,1.48,2.242)],[(0,1,2,3)],self.road)
   for sy in (-1,1):self.box('Approach side stone edge',(x0+x1)/2,sy*1.55,2.238,x1-x0,.14,.115,self.cap)
  # Stone boulders and gravel, placed outside the opening region where they do not mask the bridge aperture.
  count=65 if self.far else 215
  for i in range(count):
   y=self.r.uniform(-17.5,27.7)
   if abs(y)<2.55:continue
   side=(-1 if i%2 else 1);x=center(y)+side*(halfwidth(y)+self.r.uniform(.07,1.35));z=max(-.015,terrain(x,y));r=self.r.uniform(.12,.52)
   self.rockshape('Natural boulders on sloping bank',x,y,z+.08,r*(1.1+self.r.random()*.65),r*self.r.uniform(.62,1.12),r*self.r.uniform(.36,.70),self.stone,i+4200)
  for i,(x,y,Rx,Ry,Rz) in enumerate([(-2.3,-7.8,.81,.57,.36),(1.72,-9.6,.67,.44,.29),(2.38,4.85,.82,.64,.37),(-1.8,8.9,.68,.58,.29),(.94,-4.55,.40,.38,.20)]):
   self.rockshape('Rounded partially emergent wet rocks',x,y,-.10,Rx,Ry,Rz,self.wet,4721+i)
  for i in range(105 if self.far else 365):
   y=self.r.uniform(-17.6,28.3)
   if abs(y)<2.8:continue
   side=(-1 if i%2 else 1);x=center(y)+side*(halfwidth(y)+self.r.uniform(.23,1.7));z=terrain(x,y)
   if abs(x-roadcx(side,y))<1.65:continue
   N=3 if self.far else 7
   for j in range(N):
    a=self.r.uniform(0,2*pi);L=self.r.uniform(.16,.49);r=self.r.uniform(.035,.15);u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0));P=Vector((x,y,z+.015));q=P+u*r+Vector((0,0,L));vtx=[tuple(P-v*.018),tuple(P+v*.018),tuple(q+u*.08)]
    self.p('Sedge and grass blades',vtx,[(0,1,2)],self.reed if j%3 else self.tip)
  # a narrow stone retaining wall behind walking route, only on steep rear bank.
  for side,ystart,yend in [(-1,4.2,6.9),(1,-8.7,-4.4)]:
   N=9 if self.far else 18
   for i in range(N):
    yc=ystart+(i+.5)*(yend-ystart)/N;x=roadcx(side,yc)+side*1.58;z=2.18
    for row in range(2):self.box('Dry laid shoulder retaining stones',x,yc,z+.16+row*.25,.36,(yend-ystart)/N-.018,.24,self.stone)
    self.box('Retaining wall coping',x,yc,z+.65,.44,(yend-ystart)/N-.012,.14,self.cap)
 def makewater(self):
  self.group='03 • Open creek water and visual flow detailing'
  nx=38 if not self.far else 18;ny=172 if not self.far else 78
  pts=[];F=[];co=[]
  for j in range(ny+1):
   y=-18.0+47*j/ny;h=halfwidth(y);c=center(y)
   for i in range(nx+1):
    u=-1+2*i/nx;x=c+(h+.035)*u;pts.append((x,y,waterz(x,y)))
    # darker clear-water central channel, warm shallow gravel reflection near banks.
    a=abs(u)**2.6;k=.92+.064*sin(x*2+y*.85)+.036*sin(3.3*x+1.7*y)
    color=(.037+.088*a,.096+.075*a,.090+.046*a,1);co.append(tuple(v*k if i<3 else v for i,v in enumerate(color)))
  for j in range(ny):
   for i in range(nx):
    k=j*(nx+1)+i;F.append((k,k+1,k+nx+2,k+nx+1))
  # underlying bed; visible through the weak transmission layer and shallows.
  me=bpy.data.meshes.new('Creek bed under water');me.from_pydata([(x,y,-.37+.028*sin(x*2+y)) for x,y,z in pts],[],F);me.update();me.materials.append(self.rock);o=bpy.data.objects.new('Continuous creek bed',me);self.col(self.group).objects.link(o)
  me=bpy.data.meshes.new('Water surface with ripple displacement');me.from_pydata(pts,[],F);me.update();me.materials.append(self.water);o=bpy.data.objects.new('Creek water • continuous open surface',me);self.col(self.group).objects.link(o)
  uv=me.uv_layers.new(name='Flow direction UV');col=me.color_attributes.new(name='water_tint',type='FLOAT_COLOR',domain='POINT')
  for a,b in zip(col.data,co):a.color=b
  for p in me.polygons:
   p.use_smooth=True
   for l in p.loop_indices:
    x,y,z=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=(x/2.6,y/3.2)
  for obj in [me]:
   pass
  # Fine pale wake lines at partially emergent stones, all physically above surface.
  ROCK=[(-2.3,-7.8,.81,.57),(1.72,-9.6,.67,.44),(2.38,4.85,.82,.64),(-1.8,8.9,.68,.58),(.94,-4.55,.40,.38)]
  for x,y,rx,ry in ROCK:
   for side in (-1,1):
    if side!=(1 if x<0 else -1):continue
    N=7 if self.far else 13;v=[]
    for j in range(N):
     t=j/(N-1);xx=x+side*(rx*.80+.35*rx*sin(t*pi));yy=y+ry*.45+t*(ry*1.45+.38);width=.009*sin(pi*t)**.65+.0018
     for dx in (-width,width):
      a=xx+dx;v.append((a,yy,waterz(a,yy)+.014))
    self.p('Fine downstream wake lines',v,[(2*j,2*j+1,2*j+3,2*j+2) for j in range(N-1)],self.foam)
 def village(self):
  # Reuse two independently verified PA36 distance façades ONLY for distant scale.
  # They are optional scenic context and NOT new building designs.
  assert HOUSE.exists()
  before=set(self.S.objects);bpy.ops.import_scene.gltf(filepath=str(HOUSE));new=[o for o in self.S.objects if o not in before];groups={}
  for a in ('A ·','C ·'):
   obs=[o for o in new if o.type=='MESH' and o.name.startswith(a)];pts=[o.matrix_world@Vector(q) for o in obs for q in o.bound_box];lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
   groups[a]=(obs,lo,hi)
  keep=set()
  for a,(obs,lo,hi) in groups.items():
   center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
   T=Matrix.Translation(Vector((-12.55,11.15,2.33) if a=='A ·' else (12.5,11.1,2.33)))@Matrix.Rotation(math.radians(5 if a=='A ·' else -8),4,'Z')@Matrix.Translation(-center)
   for o in obs:
    m=o.matrix_world.copy();o.parent=None;o.matrix_world=T@m
    for c in list(o.users_collection):c.objects.unlink(o)
    self.col('04 • Two existing PA36 distant cottage façades').objects.link(o);o.name='Existing cottage scale context '+o.name;keep.add(o)
  for o in new:
   if o not in keep:bpy.data.objects.remove(o,do_unlink=True)
  # Small flat garden pads under the existing facade assets, well outside through-path.
  self.group='02 • Winding creek banks and footpath'
  for side in (-1,1):self.box('Small cottage stone apron',side*12.55,11.17,2.28,6.5,5.8,.11,self.cap)
 def conifers(self):
  self.group='05 • Original decorative trees'
  for x,y,H,W in [(-12.6,4.9,5.9,1.62),(12.65,5.2,5.7,1.45),(-10.9,-9.2,4.9,1.26),(10.7,-9.8,5.3,1.47),(-10.0,15.1,7.4,1.95),(10.4,15.0,6.8,1.76),(-8.8,20.4,6.5,1.8),(-12.4,24.5,7.2,1.56),(-4.8,27.0,6.3,1.67),(9.4,21.4,6.2,1.6),(13.7,24.5,6.9,1.57),(-.1,27.9,5.2,1.42)]:
   z=terrain(x,y)
   for j in range(5):self.beam('Tapered fir trunk',(x,y,z+H*j/5),(x,y,z+H*(j+1)/5),.12*(1-.82*j/4),self.wood,N=8)
   J=10 if self.far else 13
   for j in range(J):
    h=z+H*(.15+.80*j/(J-1));rad=W*(1-.92*j/(J-1));N=8 if self.far else 12
    for k in range(N):
     a=2*pi*(k/N+j*.22);u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0));P=Vector((x,y,h));Q=P+u*rad*(.82+.20*sin(j*2+k*3)) +Vector((0,0,-.20*rad))
     for f in [.37,.68,1] if self.far else [.25,.46,.68,.89,1]:
      O=P+(Q-P)*f;L=rad*(.36-.10*f);width=L*(.60 if self.far else .51);b=O-u*L*.22;tip=O+u*L;up=Vector((0,0,.10*rad+.025));ring=[b-v*width*.35,O-v*width,tip-v*width*.10,tip+v*width*.11,O+v*width,b+v*width*.35];V=[tuple(q) for q in ring]+[tuple(O+up),tuple(O-up*.30)];n=len(ring)
      self.p('Pointed evergreen sprays',V,[(q,(q+1)%n,n) for q in range(n)]+[((q+1)%n,q,n+1) for q in range(n)],self.fir if (j+k)%4 else self.fir2)
 def finalize(self):
  for (g,n,m),(v,f) in self.parts.items():
   me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.validate(verbose=False);me.update();me.materials.append(m)
   o=bpy.data.objects.new(g+' | '+n+' | '+m.name,me);self.col(g).objects.link(o)
   if m in self.tex:
    scale=self.tex[m];uv=me.uv_layers.new(name='World measured projection')
    for p in me.polygons:
     ax=max(range(3),key=lambda i:abs(p.normal[i]))
     for l in p.loop_indices:
      c=me.vertices[me.loops[l].vertex_index].co;uv.data[l].uv=tuple(c[i]/scale for i in range(3) if i!=ax)
   if any(t in n for t in ('voussoirs','Cut ashlar','parapet blocks','Overhung dressed','Pillar','retaining stones','termination pillar','gutter edge')) and not self.far:
    b=o.modifiers.new('Weather-worn stone edge','BEVEL');b.width=.014;b.segments=2
   if 'rocks' in n or 'boulders' in n:
    for p in me.polygons:p.use_smooth=True
  bpy.context.view_layer.update();bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
 def build(self):
  self.bridge();self.make_terrain();self.makewater();self.conifers();self.village();self.finalize()
 def camera_light(self):
  S=self.S;C=self.col('06 • Photography only')
  def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
  def light(n,t,p,target,pow,col,size):
   L=bpy.data.lights.new(n,t);L.energy=pow;L.color=col;o=bpy.data.objects.new(n,L);C.objects.link(o);o.location=p
   if t=='SUN':L.angle=size
   else:L.shape='DISK';L.size=size
   aim(o,target);return o
  sun=light('Afternoon mountain key','SUN',(-10,-13,25),(0,2,0),2.75,(1,.89,.73),.11)
  sky=light('Soft broad mountain sky','AREA',(5,-7,15),(0,0,0),670,(.72,.85,1),12)
  light('Subtle reflected daylight into arch','AREA',(-2.8,-5.2,1.45),(0,0,1.85),136,(.78,.88,.97),3.0)
  W=bpy.data.worlds.new('Quiet mountain sky');W.use_nodes=True;S.world=W;N=W.node_tree.nodes;L=W.node_tree.links;bg=N.get('Background');bg.inputs[0].default_value=(.58,.73,.88,1);bg.inputs[1].default_value=.49
  sk=N.new('ShaderNodeTexSky');sk.sky_type='NISHITA';sk.sun_disc=False;sk.sun_elevation=.42;sk.sun_rotation=2.2;sk.air_density=1.0
  bg2=N.new('ShaderNodeBackground');L.new(sk.outputs[0],bg2.inputs[0]);bg2.inputs[1].default_value=.19
  path=N.new('ShaderNodeLightPath');mix=N.new('ShaderNodeMixShader');L.new(path.outputs['Is Camera Ray'],mix.inputs[0]);L.new(bg.outputs[0],mix.inputs[1]);L.new(bg2.outputs[0],mix.inputs[2]);L.new(mix.outputs[0],N.get('World Output').inputs[0])
  def cam(name,p,t,lens):
   d=bpy.data.cameras.new(name);d.lens=lens;d.clip_end=150;d.clip_start=.035;o=bpy.data.objects.new(name,d);C.objects.link(o);o.location=p;aim(o,t);return o
  cams=[cam('01 Creek village wide',(11.0,-23.5,10.0),(0,4.2,2.65),32),cam('02 Open arch from bank',(2.1,-8.25,1.12),(0,0.25,1.95),30),cam('03 Stone road shoulder',(11.75,-7.6,6.1),(0,1.3,2.0),29)]
  S.camera=cams[0];S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.max_bounces=6;S.cycles.sample_clamp_indirect=2;S.cycles.use_denoising=False;S.render.resolution_x=1120;S.render.resolution_y=700;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94;S.view_settings.view_transform='AgX';S.view_settings.exposure=.15
  self.cameras=cams
 def export(self):
  S=self.S
  for o in S.objects:o.select_set(o.type=='MESH')
  n='Creek-Arch-LOD1.glb' if self.far else 'Creek-Arch-LOD0.glb'
  bpy.ops.export_scene.gltf(filepath=str(R/n),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
  if not self.far:
   bpy.ops.wm.save_as_mainfile(filepath=str(R/'Creek-Arch-editable.blend'),compress=True)
# Output models and editable master first. Rendering independently allows geometry audit before publishing artifacts.
for far in (True,False):
 b=Build(far);b.build()
 if not far:b.camera_light()
 b.export()
