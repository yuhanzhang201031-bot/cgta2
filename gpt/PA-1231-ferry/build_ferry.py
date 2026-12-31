import bpy, math, pathlib, json, random, struct,hashlib
from mathutils import Vector
from math import pi,sin,cos,sqrt,atan2
P=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
def mat(name,col,metal=0,rough=.4,coat=0,trans=0,em=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*col,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.20),('Transmission Weight',trans),('Emission Color',(*col,1)),('Emission Strength',em)]:s.inputs[k].default_value=v
 return m
ivory=mat('Ivory enamel passenger cabin',(.68,.70,.65),.16,.30,.25)
navy=mat('Deep ocean teal coating',(.025,.13,.17),.37,.32,.28)
stripe=mat('Warm copper-orange scenic stripe',(.67,.19,.062),.25,.32,.18)
roof=mat('Satin pearl roof shell',(.71,.73,.69),.18,.34,.18)
silver=mat('Satin stainless trim',(.41,.46,.48),.81,.30,.1)
rail=mat('Brushed thin handrail',(.35,.41,.42),.78,.26,.13)
rubber=mat('Charcoal gasket',(.021,.025,.026),0,.54)
dark=mat('Deep under-deck design shade',(.048,.07,.073),.18,.48)
glass=mat('Passenger tinted glazing',(.062,.119,.14),0,.14,.30,.87)
glass2=mat('Outdoor tinted glass',(.27,.47,.50),0,.13,.32,.91)
wood=mat('Warm weathered timber scenic deck',(.34,.20,.09),0,.63)
bench=mat('Warm brown seat scenic dressing',(.22,.105,.048),0,.58)
fabric=mat('Muted petrol outdoor cushion',(.037,.145,.16),0,.65)
warm=mat('Warm cafe cabin visual glow',(.62,.49,.30),0,.62,em=.12)
life=mat('Orange visual float ring',(.77,.18,.035),0,.49,.12)
light=mat('Warm roof-side fixture',(.73,.57,.32),0,.38,em=.5)
# Original texture inputs, embedded, no external or brand-derived source.
rng=random.Random(871231)
rough=bpy.data.images.new('Original enamel fine roughness',width=256,height=256,alpha=True);rough.colorspace_settings.name='Non-Color'
px=[];rows=[rng.uniform(-.022,.022) for i in range(256)]
for v in range(256):
 for u in range(256):
  r=max(.17,min(.45,.30+rows[v]+rng.uniform(-.04,.04)+.012*cos(u*.14+v*.08)))
  px.extend((r,r,r,1))
rough.pixels.foreach_set(px);rough.pack()
for m in (ivory,navy,roof,stripe,silver):
 n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=rough;m.node_tree.links.new(n.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'])
decktex=bpy.data.images.new('Original deck artwork plank colour',width=512,height=512,alpha=True)
px=[];tones=[rng.uniform(.82,1.18) for _ in range(16)]
for y in range(512):
 for x in range(512):
  q=y%32;v=(.77+.10*cos(x*.15+sin(y*.06)*1.6)+.06*rng.random())*tones[y//32]
  if q in (0,1):v*=.45
  # scenic irregular seams only; not an engineering layout.
  if ((x+103*(y//32))%253)<2:v*=.62
  px.extend((min(.7,.51*v),min(.55,.31*v),min(.3,.15*v),1))
decktex.pixels.foreach_set(px);decktex.pack()
n=wood.node_tree.nodes.new('ShaderNodeTexImage');n.image=decktex;wood.node_tree.links.new(n.outputs['Color'],wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
COL=None
texmat=(ivory,navy,roof,stripe,silver,wood)
def mesh(n,vs,fs,m,smooth=False):
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(n,me);COL.objects.link(o);o.data.materials.append(m)
 if smooth:
  for f in me.polygons:f.use_smooth=True
 if m in texmat:
  uv=me.uv_layers.new(name='VisualUV')
  for f in me.polygons:
   ax=max(range(3),key=lambda a:abs(f.normal[a]));axes=[i for i in range(3) if i!=ax]
   if m==wood:axes=[0,1]
   for j in f.loop_indices:
    p=me.vertices[me.loops[j].vertex_index].co
    uv.data[j].uv=(p[axes[0]]*(.27 if m==wood else .75),p[axes[1]]*(.27 if m==wood else .75))
 return o
def cube(n,c,d,m,b=0):
 x,y,z=[a/2 for a in d];vs=[(c[0]+i*x,c[1]+j*y,c[2]+k*z) for k in(-1,1) for j in(-1,1) for i in(-1,1)]
 fs=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
 o=mesh(n,vs,fs,m)
 if b:
  bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Soft edge','BEVEL');mod.width=b;mod.segments=2;bpy.ops.object.modifier_apply(modifier=mod.name)
  try:mo=o.modifiers.new('Weighted normal','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mo.name)
  except:pass
 return o
def ring(n,a,b,m,rev=False,smooth=False):
 k=len(a);fs=[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
 return mesh(n,a+b,[tuple(reversed(f)) if rev else f for f in fs],m,smooth)
def cap(n,a,m,rev=False):
 p=tuple(sum(v[j] for v in a)/len(a) for j in range(3))
 f=[(len(a),k,(k+1)%len(a)) for k in range(len(a))]
 return mesh(n,a+[p],[tuple(reversed(q)) if rev else q for q in f],m)
def tube(n,p,q,r,m,seg=12):
 a=Vector(p);b=Vector(q);d=b-a
 if d.length<1e-5:return
 d.normalize();x=d.cross(Vector((0,0,1)))
 if x.length<.1:x=d.cross(Vector((0,1,0)))
 x.normalize();y=d.cross(x)
 vs=[tuple(u+r*(cos(2*pi*j/seg)*x+sin(2*pi*j/seg)*y)) for u in(a,b) for j in range(seg)]
 fs=[(i,(i+1)%seg,(i+1)%seg+seg,i+seg) for i in range(seg)]+[tuple(reversed(range(seg))),tuple(range(seg,2*seg))]
 return mesh(n,vs,fs,m,True)
def rr_ray(a,w,h,r):
 dx=cos(a);dy=sin(a);lo=0;hi=min(w/max(abs(dx),1e-9),h/max(abs(dy),1e-9))
 for k in range(17):
  t=(lo+hi)*.5;u=abs(t*dx)-w+r;v=abs(t*dy)-h+r
  if sqrt(max(0,u)**2+max(0,v)**2)+min(max(u,v),0)<=r:lo=t
  else:hi=t
 return lo*dx,lo*dy
def loop2(cx,cy,w,h,r,n):
 return [(cx+rr_ray(a*2*pi/n,w,h,r)[0],cy+rr_ray(a*2*pi/n,w,h,r)[1]) for a in range(n)]
def prism(n,c,w,h,z0,z1,r,m,steps=36,bevel=.045):
 ll=loop2(c[0],c[1],w,h,r,steps)
 low=[(x,y,z0) for x,y in ll];high=[(x,y,z1-bevel) for x,y in ll]
 inn=loop2(c[0],c[1],w-bevel,h-bevel,max(.015,r-bevel),steps)
 top=[(x,y,z1) for x,y in inn]
 ring(n+' satin fascia',low,high,m,smooth=True);ring(n+' shallow chamfer',high,top,m,smooth=True);cap(n+' top',top,m)
 return top
# A deliberately invented decorative silhouette, not naval-design data. 
# Entire underside is a visually closed simplified shell with no propulsion, structure or navigation.
def catmull(points,sub):
 o=[];N=len(points)
 for i in range(N):
  p0=Vector(points[(i-1)%N]);p1=Vector(points[i]);p2=Vector(points[(i+1)%N]);p3=Vector(points[(i+2)%N])
  for j in range(sub):
   t=j/sub;v=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);o.append(tuple(v))
 return o
outline=[(-5.45,0),(-5.40,-.92),(-4.82,-1.54),(-3.55,-1.67),(-1.35,-1.68),(1.65,-1.60),(3.55,-1.31),(5.14,-.83),(5.98,-.25),(6.23,0),(5.98,.25),(5.14,.83),(3.55,1.31),(1.65,1.60),(-1.35,1.68),(-3.55,1.67),(-4.82,1.54),(-5.40,.92)]
def contour(pts,z,sx=1,sy=1):
 return [(x*sx,y*sy,z+.14*max(0,min(1,(x-4.0)/2.2))) for x,y in pts]
def rail_path(name,points,near,zoffset=.76):
 for i in range(len(points)-1):
  p,q=points[i],points[i+1];tube(name+' top static rail',(p[0],p[1],p[2]+zoffset),(q[0],q[1],q[2]+zoffset),.027,rail,12 if near else 6)
  if near:tube(name+' lower scenic rail',(p[0],p[1],p[2]+zoffset*.47),(q[0],q[1],q[2]+zoffset*.47),.022,rail,8)
  tube(name+' post',p,(p[0],p[1],p[2]+zoffset),.025,rail,12 if near else 6)
 p=points[-1];tube(name+' final post',p,(p[0],p[1],p[2]+zoffset),.025,rail,12 if near else 6)
def torus_ring(n,c,near):
 # Small orange decorative float shape; no safety/operational rating.
 N=32 if near else 16;K=10 if near else 6;vs=[]
 for i in range(N):
  a=2*pi*i/N
  for j in range(K):
   b=2*pi*j/K;r=.215+.055*cos(b);vs.append((c[0]+r*cos(a),c[1]+.055*sin(b),c[2]+r*sin(a)))
 fs=[(i*K+j,i*K+(j+1)%K,((i+1)%N)*K+(j+1)%K,((i+1)%N)*K+j) for i in range(N) for j in range(K)]
 o=mesh(n,vs,fs,life,True);o.data.materials.append(ivory)
 for i,f in enumerate(o.data.polygons):
  if (i//K)%(N//4)<max(1,N//16):f.material_index=1
 return o
def opening(name,cell,cx,cz,w,h,r,transf,near,ma=ivory):
 l,rr,b,t=cell;N=36 if near else 12
 aa=[i*2*pi/N for i in range(N)]+[atan2(z-cz,x-cx)%(2*pi) for x in(l,rr) for z in(b,t)];aa=sorted(set(round(a,9) for a in aa))
 outer=[]
 for a in aa:
  dx,dz=cos(a),sin(a);rx=(rr-cx)/dx if dx>1e-8 else (l-cx)/dx if dx< -1e-8 else 1e8;rz=(t-cz)/dz if dz>1e-8 else (b-cz)/dz if dz< -1e-8 else 1e8
  outer.append(transf(cx+dx*min(rx,rz),cz+dz*min(rx,rz),0))
 def wl(ww,hh,rad,dep):
  l=[]
  for a in aa:
   x,z=rr_ray(a,ww,hh,rad);l.append(transf(cx+x,cz+z,dep))
  return l
 edge=wl(w,h,r,0);lip=wl(w-.023,h-.023,max(.025,r-.015),-.012);gasket=wl(w-.045,h-.045,max(.02,r-.03),.035);pane=wl(w-.058,h-.058,max(.02,r-.038),.073 if near else .042)
 ring(name+' shell',outer,edge,ma)
 ring(name+' exterior satin rim',edge,lip,silver,False,near)
 ring(name+' dark border',lip,gasket,rubber,False,near)
 ring(name+' deep reveal',gasket,pane,rubber)
 cap(name+' recessed glass',pane,glass)
 if near:cap(name+' muted interior scenic shadow',wl(w-.072,h-.072,max(.02,r-.044),.17),warm)
 if not near:
  cap(name+' distant backing',wl(w-.063,h-.063,max(.02,r-.04),.10),warm)
def plain_seat(name,x,y,z,near):
 cube(name+' wooden visual seat',(x,y,z+.12),(.67,.38,.16),bench,.035 if near else .015)
 cube(name+' low upholstered back',(x,y+.155,z+.33),(.67,.085,.35),fabric,.04 if near else .015)
 if near:
  for u in(-.23,.23):cube(name+' shade foot',(x+u,y,z-.03),(.09,.24,.24),dark,.01)
def make_col(name,near):
 global COL;COL=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(COL)
 pt=catmull(outline,6 if near else 2)
 layers=[(.13,.89,.73,navy),(.27,.945,.86,navy),(.48,.978,.94,navy),(.56,.986,.966,stripe),(.64,.99,.978,ivory),(1.08,1,.996,ivory),(1.23,1,1,navy),(1.29,1.003,1.009,silver),(1.35,.995,1.0,ivory)]
 for k in range(len(layers)-1):
  z,sx,sy,ma=layers[k];z1,sx1,sy1,ma1=layers[k+1];ring('Smooth artwork hull exterior band',contour(pt,z,sx,sy),contour(pt,z1,sx1,sy1),ma,False,True)
 deck=contour(pt,1.35,.985,.984);cap('Timber-look passenger deck scenic surface',deck,wood)
 cap('Closed underside artwork only',contour(pt,.13,.89,.73),navy,True)
 # Window band on passenger cabin: genuinely cut openings, flat side surfaces with drawn rim depths.
 xbounds=[-3.88,-2.7,-1.5,-.3,.9,2.1,3.35]
 for side in(-1,1):
  def tf(x,z,dep):return (x,side*(1.20-.055*(z-1.42)-dep),z)
  for j in range(len(xbounds)-1):
   l,r=xbounds[j:j+2];x=(l+r)/2
   if j==0:
    opening('Static vestibule door glass %s'%side,(l,r,1.39,2.75),x,2.28,.34,.42,.11,tf,near)
    aa=36 if near else 16
    sa=loop2(x,2.055,.46,.607,.105,aa);sb=loop2(x,2.055,.435,.582,.087,aa)
    ring('Inset decorative threshold seam',[tf(u,v,-.011) for u,v in sa],[tf(u,v,-.015) for u,v in sb],rubber)
    if near:cube('Small visible decorative door pull',(x+.34,side*1.207,1.85),(.075,.045,.16),silver,.018)
   else:
    opening('Passenger side window %s %d'%(side,j),(l,r,1.39,2.75),x,2.19,.49 if j in(1,5) else .515,.39 if j in(1,5) else .41,.11,tf,near)
   if near and j>0:
    # purely decorative silhouette glimpsed through glass.
    if j%2==0:cube('Small curtain edge',(x-.33,side*.98,2.19),(.12,.035,.62),fabric,.016)
    else:cube('Small curtain edge',(x+.32,side*.985,2.20),(.07,.034,.58),fabric,.013)
    cube('Dark soft passenger seat silhouette',(x+.05 if j%2 else x-.07,side*.99,1.96),(.44,.05,.24+.035*(j%3)),fabric,.035)
  # lower dark trim line and glass dividing line
  cube('Cabin lower decorative coach stripe',(-.265,side*1.199,1.60),(7.17,.027,.072),navy,.018 if near else 0)
  cube('Side window upper shadow moulding',(-.265,side*1.135,2.69),(7.22,.04,.052),rubber,.013 if near else 0)
 # End passenger observation glazing, three apertures each; no bridge/helm or systems.
 for ss,x0 in ((-1,-3.88),(1,3.35)):
  def tf(y,z,dep):
   return (x0-ss*(.14*(z-1.42)+dep),y*(1.20-.055*(z-1.42))/1.20,z)
  ybounds=[-1.20,-.40,.40,1.20]
  for j in range(3):
   a,b=ybounds[j:j+2];y=(a+b)/2
   opening('End scenic observation window', (a,b,1.39,2.75),y,2.21,.32,.39,.09,tf,near)
 # Smooth asymmetric overhang and roof terrace.
 prism('Cabin soft cream roof',(-.23,0),3.78,1.32,2.70,2.88,.39,roof,56 if near else 20,.075)
 prism('Low upper terrace wood-pattern panel',(-.52,0),2.95,1.1,2.875,2.934,.30,wood,44 if near else 20,.02)
 # Visible decorative glass terrace screen. Only static set dressing, no engineering.
 glx=[-3.36,-2.21,-1.06,.09,1.24,2.39]
 under=2.91
 for side in(-1,1):
  y=1.13*side
  for a,b in zip(glx[:-1],glx[1:]):
   vv=[(a,y,under+.08),(b,y,under+.08),(b,y,under+.65),(a,y,under+.65)]
   mesh('Upper outdoor glass visual panel',vv,[(0,1,2,3)],glass2)
   tube('Upper terrace top slim rail',(a,y,under+.65),(b,y,under+.65),.025,rail,12 if near else 6)
   tube('Upper terrace visual pillar',(a,y,under),(a,y,under+.66),.026,rail,12 if near else 6)
  tube('Upper terrace last visual pillar',(glx[-1],y,under),(glx[-1],y,under+.66),.026,rail,12 if near else 6)
 # Terrace visible low rear screen
 for x in(glx[0],glx[-1]):
  for a,b in zip([-1.13,-.38,.38],[-.38,.38,1.13]):
   mesh('Upper end glass decorative panel',[(x,a,under+.08),(x,b,under+.08),(x,b,under+.65),(x,a,under+.65)],[(0,1,2,3)],glass2)
   tube('Upper end cap rail',(x,a,under+.65),(x,b,under+.65),.025,rail,12 if near else 6)
   tube('Upper end visual post',(x,a,under),(x,a,under+.66),.026,rail,12 if near else 6)
 # Observation shade canopy, modest open roof with rounded silhouette.
 # Low curved roof ornament: broad softened profile, no technical or structural dimensions.
 ns=48 if near else 20
 rs=[(1.62,1.07,3.82,.25),(1.63,1.077,3.853,.25),(1.58,1.03,3.895,.24),(1.26,.82,3.945,.24),(.72,.47,3.963,.20),(.17,.10,3.966,.07)]
 loops=[[(x,y,z) for x,y in loop2(-1.35,0,w,h,r,ns)] for w,h,z,r in rs]
 for k in range(len(loops)-1):ring('Curved canopy visual upper layers',loops[k],loops[k+1],roof,False,True)
 cap('Soft shallow canopy crown',loops[-1],roof)
 cap('Canopy lower shade',loops[0],ivory,True)
 for x in(-2.78,.08):
  for y in(-.83,.83):
   tube('Canopy slender ornamental support',(x,y,2.94),(x+.08,y,3.82),.042,ivory,16 if near else 8)
 if near:
  for x in(-2.45,-1.45,-.45,1.0):
   plain_seat('Terrace generic leisure seat',x,-.42,3.12,near)
  for x in(-2.45,-.45,1.0):
   plain_seat('Terrace generic leisure seat',x,.42,3.12,near)
 else:
  for x in(-2.0,-.5,1.0):plain_seat('Terrace distant furniture silhouette',x,0,3.12,near)
 # Open scenic bow & back guardrail silhouettes follow the authored artistic outline.
 # select portions by fictional end; static visual dressing only.
 for label,cond in [('Bow',lambda p:p[0]>3.7),('Stern',lambda p:p[0]<-4.12)]:
  picks=[];seq=pt+pt
  start=next(i for i in range(len(pt)) if cond(pt[i]) and not cond(pt[(i-1)%len(pt)]))
  i=start
  while i<start+len(pt) and cond(seq[i]):
   x,y=seq[i];picks.append((x*.955,y*.92,1.355+.14*max(0,min(1,(x-4.)/2.2))));i+=1
  step=2 if near else 2
  picks=picks[::step]+([picks[-1]] if len(picks)>1 and picks[-1]!=picks[::step][-1] else [])
  if len(picks)>1:rail_path(label,picks,near,.74)
 # Generic fender/float decorations in fixed positions, no navigation/control.
 for side in(-1,1):
  # Position the visual float at actual scenic railing mesh outline, avoiding floating art.
  bp=min([q for q in pt if q[0]>3.7 and q[1]*side>0],key=lambda q:abs(q[0]-4.35))
  bzx=1.355+.14*max(0,min(1,(bp[0]-4.)/2.2))
  for x,y,z in ((-2.7,side*1.177,3.24),(bp[0]*.955,bp[1]*.92+side*.045,bzx+.38)):
   torus_ring('Small orange-and-cream scenic float',(x,y,z),near)
  for x in(-3.9,-1.85,1.85,3.1):
   y=side*(1.64 if abs(x)<2.6 else 1.54)
   tube('Dark side ornamental fender',(x,y,1.08),(x,y,.70),.078,rubber,16 if near else 8)
 # Soft warm lighting accents only, not navigation equipment.
 for side in(-1,1):
  for x in(-3.08,0,2.5):
   cube('Warm decorative lamp under roof fascia',(x,side*1.16,2.675),(.19,.065,.055),light,.016 if near else 0)
 # Two scenic bow seats, no real seating specification
 plain_seat('Bow leisure seat',4.34,-.33,1.60,near)
 plain_seat('Bow leisure seat',4.34,.36,1.60,near)
 return COL
near=make_col('L0 | Ferry decorative close artwork',True);far=make_col('L1 | Ferry decorative distant artwork',False)
def metrics(c):
 objs=[o for o in c.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in objs:o.data.calc_loop_triangles()
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 return {'mesh_objects':len(objs),'triangles':sum(len(o.data.loop_triangles) for o in objs),'materials':len({m.name for o in objs for m in o.data.materials}),'bounds':[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]}
def baked(c,file):
 global COL
 COL=bpy.data.collections.new('TEMPORARY BAKE');bpy.context.scene.collection.children.link(COL)
 groups={}
 for o in list(c.objects):
  if o.type=='MESH':groups.setdefault(tuple(m.name for m in o.data.materials),[]).append(o)
 for sig,objs in groups.items():
  bpy.ops.object.select_all(action='DESELECT')
  cp=[]
  for src in objs:
   o=src.copy();o.data=src.data.copy();COL.objects.link(o);o.select_set(True);cp.append(o)
  bpy.context.view_layer.objects.active=cp[0]
  if len(cp)>1:bpy.ops.object.join()
  bpy.context.view_layer.objects.active.name='Baked visual | '+sig[0]
 bpy.ops.object.select_all(action='DESELECT')
 for o in COL.objects:o.select_set(True)
 bpy.context.view_layer.objects.active=list(COL.objects)[0]
 m=metrics(COL)
 bpy.ops.export_scene.gltf(filepath=str(P/file),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_draco_mesh_compression_enable=False)
 for o in list(COL.objects):bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(COL)
 return m
met={}
for k,c in [('near',near),('far',far)]:met[k]={'editable':metrics(c),'export':baked(c,f'Oriel-ferry-{k}.glb')}
(P/'asset-metrics.json').write_text(json.dumps(met,indent=2))
print('METRICS',json.dumps(met))
far.hide_render=True;far.hide_viewport=True
# Static presentation water only; no physics, hydrodynamics, navigation or real geographic data.
COL=bpy.data.collections.new('Studio static water | proof only');bpy.context.scene.collection.children.link(COL)
water=mat('Static deep blue reflected artwork',(.025,.095,.123),.25,.27,.20)
nd=water.node_tree.nodes;lk=water.node_tree.links;n=nd.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=2.9;n.inputs['Detail'].default_value=3.2;n.inputs['Roughness'].default_value=.64
t=nd.new('ShaderNodeTexCoord');mp=nd.new('ShaderNodeVectorMath');mp.operation='MULTIPLY';mp.inputs[1].default_value=(.63,2.3,1);lk.new(t.outputs['Object'],mp.inputs[0]);lk.new(mp.outputs[0],n.inputs['Vector'])
# Second low-frequency irregular art texture breaks uniform patterned reflection. Still only static presentation.
n2=nd.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=.63;n2.inputs['Detail'].default_value=2.0;lk.new(t.outputs['Object'],n2.inputs['Vector'])
mix=nd.new('ShaderNodeMath');mix.operation='MULTIPLY_ADD';mix.inputs[1].default_value=.34;lk.new(n2.outputs['Fac'],mix.inputs[0]);lk.new(n.outputs['Fac'],mix.inputs[2])
bp=nd.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.23;bp.inputs['Distance'].default_value=.18;lk.new(mix.outputs[0],bp.inputs['Height']);lk.new(bp.outputs['Normal'],nd.get('Principled BSDF').inputs['Normal'])
mesh('Static art water backdrop',[(-250,-250,.32),(250,-250,.32),(250,250,.32),(-250,250,.32)],[(0,1,2,3)],water)
def area(n,pos,power,size,color,target=(0,0,1.5),rect=False,sy=1):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='RECTANGLE' if rect else 'DISK';d.size=size;d.color=color
 if rect:d.size_y=sy
 o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
key=area('Broad warm day source',(1,-8,13),2750,7,(1,.87,.68),rect=True,sy=5)
rim=area('Long cool metal reflection',(-1,8,7),3200,12,(.66,.84,1),rect=True,sy=4)
fill=area('Soft side fill',(3,-9,5),1450,8,(.88,.94,1),rect=True,sy=3)
end=area('Soft bow rim',(10,3,7),1300,5,(1,.9,.70))
world=bpy.data.worlds.new('Neutral open water artwork');bpy.context.scene.world=world;world.use_nodes=True;bg=world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.55,.69,.86,1);bg.inputs[1].default_value=.46
def camera(n,pos,target,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=350;return o
cam1=camera('Day close bow three quarter',(11.7,-15.5,7.6),(.25,0,1.9),52)
cam2=camera('Dusk opposing stern',(-13,14.6,7.1),(0,0,1.96),51)
s=bpy.context.scene;s.camera=cam1;s.render.engine='CYCLES';s.cycles.samples=76;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.resolution_x=1320;s.render.resolution_y=820;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='PNG'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Oriel-ferry.blend'),compress=True)
s.render.filepath=str(P/'01-day.png');bpy.ops.render.render(write_still=True)
key.data.energy=820;key.data.color=(1,.58,.30);rim.data.energy=1950;rim.data.color=(.33,.51,1);fill.data.energy=750;fill.data.color=(.55,.74,1);end.data.energy=1000;end.data.color=(1,.68,.38);bg.inputs[0].default_value=(.28,.39,.65,1);bg.inputs[1].default_value=.24
warm.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.7;light.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=2.5
s.camera=cam2;s.render.filepath=str(P/'02-dusk.png');bpy.ops.render.render(write_still=True)
print('DONE')
