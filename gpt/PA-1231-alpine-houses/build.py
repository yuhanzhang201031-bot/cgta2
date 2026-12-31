"""Original, fictional civil alpine street: three unequal façade and roof designs.
Only the small licensed rain barrel and fence use outside source geometry."""
import bpy,math,os,random,json,sys,hashlib,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
from math import sin,cos,pi,sqrt
R=Path(__file__).resolve().parent
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
class Scene:
 def __init__(self,far=False):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
  self.s=bpy.context.scene;self.far=far;self.r=random.Random(360136);self.parts={};self.group='Landscape';self.mats={};self.tex={};self.make_mats()
 def mat(self,n,c,rough=.7,metal=0,emit=0,tex=None):
  m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
  if emit:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
  if tex:
   N=256;yy,xx=np.mgrid[:N,:N];z=np.random.default_rng(37+len(n));grain=z.normal(0,1,(N,N));mottle=(np.sin(xx*pi*8/N+.8*np.cos(yy*pi*6/N))+np.cos(yy*pi*10/N+xx*pi*4/N)+.6*np.cos(yy*pi*18/N-xx*pi*16/N))/2.6
   if tex=='wood':v=1+.075*grain+.092*np.sin(xx*pi*36/N+.9*np.sin(yy*pi*4/N))+.045*np.cos(xx*pi*84/N+yy*pi*4/N)+.08*mottle
   elif tex=='stone':v=1+.12*grain+.11*mottle+.08*(grain>1.5)-.12*(grain< -1.5)
   elif tex=='roof':v=1+.085*grain+.065*mottle+.1*np.maximum(grain-1.4,0)
   elif tex=='plaster':v=1+.03*grain+.07*mottle
   else:v=1+.11*grain+.13*mottle
   p=np.ones((N,N,4),np.float32);p[:,:,:3]=np.clip(np.array(c)[None,None,:]*np.clip(v,.47,1.48)[:,:,None],0,1)
   I=bpy.data.images.new(n+' • original bitmap',width=N,height=N,alpha=False);I.pixels.foreach_set(p.ravel());I.file_format='PNG';I.pack()
   node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=I;node.interpolation='Linear';m.node_tree.links.new(node.outputs['Color'],b.inputs['Base Color']);self.tex[m]=tex
  self.mats[n]=m;return m
 def make_mats(self):
  M=self.mat;M('Ivory limewash',(.72,.675,.57),tex='plaster');M('Warm chalk',(.71,.565,.37),tex='plaster');M('Mineral mortar',(.225,.22,.194),tex='stone');M('Gray granite',(.43,.408,.368),tex='stone')
  for i in range(5):M('Granite variation %d'%i,(.32+i*.037,.30+i*.034,.267+i*.034),tex='stone')
  M('Chestnut weathered',(.225,.108,.043),tex='wood');M('Dark eave wood',(.115,.051,.025),tex='wood');M('Oiled cedar',(.32,.149,.055),tex='wood')
  M('Painted alpine green',(.053,.19,.124),.48);M('Muted claret shutters',(.29,.064,.045),.5);M('Weathered blue shutters',(.109,.24,.30),.51)
  M('Sash umber',(.092,.071,.051));M('Glass cool',(.083,.164,.189),.20,.34);M('Warm interior pane',(.87,.59,.25),.46,0,.20)
  M('Curtain cream',(.68,.56,.40));M('Door iron',(.085,.095,.09),.47,.66);M('Roof zinc',(.26,.29,.28),.48,.48);M('Evening glass lantern',(.95,.59,.23),.30,0,1.9)
  for j,c in [('Slate',(.105,.145,.16)),('Clay',(.33,.128,.069)),('Shingle',(.215,.123,.07))]:
   for i in range(4):M(j+' grade '+str(i),tuple(x*(1.10+.035*i) for x in c),.76,tex='roof')
  for i in range(5):M('Paving %d'%i,(.27+.022*i,.26+.021*i,.238+.020*i),tex='stone')
  M('Paving joints',(.135,.132,.117));M('Village gravel',(.255,.242,.205),tex='stone');M('Alpine meadow',(.147,.238,.112),tex='earth')
  M('Dark fir',(.044,.12,.075));M('Fir tip',(.076,.18,.105));M('Leaf clusters',(.08,.23,.094))
  M('Red geranium',(.54,.042,.044));M('Soft pink flower',(.64,.20,.25));M('Terracotta trough',(.39,.145,.069));M('Log end',(.60,.38,.19));M('Log bark',(.19,.105,.047),tex='wood')
 def p(self,n,V,F,m,tf=None):
  k=(self.group,n,m);v,f=self.parts.setdefault(k,([],[]));o=len(v)
  v.extend([tuple(tf@Vector(x)) for x in V] if tf else V);f.extend(tuple(o+j for j in a) for a in F)
 def box(self,n,x,y,z,w,d,h,m,tf=None):
  self.p(n,[(x+u*w*.5,y+v*d*.5,z+t*h*.5) for u,v,t in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],F,m,tf)
 def beam(self,n,A,B,r,m,tf=None,N=8):
  a,b=Vector(A),Vector(B);D=(b-a).normalized();u=D.cross(Vector((1,0,0)) if abs(D.x)<.8 else Vector((0,1,0))).normalized();v=D.cross(u);V=[tuple(p+r*(u*cos(2*pi*i/N)+v*sin(2*pi*i/N))) for p in (a,b) for i in range(N)]
  self.p(n,V,[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],m,tf)
 def extr(self,n,polygon,y,d,m,tf=None):
  N=len(polygon);V=[(x,Y,z) for Y in (y-d*.5,y+d*.5) for x,z in polygon];self.p(n,V,[tuple(range(N)),tuple(range(2*N-1,N-1,-1))]+[(i,i+N,(i+1)%N+N,(i+1)%N) for i in range(N)],m,tf)
 def ellipsoid(self,n,x,y,z,rx,ry,rz,m,tf=None,N=10,levels=5):
  vs=[(x+rx*cos(pi*(j/levels-.5))*cos(2*pi*i/N),y+ry*cos(pi*(j/levels-.5))*sin(2*pi*i/N),z+rz*sin(pi*(j/levels-.5))) for j in range(levels+1) for i in range(N)]
  fs=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(levels) for i in range(N)]
  self.p(n,vs,fs,m,tf)
 def m(self,n):return self.mats[n]
 def split(self,L,R,holes):
  rr=[(L,R)]
  for a,b in holes:
   nr=[]
   for p,q in rr:
    if b<=p or a>=q:nr.append((p,q))
    else:
     if a>p:nr.append((p,min(a,q)))
     if b<q:nr.append((max(b,p),q))
   rr=nr
  return [(a,b) for a,b in rr if b-a>.002]
 def wall(self,w,h,OPEN,tf,body,stone=0,woodtop=False):
  M=self.m;B=self.box
  zcuts=sorted(set([0,h]+[q for a,b,c,d,k in OPEN for q in (c,d)] + ([2.68] if h>2.68 and woodtop else [])))
  for za,zb in zip(zcuts,zcuts[1:]):
   t=(za+zb)/2
   for a,b in self.split(-w/2,w/2,[(l,r) for l,r,u,v,k in OPEN if u<t<v]):
    B('True depth wall around openings',(a+b)/2,.15,t,b-a,.30,zb-za,M('Chestnut weathered') if woodtop and t>2.68 else M(body),tf)
  # Irregular stone courses, leaving full apertures rather than sticking blocks across windows.
  maxz=h if stone==2 else .63 if stone else 0
  if maxz:
   rise=.28 if not self.far else .42
   row=0;za=.03
   while za<maxz-.01:
    zb=min(za+rise,maxz);z=(za+zb)/2
    spans=self.split(-w/2,w/2,[(l-.008,r+.008) for l,r,u,v,k in OPEN if not (zb<=u or za>=v)])
    for a,b in spans:
     x=a
     while x<b-.08:
      r=min(b,x+self.r.uniform(.35,.65 if not self.far else .90));width=r-x-.024
      if width>.07:B('Dressed granite relief',(x+r)/2,-.035-self.r.uniform(0,.014),(za+zb)/2,width,.11,zb-za-.014,M('Granite variation '+str(self.r.randrange(5))),tf)
      x=r
    za=zb;row+=1
  if woodtop:
   for z in [2.68+i*(.17 if not self.far else .34) for i in range(int((h-2.68)/(.17 if not self.far else .34))+1)]:
    for a,b in self.split(-w/2,w/2,[(l,r) for l,r,u,v,k in OPEN if u-.05<z<v+.05]):
     B('Horizontal cladding weather seam',(a+b)/2,-.024,z,b-a,.055,.022,M('Dark eave wood'),tf)
  # Real inset frames, shutters, and door leaves.
  for l,r,bot,top,k in OPEN:
   x=(l+r)/2;wid=r-l;hei=top-bot
   if k.startswith('door'):self.door(x,bot,top,wid,tf,k=='door_arch')
   else:self.window(x,bot,top,wid,tf,k)
 def window(self,x,bot,top,w,tf,shade):
  M=self.m;B=self.box;z=(bot+top)/2;h=top-bot
  world=tf@Vector((x,0,z));variant=random.Random(int.from_bytes(hashlib.sha256((self.group+repr(tuple(round(v,3) for v in world))).encode()).digest()[:8],'little'))
  B('Glass recessed 28 cm',x,.275,z,w-.09,.035,h-.085,M('Warm interior pane' if variant.random()<.32 else 'Glass cool'),tf)
  for dx in [-w/2+.035,w/2-.035]:B('Deep jamb sash',x+dx,.212,z,.072,.11,h,M('Sash umber'),tf)
  for zz in [bot+.042,top-.035]:B('Deep jamb sash',x,.212,zz,w,.11,.078,M('Sash umber'),tf)
  B('Vertical glazing divider',x,.198,z,.052,.105,h-.09,M('Sash umber'),tf);B('Horizontal glazing divider',x,.195,bot+.56*h,w-.08,.095,.048,M('Sash umber'),tf)
  B('Dressed projecting sill',x,-.043,bot-.052,w+.21,.33,.103,M('Gray granite'),tf)
  if shade=='none':return
  sm=M({'green':'Painted alpine green','red':'Muted claret shutters','blue':'Weathered blue shutters'}[shade])
  for side in [-1,1]:
   xx=x+side*(w*.5+w*.255+.028);sw=w*.49;hh=h-.055
   # Static, independent louver boards and visible hinges, with a true thin relief.
   B('Shutter solid perimeter stile',xx-side*(sw*.5-.044),-.101,z,.082,.085,hh,sm,tf);B('Shutter solid perimeter stile',xx+side*(sw*.5-.044),-.101,z,.082,.085,hh,sm,tf)
   for zz in (bot+.07,top-.07,z):B('Shutter cross rail',xx,-.108,zz,sw,.09,.074,sm,tf)
   N=5 if self.far else 12
   for j in range(N):
    zz=bot+.12+(h-.24)*(j+.5)/N;B('Independent shutter slats',xx,-.087,zz,sw-.13,.037,(h-.24)/N*.76,sm,tf)
   if not self.far:
    for zz in (bot+.18,top-.18):B('Dark shutter hinges',x+side*(w/2+.025),-.151,zz,.12,.042,.055,M('Door iron'),tf)
  # Alpine flower trough on a subset of façade windows.
  if bot>2.65 and variant.random()<.58:
   B('Flower box',x,-.24,bot-.21,w+.1,.29,.24,M('Terracotta trough'),tf)
   for k in range(4 if self.far else 11):
    xx=x-self.r.uniform(-w*.48,w*.48);yy=-.24+self.r.uniform(-.075,.075);zz=bot-.06+self.r.uniform(.02,.09);r=.16 if self.far else .08
    self.ellipsoid('Flower foliage',xx,yy,zz,r,r,r*.8,M('Leaf clusters'),tf,8,4)
    self.ellipsoid('Geranium blossoms',xx,yy,zz+r*.65,r*.55,r*.55,r*.40,M('Red geranium' if k%3 else 'Soft pink flower'),tf,8,3)
 def door(self,x,z0,z1,w,tf,arch):
  B=self.box;M=self.m;H=z1-z0
  if arch:
   r=w/2;cz=z1-r
   # Front wall corner infill above semicircle, physical voussoir frame segments.
   for j in range(14):
    A=j*pi/14;C=(j+1)*pi/14
    p=(x+r*cos(A),cz+r*sin(A));q=(x+r*cos(C),cz+r*sin(C))
    self.extr('Stone above true arch',[p,(p[0],z1),(q[0],z1),q],.155,.30,M('Ivory limewash'),tf)
   for j in range(9):
    A=j*pi/9+.009;C=(j+1)*pi/9-.009
    self.extr('Segmented arch voussoirs',[(x+ll*cos(t),cz+ll*sin(t)) for ll,t in [(r-.015,A),(r+.14,A),(r+.14,C),(r-.015,C)]],-.063,.18,M('Gray granite'),tf)
   dpoly=[(x-r+.035,z0+.035),(x+r-.035,z0+.035),(x+r-.035,cz)]+[(x+(r-.035)*cos(t*pi/14),cz+(r-.035)*sin(t*pi/14)) for t in range(15)]
   self.extr('Arched timber entry leaf',dpoly,.274,.072,M('Chestnut weathered'),tf)
  else:
   B('Recessed wooden door',x,.274,z0+H*.5,w-.10,.078,H-.07,M('Chestnut weathered'),tf)
   B('Stone lintel',x,-.024,z1+.08,w+.22,.25,.19,M('Gray granite'),tf)
  for side in [-1,1]:B('Entry stone reveals',x+side*(w/2+.035),-.045,z0+H*.5-(w/4 if arch else 0),.135,.25,H-(w*.5 if arch else 0),M('Gray granite'),tf)
  for i in range(3 if self.far else 7):
   xx=x-w*.36+(w*.72)*(i+.5)/(3 if self.far else 7);B('Door plank seams',xx,.227,z0+H*.35,.012,.013,H*.64,M('Dark eave wood'),tf)
  B('Door panel rail',x,.204,z0+.38,w*.76,.04,.078,M('Oiled cedar'),tf)
  self.beam('Door pull',(x+w*.29,.159,z0+.99),(x+w*.29,.159,z0+1.21),.018,M('Door iron'),tf)
  B('Threshold step',x,-.12,z0-.039,w+.22,.47,.09,M('Gray granite'),tf)
 def tf(self,x,y,z=0,a=0):
  return Matrix.Translation(Vector((x,y,z)))@Matrix.Rotation(a,4,'Z')
 def gable(self,w,H,rx,rz,y,body,tf,wood=False):
  M=self.m;B=self.box
  def edges(z):
   t=max(0,min(1,(z-H)/(rz-H)));return -w*.5+(rx+w*.5)*t,w*.5+(rx-w*.5)*t
  x=rx;bt=H+.25;tp=min(H+.95,rz-.30);l=x-.31;r=x+.31
  for za,zb in ((H,bt),(bt,tp),(tp,rz)):
   la,ra=edges(za);lb,rb=edges(zb)
   mm=M('Chestnut weathered' if wood else body)
   if za==bt:
    # rectangular opening, side triangular infill
    self.extr('Gable infill',[(la,za),(l,za),(l,zb),(lb,zb)],y,.26,mm,tf)
    self.extr('Gable infill',[(r,za),(ra,za),(rb,zb),(r,zb)],y,.26,mm,tf)
   else:self.extr('Gable infill',[(la,za),(ra,za),(rb,zb),(lb,zb)],y,.26,mm,tf)
  B('Attic dark recessed louver',x,y+.135,(bt+tp)/2,.57,.038,tp-bt,M('Sash umber'),tf)
  for xx in [-.36,.36]:B('Attic timber surround',x+xx,y-.16,(bt+tp)/2,.081,.12,tp-bt+.08,M('Oiled cedar'),tf)
  for j in range(4 if self.far else 7):B('Attic grille slats',x,y-.08,bt+(tp-bt)*(j+.5)/(4 if self.far else 7),.57,.055,.035,M('Dark eave wood'),tf)
  if wood:
   for j in range(9):
    zz=H+(rz-H)*(j+.5)/10;L,U=edges(zz)
    for A,Bb in self.split(L,U,[(l,r)] if bt<zz<tp else []):B('Gable board seams',(A+Bb)/2,y-.145,zz,Bb-A,.027,.020,M('Dark eave wood'),tf)
 def roof(self,w,d,H,rx,rz,over,kind,tf):
  M=self.m
  for side in [-1,1]:
   # Outer roof apex-to-eave in local x-z plane. Cross slope derives from
   # the deliberately unequal roof profiles, including eave overhang.
   E=Vector((side*(w/2+over),0,H-over*(rz-H)/abs(rx-side*w/2)));T=Vector((rx,0,rz));u=T-E;length=u.length;u.normalize();v=Vector((0,1,0));normal=u.cross(v)
   if normal.z<0:normal=-normal
   def slab(name,center,du,dv,dep,mat):
    C=Vector(center);pts=[tuple(C+u*a*du*.5+v*b*dv*.5+normal*c*dep*.5) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    # Winding corrected where roof basis has negative handedness.
    fs=F if u.cross(v).dot(normal)>0 else [tuple(reversed(f)) for f in F]
    self.p(name,pts,fs,mat,tf)
   V=d+2*over
   slab('Full weatherproof roof underlay',E+u*length*.5+Vector((0,d*.5,0))-.05*normal,length,V,.14,M(kind+' grade 1'))
   if self.far:
    slab('Continuous distant roof skin',E+u*length*.5+Vector((0,d*.5,0))+.037*normal,length,V,.045,M(kind+' grade 1'))
    rows=max(3,int(length/.58))
    for i in range(rows):
     slab('Distant shingle courses',E+u*(i+.5)*length/rows+Vector((0,d*.5,0))+.073*normal,.032,V,.022,M(kind+' grade 0'))
   else:
    rows=math.ceil(length/.265);cols=math.ceil(V/.42)
    for i in range(rows):
     uu=(i+.5)*length/rows
     for j in range(cols+1):
      lo=max(-V/2,-V/2+(j-(i%2)*.5)*V/cols);hi=min(V/2,-V/2+(j+1-(i%2)*.5)*V/cols)
      if hi-lo<.045:continue
      slab('Individual lapped roof tiles',E+u*uu+Vector((0,d*.5+(lo+hi)*.5,0))+.061*normal,length/rows+.018,hi-lo-.008,.039,M(kind+' grade '+str(self.r.randrange(4))))
   for y in (-over+.05,d+over-.05):
    slab('Carved gable bargeboard',E+u*length*.5+Vector((0,y,0))-.091*normal,length,.13,.21,M('Dark eave wood'))
   self.beam('Rounded metal side gutter',tuple(E+Vector((0,-over,.0))),tuple(E+Vector((0,d+over,.0))),.06,M('Roof zinc'),tf)
   if not self.far:
    for y in [.25+i*.53 for i in range(int(d/.53))]:self.beam('Visible rafter tails',tuple(E+Vector((0,y,-.15))),tuple(E+u*.55+Vector((0,y,-.18))),.075,M('Oiled cedar'),tf,4)
   # downspout along rear of front return and a visible curved outlet
   X=side*(w/2+.05);self.beam('Roof drain downpipe',(X,.12,.29),(X,.12,H-.16),.037,M('Roof zinc'),tf)
  self.beam('Continuous ridge cap',(rx,-over,rz+.036),(rx,d+over,rz+.036),.079,M(kind+' grade 0'),tf,12)
  cx=rx+w*.20;cy=d*.66;ch=rz-.16
  self.box('Stack masonry',cx,cy,ch,.57,.64,1.64,M('Gray granite'),tf)
  self.box('Chimney slab',cx,cy,ch+.86,.72,.79,.14,M('Gray granite'),tf)
  self.box('Chimney cap inset',cx,cy,ch+.96,.40,.44,.08,M('Sash umber'),tf)
 def makehouse(self,tag,midx,y,w,d,H,ridge_x,rz,over,kind,body,stone,woodtop,front,shutter,balcony=False):
  self.group=tag;tf=self.tf(midx,y,.15)
  self.wall(w,H,front,tf,body,stone,woodtop)
  for side in [-1,1]:
   t=tf@self.tf(side*w/2,d/2,0,side*pi/2);op=[(-.6,.24,.93,1.88,'none'),(.55,1.48,3.10,min(H-.15,4.10),shutter)] if H>4.30 else [(-.4,.55,.94,1.89,shutter)]
   self.wall(d,H,op,t,body,stone,woodtop)
  self.wall(w,H,[(-.6,.44,.90,1.95,'none')],tf@self.tf(0,d,0,pi),body,stone,woodtop)
  self.gable(w,H,ridge_x,rz,.15,body,tf,woodtop)
  self.gable(w,H,ridge_x,rz,d-.15,body,tf,woodtop)
  self.roof(w,d,H,ridge_x,rz,over,kind,tf)
  self.box('House foundation',0,d/2,-.065,w+.12,d+.10,.15,self.m('Gray granite'),tf)
  if balcony:
   z=2.63;bw=w-.46;dep=1.04
   self.box('Full longitudinal balcony deck',0,-dep/2,z,bw,dep,.17,self.m('Chestnut weathered'),tf)
   for x in [-bw/2+.08,bw/2-.08,0]:
    self.box('Balcony load-bearing corner posts',x,-dep+.08,z+.47,.14,.14,.98,self.m('Oiled cedar'),tf)
   for zz in (z+.13,z+.89):self.box('Balcony handrail',0,-dep+.08,zz,bw,.11,.10,self.m('Oiled cedar'),tf)
   N=9 if self.far else 22
   for j in range(N):
    x=-bw/2+(j+.5)*bw/N;sw=bw/N*.68
    poly=[(x-sw*.5,z+.18),(x+sw*.5,z+.18),(x+sw*.29,z+.49),(x+sw*.5,z+.82),(x-sw*.5,z+.82),(x-sw*.29,z+.49)]
    self.extr('Carved balcony balusters',poly,-dep+.08,.077,self.m('Chestnut weathered'),tf)
   for x in [-bw/2+.15,bw/2-.15]:
    self.beam('Balcony knee braces',(x,-dep+.10,z-.08),(x,-.02,z-.77),.062,self.m('Oiled cedar'),tf,4)
  # Small lamp off the real entry; no physically based illumination in export.
  dx=next((a+b)/2 for a,b,c,e,k in front if k.startswith('door'))
  self.beam('Porch lantern hanger',(dx+.70,-.03,2.17),(dx+.70,-.22,2.17),.025,self.m('Door iron'),tf)
  self.ellipsoid('Amber entrance lantern',dx+.70,-.24,2.04,.069,.069,.11,self.m('Evening glass lantern'),tf,10,4)
  self.doorlights.append((midx+dx+.7,y-.24,2.19))
 def makegrounds(self):
  M=self.m;B=self.box;self.group='Street and landscape'
  B('Gravel and grass substrate',0,2.35,-.15,25.8,16,.23,M('Alpine meadow'))
  # Road geometry: gently staggered actual setts with physically mapped weathering.
  B('Road bed',0,-2.73,-.045,24.9,4.9,.092,M('Paving joints'))
  length=24.85;rows=11 if not self.far else 6;rw=4.85/rows;cols=math.ceil(length/(.48 if not self.far else .94))
  for k in range(rows):
   yy=-5.14+(k+.5)*rw
   for j in range(cols+1):
    lo=max(-length*.5,-length*.5+(j-.5*(k%2))*length/cols);hi=min(length*.5,-length*.5+(j+1-.5*(k%2))*length/cols)
    if hi-lo<.045:continue
    B('Individual staggered road sett',(lo+hi)/2,yy,.014+self.r.uniform(-.003,.003),hi-lo-.014,rw-.014,.028,M('Paving '+str(self.r.randrange(5))))
  B('Threshold walk',0,-.69,.065,24.7,1.43,.15,M('Village gravel'))
  for j in range(38):
   x=-12.2+(j+.5)*24.4/38;B('Cut stone roadside border',x,-1.45,.077,.62,.26,.16,M('Gray granite'))
  # Slightly sloping grass shelf behind the street: non-geographic scenic backdrop.
  v=[];f=[];nx=20;ny=5
  for j in range(ny+1):
   yy=6.2+j*.97
   for i in range(nx+1):
    xx=-12.6+i*25.2/nx;zz=.05+((j/ny)**1.55)*(1.15+.31*sin(xx*.38)+.18*cos(xx*.77));v.append((xx,yy,zz))
  for j in range(ny):
   for i in range(nx):
    a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
  self.p('Original sloping meadow strip',v,f,M('Alpine meadow'))
  # Stone planters and grass enclosure break the linear road.
  for x in [-3.95,4.02,11.55]:
   B('Low stone garden wall',x,.56,.30,.36,1.65,.50,M('Gray granite'))
   for j in range(5):
    self.ellipsoid('Planting shrubs',x-.22,.14+j*.24,.43,.25,.23,.31,M('Leaf clusters'),N=8,levels=3)
  # Original conifers: tapered nonuniform radial branches with subdivided
  # pointed needle-like sprays, not layered cones.
  for x,y,h,w in [(-11.3,7.45,6.8,1.62),(11.5,8.4,7.65,1.57),(-3.2,9.05,5.7,1.16)]:
   base=.15+(max(y-6.2,0)/4.85)*.9
   for seg in range(6):self.beam('Fir taper trunk',(x,y,base+h*seg/6),(x,y,base+h*(seg+1)/6),.105*(1-.88*seg/5),M('Log bark'),N=9)
   levels=10 if self.far else 15
   for j in range(levels):
    z=base+h*(.15+.82*j/(levels-1));rr=w*(1-j/(levels-1)*.96);N=9 if self.far else 12
    for i in range(N):
     ang=2*pi*(i/N+.29*j)+self.r.uniform(-.09,.09);u=Vector((cos(ang),sin(ang),0));v=Vector((-sin(ang),cos(ang),0));o=Vector((x,y,z));end=o+u*rr*self.r.uniform(.79,1.10)+Vector((0,0,-.10*rr));self.beam('Thin radial fir branches',o,end,.019 if not self.far else .013,M('Log bark'),N=5)
     J=3 if self.far else 6
     for k in range(J):
      t=.19+.77*k/J;P=o+(end-o)*t;long=rr*(.41-.18*t)*(1.20 if self.far else 1.0);sidewidth=long*(.49+.13*sin(i*7.23+k*2.11))*(1.14 if self.far else 1.0);tip=P+u*long;back=P-u*long*.19;up=Vector((0,0,.16*rr*(1-t)+.055))
      # Narrow irregular spray volume radiating in five points.
      ring=[back-v*sidewidth*.46, P-v*sidewidth, tip-v*sidewidth*.22, tip+v*sidewidth*.16, P+v*sidewidth,back+v*sidewidth*.40];pts=[tuple(q) for q in ring]+[tuple(P+up),tuple(P-up*.32)];n=len(ring)
      self.p('Pointed fir foliage spray',pts,[(q,(q+1)%n,n) for q in range(n)]+[((q+1)%n,q,n+1) for q in range(n)],M('Dark fir' if (i+k+j)%4 else 'Fir tip'))
 def cc0_prop(self,fn,pos,largest,name,rot):
  before=set(self.s.objects);bpy.ops.import_scene.gltf(filepath=str(R/'sources'/fn));obs=[o for o in self.s.objects if o not in before];meshes=[o for o in obs if o.type=='MESH'];pt=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box];mi=Vector([min(p[i] for p in pt) for i in range(3)]);ma=Vector([max(p[i] for p in pt) for i in range(3)]);anchor=Vector(((mi.x+ma.x)/2,(mi.y+ma.y)/2,mi.z));scale=largest/max(ma.x-mi.x,ma.y-mi.y,ma.z-mi.z);T=Matrix.Translation(Vector(pos))@Matrix.Rotation(rot,4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-anchor)
  for o in meshes:
   m=o.matrix_world.copy();o.parent=None;o.matrix_world=T@m;o.name='CC0 '+name+' '+o.name;self.collections['Street and landscape'].objects.link(o);self.s.collection.objects.unlink(o) if o.name in self.s.collection.objects else None
  if fn=='barril_chuva.glb':
   for o in meshes:
    for m in o.data.materials:
     if m and m.use_nodes and (m.name.split('.')[0] in ('agua','agua_funda') or 'azul' in m.name.lower() or 'blue' in m.name.lower()):
      m.diffuse_color=(.085,.14,.15,1);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.085,.14,.15,1)
  for o in obs:
   if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 def finalize(self):
  s=self.s;self.collections={}
  for (g,n,m),(v,f) in self.parts.items():
   if not g in self.collections:c=bpy.data.collections.new(g);s.collection.children.link(c);self.collections[g]=c
   mesh=bpy.data.meshes.new(n);mesh.from_pydata(v,[],f);mesh.update();mesh.materials.append(m);o=bpy.data.objects.new(g+' | '+n+' | '+m.name,mesh);self.collections[g].objects.link(o)
   if (not self.far) and any(x in n for x in ('relief','Stone lintel','Threshold','Dressed projecting sill','baluster','Window sill','Individual staggered','Balcony handrail','Foundation')):
    b=o.modifiers.new('Worn edge microbevel','BEVEL');b.width=.009;b.segments=1
   if m in self.tex:
    ly=mesh.uv_layers.new(name='Local world-scaled surface')
    tex=self.tex[m]
    for f in mesh.polygons:
     ax=max(range(3),key=lambda k:abs(f.normal[k]));scale=.65 if tex=='wood' else .9 if tex=='roof' else 1.35
     for i in f.loop_indices:
      co=mesh.vertices[mesh.loops[i].vertex_index].co;uv=[co[k]/scale for k in range(3) if k!=ax];ly.data[i].uv=uv
  self.cc0_prop('barril_chuva.glb',(-11.10,-.02,.135),.97,'rain barrel',0)
  self.cc0_prop('cerca_madeira.glb',(11.0,1.92,.14),1.85,'garden fence',pi/2)
  bpy.context.view_layer.update();bpy.ops.file.pack_all()
 def building(self):
  self.doorlights=[]
  self.makegrounds()
  self.makehouse('A · Silverpine white lodge',-7.62,.25,5.90,4.85,4.94,-.12,7.87,.48,'Slate','Ivory limewash',1,False,[(-.48,.56,.16,2.24,'door_arch'),(-2.35,-1.35,.99,2.08,'green'),(1.42,2.34,.99,2.08,'green'),(-2.32,-1.42,3.13,4.34,'green'),(-.46,.46,3.13,4.34,'green'),(1.39,2.30,3.13,4.34,'green')],'green')
  self.makehouse('B · Chestnut balcony chalet',.0,-.12,6.12,5.13,4.85,0.0,6.82,.67,'Clay','Warm chalk',1,True,[(-.48,.52,.15,2.24,'door'),(-2.48,-1.48,1.02,2.10,'red'),(1.44,2.46,1.02,2.1,'red'),(-2.42,-1.50,3.06,4.25,'red'),(-.46,.46,3.06,4.25,'red'),(1.44,2.38,3.06,4.25,'red')],'red',True)
  self.makehouse('C · Brookstone grey cottage',7.75,.75,5.62,4.62,4.28,-.70,6.83,.40,'Shingle','Mineral mortar',2,False,[(-2.05,-1.04,.15,2.18,'door'),(.58,1.75,.99,2.15,'blue'),(-1.97,-.96,2.70,3.83,'blue'),(.58,1.61,2.70,3.83,'blue')],'blue')
  self.group='C · Brookstone grey cottage';tf=self.tf(7.75,.75,.15)
  # Small timber log store against an otherwise open side wall, exposed cut ends.
  for row in range(3 if self.far else 5):
   for j in range(3 if self.far else 5):
    x=1.97+(j%2)*.12;y=.38+row*.055;z=.48+row*.14+j*.017
    self.beam('Stacked cut log body',(x,y,z),(x,y+.49,z),.061,self.m('Log bark'),tf,N=9)
    self.beam('Exposed cut log round',(x,y-.016,z),(x,y+.012,z),.052,self.m('Log end'),tf,N=9)
  self.finalize()
 def lighting(self):
  s=self.s;c=bpy.data.collections.new('Photography only');s.collection.children.link(c)
  def L(n,typ,loc,targ,pow,col,sz):
   d=bpy.data.lights.new(n,typ);o=bpy.data.objects.new(n,d);c.objects.link(o);o.location=loc;d.energy=pow;d.color=col
   if typ=='SUN':d.angle=sz
   else:d.shadow_soft_size=sz
   if targ:o.rotation_euler=(Vector(targ)-o.location).to_track_quat('-Z','Y').to_euler()
   return o
  sun=L('Afternoon sun','SUN',(-10,-12,16),(0,2,2.2),2.85,(1,.86,.66),.13)
  points=[L('Door lantern','POINT',p,None,18,(1,.62,.31),.18) for p in self.doorlights]
  warm=self.m('Warm interior pane').node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']
  world=bpy.data.worlds.new('Alpine light');world.use_nodes=True;s.world=world;n=world.node_tree.nodes;ln=world.node_tree.links;bg=n.get('Background')
  sky=n.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_disc=False;sky.sun_elevation=.45;sky.sun_rotation=2.5;sky.air_density=1.1;sky.dust_density=1.05
  cam_bg=n.new('ShaderNodeBackground');mix=n.new('ShaderNodeMixShader');p=n.new('ShaderNodeLightPath');ln.new(p.outputs['Is Camera Ray'],mix.inputs[0]);ln.new(bg.outputs[0],mix.inputs[1]);ln.new(cam_bg.outputs[0],mix.inputs[2]);ln.new(mix.outputs[0],n.get('World Output').inputs['Surface'])
  camd=bpy.data.cameras.new('Alpine Lane survey');cam=bpy.data.objects.new('Alpine Lane survey',camd);c.objects.link(cam);cam.location=(-9.4,-22.5,9.8);cam.rotation_euler=(Vector((0,1.57,3.67))-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=27.3;s.camera=cam
  s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.max_bounces=5;s.cycles.sample_clamp_indirect=1.9;s.cycles.use_denoising=False;s.render.resolution_x=1200;s.render.resolution_y=740;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93;s.view_settings.view_transform='AgX';s.view_settings.exposure=.22
  for f in [1,2]:
   s.frame_set(f);night=f==2;sun.data.energy=.29 if night else 3.25;sun.data.color=(.70,.78,1) if night else (1,.86,.66);bg.inputs[0].default_value=(.15,.26,.49,1) if night else (.54,.67,.81,1);bg.inputs[1].default_value=.31 if night else .64;cam_bg.inputs[0].default_value=(.105,.19,.35,1) if night else (.46,.62,.76,1);cam_bg.inputs[1].default_value=.70 if night else .95;sky.sun_elevation=.055 if night else .45
   warm.default_value=1.05 if night else .18;warm.keyframe_insert(data_path='default_value',frame=f)
   for L in points:L.data.energy=(88 if 'Door' in L.name else 58) if night else (17 if 'Door' in L.name else 8);L.data.keyframe_insert(data_path='energy',frame=f)
   for a in ['energy','color']:sun.data.keyframe_insert(data_path=a,frame=f)
   bg.inputs[0].keyframe_insert(data_path='default_value',frame=f);bg.inputs[1].keyframe_insert(data_path='default_value',frame=f);cam_bg.inputs[0].keyframe_insert(data_path='default_value',frame=f);cam_bg.inputs[1].keyframe_insert(data_path='default_value',frame=f);sky.keyframe_insert(data_path='sun_elevation',frame=f)
  s.frame_start=1;s.frame_end=2;s.frame_set(1);s.timeline_markers.new('Day',frame=1);s.timeline_markers.new('Alpine evening',frame=2)
 def output(self,name,render=False):
  s=self.s
  bpy.ops.object.select_all(action='DESELECT')
  for o in s.objects:
   if o.type=='MESH':o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(R/name),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
  if render:
   bpy.ops.wm.save_as_mainfile(filepath=str(R/'Alpine-Lane.blend'),compress=True)
   for f,n in [(1,'01-day.jpg'),(2,'02-evening.jpg')]:
    s.frame_set(f);s.render.filepath=str(R/n);bpy.ops.render.render(write_still=True)
# Build far first, then near; independent files, identical nominal placement.
for far in (True,False):
 C=Scene(far);C.building()
 if not far:C.lighting()
 C.output('Alpine-Lane-far.glb' if far else 'Alpine-Lane-near.glb',not far)
