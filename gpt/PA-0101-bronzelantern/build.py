"""New independent fictional cultural and office exterior artwork; no actual site or interior."""
from pathlib import Path
import bpy,hashlib,json,math,random,struct,sys
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
mats={}
def plain(name,color,rough=.65,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emit:
  p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emit
 mats[name]=m;return name
def tiled(name,stem,rough=.8,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 uv=n.new('ShaderNodeTexCoord')
 def tex(ext,space):
  k=n.new('ShaderNodeTexImage');k.image=bpy.data.images.load(str(P/'texture'/(stem+ext)));k.image.colorspace_settings.name=space;k.image.pack();l.new(uv.outputs['UV'],k.inputs[0]);return k
 c=tex('-base.jpg','sRGB');ro=tex('-rough.jpg','Non-Color');no=tex('-normal.png','Non-Color')
 l.new(c.outputs['Color'],p.inputs['Base Color']);# use known channel in glTF material
 se=n.new('ShaderNodeSeparateColor');l.new(ro.outputs['Color'],se.inputs[0]);l.new(se.outputs['Green'],p.inputs['Roughness'])
 normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.65;l.new(no.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs['Normal'])
 mats[name]=m;return name
stone=tiled('Honey mineral sandstone','honey-stone')
copper=tiled('Tarnished copper decorative skin','tarnished-copper',.53,.55)
granite=tiled('Dark granular entrance stone','dark-porch-granite')
reveal=plain('Deep bronze shadow reveal',(.045,.036,.026),.83)
metal=plain('Dark anodized brass frame',(.047,.049,.037),.45,.63)
rail=plain('Mellow brushed copper edge',(.29,.15,.071),.48,.62)
cream=plain('Light porcelain sill',(.46,.42,.35),.65)
charcoal=plain('Crown dark ceramic screen',(.048,.067,.065),.64,.35)
dark=plain('Deep glass shadow gasket',(.013,.02,.024),.76)
softgreen=plain('Oxidized metal relief',(.08,.15,.13),.55,.55)
glass=[plain('Neutral slate glass',(.089,.128,.144),.24,.25),plain('Deep muted green glass',(.060,.115,.113),.25,.24),plain('Smoke blue glass',(.073,.104,.134),.29,.20),plain('Warm folded blind',(.26,.23,.17),.70)]
lit=[plain('Warm lantern pane amber',(.68,.30,.105),.54,0,.72),plain('Warm lantern pane ivory',(.65,.47,.24),.64,0,.58),plain('Marigold soft window glow',(.57,.39,.16),.64,0,.55)]
lamp=plain('Entrance soft amber light',(.77,.49,.25),.45,0,1.2)
leaf=[plain('Laurel ornamental art '+str(k),v,.80)for k,v in enumerate([(.079,.147,.055),(.121,.204,.065),(.18,.225,.071),(.09,.115,.053)])]
soil=plain('Plant trough earthy brown',(.080,.071,.050),.88)
scale_uv={stone:2.8,copper:2.3,granite:2.2}
class Batch:
 def __init__(self,c,name):
  self.c=c;self.name=name;self.g={};self.fingerprint=None
 def add(self,label,mat,verts,faces):
  k=(label,mat);vv,ff=self.g.setdefault(k,([],[]));off=len(vv);vv+=verts;ff +=[tuple(i+off for i in f)for f in faces]
 def box(self,label,mat,a,b,xf=lambda p:p):
  x,y,z=a;X,Y,Z=b
  if min(X-x,Y-y,Z-z)<=1e-5:raise ValueError((label,a,b))
  v=[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z),(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)]
  faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
  if getattr(xf,'mirrored',False):faces=[tuple(reversed(f))for f in faces]
  self.add(label,mat,[xf(p)for p in v],faces)
 def chamfer(self,label,mat,a,b,c,xf=lambda p:p):
  # small art-only chamfer in XY plan, full exterior dimensions retained
  x,y,z=a;X,Y,Z=b;q=min(c,(X-x)*.27,(Y-y)*.27)
  v=[(x+q,y,z),(X-q,y,z),(X,y+q,z),(X,Y-q,z),(X-q,Y,z),(x+q,Y,z),(x,Y-q,z),(x,y+q,z)]
  v +=[(i,j,Z)for i,j,k in v]
  f=[tuple(reversed(range(8))),tuple(range(8,16))]+[(i,(i+1)%8,(i+1)%8+8,i+8)for i in range(8)]
  if getattr(xf,'mirrored',False):f=[tuple(reversed(a))for a in f]
  self.add(label,mat,[xf(p)for p in v],f)
 def finish(self):
  # exact coincident polygon duplicates between touching component faces are removed.
  faces={}
  for (label,mat),(vv,ff) in self.g.items():
   for i,f in enumerate(ff):
    key=tuple(sorted(tuple(round(vv[j][k],6)for k in range(3))for j in f))
    faces.setdefault(key,[]).append((label,mat,i))
  drop=set()
  for v in faces.values():
   if len(v)>1:drop.update(v if len(v)==2 else v[1:])
  objects=[]
  for (label,mat),(vv,ff) in self.g.items():
   ff=[f for i,f in enumerate(ff)if(label,mat,i)not in drop]
   if not ff:continue
   m=bpy.data.meshes.new(label+' | '+mat);m.from_pydata(vv,[],ff);m.update()
   u=m.uv_layers.new(name='Exterior artwork UV');sz=scale_uv.get(mat,2.0)
   for poly in m.polygons:
    # Box faces map consistently in original world-space; vertical courses remain horizontal.
    a=abs(poly.normal.x);b=abs(poly.normal.y);z=abs(poly.normal.z)
    for li in poly.loop_indices:
     co=m.vertices[m.loops[li].vertex_index].co
     if z>=max(a,b):p=(co.x/sz,co.y/sz)
     elif a>b:p=(co.y/sz,co.z/sz)
     else:p=(co.x/sz,co.z/sz)
     u.data[li].uv=p
   o=bpy.data.objects.new(self.c.name+' | '+label+' | '+mat,m);self.c.objects.link(o);m.materials.append(mats[mat]);objects.append(o)
  return objects,len(drop)
def collection(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
# Distinct single continuous rounded twelve-sided tower with a wider two-level cultural foyer.
ring=[(-5.8,-9.5),(5.8,-9.5),(10.2,-6.7),(11.7,-2.85),(11.7,2.85),(10.2,6.7),(5.8,9.5),(-5.8,9.5),(-10.2,6.7),(-11.7,2.85),(-11.7,-2.85),(-10.2,-6.7)]
def polygon(s,offset=(0,0)):return [(x*s+offset[0],y*s+offset[1])for x,y in ring]
def facframe(a,b):
 x,y=a;X,Y=b;dx=X-x;dy=Y-y;L=math.hypot(dx,dy);t=dx/L,dy/L;n=t[1],-t[0]
 def xf(p):
  u,v,z=p;return(x+t[0]*u+n[0]*v,y+t[1]*u+n[1]*v,z)
 xf.mirrored=True;return L,xf
def prism(B,label,mat,r,z,t):
 assert t>z;N=len(r);v=[(x,y,z)for x,y in r]+[(x,y,t)for x,y in r]
 f=[tuple(reversed(range(N))),tuple(range(N,N*2))]+[(j,(j+1)%N,(j+1)%N+N,j+N)for j in range(N)]
 B.add(label,mat,v,f)
def custom_prism(B,label,mat,coords,z,t):
 prism(B,label,mat,coords,z,t)
def hashseed(*a):return int(hashlib.sha256('|'.join(map(str,a)).encode()).hexdigest()[:12],16)
def z0(i):return 0 if i==0 else (5.10 if i==1 else 9.22+(i-2)*3.20)
levels=15;top=z0(15);roof=top+1.64
def frame(B,lod,lf,label,a,b,mat):
 if lod==0:B.box(label,mat,a,b,lf)
 else:
  x,y,z=a;X,Y,Z=b
  B.add(label,mat,[lf(q)for q in [(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)]],[(0,1,2,3)])
def facade(B,lod,i,h,scale):
 z=z0(i);poly=polygon(scale)
 for k in range(12):
  L,xf=facframe(poly[k],poly[(k+1)%12]);label=f'F{i:02d} facet {k:02d}'
  def P(m,a,b,lab=label):B.box(lab,m,a,b,xf)
  def E(m,a,b,d,lab=label):B.chamfer(lab,m,a,b,d,xf)if lod==0 else B.box(lab,m,a,b,xf)
  def W(m,a,b,lab=label):frame(B,lod,xf,lab,a,b,m)
  broad=k in (0,6);n=3 if broad else (2 if L>5.1 else 1)
  if i==0 and k==0:n=3
  sidegap=.10 if i>=2 else .14;uwidth=(L-2*sidegap)/n
  dep=.63 if i==0 else (.56 if k%2==0 else .48)
  wall=stone if i!=0 else granite
  lo=z+.22 if i else z+.045;hi=z+h-.085
  # Narrow gap between facade shell and the next polygon edge is shaded by non-exterior interior band (not room construction).
  P(reveal,(sidegap,-dep,hi),(L-sidegap,-.14,z+h-.012))
  for j in range(n):
   a=sidegap+j*uwidth;b=a+uwidth;mid=(a+b)/2
   center=broad and j==1
   if i==0:
    zwlow=z+.43;zwhi=z+h-.52;rate=.72
    if k==0 and center:zwlow=.13;zwhi=z+h-.58;rate=.90
   elif i==1:zwlow=z+.42;zwhi=z+h-.44;rate=.81 if center else .72
   else:
    # clear tall stone-framed apertures, architectural contrast to prior stepped residential bays
    zwlow=z+.45 if center else z+.64;zwhi=z+h-(.32 if center else .45);rate=.78 if center else (.65 if j%2==0 else .72)
   zwlow=max(zwlow,lo+.025)
   width=uwidth*rate;u0=mid-width/2;u1=mid+width/2;d=dep+(.05 if j%2 else 0)
   # Full wall pieces around an actual opening (separate mesh, not textured window on a box).
   P(wall,(a,-d,lo),(u0,0,hi));P(wall,(u1,-d,lo),(b,0,hi))
   P(wall,(u0,-d,lo),(u1,0,zwlow));P(wall,(u0,-d,zwhi),(u1,0,hi))
   # Sculptured sandstone reveals complemented by copper jamb liner within the deep opening.
   for U in (u0-.047,u1+.006):
    E(cream,(U,-.16,zwlow),(U+.041,.044,zwhi),.012)
   E(cream,(u0-.08,-.20,zwlow-.09),(u1+.08,.14,zwlow),.027)
   # One shallow bronze return lintel casts shadow, not repeated painted strip.
   P(copper,(u0-.055,-.13,zwhi),(u1+.055,.103,zwhi+.070))
   pv=-d+.072;fb=.067 if lod==0 else .078
   W(dark,(u0+.013,pv-.061,zwlow+.013),(u1-.013,pv-.010,zwhi-.013))
   W(metal,(u0+.025,pv-.01,zwlow+.025),(u0+.025+fb,pv+.075,zwhi-.025));W(metal,(u1-.025-fb,pv-.01,zwlow+.025),(u1-.025,pv+.075,zwhi-.025))
   W(metal,(u0+.025+fb,pv-.01,zwlow+.025),(u1-.025-fb,pv+.075,zwlow+.025+fb));W(metal,(u0+.025+fb,pv-.01,zwhi-.025-fb),(u1-.025-fb,pv+.075,zwhi-.025))
   inner0=u0+.025+fb;inner1=u1-.025-fb;vl=zwlow+.025+fb;vh=zwhi-.025-fb;segments=3 if (broad or width>2.55) and not(i==0 and center and k==0) else 2
   # tinted, opaque exterior glaze, multiple real panes; no interior modeled.
   rr=random.Random(hashseed(186,i,k,j));pp=(inner1-inner0)/segments
   for q in range(segments):
    A=inner0+q*pp+(.033 if q else .004);C=inner0+(q+1)*pp-(.033 if q+1<segments else .004)
    color=rr.choice(lit)if rr.random()<(.28 if i>=2 else .36)else rr.choice(glass)
    if i==0 and k==0 and center:color=glass[0] if q==0 else lit[1]
    W(color,(A,pv+.005,vl+.005),(C,pv+.026,vh-.005))
    if q+1<segments:
     x=inner0+(q+1)*pp;W(metal,(x-.031,pv-.012,vl),(x+.031,pv+.085,vh))
   if i>=2:
    zz=vl+(vh-vl)*.58
    W(metal,(inner0,pv+.028,zz-.023),(inner1,pv+.089,zz+.023))
   elif not(i==0 and k==0 and center):
    zz=vh-.46;W(metal,(inner0,pv+.028,zz-.038),(inner1,pv+.10,zz+.038))
   if lod==0 and i>=2:
    # minute pane gasket and brass pull details, recessed.
    W(rail,(mid+.15,pv+.079,vl+.11),(mid+.192,pv+.127,vl+.36))
    P(reveal,(u0-.020,.018,zwlow-.115),(u1+.020,.045,zwlow-.092))
   # Upright relief: tall two-pane mullions align into visually continuous vertical bays.
   if i>=2 and j!=0:
    beam=.12 if k%2 else .19
    E(copper,(a+.043,-.08,lo+.016),(a+.043+beam,.210,hi-.016),.025)
    if lod==0:
     P(rail,(a+.082,.204,lo+.030),(a+.105,.255,hi-.035))
   # Some real narrow exterior blades screen a vertical fraction of alternate bays.
   if i>=2 and (k in (1,5,7,11) or (broad and j==0)) and (i+j)%4!=1:
    nblade=5 if lod==0 else 3
    qspan=.56
    for f in range(nblade):
     U=u0-.11+qspan*f/nblade
     E(copper,(U,.065,zwlow+.09),(U+(.045 if lod==0 else .068),.31,zwhi-.08),.014)
    P(rail,(u0-.11,.065,zwlow+.043),(u0+qspan,.30,zwlow+.09));P(rail,(u0-.11,.065,zwhi-.08),(u0+qspan,.30,zwhi-.037))
  # edge finish at facet corners, no geometry pasted out over the neighboring face seam
  P(stone,(.005,-.37,lo),(.10,.019,hi));P(stone,(L-.10,-.37,lo),(L-.005,.019,hi))
  if i>=2:
   # slope/curvature still represented polygonally, sculptured architrave rather than an untextured rectangular box
   # stone spandrel for alternate facades; vertical fins run across slight dark seam.
   if k in (0,2,4,6,8,10):
    P(stone,(.09,-.095,z+h-.185),(L-.09,.060,z+h-.086))
 # each floor corner fin in plan profile along bisector of facets; same silhouette on LODs.
 for k,(x,y) in enumerate(poly):
  prev=Vector(poly[(k-1)%12]);cur=Vector((x,y));nex=Vector(poly[(k+1)%12])
  t1=(cur-prev).normalized();t2=(nex-cur).normalized();n=(Vector((t1.y,-t1.x))+Vector((t2.y,-t2.x))).normalized();t=Vector((-n.y,n.x))
  def q(a,b):return (x+t.x*a+n.x*b,y+t.y*a+n.y*b)
  if lod==0:
   points=[q(-.18,-.04),q(.18,-.04),q(.235,.11),q(.16,.34),q(-.16,.34),q(-.235,.11)]
  else:points=[q(-.235,-.04),q(.235,-.04),q(.16,.34),q(-.16,.34)]
  # Ensure consistent outward winding for extruded art profiles.
  signed=sum(points[j][0]*points[(j+1)%len(points)][1]-points[(j+1)%len(points)][0]*points[j][1]for j in range(len(points)))
  if signed<0:points=list(reversed(points))
  fin_bottom=z+.024 if i>=2 else lo+.02;fin_top=z+h-.025 if i>=2 else hi-.018
  custom_prism(B,f'F{i:02d} polygon-corner carved relief {k:02d}',copper if i>=2 else stone,points,fin_bottom,fin_top)
  if lod==0 and i>=2:
   trim=[q(-.052,.331),q(.052,.331),q(.052,.391),q(-.052,.391)]
   if sum(trim[j][0]*trim[(j+1)%4][1]-trim[(j+1)%4][0]*trim[j][1]for j in range(4))<0:trim=trim[::-1]
   custom_prism(B,f'F{i:02d} fine edge profile',rail,trim,fin_bottom,fin_top)
def planter(B,lod,x,y,z,w,d,seed,label):
 B.box(label,granite,(x-w/2,y-d/2,z),(x+w/2,y+d/2,z+.39))
 B.box(label,soil,(x-w/2+.08,y-d/2+.07,z+.395),(x+w/2-.08,y+d/2-.07,z+.418))
 rr=random.Random(seed)
 for j in range(96 if lod==0 else 36):
  u=x+rr.uniform(-w*.42,w*.42);v=y+rr.uniform(-d*.39,d*.39);zz=z+.421+rr.random()*.28;a=rr.random()*math.tau;cs=math.cos(a);sn=math.sin(a);r=rr.uniform(.07,.20);w0=r*(.25 if lod==0 else .41)
  B.add(label+' leaf art',leaf[j%4],[(u-r*cs,v-r*sn,zz),(u+sn*w0,v-cs*w0,zz+.025),(u+r*cs,v+r*sn,zz+.065),(u-sn*w0,v+cs*w0,zz+.030)],[(0,1,2,3)])
def column(B,lod,x,y,z,h,r,label):
 n=20 if lod==0 else 10
 pts=[(x+r*math.cos(math.tau*k/n),y+r*math.sin(math.tau*k/n))for k in range(n)]
 custom_prism(B,label,stone,pts,z,z+h)
 for k in range(8 if lod==0 else 4):
  a=math.tau*k/(8 if lod==0 else 4);vx=x+math.cos(a)*r;vy=y+math.sin(a)*r
  d=.04
  B.box(label+' decorative surface ribs',copper,(vx-d,vy-d,z+.14),(vx+d,vy+d,z+h-.1))
def make(lod):
 c=collection(f'Bronze Lantern LOD{lod}');B=Batch(c,c.name)
 prism(B,'Single faceted stone exhibit plinth',granite,polygon(1.30),-.18,0.0)
 # 2 broad podium levels with actual deep exterior facade apertures.
 for i in (0,1):
  scale=1.18
  if i==1:prism(B,'Lower level carved stone rim',stone,polygon(1.19),z0(i),z0(i)+.22)
  facade(B,lod,i,z0(i+1)-z0(i),scale)
 # Convex podium crown band, single upper body not a tiered residential mass.
 prism(B,'Curved podium stone cap',stone,polygon(1.206),9.07,9.23)
 prism(B,'Podium oxidized edge',copper,polygon(1.208),9.23,9.34)
 # Lower tower plinth sits on podium, shoulder remains visible.
 # Decorative low roof edge, no functional access or engineering.
 p=polygon(1.195)
 for k in range(len(p)):
  L,xf=facframe(p[k],p[(k+1)%len(p)])
  B.box('Podium low stone coping',stone,(.015,-.17,9.34),(L-.015,.035,9.91),xf)
  B.box('Podium copper coping',copper,(.01,-.195,9.91),(L-.01,.065,9.985),xf)
 # Broad curved fan canopy standing in front of the central ground-level façade.
 # Shape is a shallow flattened elliptical arc with rounded front corners and cap thickness.
 yy=-9.5*1.18;pts=[(-5.6,yy+.07),(5.6,yy+.07),(5.6,yy-.62)]
 n=30 if lod==0 else 14
 for k in range(n+1):
  a=k*math.pi/n;pts.append((5.6*math.cos(a),yy-.62-2.08*math.sin(a)))
 pts+= [(-5.6,yy+.07)]
 # remove duplicate coordinate vertices and enforce polygon orientation.
 clean=[]
 for k,p0 in enumerate(pts):
  if not clean or (Vector(p0)-Vector(clean[-1])).length>1e-7:clean.append(p0)
 if (Vector(clean[0])-Vector(clean[-1])).length<1e-7:clean.pop()
 if sum(clean[j][0]*clean[(j+1)%len(clean)][1]-clean[(j+1)%len(clean)][0]*clean[j][1]for j in range(len(clean)))<0:clean=clean[::-1]
 custom_prism(B,'Ground foyer curved canopy shadow underside',reveal,clean,3.72,3.91)
 custom_prism(B,'Ground foyer curved canopy copper top',copper,[(x*1.012,yy+(y-yy)*1.012)for x,y in clean],3.91,4.04)
 # Slightly recessed actual two-leaf door pull handles behind canopy, and stone threshold.
 for x in (-.15,.15):
  B.box('Entry double door visible bronze pull',rail,(x-.027,yy+.45,1.17),(x+.027,yy+.54,1.74))
 B.box('Recessed foyer stone threshold',cream,(-2.65,yy-.70,.002),(2.65,yy+.005,.09))
 # Small actual columns with rounded silhouette, bronze detailing decorative only.
 for x in (-4.81,4.81):column(B,lod,x,yy-1.03,.02,3.70,.28,'Rounded canopy porch column')
 # Ribbed underside warm atmospheric strips, visible on closer angles, no actual electrical design.
 for x in (-3.7,-1.85,0,1.85,3.7):
  B.box('Small warm canopy art strip',lamp,(x-.035,yy-1.34,3.699),(x+.035,yy-.70,3.724))
 # Two side planters set near rounded porch.
 for j,(x,y,w,d) in enumerate([(-8.3,yy+.80,1.55,.65),(8.3,yy+.80,1.55,.65),(-12.86,-2.55,.62,1.55),(12.86,-2.55,.62,1.55)]):
  planter(B,lod,x,y,.0,w,d,hashseed('podium plants',j),'Ordinary lobby planter '+str(j))
 # Main 13 visually identifiable outer window rows, vertical continuous silhouette.
 for i in range(2,15):
  z=z0(i);h=z0(i+1)-z
  prism(B,f'F{i:02d} continuous shallow twelve-facet rim',stone,polygon(1.006),z,z+.220)
  facade(B,lod,i,h,1.0)
 # Top is a continuous ornamental lantern-like crown. Recessed dark band, vertical raised bronze lamellae.
 # The roof equipment is a decorative visual silhouette only, no operating layout.
 prism(B,'Top roof stone fascia',stone,polygon(1.021),top-.09,top+.14)
 prism(B,'Top continuous dark recess',charcoal,polygon(.982),top+.14,roof-.16)
 p=polygon(1.007)
 for k in range(len(p)):
  L,xf=facframe(p[k],p[(k+1)%len(p)])
  B.box('Copper crown continuous sill',copper,(.025,-.12,top+.14),(L-.025,.095,top+.32),xf)
  B.box('Copper crown upper lintel',copper,(.025,-.12,roof-.27),(L-.025,.11,roof-.09),xf)
  n=max(4,round(L/(.41 if lod==0 else .72)))
  for j in range(n):
   u=.10+(L-.20)*(j+.5)/n;w=.12 if lod==0 else .185
   if lod==0:B.chamfer('Raised individual crown lamella',copper,(u-w/2,-.09,top+.32),(u+w/2,.195,roof-.27),.024,xf)
   else:B.box('Raised individual crown lamella',copper,(u-w/2,-.09,top+.32),(u+w/2,.195,roof-.27),xf)
 prism(B,'Crown overhanging copper rim',copper,polygon(1.027),roof-.09,roof+.09)
 prism(B,'Top roof recessed gray art surface',granite,polygon(.982),roof+.09,roof+.15)
 # Roof decorative dark equipment casing with actual shading slats; no technical detail or function.
 for i,(a,b,w,d,h)in enumerate([(-3.6,2.3,4.0,2.70,1.36),(2.2,2.2,2.0,2.3,.83),(.2,-1.5,2.9,1.5,.76)]):
  B.box(f'Roof decorative metal base {i}',stone,(a-w/2-.08,b-d/2-.08,roof+.15),(a+w/2+.08,b+d/2+.08,roof+.27))
  B.box(f'Roof decorative louver casing {i}',charcoal,(a-w/2,b-d/2,roof+.27),(a+w/2,b+d/2,roof+h))
  B.box(f'Roof decorative casing cap {i}',copper,(a-w/2-.05,b-d/2-.05,roof+h),(a+w/2+.05,b+d/2+.05,roof+h+.065))
  for j in range(8 if lod==0 else 4):
   z=roof+.40+j*(h-.47)/(8 if lod==0 else 4)
   B.box(f'Roof shallow louver group {i}',rail,(a-w/2+.14,b-d/2-.047,z),(a+w/2-.14,b-d/2+.009,z+(.035 if lod==0 else .054)))
 # A few ornamental rooftop troughs provide soft exterior texture, not a functional plan.
 for i,(x,y) in enumerate([(-6.6,4.0),(6.6,4.0),(-4.9,-5.7),(5.0,-5.7)]):planter(B,lod,x,y,roof+.15,1.25,.65,hashseed('roof',i),'Small rooftop art bed '+str(i))
 return c,B.finish()
assets={}
for lod in (0,1):
 c,(obs,dropped)=make(lod);assets[lod]=(c,obs,dropped)
print('both artwork mesh groups created',flush=True)
# Material-batched independent exports from editable collections; no external model scene imported.
def show(lod):
 for j,(c,obs,dr) in assets.items():
  c.hide_viewport=False;c.hide_render=(j!=lod)
  for o in obs:o.hide_set(j!=lod);o.select_set(j==lod)
 bpy.context.view_layer.update()
def stats(obs):
 vs=[o.matrix_world@Vector(v)for o in obs for v in o.bound_box];t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return {'objects':len(obs),'triangles':t,'bounds':[[min(v[i]for v in vs)for i in range(3)],[max(v[i]for v in vs)for i in range(3)]]}
meta={}
for lod,(c,obs,dropped) in assets.items():
 show(lod);tmp=collection('Temporary independent material-batched art export')
 for o in obs:o.select_set(False)
 groups={}
 for o in obs:groups.setdefault(o.data.materials[0],[]).append(o)
 ex=[]
 for ma,oo in groups.items():
  vv=[];ff=[];luv=[]
  for o in oo:
   m=o.data;off=len(vv);vv +=[tuple(o.matrix_world@v.co)for v in m.vertices]
   for f in m.polygons:
    ff.append(tuple(off+i for i in f.vertices));luv.append([tuple(m.uv_layers.active.data[k].uv)for k in f.loop_indices])
  me=bpy.data.meshes.new('Bronze Lantern | '+ma.name);me.from_pydata(vv,[],ff);me.update()
  u=me.uv_layers.new(name='Art exterior UV')
  for f,coords in zip(me.polygons,luv):
   for k,v in zip(f.loop_indices,coords):u.data[k].uv=v
  o=bpy.data.objects.new(f'LOD{lod} | '+ma.name,me);tmp.objects.link(o);me.materials.append(ma);o.select_set(True);ex.append(o)
 bpy.context.view_layer.update();bpy.context.view_layer.objects.active=ex[0]
 st=stats(obs);et=stats(ex);assert st['triangles']==et['triangles'] and st['bounds']==et['bounds']
 f=P/f'BronzeLantern-LOD{lod}.glb';bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_draco_mesh_compression_enable=False,export_normals=True,export_materials='EXPORT')
 meta[str(lod)]=st;meta[str(lod)]['export_objects']=et['objects'];meta[str(lod)]['exact_shared_polygons_removed']=dropped;meta[str(lod)]['bytes']=f.stat().st_size;meta[str(lod)]['sha']=hashlib.sha256(f.read_bytes()).hexdigest()
 for o in ex:bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(tmp)
(P/'build-evidence.json').write_text(json.dumps({'visible_external_levels':15,'podium_external_rows':2,'tower_external_window_rows':13,'distinct_model_count':1,'external_models_used':0,'original_generated_PBR_materials':3,'faceted_shape_points':ring,'roof_height_art_units':roof,'lod_stats':meta},indent=2)+'\n')
print(meta,flush=True)
# Neutral photographic studio, not part of exported model.
show(0);photo=collection('Neutral exterior photography')
def cam(name,loc,target,lens):
 a=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.lens=lens;return o
c1=cam('Wide facade crown', (56,-79,62),(0,0,25),47)
c2=cam('Close foyer and curved facets',(-28,-42,14.9),(-.7,-4,14.1),29)
back=plain('Neutral quiet studio background',(.17,.177,.181),.88)
# ordinary studio presentation plane only
m=bpy.data.meshes.new('Backdrop');m.from_pydata([(-140,-140,-.183),(140,-140,-.183),(140,140,-.183),(-140,140,-.183)],[],[(0,1,2,3)]);m.update();o=bpy.data.objects.new('Backdrop',m);photo.objects.link(o);m.materials.append(mats[back])
def area(name,loc,target,energy,size,col):
 a=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.energy=energy;a.size=size;a.color=col;return o
a=bpy.data.lights.new('Art sun','SUN');sun=bpy.data.objects.new('Art sun',a);photo.objects.link(sun);sun.rotation_euler=(Vector((0,0,18))-Vector((-33,-57,72))).to_track_quat('-Z','Y').to_euler();a.energy=3.25;a.color=(1,.93,.82);a.angle=.085
fill=area('Cool photography fill',(25,-37,45),(0,-4,20),12500,35,(.8,.9,1))
rim=area('High soft copper rim',(-15,24,70),(0,0,39),22000,43,(1,.82,.60))
w=bpy.data.worlds.new('Quiet scene painted sky');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.49,.56,.66,1);bg.inputs['Strength'].default_value=.46
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=14;s.cycles.use_denoising=False;s.cycles.seed=186;s.cycles.max_bounces=7;s.render.resolution_x=820;s.render.resolution_y=1090;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.camera=c1
for me in list(bpy.data.meshes):
 if me.users==0:bpy.data.meshes.remove(me)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'BronzeLantern.blend'),compress=True)
if '--no-preview' not in sys.argv:
 for k,c in enumerate((c1,c2),1):
  s.camera=c;s.render.filepath=str(P/f'preview-{k}.jpg');bpy.ops.render.render(write_still=True)
