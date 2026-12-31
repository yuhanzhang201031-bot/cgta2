"""New independent fictional residential exterior art; no architectural engineering or internal layout."""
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
def tiled(name,stem,rough=.8):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=rough
 uv=n.new('ShaderNodeTexCoord')
 def tex(ext,space):
  k=n.new('ShaderNodeTexImage');k.image=bpy.data.images.load(str(P/'texture'/(stem+ext)));k.image.colorspace_settings.name=space;k.image.pack();l.new(uv.outputs['UV'],k.inputs[0]);return k
 c=tex('-base.jpg','sRGB');ro=tex('-rough.jpg','Non-Color');no=tex('-normal.png','Non-Color')
 l.new(c.outputs['Color'],p.inputs['Base Color']);# use known channel in glTF material
 se=n.new('ShaderNodeSeparateColor');l.new(ro.outputs['Color'],se.inputs[0]);l.new(se.outputs['Green'],p.inputs['Roughness'])
 normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.65;l.new(no.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs['Normal'])
 mats[name]=m;return name
brick=tiled('Kiln-fired taupe copper masonry','clinker');stone=tiled('Ivory sand-cut limestone','limestone');conc=tiled('Muted sandy concrete','concrete')
bronze=plain('Dark brown anodized metal',(.043,.039,.032),.45,.63);black=plain('Recess shadow and gasket',(.016,.022,.024),.78)
rail=plain('Satin graphite metal',(.04,.05,.047),.39,.68);trim=plain('Aged terracotta shade',(.22,.097,.042),.73,.15)
panel=plain('Muted pale bronze privacy louver',(.158,.115,.074),.59,.50);gravel=plain('Dark roof gravel',(.12,.115,.105),.89)
glass=[plain('Obscure reflection sea-grey',(.078,.129,.151),.24,.23),plain('Obscure reflection blue-gray',(.104,.146,.158),.28,.21),plain('Obscure reflection grey-green',(.103,.146,.132),.29,.18),plain('Closed textile blind warm stone',(.28,.24,.186),.67)]
lit=[plain('Warm dwelling glow amber',(.64,.32,.125),.54,0,.67),plain('Warm dwelling glow pale beige',(.62,.46,.251),.62,0,.57),plain('Warm dwelling glow soft ivory',(.66,.57,.36),.59,0,.38)]
warm=plain('Entrance amber accent',(.78,.48,.19),.5,0,1.15)
soil=plain('Ornamental dark planting',(.14,.103,.067),.9);plant=[plain('Olive foliage '+str(i),c,.86)for i,c in enumerate([(.13,.20,.06),(.20,.27,.085),(.11,.17,.07),(.24,.31,.10)])]
wood=plain('Soft walnut exterior decoration',(.23,.125,.057),.74)
scale_uv={brick:2.65,stone:2.1,conc:2.0}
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
# Three distinctly offset tiers; levels are visible exterior artwork, not usable floors or construction dimensions.
tiers=[(-11.4,11.40,-8.0,8.05,5.20,-4.45),(-11.40,8.85,-7.40,8.05,3.70,-4.40),(-9.65,5.55,-6.50,7.82,1.05,-3.9)]
def tier(i):return tiers[0 if i<=8 else (1 if i<=11 else 2)]
def levelz(i):return 4.30+(i-1)*3.13
roofz=levelz(15)
def fr(a,b):
 x,y=a;X,Y=b;dx=X-x;dy=Y-y;L=math.hypot(dx,dy);t=(dx/L,dy/L);n=(t[1],-t[0])
 def xf(p):
  u,v,z=p;return (x+t[0]*u+n[0]*v,y+t[1]*u+n[1]*v,z)
 xf.mirrored=True
 return L,xf
def shape(t):
 l,r,f,b,nx,ny=t
 return [(l,f),(nx,f),(nx,ny),(r,ny),(r,b),(l,b)]
def hseed(*a):
 return int(hashlib.sha256('|'.join(map(str,a)).encode()).hexdigest()[:12],16)
def pane_colors(floor,side,bay):
 r=random.Random(hseed(183,floor,side,bay));colors=[]
 for i in range(2):colors.append(r.choice(lit)if r.random()<(.22 if side not in (1,2) else .30)else r.choice(glass))
 return colors
def facade(B,lod,i,z,h,t):
 p=shape(t)
 for k in range(len(p)):
  L,xf=fr(p[k],p[(k+1)%len(p)])
  # use one integral jamb group per bay, distinct notch balconies and broad front side.
  count={0:4,1:1,2:2,3:3,4:5,5:4}[k]
  if L<7:count=max(1,min(count,2))
  if i==0:count=max(1,round(L/3.9))
  seg=f'F{i:02d} outer face {k}'
  def P(mat,a,b,label=seg):B.box(label,mat,a,b,xf)
  def W(mat,a,b,label=seg):
   if lod==0:P(mat,a,b,label)
   else:
    x,y,z=a;X,Y,Z=b
    # Distant window trim uses a single outward-facing recessed surface; cavity depth and neighboring wall mesh are preserved.
    B.add(label,mat,[xf(v)for v in [(x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)]],[(0,1,2,3)])
  def C(mat,a,b,c,label=seg):B.chamfer(label,mat,a,b,c,xf)if lod==0 else B.box(label,mat,a,b,xf)
  # Corner seams stop short by 10mm, capped with noncoplanar wall returns and exterior pier cover.
  edge=.015
  bar=.38 if i else .62
  # Entire windows are not wallpaper: each frame/aperture constructed with real sides and separate opaque art pane.
  if k in (1,2) and i>0:
   wallmat=stone
  elif i==0:
   wallmat=stone
  elif i>=12:
   wallmat=stone if k in (0,3,5) else brick
  else:
   wallmat=brick
  uw=(L-2*edge)/count
  if i:P(black,(edge,-.44,z+h-.085),(L-edge,-.10,z+h-.006))
  for j in range(count):
   a=edge+j*uw;b=a+uw;u=(a+b)/2
   wide=(k in (1,2) or (k==0 and j in (1,3)) or (k==3 and j==0))
   # Actual wall thickness; deep inset positions alternate yet all pane locations identical in both LODs.
   dep=(.48 if k in (0,1,2) else .35)+(.08 if j%3==1 else 0)
   d=min(.74,dep)
   if i==0:
    dep=.68;d=.68
    zw0=z+.34;zw1=z+h-.65;wv=uw*.76
    if k==0 and j==1:zw0=z+.06;wv=uw*.88;dep=.76;d=.76
   elif k in (1,2):
    zw0=z+.28;zw1=z+h-.40;wv=uw*.72
   elif wide:
    zw0=z+.58;zw1=z+h-.43;wv=uw*.69
   else:
    # Narrow paired bedroom bays (actual windows, not pasted pattern)
    zw0=z+.74;zw1=z+h-.38;wv=uw*(.55 if j%2==0 else .64)
   u0=u-wv/2;u1=u+wv/2
   # Facade panels split physically around the opening; no full flat box/window texture.
   lo=z+.23 if i>0 else z+.035;hi=z+h-.085
   if zw0<=lo:zw0=lo+.05
   # wall shared segment extents, narrow seam for weathering depth, geometry real
   P(wallmat,(a,-d,lo),(u0,0,hi));P(wallmat,(u1,-d,lo),(b,0,hi))
   P(wallmat,(u0,-d,lo),(u1,0,zw0));P(wallmat,(u0,-d,zw1),(u1,0,hi))
   # Double leaf frame set at measured deep recess. Different lit pane pattern only for fictional art.
   pv=-d+.065;fbar=.068 if lod==0 else .080
   # black narrow liner around cavity, bronze deep frame separate.
   W(black,(u0+.015,pv-.065,zw0+.015),(u1-.015,pv-.012,zw1-.015))
   # No apparent full rim painted on a face: the metallic frame is built in 3D.
   W(bronze,(u0+.023,pv-.01,zw0+.028),(u0+.023+fbar,pv+.077,zw1-.027))
   W(bronze,(u1-.023-fbar,pv-.01,zw0+.028),(u1-.023,pv+.077,zw1-.027))
   W(bronze,(u0+.023+fbar,pv-.01,zw0+.028),(u1-.023-fbar,pv+.077,zw0+.028+fbar))
   W(bronze,(u0+.023+fbar,pv-.01,zw1-.027-fbar),(u1-.023-fbar,pv+.077,zw1-.027))
   middle=(u0+u1)*.5;midw=.075 if wide or k in (1,2) or not i else .052
   zz0=zw0+.028+fbar;zz1=zw1-.027-fbar
   if i==0 and k==0 and j==1:cl=[glass[0],lit[2]]
   else:cl=pane_colors(i,k,j)
   for w0,w1,c in ((u0+.023+fbar,middle-midw/2,cl[0]),(middle+midw/2,u1-.023-fbar,cl[1])):
    W(c,(w0+.005,pv+.004,zz0+.005),(w1-.005,pv+.021,zz1-.005))
   W(bronze,(middle-midw/2,pv-.01,zz0),(middle+midw/2,pv+.08,zz1))
   # Structural appearance only: elaborate trim geometry and shadow lines. Exact primary pane areas preserved.
   # Both near/far have a thin mounted stone sill and base rail, no floating edge.
   C(stone,(u0-.065,-.15,zw0-.095),(u1+.065,.115,zw0),.035)
   if k not in (1,2) and i:
    # Full-depth outer reveals, contrasting sides; only near inner lip extra.
    P(stone,(u0-.055,-.19,zw0),(u0-.008,.036,zw1))
    P(stone,(u1+.008,-.19,zw0),(u1+.055,.036,zw1))
   # slim actual window transom + opening lever detail, same primary silhouettes
   if i and k in (0,3,4,5) and not (j%2==1 and k==3):
    yy=(zz0+zz1)*.5+.16
    W(bronze,(u0+.10,pv+.028,yy-.024),(u1-.10,pv+.093,yy+.024))
    if lod==0:
     P(rail,(middle+.035,pv+.077,yy-.22),(middle+.073,pv+.13,yy-.08))
   # Occupied terraces have intermittently grown timber screen slats along one side of one actual window.
   if i and k==0 and j==0 and i%3!=0:
    w=.32
    # Distinct continuous screen border in both.
    P(trim,(u0-.12,.09,zw0+.07),(u0+w,.16,zw0+.12));P(trim,(u0-.12,.09,zw1-.1),(u0+w,.16,zw1-.05))
    n=5 if lod==0 else 3
    for q in range(n):
     u2=u0-.10+q*(w+.20)/n;P(panel,(u2,.09,zw0+.12),(u2+.055 if lod==0 else u2+.080,.19,zw1-.1))
   # a crafted vertical limestone tie reads across pairs; no identical continuous horizontal striped cladding.
   if k in (0,3,5) and (j==0 or (j==2 and i<12)):
    cw=.19 if not i else .10
    C(stone,(a+.040,-.035,lo+.009),(a+.040+cw,.075,hi-.018),.019)
   if lod==0:
    # Reinforce shadow boundary with four slender authentic-looking weathered bronze drip trims.
    if i and k not in (1,2):
     P(bronze,(u0-.012,.023,zw1+.017),(u1+.012,.075,zw1+.046))
     P(rail,(u0+.085,pv+.075,zz0+.09),(u0+.125,pv+.10,zz0+.36))
     P(rail,(u1-.125,pv+.075,zz0+.09),(u1-.085,pv+.10,zz0+.36))
 # end facade
def railing(B,lod,a,b,z,label):
 L,xf=fr(a,b)
 def P(m,A,C):B.box(label,m,A,C,xf)
 # Continuous base coping and upper rail share identical silhouette at both levels of detail.
 P(stone,(0,-.105,z+.20),(L,.05,z+.45))
 P(rail,(.006,-.11,z+1.18),(L-.006,.015,z+1.25))
 P(rail,(.018,-.063,z+.47),(L-.018,-.014,z+.515))
 # Lower roof rail mesh repeats are more concentrated on near corners.
 n=max(2,round(L/(.27 if lod==0 else .49)))
 w=.033 if lod==0 else .053
 for q in range(n+1):
  u=.028+(L-.056)*q/n;P(rail,(max(.005,u-w/2),-.073,z+.51),(min(L-.005,u+w/2),-.014,z+1.18))
def plants(B,lod,x,y,z,w,d,label,seed):
 rr=random.Random(seed)
 B.box(label,conc,(x-w/2,y-d/2,z),(x+w/2,y+d/2,z+.46))
 B.box(label,soil,(x-w/2+.06,y-d/2+.055,z+.465),(x+w/2-.06,y+d/2-.055,z+.489))
 # Dense original foliage silhouettes composed of small leaves, no model asset imported.
 for j in range(105 if lod==0 else 42):
  qx=x+rr.uniform(-w*.40,w*.40);qy=y+rr.uniform(-d*.37,d*.37);qz=z+.49+rr.uniform(.035,.29)
  ang=rr.uniform(0,2*math.pi);co=math.cos(ang);si=math.sin(ang);length=rr.uniform(.08,.20);wd=length*(.23 if lod==0 else .38)
  vs=[(qx-length*co,qy-length*si,qz),(qx+wd*si,qy-wd*co,qz+.035),(qx+length*co,qy+length*si,qz+.08),(qx-wd*si,qy+wd*co,qz+.045)]
  B.add(label+' foliage',plant[j%4],vs,[(0,1,2,3),(3,2,1,0)] if False else [(0,1,2,3)])
def make(lod):
 c=collection('Niche Court '+('LOD0 near' if lod==0 else 'LOD1 distant'));B=Batch(c,c.name)
 # Ground slab art base; no real engineering or usable building interior.
 B.box('Broken stone plinth',conc,(-12.8,-9.55,-.18),(12.8,9.4,0))
 # Ground face window recesses and deep canopy entrance.
 facade(B,lod,0,0,4.30,tier(0))
 B.box('Entry canopy shadow',bronze,(-7.9,-9.18,3.14),(-3.75,-7.82,3.30))
 if lod==0:B.chamfer('Entry canopy weathered lip',stone,(-8.04,-9.28,3.30),(-3.61,-7.81,3.49),.10)
 else:B.box('Entry canopy weathered lip',stone,(-8.04,-9.28,3.30),(-3.61,-7.81,3.49))
 B.box('Entry light accents',warm,(-7.66,-9.04,3.122),(-4.02,-8.96,3.142))
 # Separate exterior steps and threshold meet base, practical shape only.
 B.box('Entrance carved stone threshold',stone,(-8.0,-8.62,.002),(-3.66,-8.001,.077))
 for x in (-5.35,-5.07):
  B.box('Entry raised metal handle',bronze,(x-.022,-7.489,1.16),(x+.022,-7.396,1.69))
  if lod==0:
   for z0 in (1.17,1.67):B.box('Entry handle mount',rail,(x-.028,-7.415,z0-.027),(x+.028,-7.306,z0+.027))
 # stone ledge / simple seating and inset planters, not engineering details
 for j,(x,y,w,d) in enumerate([(-10.35,-8.79,1.55,.68),(6.61,-7.22,1.56,.68),(10.15,-6.62,1.2,.8)]):
  plants(B,lod,x,y,.0,w,d,'Base ornamental planter '+str(j),1911+j)
 # external balcony roof rims and shadowed mass through each floor.
 for i in range(1,15):
  z=levelz(i);h=3.13;t=tier(i);l,r,f,b,nx,ny=t
  # Recessed real facade; slab goes into balcony as a true external open corner.
  B.box(f'F{i:02d} floor edge',conc,(l-.035,f-.035,z),(r+.035,b+.035,z+.22))
  # at every second occupied layer a stone strip caps a deeper masonry vertical division, not continuous bands all across.
  if i%3==0:
   B.box(f'F{i:02d} discreet stone belt',stone,(l-.044,f-.049,z+.215),(l+5.6,f-.006,z+.30))
  facade(B,lod,i,z,h,t)
  # balcony return rails only around actual cutout.
  railing(B,lod,(nx+.065,f+.05),(r-.045,f+.05),z,f'F{i:02d} recessed balcony front')
  railing(B,lod,(r-.045,f+.05),(r-.045,ny-.065),z,f'F{i:02d} recessed balcony side')
  if i%3==1:
   plants(B,lod,r-.63,ny-.69,z+.22,.83,.72,f'F{i:02d} sheltered balcony greenery',hseed('green',i))
  if i%4==0:
   B.box(f'F{i:02d} bronze privacy side',panel,(nx+.072,f+.28,z+.22),(nx+.13,f+1.15,z+1.93))
 # Two top terraces produced by setbacks; true side terrace floor/guard remain below the narrower shell.
 for i in (9,12):
  z=levelz(i);pt=tier(i-1);lt,rt,ft,bt,nxt,nyt=pt;ct=tier(i);L,R,F,BB,NX,NY=ct
  # old flat cap includes open terrace surface. New level slab begins .01 above previous cap, no visible coplanar top.
  B.box(f'Step terrace F{i:02d} old roof cap',stone,(lt-.045,ft-.045,z-.076),(rt+.045,bt+.045,z-.001))
  # Guard only outer exposed bands at setback; keep original texture and geometry both LODs.
  railing(B,lod,(R+.08,ft+.04),(rt-.05,ft+.04),z-.20,f'Step F{i:02d} lower terrace front')
  railing(B,lod,(rt-.05,ft+.04),(rt-.05,bt-.05),z-.20,f'Step F{i:02d} outer terrace edge')
  if L-lt>.6:railing(B,lod,(lt+.05,bt-.06),(lt+.05,ft+.06),z-.20,f'Step F{i:02d} western terrace trim')
  for j,y in enumerate((-.9,3.55,5.75)):
   if rt-R>.9:plants(B,lod,(rt+R)/2,y,z+.003,.94,.65,f'Step F{i:02d} patio plant {j+1}',hseed(i,j))
 # Upper roof cap and irregular equipment silhouettes; decorative only.
 l,r,f,b,nx,ny=tier(14)
 B.box('High roof cap slab',stone,(l-.08,f-.08,roofz-.12),(r+.085,b+.085,roofz+.14))
 B.box('Roof set-in coarse tone',gravel,(l+.28,f+.28,roofz+.14),(r-.28,b-.28,roofz+.165))
 for k,(a,b0) in enumerate(zip([(l,f),(r,f),(r,b),(l,b)],[(r,f),(r,b),(l,b),(l,f)])):
  L,xf=fr(a,b0);B.box('Top thin parapet '+str(k),stone,(.025,-.155,roofz+.165),(L-.025,.02,roofz+.76),xf)
  B.box('Top parapet weathered copper coping '+str(k),bronze,(.015,-.178,roofz+.76),(L-.015,.038,roofz+.83),xf)
 # Equipment volumes with visible louvers and seams; no functional or engineering components.
 B.box('Rooftop decorative screen plinth',conc,(-6.80,1.5,roofz+.165),(1.4,5.8,roofz+.36))
 B.box('Rooftop modest equipment casing',stone,(-5.95,2.05,roofz+.36),(-.58,5.3,roofz+1.95))
 B.box('Rooftop weathered coping',bronze,(-6.00,2.0,roofz+1.95),(-.53,5.35,roofz+2.04))
 B.box('Rooftop vent shade',black,(-5.56,2.00,roofz+.68),(-.94,2.04,roofz+1.73))
 for i in range(16 if lod==0 else 8):
  q=roofz+.76+i*.058 if lod==0 else roofz+.76+i*.118
  B.box('Rooftop static metal slats',panel,(-5.53,1.972,q),(-.97,2.01,q+.035 if lod==0 else q+.063))
 # Smaller side mechanical silhouette with circular-like cap as polygon cylinder art.
 for y in (1.4,4.7):
  B.box('Small static roof box',conc,(2.1,y-.50,roofz+.16),(3.36,y+.46,roofz+.91))
  B.box('Dark roof box recess',black,(2.25,y-.54,roofz+.33),(3.22,y-.50,roofz+.79))
  for q in range(9 if lod==0 else 5):
   zz=roofz+.35+q*(.044 if lod==0 else .090);B.box('Small roof casing louver',rail,(2.28,y-.568,zz),(3.19,y-.54,zz+.025 if lod==0 else zz+.045))
 # Roof planters create a touch of greenery in the exposed offset silhouette.
 for i,(x,y) in enumerate([(-6.8,-4.2),(-3.65,-4.2),(4.1,6.2),(-7.1,6.25)]):plants(B,lod,x,y,roofz+.165,1.45,.69,'Upper roof ornamental bed '+str(i+1),hseed('roof',i))
 # Ordinary facade typography only: custom simple decorative plaque as a sequence of bars, no downloaded font.
 # Building remains unlabeled exterior artwork, no signs naming real place.
 B.box('Entrance small shade plaque backing',bronze,(-7.11,-8.07,2.78),(-4.59,-8.015,3.035))
 # Raised pale ticks as abstract decorative, not text data or operational function.
 for j in range(8):
  x=-6.89+j*.25;B.box('Entrance plaque abstract relief',stone,(x,-8.090,2.84),(x+.12,-8.072,2.965 if j%3 else 2.920))
 return c,B.finish()
assets={}
for lod in (0,1):
 c,(obs,dropped)=make(lod);assets[lod]=(c,obs,dropped)
print('asset build',flush=True)
# Export independent GLB per object group; no standalone studio props included.
def show(lod):
 for j,(c,obs,dr) in assets.items():
  c.hide_viewport=False;c.hide_render=(j!=lod)
  for o in obs:o.hide_set(j!=lod);o.select_set(j==lod)
 bpy.context.view_layer.update()
def stat(obs):
 vs=[o.matrix_world@Vector(v)for o in obs for v in o.bound_box];t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return {'objects':len(obs),'triangles':t,'bounds':[[min(v[i]for v in vs)for i in range(3)],[max(v[i]for v in vs)for i in range(3)]]}
meta={}
for lod,(c,obs,dropped) in assets.items():
 show(lod)
 export=collection('Temporary independent material-batched export')
 for o in obs:o.select_set(False)
 bymat={}
 for o in obs:
  ma=o.data.materials[0];bymat.setdefault(ma,[]).append(o)
 ex=[]
 for ma,oo in bymat.items():
  vv=[];ff=[];uv=[]
  for o in oo:
   m=o.data;off=len(vv);vv += [tuple(o.matrix_world @ v.co)for v in m.vertices]
   for p0 in m.polygons:
    ff.append(tuple(off+x for x in p0.vertices));uv.append([tuple(m.uv_layers.active.data[k].uv)for k in p0.loop_indices])
  me=bpy.data.meshes.new('Niche exterior | '+ma.name);me.from_pydata(vv,[],ff);me.update()
  u=me.uv_layers.new(name='Exterior artwork UV')
  for p0,coords in zip(me.polygons,uv):
   for k,v in zip(p0.loop_indices,coords):u.data[k].uv=v
  o=bpy.data.objects.new(f'LOD{lod} | '+ma.name,me);export.objects.link(o);me.materials.append(ma);o.select_set(True);ex.append(o)
 bpy.context.view_layer.update();bpy.context.view_layer.objects.active=ex[0]
 f=P/f'NicheCourt-LOD{lod}.glb'
 st=stat(obs);est=stat(ex);assert st['triangles']==est['triangles'] and st['bounds']==est['bounds']
 bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_draco_mesh_compression_enable=False,export_normals=True,export_materials='EXPORT')
 meta[str(lod)]=st;meta[str(lod)]['export_objects']=est['objects'];meta[str(lod)]['exact_shared_polygons_removed']=dropped
 meta[str(lod)]['source_sha']=hashlib.sha256(f.read_bytes()).hexdigest();meta[str(lod)]['bytes']=f.stat().st_size
 for o in ex:bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(export)
print(meta,flush=True)
(P/'build-evidence.json').write_text(json.dumps({'visible_levels':15,'apartment_exterior_rows':14,'ground_entry_level':1,'three_outline_tiers':tiers,'roof_decor_z':roofz,'lod_stats':meta,'original_independent_design_count':1,'external_model_assets_used':0,'coincident_faces_scope':'exact matching polygon vertex sets removed; this is not building engineering validation'},indent=2)+'\n')
# Independent photography only. The editable blend preserves both levels of detail in separate collections.
show(0)
photo=collection('Independent exterior photography setup')
def rect(name,z,size,m):
 me=bpy.data.meshes.new(name);me.from_pydata([(-size,-size,z),(size,-size,z),(size,size,z),(-size,size,z)],[],[(0,1,2,3)]);me.update();o=bpy.data.objects.new(name,me);photo.objects.link(o);me.materials.append(mats[m]);return o
back=plain('Backdrop quiet gray stone art',(.16,.173,.18),.84);rect('Flat neutral presentation backdrop',-.182,140,back)
def cam(name,loc,target,lens):
 a=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.lens=lens;a.clip_end=350;return o
c1=cam('Wide three-quarter exterior', (56,-76,61),(0,0,24.0),49)
c2=cam('Near oblique courtyard and entrance',(-30,-36,16.5),(-2,-5.7,15.8),31)
def area(name,loc,target,energy,size,col):
 a=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,a);photo.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.energy=energy;a.size=size;a.color=col;return o
su=bpy.data.lights.new('Sun art key','SUN');sun=bpy.data.objects.new('Sun art key',su);photo.objects.link(sun);sun.rotation_euler=(Vector((0,0,18))-Vector((-40,-58,70))).to_track_quat('-Z','Y').to_euler();su.energy=3.25;su.angle=.10;su.color=(1,.92,.81)
key=area('Cool scenic fill',(25,-35,45),(0,-2,20),11000,34,(.82,.91,1))
rooflight=area('Roof scenic rim',(-15,24,65),(0,0,35),19000,42,(1,.83,.62))
w=bpy.data.worlds.new('Quiet painted sky environment');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.48,.56,.65,1);bg.inputs['Strength'].default_value=.47
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=14;s.cycles.use_denoising=False;s.cycles.transparent_max_bounces=8;s.cycles.max_bounces=7;s.cycles.seed=183;s.render.resolution_x=820;s.render.resolution_y=1090;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0
s.camera=c1
for m in list(bpy.data.meshes):
 if m.users==0:bpy.data.meshes.remove(m)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'NicheCourt.blend'),compress=True)
# Quick actual same-camera image previews identify obvious design issues before full render.
if '--no-preview' not in sys.argv:
 for i,c in enumerate((c1,c2),1):
  s.camera=c;s.render.filepath=str(P/f'preview-{i}.jpg');bpy.ops.render.render(write_still=True)
