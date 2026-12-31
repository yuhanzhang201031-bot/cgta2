"""New separate fictional modern art tower, no engineering, real place or functional interior."""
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
stone=tiled('Mist mineral stone exterior','mist-mineral',.78)
clad=tiled('Satin silver green facade cladding','silver-green-metal',.43,.62)
graphite=plain('Slate graphite spandrel',(.055,.072,.072),.59,.26)
teal=plain('Muted green gray porcelain relief',(.075,.155,.146),.51,.24)
dark=plain('Deep slate recess panels',(.018,.028,.03),.76)
frame_m=plain('Satin graphite window frame',(.045,.058,.059),.40,.57)
ivory=plain('Pale gray mineral coping',(.43,.46,.43),.67)
louver=plain('Matte desaturated teal fin',(.095,.16,.155),.54,.42)
glass=[plain('Quiet gray green glass',(.12,.19,.168),.22,.19),plain('Quiet slate glass',(.109,.145,.147),.26,.18),plain('Smoky pale green reflection',(.157,.207,.181),.27,.18),plain('Darker jade gray glass',(.069,.119,.115),.24,.24),plain('Warm gray opaque drape',(.25,.24,.196),.64)]
lit=[plain('Warm amber interior-art pane',(.63,.35,.15),.5,0,.56),plain('Warm ivory interior-art pane',(.64,.51,.33),.60,0,.47),plain('Warm pale interior-art pane',(.56,.43,.24),.58,0,.46)]
lamp=plain('Quiet entry ornamental light',(.75,.52,.28),.53,0,.98)
soil=plain('Dark exterior art planting soil',(.069,.065,.043),.85)
leaf=[plain('Original muted foliage '+str(i),c,.84)for i,c in enumerate([(.10,.17,.072),(.17,.22,.09),(.078,.13,.058)])]
scale_uv={stone:3.0,clad:2.5}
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
from mathutils.geometry import tessellate_polygon
# One asymmetrical closed eleven-facet main outline, with an actual narrow front-side indentation.
poly=[(-11.2,-7.6),(.80,-7.6),(.80,-5.38),(2.20,-5.38),(2.20,-7.6),(9.67,-7.6),(11.75,-4.85),(11.75,5.70),(8.90,8.78),(-8.45,8.78),(-11.20,6.20)]
N=len(poly);assert N==11
def scalepts(s):return [(x*s,y*s)for x,y in poly]
def fr(a,b):
 x,y=a;X,Y=b;dx=X-x;dy=Y-y;L=math.hypot(dx,dy);t=(dx/L,dy/L);n=(t[1],-t[0])
 def xf(p):
  u,v,z=p;return (x+t[0]*u+n[0]*v,y+t[1]*u+n[1]*v,z)
 xf.mirrored=True;return L,xf
def prism(B,label,m,pts,z,Z):
 n=len(pts);vv=[(x,y,z)for x,y in pts]+[(x,y,Z)for x,y in pts]
 faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(j,(j+1)%n,(j+1)%n+n,j+n)for j in range(n)]
 B.add(label,m,vv,faces)
def wedge(B,label,m,pts,zlo,zhi):
 n=len(pts);vv=[(x,y,zlo(x,y))for x,y in pts]+[(x,y,zhi(x,y))for x,y in pts]
 f=[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(j,(j+1)%n,(j+1)%n+n,j+n)for j in range(n)]
 B.add(label,m,vv,f)
def seed(*a):return int(hashlib.sha256('|'.join(map(str,a)).encode()).hexdigest()[:12],16)
def Z(i):return 0 if i==0 else 4.85+(i-1)*3.18
top=Z(15)
def hroof(x,y):
 # Two flat art planes meet along y=1.4; high side slopes east rather than stepped mass.
 return top+1.58+2.95*((x+11.2)/22.95)+.86*(1-abs(y-1.4)/10.18)
def clip(pts,side):
 out=[]
 for j,A in enumerate(pts):
  B=pts[(j+1)%len(pts)]
  fa=(A[1]-1.4)*side;fb=(B[1]-1.4)*side
  if fa>=-1e-9:out.append(A)
  if fa*fb<0:
   t=(1.4-A[1])/(B[1]-A[1]);out.append((A[0]+t*(B[0]-A[0]),1.4))
 return out
def front_piece(B,lod,label,mat,xf,a,b,full=True):
 if lod==0 or full:B.box(label,mat,a,b,xf)
 else:
  x,y,z=a;X,Y,Z=b;B.add(label,mat,[xf(q)for q in [(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)]],[(0,1,2,3)])
def wall(B,lod,i):
 z=Z(i);h=Z(i+1)-z
 for k in range(N):
  L,xf=fr(poly[k],poly[(k+1)%N]);lab=f'F{i:02d} facade facet {k:02d}'
  def P(m,a,b,l=lab):B.box(l,m,a,b,xf)
  def W(m,a,b,l=lab):front_piece(B,lod,l,m,xf,a,b,False)
  def C(m,a,b,bevel,l=lab):
   if lod==0:B.chamfer(l,m,a,b,bevel,xf)
   else:B.box(l,m,a,b,xf)
  e=.012;lo=z+.20 if i else z+.035;hi=z+h-.06
  if k in (1,2,3):
   # Real narrow exterior slit, fully modeled side/back surfaces. No interior path.
   m=graphite if k!=2 else dark
   P(m,(e,-.36,lo),(L-e,0,hi))
   # Deep vertical metal ribs sit on the cut reveals, distinct tonal channel.
   if k==2:
    for j in range(3 if lod==0 else 2):
     u=.18+j*(L-.36)/(2 if lod==0 else 1)
     P(clad,(u-.035,-.018,lo+.007),(u+.035,.087,hi-.013))
   else:
    P(teal,(e+.055,-.04,lo),(e+.14,.045,hi))
   P(dark,(e,-.35,hi),(L-e,-.15,z+h-.007))
   continue
  n={0:3,4:2,5:1,6:3,7:1,8:5,9:1,10:4}[k]
  if i==0 and k==8:n=4
  # Nonuniform bay widths instead of a repeated equal blue grid.
  weights={3:[.94,1.13,.93],2:[1.12,.88],4:[.91,1.13,.93,1.03],5:[.92,1.04,1.12,.99,.93],1:[1.0]}[n]
  weights=[a/sum(weights)for a in weights];a=e
  for j,p in enumerate(weights):
   b=a+(L-2*e)*p;u=(a+b)*.5;uw=b-a
   mainwide=(k in (0,4,6,8,10))
   z0=z+.48 if i else z+.32;z1=z+h-.26 if i else z+h-.56
   if i and (i+j+k)%5==0:z0+=.20;z1-=.10
   if i and (k in (5,7,9)):z0=z+.63;z1=z+h-.35
   entry=(i==0 and k==0 and j==1)
   if entry:z0=.09;z1=h-.57
   z0=max(lo+.015,z0)
   rat=.86 if mainwide else .77
   if i==0:rat=.83
   if entry:rat=.91
   width=uw*rat;u0=u-width/2;u1=u+width/2
   dep=(.34 if k in (0,4,8) else .40)+(.055 if j%2 else 0)
   if i==0:dep=.65
   if entry:dep=.91
   face=stone if i==0 else (clad if k in (0,4,5,7,8) else stone)
   lower=graphite if i else stone
   # Actual geometric walls and spandrels, preserving true window recess.
   P(face,(a,-dep,lo),(u0,.0,hi));P(face,(u1,-dep,lo),(b,0,hi))
   P(lower,(u0,-dep,lo),(u1,0,z0))
   P(face,(u0,-dep,z1),(u1,0,hi))
   pv=-dep+.055;fb=.047 if lod==0 else .052
   W(dark,(u0+.012,pv-.045,z0+.012),(u1-.012,pv-.011,z1-.012))
   W(frame_m,(u0+.016,pv-.01,z0+.018),(u0+.016+fb,pv+.059,z1-.018))
   W(frame_m,(u1-.016-fb,pv-.01,z0+.018),(u1-.016,pv+.059,z1-.018))
   W(frame_m,(u0+.016+fb,pv-.01,z0+.018),(u1-.016-fb,pv+.059,z0+.018+fb))
   W(frame_m,(u0+.016+fb,pv-.01,z1-.018-fb),(u1-.016-fb,pv+.059,z1-.018))
   inner0=u0+.016+fb;inner1=u1-.016-fb;vv0=z0+.018+fb;vv1=z1-.018-fb
   seg=2 if entry or width<2 else (3 if mainwide else 2)
   rr=random.Random(seed(190,i,k,j));ww=(inner1-inner0)/seg
   for q in range(seg):
    A=inner0+ww*q+(.029 if q else .004);C0=inner0+ww*(q+1)-(.029 if q+1<seg else .004)
    col=rr.choice(lit)if rr.random()<(.22 if i else .36)else rr.choice(glass)
    if entry:col=glass[0] if q==0 else lit[1]
    W(col,(A,pv+.004,vv0+.004),(C0,pv+.020,vv1-.004))
    if q+1<seg:
     u1b=inner0+ww*(q+1);W(frame_m,(u1b-.029,pv-.01,vv0),(u1b+.029,pv+.067,vv1))
   # Dark thin transom at meaningful facade level; different from pasted window strips.
   if i!=0:
    ztr=z+.82 if (i+j)%3==0 else z+2.26
    if vv0+.07<ztr<vv1-.07:W(frame_m,(inner0,pv+.024,ztr-.018),(inner1,pv+.070,ztr+.018))
   elif not entry:
    ztr=z1-.54;W(frame_m,(inner0,pv+.028,ztr-.029),(inner1,pv+.087,ztr+.029))
   # Raised geometric sill and inner jamb in stable gray metal, true depth preserved on both.
   C(clad,(u0-.050,-.11,z0-.067),(u1+.05,.073,z0),.016)
   if lod==0:
    # Small real metallic window opening strip, most details on near.
    P(frame_m,(inner0+.085,pv+.058,vv0+.12),(inner0+.111,pv+.090,vv0+.31))
    P(ivory,(u0-.025,-.145,z0),(u0-.007,.032,z1))
    P(ivory,(u1+.007,-.145,z0),(u1+.025,.032,z1))
   # Long folded vertical fin accent spans the level seam on certain nonuniform locations.
   if i and ((k in (0,4) and j in (0,1))or (k%2==1 and n>1 and j==1) or (k in (5,7,9))):
    u2=a+.027
    # Actual angled profile with two faces; continuous slim color accent. Far retains silhouette.
    pts=[(u2-.035,-.04),(u2+.155,-.04),(u2+.19,.075),(u2+.09,.315),(u2+.019,.19)]
    vv=[xf((u,v,z+.032))for u,v in pts]+[xf((u,v,z+h-.021))for u,v in pts];npt=len(pts)
    faces=[tuple(range(npt)),tuple(reversed(range(npt,npt*2)))]+[(q+npt,(q+1)%npt+npt,(q+1)%npt,q)for q in range(npt)]
    B.add(lab+' angular vertical relief',teal if (k+j)%3==0 else clad,vv,faces)
    if lod==0:
     P(frame_m,(u2+.064,.281,z+.044),(u2+.084,.325,z+h-.036))
   # A folded gray-green shadow panel beside alternating narrow facade bay. Not a glass block.
   if i and k in (4,7,10) and j==0 and i%4!=2:
    span=.26 if uw<3.3 else .36
    for q in range(4 if lod==0 else 2):
     d=.09*q if lod==0 else .16*q
     P(louver,(u0-.08+d,.082,z0+.1),(u0-.04+d,.157,z1-.08))
   a=b
  # Continuous narrow facade end returns, shadow gap, and edge seam.
  P(stone,(.003,-.25,lo),(.027,.035,hi));P(stone,(L-.027,-.25,lo),(L-.003,.035,hi))
  P(dark,(e,-.34,hi),(L-e,-.14,z+h-.005))
def canopy(B,lod):
 # A discrete angular sculpted porte-cochere silhouette: plane facets, no engineering functionality.
 pts=[(-7.77,-7.57),(-2.55,-7.57),(-2.44,-9.15),(-3.00,-9.92),(-7.1,-9.7),(-7.87,-9.19)]
 # points clockwise; normalize signed area.
 if sum(pts[i][0]*pts[(i+1)%len(pts)][1]-pts[(i+1)%len(pts)][0]*pts[i][1]for i in range(len(pts)))<0:pts=pts[::-1]
 def low(x,y):return 3.48+(y+9.3)*.09-(x+5.1)*.035
 wedge(B,'Asymmetric folded entry canopy shadow',graphite,pts,low,lambda x,y:low(x,y)+.13)
 wedge(B,'Asymmetric folded gray silver entry canopy cap',clad,pts,lambda x,y:low(x,y)+.13,lambda x,y:low(x,y)+.25)
 # Small geometric exterior entry jambs and raised pulls as nonfunctional visual objects.
 for x in (-5.34,-5.06):
  B.box('Entry recessed bronze grip static art',frame_m,(x-.022,-6.88,1.18),(x+.022,-6.79,1.70))
 # Base entrance step: shallow continuous solid stone visual connection.
 B.box('Entry threshold slab',ivory,(-7.67,-8.07,.001),(-2.65,-7.57,.075))
 B.box('Entry threshold sill',graphite,(-7.48,-7.57,.002),(-2.82,-6.65,.085))
 # little warm static stripe in the underside, visually embedded.
 B.box('Canopy warm art accent',lamp,(-7.3,-8.97,3.440),(-3.0,-8.925,3.48))
def plant(B,lod,x,y,z,w,d,hseed,lab):
 B.box(lab,stone,(x-w/2,y-d/2,z),(x+w/2,y+d/2,z+.32));B.box(lab,soil,(x-w/2+.055,y-d/2+.055,z+.32),(x+w/2-.055,y+d/2-.055,z+.346))
 rr=random.Random(hseed)
 for k in range(64 if lod==0 else 28):
  u=x+rr.uniform(-w*.39,w*.39);v=y+rr.uniform(-d*.36,d*.36);zz=z+.35+rr.uniform(.03,.16);ang=rr.random()*math.tau;cs=math.cos(ang);sn=math.sin(ang);q=rr.uniform(.065,.16);r=q*(.27 if lod==0 else .39)
  B.add(lab+' small leaf art',leaf[k%3],[(u-q*cs,v-q*sn,zz),(u+r*sn,v-r*cs,zz+.023),(u+q*cs,v+q*sn,zz+.06),(u-r*sn,v+r*cs,zz+.023)],[(0,1,2,3)])
def make(lod):
 c=collection(f'Mist Seam LOD{lod}');B=Batch(c,c.name)
 # Optional visible presentation plinth, not a site plan.
 prism(B,'Single asymmetrical stone art plinth',stone,scalepts(1.08),-.17,0)
 # Ground entrance and genuine recesses; no usable rooms.
 wall(B,lod,0);canopy(B,lod)
 for k,(x,y,w,d) in enumerate([(-9.7,-8.05,1.40,.59),(-.2,-8.05,1.16,.59),(6.4,-8.05,1.45,.61),(11.83,2.6,.55,1.35)]):
  plant(B,lod,x,y,.0,w,d,seed('entry planter',k),'Ordinary outdoor art planter '+str(k))
 for i in range(1,15):
  z=Z(i)
  prism(B,f'F{i:02d} recess shaped graphite rim',graphite,poly,z,z+.192)
  wall(B,lod,i)
 # Actual canopy crown geometry: two flat sloping planes with a clear ridge, closure above top visible row.
 prism(B,'Top ordinary non-occupied cornice',graphite,poly,top-.002,top+.16)
 for k in range(N):
  a,b=poly[k],poly[(k+1)%N];L,xf=fr(a,b)
  # Divide along the ridge only when an exterior edge crosses y=1.4.
  cuts=[0.0,L]
  if (a[1]-1.4)*(b[1]-1.4)<0:cuts.insert(1,L*(1.4-a[1])/(b[1]-a[1]))
  for j in range(len(cuts)-1):
   u,v=cuts[j],cuts[j+1]
   def z_at(u,dep=0):
    x,y,z=xf((u,dep,0));return hroof(x,y)
   # continuous angled outer cap face; dark oxidized spandrel and separate edge thickness in slanted vertices.
   vv=[xf((u,-.10,top+.16)),xf((v,-.10,top+.16)),xf((v,-.10,z_at(v)-.015)),xf((u,-.10,z_at(u)-.015)),
       xf((u,.037,top+.16)),xf((v,.037,top+.16)),xf((v,.037,z_at(v)+.01)),xf((u,.037,z_at(u)+.01))]
   # Outward front surface orientation from tangent along +u, next vertex +z.
   B.add('Oblique folded crown facet '+str(k),graphite,vv,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])
   # Outline two irregularly spaced real upright fin fields in darkened gray metal.
   n=max(2,round((v-u)/(.55 if lod==0 else 1.05)))
   for q in range(n):
    U=u+(v-u)*(q+.5)/n;ww=.075 if lod==0 else .115;U0=max(u+.004,U-ww/2);U1=min(v-.004,U+ww/2)
    if U1-U0<=.015:continue
    # each panel has sloping top and finite side extent.
    vv=[xf((U0,.032,top+.28)),xf((U1,.032,top+.28)),xf((U1,.032,z_at(U1)-.13)),xf((U0,.032,z_at(U0)-.13)),
        xf((U0,.16,top+.28)),xf((U1,.16,top+.28)),xf((U1,.16,z_at(U1)-.13)),xf((U0,.16,z_at(U0)-.13))]
    B.add('Crown upright individual edge fins',clad,vv,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])
  # Cap border actual slanted coping strip along edge, segmented across ridge.
  for j in range(len(cuts)-1):
   a0,c0=cuts[j],cuts[j+1]
   if c0-a0<.02:continue
   pts=[(a0,-.10),(c0,-.10),(c0,.13),(a0,.13)]
   vv=[xf((x,y,z_at(x,y)+.025))for x,y in pts]+[xf((x,y,z_at(x,y)+.155))for x,y in pts]
   f=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
   B.add('Folded roof edge metal coping',clad,vv,f)
 # Actual two-plane top patches. Each is planar before triangulation; concave shape preserved.
 for side in (-1,1):
  pts=clip(poly,side)
  wedge(B,'Roof folded plane '+str(side),clad if side<0 else stone,pts,lambda x,y:hroof(x,y)-.106,lambda x,y:hroof(x,y)+.025)
 # Thin raised seam trim at the meeting of the two actual flat fold planes.
 for a,b in ((1.31,1.4),(1.4,1.49)):
  pts=[(-11.17,a),(11.72,a),(11.72,b),(-11.17,b)]
  wedge(B,'Fold roof visibly divided ridge trim',graphite,pts,lambda x,y:hroof(x,y)+.027,lambda x,y:hroof(x,y)+.109)
 # Small decorative exterior rooftop equipment, bottom fits sloping artwork surface, not functional.
 for j,(x,y,w,d,height) in enumerate([(6.9,3.8,2.8,1.75,.75),(2.9,4.1,1.4,1.45,.47),(-6.5,2.9,2.1,1.38,.55)]):
  pts=[(x-w/2,y-d/2),(x+w/2,y-d/2),(x+w/2,y+d/2),(x-w/2,y+d/2)]
  z=max(hroof(a,b)for a,b in pts)+height
  wedge(B,'Small decorative roof casing '+str(j),graphite,pts,lambda a,b:hroof(a,b)+.027,lambda a,b:z)
  B.box('Small decorative roof casing lid '+str(j),clad,(x-w/2-.04,y-d/2-.04,z),(x+w/2+.04,y+d/2+.04,z+.055))
  zz=max(hroof(a,b)for a,b in pts)+.09
  if z-zz>.16:
   for k in range(6 if lod==0 else 3):
    aaa=zz+k*(z-zz-.08)/(6 if lod==0 else 3)
    B.box('Small roof decorative louver',frame_m,(x-w/2+.12,y-d/2-.03,aaa),(x+w/2-.12,y-d/2+.019,aaa+(.025 if lod==0 else .043)))
 return c,B.finish()
assets={}
for lod in (0,1):
 c,(obs,drop)=make(lod);assets[lod]=(c,obs,drop)
print('independent art geometry created',flush=True)
def show(lod):
 for j,(c,obs,dr) in assets.items():
  c.hide_viewport=False;c.hide_render=j!=lod
  for o in obs:o.hide_set(j!=lod);o.select_set(j==lod)
 bpy.context.view_layer.update()
def stat(obs):
 v=[o.matrix_world@Vector(b)for o in obs for b in o.bound_box];t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return {'objects':len(obs),'triangles':t,'bounds':[[min(p[i]for p in v)for i in range(3)],[max(p[i]for p in v)for i in range(3)]]}
meta={}
for lod,(c,obs,drop) in assets.items():
 show(lod);tmp=collection('Temporary independent material batch art export')
 for o in obs:o.select_set(False)
 groups={}
 for o in obs:groups.setdefault(o.data.materials[0],[]).append(o)
 ex=[]
 for ma,oo in groups.items():
  vv=[];ff=[];uv=[]
  for o in oo:
   me=o.data;off=len(vv);vv += [tuple(o.matrix_world@v.co)for v in me.vertices]
   for f in me.polygons:
    ff.append(tuple(off+i for i in f.vertices));uv.append([tuple(me.uv_layers.active.data[i].uv)for i in f.loop_indices])
  me=bpy.data.meshes.new('Mist Seam | '+ma.name);me.from_pydata(vv,[],ff);me.update();u=me.uv_layers.new(name='Art exterior UV')
  for f,coords in zip(me.polygons,uv):
   for k,v in zip(f.loop_indices,coords):u.data[k].uv=v
  o=bpy.data.objects.new(f'LOD{lod} | '+ma.name,me);tmp.objects.link(o);me.materials.append(ma);o.select_set(True);ex.append(o)
 bpy.context.view_layer.update();bpy.context.view_layer.objects.active=ex[0]
 st=stat(obs);et=stat(ex);assert st['triangles']==et['triangles'] and st['bounds']==et['bounds']
 path=P/f'MistSeam-LOD{lod}.glb';bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_draco_mesh_compression_enable=False,export_normals=True,export_materials='EXPORT')
 meta[str(lod)]=st;meta[str(lod)].update({'export_objects':et['objects'],'exact_shared_polygons_removed':drop,'bytes':path.stat().st_size,'sha':hashlib.sha256(path.read_bytes()).hexdigest()})
 for o in ex:bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(tmp)
print(meta,flush=True)
(P/'build-evidence.json').write_text(json.dumps({'visible_external_levels':15,'entry_level':1,'upper_exterior_window_rows':14,'actual_concave_11_facet_outline':poly,'roof_fold_split_y_art_units':1.4,'distinct_original_design_count':1,'external_geometry_used':0,'external_texture_used':0,'lod_stats':meta},indent=2)+'\n')
# Independent neutral visual photography, excluded from GLBs.
show(0);photo=collection('Neutral art photographic rig')
def cam(name,loc,target,lens):
 a=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.lens=lens;return o
c1=cam('Wide folded roof and cut seam',(56,-77,63),(0,0,25),47)
c2=cam('Close asymmetric facade and foyer',(-29,-36,14.8),(-.8,-4,15),29)
back=plain('Quiet gallery photography backdrop',(.16,.178,.182),.86);me=bpy.data.meshes.new('Backdrop');me.from_pydata([(-145,-145,-.173),(145,-145,-.173),(145,145,-.173),(-145,145,-.173)],[],[(0,1,2,3)]);me.update();o=bpy.data.objects.new('Backdrop',me);photo.objects.link(o);me.materials.append(mats[back])
def area(name,loc,target,energy,size,col):
 a=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.energy=energy;a.size=size;a.color=col;return o
a=bpy.data.lights.new('Art sun','SUN');sun=bpy.data.objects.new('Art sun',a);photo.objects.link(sun);sun.rotation_euler=(Vector((0,0,18))-Vector((-33,-57,72))).to_track_quat('-Z','Y').to_euler();a.energy=3.15;a.color=(1,.95,.85);a.angle=.075
area('Cool photography fill',(27,-38,46),(0,-4,20),13500,35,(.82,.92,1));area('Pale folded roof rim',(-17,24,71),(0,0,38),24000,42,(1,.87,.68))
w=bpy.data.worlds.new('Quiet scene painted sky');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.48,.56,.65,1);bg.inputs['Strength'].default_value=.47
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=14;s.cycles.use_denoising=False;s.cycles.seed=190;s.cycles.max_bounces=7;s.render.resolution_x=810;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.camera=c1
for me in list(bpy.data.meshes):
 if me.users==0:bpy.data.meshes.remove(me)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'MistSeam.blend'),compress=True)
if '--no-preview' not in sys.argv:
 for k,c in enumerate((c1,c2),1):
  s.camera=c;s.render.filepath=str(P/f'preview-{k}.jpg');bpy.ops.render.render(write_still=True)
