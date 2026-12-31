"""New separate fictional linked-wing art tower, no engineering, real place or functional interior."""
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
brick=tiled('Original light linen brick courses','linen-brick',.83)
stone=tiled('Original pale mineral stone entrance and band','pale-mineral',.69)
frame=plain('Fine dark graphite joinery',(.045,.052,.050),.41,.51)
sill=plain('Muted dark bronze satin coping',(.18,.149,.105),.47,.55)
shadow=plain('Deep charcoal recess lining',(.032,.031,.028),.75)
cement=plain('Quiet pale mortar faceted trim',(.50,.48,.42),.68)
roof=plain('Muted dark green roof cap',(.085,.118,.103),.58,.31)
wood=plain('Weathered bronze oak entry decoration',(.25,.128,.065),.65)
glass=[plain('Quiet warm smoky exterior glass A',(.155,.178,.174),.29,.21),plain('Quiet cool exterior glass B',(.101,.145,.158),.23,.25),plain('Pale gray exterior drape pane',(.245,.246,.221),.50),plain('Dark olive tinted exterior glass C',(.098,.120,.094),.25,.23)]
lit=[plain('Warm amber interior-art pane',(.68,.37,.155),.50,0,.58),plain('Warm ivory interior-art pane',(.65,.52,.34),.55,0,.47),plain('Warm pale interior-art pane',(.56,.44,.245),.57,0,.48)]
lamp=plain('Quiet entry ornamental light',(.77,.54,.30),.58,0,.84)
soil=plain('Dark exterior art planting soil',(.072,.065,.042),.85)
leaf=[plain('Original muted foliage '+str(i),c,.83)for i,c in enumerate([(.10,.17,.072),(.17,.22,.09),(.078,.13,.058)])]
scale_uv={stone:2.8,brick:2.4}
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
# Original asymmetrical two wings, both resting on one visibly continuous common art plinth.
# A low short, recessed central link visually joins the two wings; no actual room or circulation.
W0=[(-13.55,-7.00),(-2.45,-7.00),(-2.05,-6.60),(-2.05,6.55),(-13.55,6.55)]
W1=[(2.05,-5.88),(12.58,-5.88),(13.1,-5.32),(13.1,7.70),(2.05,7.70)]
LINK=[(-2.05,-3.55),(2.05,-3.55),(2.05,4.50),(-2.05,4.50)]
BASE=[(-14.03,-7.38),(-13.55,-7.88),(13.1,-7.88),(13.57,-7.38),(13.57,8.08),(-14.03,8.08)]
wings=(W0,W1);rows=(15,12);height=3.02;pod=5.24
def zrow(i):return pod+(i-1)*height
def edge(a,b):
 x,y=a;X,Y=b;dx=X-x;dy=Y-y;L=math.hypot(dx,dy);t=(dx/L,dy/L);n=(t[1],-t[0])
 def xf(p):u,v,z=p;return (x+t[0]*u+n[0]*v,y+t[1]*u+n[1]*v,z)
 xf.mirrored=True;return L,xf
def prism(B,label,m,pts,z,Z):
 n=len(pts);vv=[(x,y,z)for x,y in pts]+[(x,y,Z)for x,y in pts]
 f=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n)for j in range(n)]
 B.add(label,m,vv,f)
def scaled(pts,k):
 x=sum(x for x,y in pts)/len(pts);y=sum(y for x,y in pts)/len(pts)
 return [(x+(X-x)*k,y+(Y-y)*k)for X,Y in pts]
def seed(*a):return int(hashlib.sha256('|'.join(map(str,a)).encode()).hexdigest()[:12],16)
def viewface(B,lod,label,m,xf,a,b):
 if lod==0:B.box(label,m,a,b,xf)
 else:
  x,y,z=a;X,Y,Z=b;B.add(label,m,[xf(q)for q in [(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)]],[(0,1,2,3)])
def window_wall(B,lod,which,i,k,poly,is_ground=False,is_link=False):
 L,xf=edge(poly[k],poly[(k+1)%len(poly)]);lab=('Common podium' if is_ground else ('Center link' if is_link else f'Wing{which}'))+f' F{i:02d} face {k:02d}'
 z=.0 if is_ground else zrow(i);h=pod if is_ground else height
 lo=z+.14 if is_ground else z+.11;hi=z+h-.08;e=.012
 def X(m,a,b,label=lab):B.box(label,m,a,b,xf)
 def V(m,a,b,label=lab):viewface(B,lod,label,m,xf,a,b)
 if L<1.0:
  X(stone,(e,-.40,lo),(L-e,0,hi));return
 # Actual side windows interrupted where connector joins: link is separate, not intersecting towers.
 if is_link and k in (1,3):
  # no interior model, no overlapping full coincident side faces; connector side seam is internal.
  return
 intervals=[(e,L-e)]
 if not is_ground and not is_link and i<=5 and ((which==0 and k==2)or(which==1 and k==4)):
  # Tower inward faces align with connector edges in y, omit concealed central wall region.
  # For W0 right edge +Y from -6.6; W1 left edge -Y from +7.7.
  if which==0:minus=(3.05,11.10)
  else:minus=(3.20,11.25)
  intervals=[(e,minus[0]-.009),(minus[1]+.009,L-e)]
 n0=round(L/(2.4 if is_ground else (2.21 if which==0 else 2.50)))
 if is_link:n0=2
 if is_ground:n0=round(L/3.8)
 for pidx,(start,end) in enumerate(intervals):
  span=end-start
  if span<.06:continue
  n=max(1,round(n0*span/L))
  weights=[1.+(.07 if (j+i+k+which)%3==0 else -.031) for j in range(n)];total=sum(weights)
  a=start
  for j,w in enumerate(weights):
   b=a+span*w/total
   if j==n-1:b=end
   width=b-a;u=(a+b)/2
   primary=is_ground and k==1
   front=is_ground and k in (1,3,4,5)
   ent=is_ground and primary and j in (1,3,5)
   dep=.68 if is_ground else (.31 if is_link else .43)
   if ent:dep=.86
   # Brick piers and varying jamb proportions keep repeated windows from merging into a single strip.
   cut=width*(.88 if primary else (.78 if is_ground else (.66 if (which+i//4+j+k)%4==0 else .75)))
   if is_link:cut=width*.85
   u0=u-cut/2;u1=u+cut/2
   zz=z+.72 if not is_ground else z+.22
   ZZ=z+h-.38 if not is_ground else z+h-.69
   if ent:zz=.065
   zz=max(lo+.008,zz)
   if not is_ground and (j+k+i)%6==0:zz+=.14
   # Body genuine four-sided window reveals.
   material=stone if is_ground else brick
   X(material,(a,-dep,lo),(u0,0,hi));X(material,(u1,-dep,lo),(b,0,hi))
   X(material,(u0,-dep,lo),(u1,0,zz));X(material,(u0,-dep,ZZ),(u1,0,hi))
   pv=-dep+.055;f=.049 if lod==0 else .055
   V(shadow,(u0+.012,pv-.050,zz+.010),(u1-.012,pv-.010,ZZ-.010))
   for a0,b0 in (((u0+.012,pv-.01,zz+.011),(u0+.012+f,pv+.070,ZZ-.011)),((u1-.012-f,pv-.01,zz+.011),(u1-.012,pv+.070,ZZ-.011)),((u0+.012+f,pv-.01,zz+.011),(u1-.012-f,pv+.070,zz+.011+f)),((u0+.012+f,pv-.01,ZZ-.011-f),(u1-.012-f,pv+.070,ZZ-.011))):
    V(frame,a0,b0)
   U=u0+.012+f;U1=u1-.012-f;Z0=zz+.011+f;Z1=ZZ-.011-f
   panes=3 if is_ground and cut>2.6 else 2 if cut>1.14 else 1
   rng=random.Random(seed('Linen art',which,i,k,pidx,j));step=(U1-U)/panes
   for q in range(panes):
    aa=U+q*step+(.031 if q else .004);bb=U+(q+1)*step-(.031 if q+1<panes else .004)
    if bb-aa<.025:continue
    col=rng.choice(lit) if rng.random()<(.41 if is_ground else .21) else rng.choice(glass)
    if ent:col=glass[0] if q==panes//2 else lit[1]
    V(col,(aa,pv+.005,Z0+.004),(bb,pv+.025,Z1-.004))
    if q+1<panes:
     t=U+(q+1)*step;V(frame,(t-.031,pv-.007,Z0),(t+.031,pv+.075,Z1))
   ztrans=(Z0+(Z1-Z0)*.72)if is_ground else(Z0+(Z1-Z0)*(.30 if (j+i)%4==0 else .78))
   V(frame,(U,pv+.027,ztrans-.025),(U1,pv+.077,ztrans+.025))
   # Real sill projecting from jamb; slightly bevel near with slimmer dark coping.
   if not ent:
    if lod==0:B.chamfer(lab+' solid window sill',stone,(u0-.05,-.10,zz-.077),(u1+.05,.12,zz),.022,xf)
    else:X(stone,(u0-.05,-.10,zz-.077),(u1+.05,.12,zz),lab+' solid window sill')
   if lod==0 and not is_ground:
    V(sill,(u0-.027,-.15,zz),(u0-.004,.028,ZZ));V(sill,(u1+.004,-.15,zz),(u1+.027,.028,ZZ))
   if lod==0 and is_ground and ent:
    middle=(U+U1)/2
    X(sill,(middle-.14,pv+.115,zz+1.02),(middle-.105,pv+.159,zz+1.52),lab+' static entrance pull')
    X(sill,(middle+.105,pv+.115,zz+1.02),(middle+.14,pv+.159,zz+1.52),lab+' static entrance pull')
   # Thin brick-face pilaster strips on corner and every other bay near primary facade; actual raised masonry.
   if not is_ground and not is_link and (j==0 or(j+k)%3==0):
    endx=min(a+.17,u0-.025)
    if endx-a>.08:
     X(brick,(a+.021,-.009,lo+.01),(endx,.089,hi-.012),lab+' brick pilaster')
     if lod==0:
      X(cement,(a+.026,.088,lo+.03),(endx-.006,.111,lo+.079),lab+' pilaster base edge')
   # Small geometric commercial fascia and recurring vertical copper reveals.
   if is_ground:
    X(sill,(a+.012,.014,hi-.48),(b-.012,.115,hi-.29),lab+' bronze shop fascia')
    if primary:
     X(wood,(a+.05,0,lo+.025),(u0-.02,.075,hi-.51),lab+' shop jamb')
     if ent:
      X(lamp,(u0+.22,.061,hi-.64),(u1-.22,.092,hi-.60),lab+' warm ornamental fascia')
   a=b
 # narrow return caps are real; interrupted in inward connector area by partial intervals.
 for a,b in intervals:
  if b-a>.04:
   X(shadow,(a,-.30,hi+.001),(b,-.015,z+h-.006),lab+' reveal seam backing')
def roofdetail(B,lod,poly,top,num):
 # Distinct decorative upper caps: open lowered inner flat art surface, no engineering/occupancy.
 prism(B,f'Wing{num} layered upper coping band',brick,scaled(poly,1.018),top,top+.52)
 prism(B,f'Wing{num} inset neutral roof plane',roof,scaled(poly,.94),top+.53,top+.66)
 for k in range(len(poly)):
  L,xf=edge(poly[k],poly[(k+1)%len(poly)])
  B.box(f'Wing{num} standing edge parapet {k}',stone,(.015,-.22,top+.48),(L-.015,.02,top+1.04),xf)
  B.box(f'Wing{num} bronze parapet coping {k}',sill,(.019,-.24,top+1.04),(L-.019,.035,top+1.15),xf)
  if lod==0 and L>2:
   for j in range(round(L/1.7)):
    u=(j+.5)*L/round(L/1.7)
    B.box(f'Wing{num} coping detail seams',frame,(u-.014,-.241,top+1.07),(u+.014,.036,top+1.151),xf)
 if num==0:
  B.box('Tall wing shallow raised roof art crest',brick,(-12.25,-5.46,top+.66),(-8.58,-3.42,top+1.58))
  B.chamfer('Tall wing warm stone crest cap',stone,(-12.33,-5.54,top+1.58),(-8.50,-3.34,top+1.675),.055)
  for k in range(10 if lod==0 else 5):
   x=-12.03+k*3.17/(10 if lod==0 else 5)
   B.box('Tall wing crest shallow bronze slats',sill,(x,-5.495,top+.78),(x+.050,-5.445,top+1.43))
 else:
  # Offset compact rear roof art enclosure instead of reusing the taller wing crest.
  B.chamfer('Short wing low terracotta-tinted art roof casing',brick,(9.45,-4.60,top+.66),(11.85,-2.86,top+1.22),.08)
  B.chamfer('Short wing broad quiet roof coping',stone,(9.36,-4.69,top+1.23),(11.94,-2.77,top+1.34),.06)
 # Decorative roof boxes/lamellae in two distinct patterns; no functional machine design.
 parts=[(-10.4,1.7,2.9,1.6,.81),(-5.7,3.25,1.50,1.05,.56)] if num==0 else[(5.3,3.8,2.35,1.22,.68),(9.6,1.62,1.64,1.32,.54),(7.2,5.9,1.03,.91,.49)]
 for j,(x,y,w,d,h) in enumerate(parts):
  B.box(f'Wing{num} decorative roof box {j}',shadow,(x-w/2,y-d/2,top+.657),(x+w/2,y+d/2,top+.66+h))
  B.chamfer(f'Wing{num} decorative roof box lid {j}',stone,(x-w/2-.04,y-d/2-.04,top+.66+h),(x+w/2+.04,y+d/2+.04,top+.72+h),.025)
  n=7 if lod==0 else 3
  for k in range(n):
   a=top+.75+k*(h-.13)/n
   B.box(f'Wing{num} decorative dark roof slats {j}',frame,(x-w/2+.11,y-d/2-.045,a),(x+w/2-.11,y-d/2+.016,a+(.025 if lod==0 else .045)))
def planter(B,lod,x,y,ww,dd):
 B.chamfer('Small ordinary entrance art planter',stone,(x-ww/2,y-dd/2,0),(x+ww/2,y+dd/2,.33),.06)
 B.box('Planter dark visual soil',soil,(x-ww/2+.04,y-dd/2+.04,.33),(x+ww/2-.04,y+dd/2-.04,.36))
 rr=random.Random(seed(x,y))
 for i in range(48 if lod==0 else 22):
  a=rr.uniform(-ww*.39,ww*.39)+x;b=rr.uniform(-dd*.39,dd*.39)+y;z=.36+rr.uniform(.02,.14);q=rr.uniform(.06,.14);ang=rr.uniform(0,math.tau);c=math.cos(ang);s=math.sin(ang)
  r=q*.37;B.add('Small original art leaves',leaf[i%3],[(a-q*c,b-q*s,z),(a+r*s,b-r*c,z+.035),(a+q*c,b+q*s,z+.065),(a-r*s,b+r*c,z+.035)],[(0,1,2,3)])
def make(lod):
 c=collection(f'Linen Bridge LOD{lod}');B=Batch(c,c.name)
 prism(B,'Single shared exterior stone display base',stone,[(-14.28,-8.50),(-13.92,-8.98),(13.46,-8.98),(13.85,-8.50),(13.85,8.34),(-14.28,8.34)],-.15,0)
 for k in range(len(BASE)):window_wall(B,lod,0,0,k,BASE,True)
 # Front continuous thin sculptural metal fascia, recessed glazing visible beneath it and above.
 B.box('Common bronze continuous commercial canopy',sill,(-13.54,-8.75,3.77),(13.09,-7.88,3.91))
 B.box('Pale fascia crown on shared lower block',stone,(-13.56,-8.78,3.91),(13.11,-7.88,4.04))
 B.box('Common continuous low entrance step',stone,(-13.51,-8.27,.001),(13.05,-7.88,.075))
 for x in (-12.3,-7.6,-2.6,3.8,8.6,12.1):
  B.box('Warm undercanopy art light',lamp,(x-.34,-8.43,3.753),(x+.34,-8.39,3.770))
 for x in (-12.8,-4.7,4.7,12.5):planter(B,lod,x,-8.58,.97,.49)
 prism(B,'Shared upper podium dark reveal',shadow,BASE,4.98,5.22)
 # podium roof exposed front and rear; plane closing upper surface under both wing footprints.
 prism(B,'Shared warm stone podium roof',stone,BASE,5.22,5.24)
 for num,poly in enumerate(wings):
  for i in range(1,rows[num]+1):
   z=zrow(i)
   # Primary divisions read as alternating brick courses plus deeper continuous stone at group boundaries.
   prism(B,f'Wing{num} F{i:02d} continuous horizontal relief',stone if i in (5,10,rows[num])else brick,scaled(poly,1.004 if i not in (5,10,rows[num])else 1.009),z,z+.105)
   for k in range(len(poly)):window_wall(B,lod,num,i,k,poly)
  # Fine continuous front edge strips are mounted just on the blank corner-jamb portion.
  if num==0:
   for a in (-13.50,-2.59):
    B.box('Tall wing continuous bronze outer corner accent',sill,(a-.038,-7.095,pod+.13),(a+.037,-7.008,zrow(rows[num]+1)-.12))
  else:
   for a in (2.09,12.49):
    B.box('Short wing continuous dark fine edge seam',frame,(a-.027,-5.951,pod+.13),(a+.027,-5.886,zrow(rows[num]+1)-.12))
  roofdetail(B,lod,poly,zrow(rows[num]+1),num)
 # Short 5-level visual central link, fronts set farther back than both outer wings, continuously joins.
 for i in range(1,6):
  z=zrow(i)
  B.box(f'Center link F{i:02d} bronze horizontal relief',sill,(-2.048,-3.57,z),(2.048,4.52,z+.104))
  for k in (0,2):window_wall(B,lod,0,i,k,LINK,False,True)
 prism(B,'Center link visible independent lower roof',roof,LINK,zrow(6),zrow(6)+.14)
 B.box('Short center link front stone cap',stone,(-2.04,-3.59,zrow(6)+.14),(2.04,-3.38,zrow(6)+.58))
 B.box('Short center link rear stone cap',stone,(-2.04,4.31,zrow(6)+.14),(2.04,4.55,zrow(6)+.58))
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
  me=bpy.data.meshes.new('Linen Bridge | '+ma.name);me.from_pydata(vv,[],ff);me.update();u=me.uv_layers.new(name='Art exterior UV')
  for f,coords in zip(me.polygons,uv):
   for k,v in zip(f.loop_indices,coords):u.data[k].uv=v
  o=bpy.data.objects.new(f'LOD{lod} | '+ma.name,me);tmp.objects.link(o);me.materials.append(ma);o.select_set(True);ex.append(o)
 bpy.context.view_layer.update();bpy.context.view_layer.objects.active=ex[0]
 st=stat(obs);et=stat(ex);assert st['triangles']==et['triangles'] and st['bounds']==et['bounds']
 path=P/f'LinenBridge-LOD{lod}.glb';bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_draco_mesh_compression_enable=False,export_normals=True,export_materials='EXPORT')
 meta[str(lod)]=st;meta[str(lod)].update({'export_objects':et['objects'],'exact_shared_polygons_removed':drop,'bytes':path.stat().st_size,'sha':hashlib.sha256(path.read_bytes()).hexdigest()})
 for o in ex:bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(tmp)
print(meta,flush=True)
(P/'build-evidence.json').write_text(json.dumps({'visible_whole_building_tallest_external_levels':16,'entry_level':1,'exterior_upper_rows_by_wing':[15,12],'center_link_upper_rows':5,'original_wing_footprints':wings,'single_shared_podium_footprint':BASE,'distinct_original_design_count':1,'external_geometry_used':0,'external_texture_used':0,'lod_stats':meta},indent=2)+'\n')
# Independent neutral visual photography, excluded from GLBs.
show(0);photo=collection('Neutral art photographic rig')
def cam(name,loc,target,lens):
 a=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.lens=lens;return o
c1=cam('Wide linked wing exterior and stepping heights',(54,-79,64),(0,0,26),47)
c2=cam('Close shared entrance and short central link',(-22,-36,14.2),(-1.0,-4,13),28)
back=plain('Quiet gallery photography backdrop',(.16,.178,.182),.86);me=bpy.data.meshes.new('Backdrop');me.from_pydata([(-145,-145,-.173),(145,-145,-.173),(145,145,-.173),(-145,145,-.173)],[],[(0,1,2,3)]);me.update();o=bpy.data.objects.new('Backdrop',me);photo.objects.link(o);me.materials.append(mats[back])
def area(name,loc,target,energy,size,col):
 a=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.energy=energy;a.size=size;a.color=col;return o
a=bpy.data.lights.new('Art sun','SUN');sun=bpy.data.objects.new('Art sun',a);photo.objects.link(sun);sun.rotation_euler=(Vector((0,0,18))-Vector((-33,-57,72))).to_track_quat('-Z','Y').to_euler();a.energy=3.15;a.color=(1,.95,.85);a.angle=.075
area('Cool photography fill',(27,-38,46),(0,-4,20),13500,35,(.82,.92,1));area('Pale folded roof rim',(-17,24,71),(0,0,38),24000,42,(1,.87,.68))
w=bpy.data.worlds.new('Quiet scene painted sky');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.48,.56,.65,1);bg.inputs['Strength'].default_value=.47
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=14;s.cycles.use_denoising=False;s.cycles.seed=193;s.cycles.max_bounces=7;s.render.resolution_x=810;s.render.resolution_y=1080;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.camera=c1
for me in list(bpy.data.meshes):
 if me.users==0:bpy.data.meshes.remove(me)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'LinenBridge.blend'),compress=True)
if '--no-preview' not in sys.argv:
 for k,c in enumerate((c1,c2),1):
  s.camera=c;s.render.filepath=str(P/f'preview-{k}.jpg');bpy.ops.render.render(write_still=True)
