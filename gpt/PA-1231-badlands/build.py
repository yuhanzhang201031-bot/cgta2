import bpy, pathlib, math, random,json
from mathutils import Vector
from math import sin,cos,pi,exp,sqrt
P=pathlib.Path(__file__).resolve().parent;S=P/'src';O=P/'pack'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
art=bpy.data.collections.new('Ocher Rim • standalone fictional geology');sc.collection.children.link(art)
stage=bpy.data.collections.new('Cameras and lighting');sc.collection.children.link(stage)
def texmat(name,prefix,strength=.72):
 m=bpy.data.materials.new(name);m.use_nodes=True;nd=m.node_tree.nodes;lk=m.node_tree.links;b=nd.get('Principled BSDF')
 for suf,inp in [('color','Base Color'),('normal','Normal'),('rough','Roughness')]:
  t=nd.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(S/(prefix+'-'+suf+'.jpg')),check_existing=True);t.image.colorspace_settings.name='sRGB' if inp=='Base Color' else 'Non-Color'
  if inp=='Normal':
   nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=strength;lk.new(t.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs['Normal'],b.inputs[inp])
  else:lk.new(t.outputs['Color'],b.inputs[inp])
 return m
rock=texmat('Ochre beds · sandstone scan + original strata','strata',.68);earth=texmat('Dry sheets and sandy wash · baked scan mix','desert',.86)
def mat(name,c,r=.89):
 m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;return m
scrubm=[mat('Dry scrub '+str(i),c) for i,c in enumerate([(.16,.20,.085),(.25,.249,.12),(.098,.136,.05),(.31,.25,.111),(.24,.17,.081),(.135,.095,.049),(.25,.165,.076)])]
class Mesh:
 def __init__(self,n,mats):self.n=n;self.mats=mats;self.v=[];self.f=[];self.uv=[];self.mi=[]
 def p(self,co,uv=(0,0)):self.v.append(tuple(co));self.uv.append(tuple(uv));return len(self.v)-1
 def face(self,ix,mi=0):self.f.append(tuple(ix));self.mi.append(mi)
 def build(self,smooth=False):
  d=bpy.data.meshes.new(self.n);d.from_pydata(self.v,[],self.f);d.update();o=bpy.data.objects.new(self.n,d);art.objects.link(o)
  for m in self.mats:d.materials.append(m)
  for f,i in zip(d.polygons,self.mi):f.material_index=i;f.use_smooth=smooth
  u=d.uv_layers.new();u.data.foreach_set('uv',[a for l in d.loops for a in self.uv[l.vertex_index]])
  return o
def g(x,y):
 wash=2.1*sin(y*.37+.4)+.4*sin(y*.91)
 dist=abs(x-wash)
 slope=.025*max(0,y-13)**1.35+.045*max(0,abs(x)-9)**1.15
 return .10*sin(x*.55+y*.4)+.053*cos(y*.87-x*.4)+.044*sin(x*1.22+y*1.56)+.014*sin(x*5.2+y*3.4)+slope+.067*min(1,(dist/2.2)**2)
G=Mesh('Dry wash and windswept stony sheets',[earth]);nx,ny=110,134
for i in range(nx+1):
 for j in range(ny+1):
  x=-14+28*i/nx;y=-9+34*j/ny;G.p((x,y,g(x,y)),((x+14)/28,(y+9)/34))
for i in range(nx):
 for j in range(ny):
  a=i*(ny+1)+j;G.face((a,a+ny+1,a+ny+2,a+1))
G.build(True)
cliffs=[# name, x, y, radius X, radius Y, height, ring style, angular seed
 ('Western cap',-5.6,4.6,5.9,4.75,7.6,0,134),
 ('Split-rib mesa',1.8,9.5,5.8,4.3,6.2,1,92),
 ('Detached pillar',6.2,2.8,2.65,2.11,5.2,2,371),
 ('Rear broad terrace',-2.9,17.8,7.0,4.9,5.6,1,439),
 ('Eastern eroded rim',10.1,13.5,5.2,4.0,4.5,0,198),
 ('Distant copper shoulder',-11.8,16.0,5.2,4.3,4.8,1,78)]
# Geological steps model differential erosion by bed, with subtle thin recessed seams and broad talus.
# Unequal terrace profiles, steep beds and just a few hard eroded shelf interruptions.
profile=[(0,1.00),(.035,.92),(.09,.78),(.14,.64),(.19,.555),(.225,.51),(.33,.503),(.42,.494),(.56,.478),(.69,.463),(.81,.448),(.94,.425),(.981,.409),(1,.391)]
def interp(t,params):
 for j in range(1,len(params)):
  a,b=params[j-1],params[j]
  if t<=b[0]:return a[1]+(b[1]-a[1])*((t-a[0])/(b[0]-a[0]))
 return params[-1][1]
def formation(spec):
 name,x,y,rx,ry,H,typ,seed=spec;r=random.Random(seed);basez=g(x,y)-.09;N=96 if name in ('Western cap','Split-rib mesa','Detached pillar') else 56
 m=Mesh('Stratified '+name,[rock]);phase=r.random()*2*pi;phase2=r.random()*2*pi;angG=[(r.random()*2*pi,r.uniform(.025,.115),r.uniform(.040,.16)) for _ in range(18)]
 # Profile variations favor plateau width or a column with talus rather than scaled duplicate towers.
 rows=[];old=None
 shelves=[(.31+r.uniform(-.055,.055),.026),(.58+r.uniform(-.07,.08),.031),(.84+r.uniform(-.055,.06),.018)]
 # Most face slopes nearly vertical. The few resistant shelves have narrow physical lips, not rounded bulging layers.
 resolution=54 if N==96 else 32
 levels=sorted(set([a[0] for a in profile]+[i/resolution for i in range(resolution+1)]+[max(.23,min(.98,v+off)) for v,dep in shelves for off in (-.024,-.009,-.002,.005,.014)]))
 control=[r.uniform(-.17,.16) for _ in range(15)]
 for j,t in enumerate(levels):
  r0=interp(t,profile)
  ring=[];T=t
  for i in range(N+1):
   a=2*pi*i/N;A=a
   c=(a/(2*pi)%1)*len(control);c0=int(c)%len(control);f=c-int(c);corner=control[c0]*(1-f)+control[(c0+1)%len(control)]*f
   shape=1+.14*sin(3*a+phase)+.08*cos(5*a+phase2)+corner+.022*sin(17*a+phase)
   if typ==1:shape*=1+.09*cos(2*a+phase)
   # vertically sustained erosion grooves and angled outcrops; deepest in the vertical walls.
   gully=0
   for center,wd,d in angG:
    da=abs((a-center+pi)%(2*pi)-pi);gully+=d*exp(-(da/wd)**2)*(.25+.75*min(1,t*4))
   shape-=gully*(.45+.55*sin(pi*t)**2)*(.83+.17*sin(t*9+a*2)**2)
   # Worn irregular bed edges, not perfectly circular terraces.
   wiggle=.009*sin(14*a+t*17+phase)+.014*cos(31*a+t*13+phase2)+.009*sin(6*a+j*.9)+(.007 if t>.22 else .026)*sin(33*a+t*38+phase)
   lip=0
   for s0,dep in shelves:
    tv=t-s0+.005*sin(7*a+phase)+.009*sin(3*a)
    lip+=dep*max(0,1-abs(tv)/.013)*(.58+.42*sin(2*a+phase)**2)
   if typ==1:rf=r0*(1+.31*min(1,t*3))
   elif typ==2:rf=r0*(1-.43*t)+.018*sin(pi*t)
   else:rf=r0
   rf=max(.06,rf*shape+wiggle+lip)
   offsetx=rx*.055*sin(t*4.3+phase)*t;offsety=ry*.045*cos(t*4.8+phase2)*t
   xx=x+rx*rf*cos(a)+offsetx;yy=y+ry*rf*sin(a)+offsety
   z=basez+H*t+(.023+.043*sin(pi*t))*sin(5*a+phase)+(.018+.038*t)*cos(9*a+phase2)
   if j==0:z=g(xx,yy)-.055
   # subtle upward protruding broken cap edge
   if t>.97:z+=H*.024*(sin(4*a+phase)+.22*sin(15*a+phase2))*((t-.97)/.03)
   vt=(t if t<.225 else .225+(t-.225)*(.80+.18*(seed%7)/6))
   vt+=.0045*sin(3*a+phase)*max(0,min(1,(t-.225)*8))
   ring.append(m.p((xx,yy,z),(i/N*(2.3 if typ!=2 else 1.3),vt)))
  rows.append(ring)
 for i in range(len(rows)-1):
  for j in range(N):m.face((rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]))
 # broad weathered summit with varying thickness and soft profile; connect several inner rings.
 prev=rows[-1]
 for k in [0.65,.30,.10]:
  now=[]
  for i,v in enumerate(prev):
   q=Vector(m.v[rows[-1][i]]);z=basez+H*(.995+.008*sin(i*.19+phase)+.013*(1-k));xx=x+(q.x-x)*k;yy=y+(q.y-y)*k;now.append(m.p((xx,yy,z),(i/N*2.3,1-.018*(1-k))))
  for i in range(N):m.face((prev[i],prev[i+1],now[i+1],now[i]))
  prev=now
 c=m.p((x,y,basez+H*1.008),(.5,.988))
 for i in range(N):m.face((prev[i],prev[i+1],c))
 return m.build(True)
from mathutils.bvhtree import BVHTree
cliffobjs=[formation(s) for s in cliffs]
surface_bvhs=[BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]) for o in cliffobjs]
def footheight(x,y):
 z=g(x,y);base=z
 for b in surface_bvhs:
  hit,*_=b.ray_cast(Vector((x,y,20)),Vector((0,0,-1)),22)
  if hit is not None:z=max(z,hit.z)
 return z if z-base<1.65 else None
r=random.Random(35051)
# Small pebbles, broken sandstone flakes and large fallen boulders as independent baked-scan shapes.
fragments=Mesh('Talus · broken flakes, gravel and worn stones',[rock])
def stone(x,y,rx,ry,ht,ang,seed,large=False,zbase=None):
 rng=random.Random(seed);N=rng.choice([5,6,7,8]) if not large else rng.choice([9,11,12]);base=(g(x,y) if zbase is None else zbase)-ht*.07;bands=[];offset=rng.random()*pi*2;u0=rng.random()*8;v0=rng.uniform(.29,.88);jitter=[rng.uniform(.74,1.24) for _ in range(N)]
 K=3 if large else 2
 for l in range(K):
  radii=[.78,1,.61] if large else [1,.72];rr=radii[l];row=[];z=(l/K)*ht
  for i in range(N):
   a=2*pi*i/N+offset;xx=x+(cos(a)*rx*cos(ang)-sin(a)*ry*sin(ang))*rr*jitter[i]+rx*.11*sin(l+ang)*l/K;yy=y+(cos(a)*rx*sin(ang)+sin(a)*ry*cos(ang))*rr*jitter[i]+ry*.08*cos(l+ang)*l/K
   zz=base+z+ht*.09*rng.uniform(-1,1)
   row.append(fragments.p((xx,yy,zz),(u0+i/N*.13,v0+l/K*.095)))
  bands.append(row)
 for l in range(K-1):
  for i in range(N):fragments.face([bands[l][i],bands[l][(i+1)%N],bands[l+1][(i+1)%N],bands[l+1][i]])
 top=fragments.p((x+rx*.12*cos(ang),y+ry*.10*sin(ang),base+ht),(u0+.06,v0+.10))
 for i in range(N):fragments.face([bands[-1][i],bands[-1][(i+1)%N],top])
def nearrock(x,y):
 for _name,cx,cy,rx,ry,H,typ,seed in cliffs:
  if ((x-cx)/rx)**2+((y-cy)/ry)**2<.85:return True
 return False
for i in range(1120):
 if i%3:
  c=r.choice(cliffs[:4]);a=r.uniform(0,2*pi);x=c[1]+c[3]*r.uniform(.88,1.36)*cos(a);y=c[2]+c[4]*r.uniform(.90,1.36)*sin(a)
 else:x=r.uniform(-12.8,12.8);y=r.uniform(-8.4,16.4)
 if abs(x)>13.5 or y>24.5 or y<-8.5 or nearrock(x,y):continue
 rx=r.uniform(.018,.075)*(r.uniform(1.2,2.7) if i%10==0 else 1);ry=rx*r.uniform(.56,1.10);ht=rx*r.uniform(.3,.80);stone(x,y,rx,ry,ht,r.uniform(-pi,pi),i)
for i in range(95):
 c=r.choice(cliffs[:4]);a=r.uniform(0,2*pi);x=c[1]+c[3]*r.uniform(.96,1.25)*cos(a);y=c[2]+c[4]*r.uniform(.96,1.25)*sin(a)
 if abs(x)>13.2 or y>23.5 or y<-8.3 or nearrock(x,y):continue
 rx=r.uniform(.115,.45)*(1.7 if i%12==0 else 1);ry=rx*r.uniform(.51,1.15);ht=rx*r.uniform(.43,.90);stone(x,y,rx,ry,ht,r.uniform(-pi,pi),5000+i,True)
# A few larger foreground fallen fragments broken irregularly; no repeated identical rocks.
for i,(x,y,rx,ry,ht) in enumerate([(2.85,-4.5,.44,.31,.28),(3.8,-2.1,.28,.18,.20),(-1.5,-4.4,.62,.42,.34),(5.2,-5.15,.21,.15,.10),(-2.85,-1.8,.38,.29,.24)]):
 if not nearrock(x,y):stone(x,y,rx,ry,ht,1.7*i,9000+i,True)
for i in range(730):
 c=r.choice(cliffs[:4]);a=r.uniform(0,2*pi);rr=r.uniform(.61,1.12);x=c[1]+c[3]*rr*cos(a);y=c[2]+c[4]*rr*sin(a)
 if abs(x)>13.3 or y>24.5 or y<-8.3:continue
 z=footheight(x,y)
 if z is None:continue
 rx=r.uniform(.027,.103)*(r.uniform(1.25,2.4) if i%15==0 else 1.0);ry=rx*r.uniform(.55,1);ht=rx*r.uniform(.35,.79)
 stone(x,y,rx,ry,ht,r.uniform(-pi,pi),13000+i,False,z)
fragments.build(False)
# Sparse original xeric shrubs: branching twig silhouettes, olive leaves and tan dry growth.
shrub=Mesh('Sparse grey-green and straw scrub',[*scrubm])
def stick(A,B,radius,mi,N=4):
 A=Vector(A);B=Vector(B);D=(B-A).normalized();S=D.cross(Vector((0,0,1)))
 if S.length<.05:S=D.cross(Vector((1,0,0)))
 S.normalize();T=D.cross(S).normalized();r0=[];r1=[]
 for j in range(N):
  a=2*pi*j/N;C=S*cos(a)+T*sin(a);r0.append(shrub.p(A+C*radius));r1.append(shrub.p(B+C*radius*.35))
 for j in range(N):shrub.face((r0[j],r0[(j+1)%N],r1[(j+1)%N],r1[j]),mi)
for i in range(92):
 x,y=([(1.15,-5.9),(4.9,-5.1),(2.25,-3.95),(-1.48,-4.2),(6.1,-2.1)][i] if i<5 else (r.uniform(-12.3,12.3),r.uniform(-7.8,17.5)))
 if nearrock(x,y) or (i>=5 and abs(x-(2.1*sin(y*.37+.4)+.4*sin(y*.91)))<r.uniform(.25,1.05)) or (i%3==0 and y>10):continue
 base=Vector((x,y,g(x,y)));rad=r.uniform(.29,.41) if i<5 else r.uniform(.15,.38);H=rad*r.uniform(.85,1.35);branch_count=r.randint(6,10)
 for j in range(branch_count):
  a=2*pi*j/branch_count+r.uniform(-.4,.4);D=Vector((cos(a),sin(a),0));S0=Vector((-sin(a),cos(a),0));h0=H*r.uniform(.36,1.05);l=rad*r.uniform(.65,1.22);B=base+D*l*.23+Vector((0,0,h0*.53));E=base+D*l*.91+Vector((0,0,h0));stick(base,B,r.uniform(.004,.009),5);stick(B,E,r.uniform(.002,.004),6)
  for k in range(4):
   t=.17+k*.19;Q=B.lerp(E,t);sg=r.choice([-1,1]);U=S0*sg*r.uniform(.3,1)+D*r.uniform(.15,.6);U.normalize();Rr=Q+U*l*r.uniform(.13,.31)+Vector((0,0,h0*.15));stick(Q,Rr,.0019,6,3)
   for m in range(r.randint(1,2)):
    u=Q.lerp(Rr,r.uniform(.42,.95));a2=a+r.uniform(-pi,pi);D2=Vector((cos(a2),sin(a2),r.uniform(-.08,.36))).normalized();S2=Vector((-sin(a2),cos(a2),0));e=r.uniform(.025,.055);w=e*r.uniform(.12,.24)
    q1=u+D2*e*.55+S2*w;q2=u+D2*e*.56-S2*w;tip=u+D2*e+Vector((0,0,e*.07));shrub.face([shrub.p(u),shrub.p(q1),shrub.p(tip),shrub.p(q2)],r.randrange(5))
shrub.build(False)
# Presentation stages: no geographic map reference or simulated navigation.
world=bpy.data.worlds.new('High dry sky');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');nds=world.node_tree.nodes;lks=world.node_tree.links;coords=nds.new('ShaderNodeTexCoord');sep=nds.new('ShaderNodeSeparateXYZ');lks.new(coords.outputs['Normal'],sep.inputs[0]);mapper=nds.new('ShaderNodeMapRange');mapper.inputs['From Min'].default_value=0;mapper.inputs['From Max'].default_value=.65;lks.new(sep.outputs['Z'],mapper.inputs['Value']);ramp=nds.new('ShaderNodeValToRGB');lks.new(mapper.outputs['Result'],ramp.inputs[0]);lks.new(ramp.outputs['Color'],bg.inputs['Color'])
sunD=bpy.data.lights.new('Dry sun','SUN');sun=bpy.data.objects.new('Dry sun',sunD);stage.objects.link(sun)
def area(n,loc,aim,power,size,c):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=c;o=bpy.data.objects.new(n,d);stage.objects.link(o);o.location=loc;o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler();return o
skyfill=area('Warm wall bounce',(-9,-8,8),(0,5,2),800,9,(.86,.8,.72));amber=area('Evening sandstone rim',(9,3,6),(-1,4,2),0,6,(1,.49,.21))
camd=bpy.data.cameras.new('Badland view');cam=bpy.data.objects.new('Badland view',camd);stage.objects.link(cam);sc.camera=cam
def pose(loc,aim,mm):cam.location=loc;cam.rotation_euler=(Vector(aim)-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=mm
def day():
 ramp.color_ramp.elements[0].color=(.75,.83,.93,1);ramp.color_ramp.elements[1].color=(.27,.48,.8,1);bg.inputs[1].default_value=.65;sunD.energy=2.95;sunD.color=(1,.91,.77);sunD.angle=.065;sun.rotation_euler=Vector((.58,.5,-.77)).to_track_quat('-Z','Y').to_euler();skyfill.data.energy=1000;amber.data.energy=0;sc.view_settings.exposure=.06
def dusk():
 ramp.color_ramp.elements[0].color=(.71,.51,.38,1);ramp.color_ramp.elements[1].color=(.20,.27,.54,1);bg.inputs[1].default_value=.40;sunD.energy=2.15;sunD.color=(1,.56,.24);sunD.angle=.12;sun.rotation_euler=Vector((-.89,.23,-.29)).to_track_quat('-Z','Y').to_euler();skyfill.data.energy=180;amber.data.energy=850;sc.view_settings.exposure=.0
sc.render.engine='CYCLES';sc.cycles.samples=52;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_min_samples=16;sc.cycles.adaptive_threshold=.037;sc.cycles.use_denoising=False;sc.cycles.max_bounces=6;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.resolution_x=1030;sc.render.resolution_y=680;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.view_settings.view_transform='AgX'
day();pose((3.70,-8.35,2.11),(-.2,6.75,3.10),30)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'OcherRim.blend'),compress=True)
for o in bpy.context.selected_objects:o.select_set(False)
for o in art.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(O/'OcherRim.glb'),use_selection=True,export_yup=True)
for name,l,loc,aim,mm in [('01-sunlit-beds',day,(3.70,-8.35,2.11),(-.2,6.75,3.10),30),('02-afterglow',dusk,(-.55,-6.95,1.78),(1.2,7.2,3.10),30)]:
 l();pose(loc,aim,mm);sc.render.filepath=str(O/(name+'.jpg'));bpy.ops.render.render(write_still=True)
