import bpy,math,random,json,sys
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def M(name,c,rough=.65,metal=0,em=0,tex=None,normal=None):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;nt=m.node_tree;b=nt.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if em:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em
 if tex:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
 if normal:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/normal),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.7;nt.links.new(t.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
 return m
shell=M('Salt pale limestone',(.67,.65,.58),.82,tex='shell-stone.jpg',normal='shell-stone-normal.png')
trim=M('Warm white satin stone',(.78,.76,.69),.74,tex='white-satin-stone.jpg')
wood=M('Natural smoked cedar',(.40,.24,.12),.66,tex='cedar-grain.jpg')
basalt=M('Deep grey basalt',(.19,.19,.18),.82,tex='basalt-stone.jpg')
under=M('Deep bronze recess shadow',(.058,.052,.041),.81)
dark=M('Charcoal anodized metal',(.062,.079,.083),.40,.55)
metal=M('Warm brushed bronze metal',(.32,.22,.12),.42,.58)
floor=M('Quiet limestone forecourt stone',(.37,.36,.31),.81)
opal=M('Warm milk frosted lamp',(.98,.64,.28),.29,0,.065)
glass=[M('Blue grey guest room glass '+str(i),c,.27,.30) for i,c in enumerate([(.075,.16,.17),(.14,.22,.235),(.19,.25,.24),(.255,.29,.265),(.087,.127,.133)])]
warm=[M('Amber room lit curtain '+str(i),c,.38,.03,.06) for i,c in enumerate([(.79,.53,.21),(.77,.60,.34),(.59,.37,.16),(.89,.64,.37)])]
greens=[M('Quiet natural plant '+str(i),c,.78) for i,c in enumerate([(.10,.18,.075),(.14,.22,.088),(.19,.26,.11)])]
G={};LOD=0
def add(group,vs,fs,m):
 V,F=G.setdefault((group,m.name),([],[]));k=len(V);V.extend(vs);F.extend([tuple(k+i for i in f) for f in fs])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def xyz(side,cx,cy,W,D,u,d,z):
 if side=='F':return(cx+u,cy-D/2-d,z)
 if side=='B':return(cx+u,cy+D/2+d,z)
 if side=='R':return(cx+W/2+d,cy+u,z)
 return(cx-W/2-d,cy+u,z)
# Full boxes retain solid balcony/roof silhouette; thin far decorative surfaces remove only concealed backs.
def F(n,s,cx,cy,W,D,u,d,z,L,dep,H,m,thin=False):
 if LOD and thin:
  a=u-L/2;b=u+L/2;l=z-H/2;h=z+H/2;f=d+dep/2;back=d-dep/2
  v=[xyz(s,cx,cy,W,D,a,f,l),xyz(s,cx,cy,W,D,b,f,l),xyz(s,cx,cy,W,D,b,f,h),xyz(s,cx,cy,W,D,a,f,h)]
  faces=[(0,1,2,3) if s in 'FR' else (3,2,1,0)]
  if m==wood:
   v.extend([xyz(s,cx,cy,W,D,a,back,l),xyz(s,cx,cy,W,D,b,back,l),xyz(s,cx,cy,W,D,b,back,h),xyz(s,cx,cy,W,D,a,back,h)])
   faces.extend([(0,3,7,4),(1,5,6,2)] if s in 'FR' else [(4,7,3,0),(2,6,5,1)])
  add(n,v,faces,m);return
 box(n,xyz(s,cx,cy,W,D,u,d,z),(L,dep,H) if s in 'FB' else (dep,L,H),m)
def tube(n,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)];add(n,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],m)
def sign(text,loc,size,c,m=metal):
 cu=bpy.data.curves.new('Entry inscription','FONT');cu.body=text;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.006;cu.resolution_u=3;o=bpy.data.objects.new('Hotel engraved title',cu);c.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
def roommat(w,f,k,s,j):
 r=random.Random(59027+w*1301+f*547+k*173+ord(s)*3+j*11)
 return r.choice(warm) if r.random()<.33 else r.choice(glass)
def bay(w,f,k,s,cx,cy,W,D,u,span,z,H,bal,near):
 # Individual recessed glazing openings in thick stone gables. No façade-size glass sheet.
 frameW=span*(.76 if bal else .65);a=u-frameW/2;b=u+frameW/2
 lo=z+(.26 if bal else .60);hi=z+H-.43;mid=(lo+hi)/2
 # Wall margin is physically standing stone separated by the cavity.
 for x0,x1 in [(u-span/2,a),(b,u+span/2)]:F('Vertical outer masonry side jamb',s,cx,cy,W,D,(x0+x1)/2,-.02,mid,x1-x0,.42,hi-lo,shell)
 if lo>z+.19:F('Solid plinth beneath each window',s,cx,cy,W,D,u,-.02,(z+.19+lo)/2,span,.42,lo-z-.19,trim)
 F('Solid masonry lintel above window',s,cx,cy,W,D,u,-.02,(hi+z+H-.15)/2,span,.42,z+H-.15-hi,shell)
 # Continuous window reveals go into recess; faces behind stone front.
 for x in [a+.058,b-.058]:
  F('Recessed dark mineral window jamb',s,cx,cy,W,D,x,-.34,mid,.10,.44,hi-lo,basalt)
 F('Window underside / inset head',s,cx,cy,W,D,u,-.36,hi-.045,frameW-.21,.40,.08,dark)
 F('Window recessed ledge',s,cx,cy,W,D,u,-.30,lo+.025,frameW-.19,.52,.075,trim)
 N=3 if bal else 2
 for j in range(N):
  step=(frameW-.19)/N;x=a+.095+(j+.5)*step
  F('Inset independent window panes',s,cx,cy,W,D,x,-.52,mid,step-.055,.035,hi-lo-.14,roommat(w,f,k,s,j),True)
 for j in range(N+1):
  x=a+.095+j*(frameW-.19)/N;F('Recessed window sash',s,cx,cy,W,D,x,-.455,mid,.047,.065,hi-lo-.10,dark,True)
 for h in [lo+.074,hi-.075,lo+(hi-lo)*.50]:
  F('Thin sliding-sash horizontal bars',s,cx,cy,W,D,u,-.446,h,frameW-.15,.06,.052,dark,True)
 if bal:
  # Real balcony deck with side return. Louvers deliberately alternating by room for visual rhythm.
  dep=1.10;BW=frameW+.16
  F('Projecting solid stone balcony floor',s,cx,cy,W,D,u,dep*.36,z+.19,BW,dep*1.27,.17,trim)
  F('Dark continuous deck lip',s,cx,cy,W,D,u,dep*.98,z+.15,BW+.04,.14,.18,basalt)
  # Dark horizontal balcony guardrails with physical 3D discreet infill.
  N=9 if near else 5;railH=.89
  for j in range(N):
   x=u-BW*.46+j*BW*.92/(N-1);F('Balcony discrete slim metal rails',s,cx,cy,W,D,x,dep*.97,z+.24+railH/2,.050,.065,railH,dark,True)
  for h in [.27,1.14]:F('Balcony bronze handrail line',s,cx,cy,W,D,u,dep*.97,z+h,BW,.085,.075,metal)
  for a0 in [-1,1]:
   x=u+a0*BW*.48;F('Balcony solid stone side returns',s,cx,cy,W,D,x,dep*.47,z+.64,.125,dep*.94,.87,trim)
  # A short cedar privacy lattice at deliberately varied edge; actual spacing and individual thin slats.
  edge=(-1 if (w+k+f//3)%2 else 1)
  scrw=min(.85,BW*.30);sx=u+edge*(BW/2-scrw/2-.04)
  # Supported screen extends from balcony deck to below next slab.
  for j in range(6 if near else 4):
   N=6 if near else 4;U=sx-scrw/2+(j+.5)*scrw/N
   F('Individual cedar privacy screen vertical slats',s,cx,cy,W,D,U,dep*.88,z+H*.55,.079,.14,H-.60,wood,True)
  for h in [z+.31,z+H-.20]:
   F('Cedar screen header / footer',s,cx,cy,W,D,sx,dep*.88,h,scrw+.04,.17,.11,wood)
  if near and f%3==2:
   F('Small shaded balcony decorative pot',s,cx,cy,W,D,u-edge*BW*.32,.43,z+.37,.24,.27,.29,basalt)
   for j in range(4):
    x=u-edge*BW*.32+(j-1.5)*.067
    F('Small hanging plant silhouette',s,cx,cy,W,D,x,.47+.035*cos(j),z+.59+.045*(j%2),.15,.18,.21,greens[j%3],True)
 else:
  F('Sill cap individual shallow cut stone',s,cx,cy,W,D,u,.11,lo-.035,frameW+.13,.32,.12,trim)
  if near and (k+f)%3==0:
   F('Recessed bronze sash hardware',s,cx,cy,W,D,u+.10,-.40,mid-.30,.040,.06,.13,metal)
def tower(w,cx,cy,W,D,levels,z0,H,near):
 T=z0+levels*H
 box('Opaque recessed shell volume',(cx,cy,(z0+T)/2),(W-1.29,D-1.29,T-z0),under)
 for s in 'FBLR':
  L=W if s in 'FB' else D;N=2 if s in 'FB' and w!=0 else 1 if s in 'FB' else 4
  # Exposed side windows only on external side/front/rear; interior joints closed.
  if (w==-1 and s=='R') or (w==1 and s=='L'):
   F('Continuous interior joining exterior edge',s,cx,cy,W,D,0,-.018,(z0+T)/2,L,.42,T-z0,shell);continue
  rim=.42 if s in 'FB' else .49;span=(L-2*rim)/N
  for f in range(levels):
   z=z0+f*H
   if w==0 and s in 'LR' and f<(12 if s=='L' else 11):
    F('Continuous interior joining exterior edge',s,cx,cy,W,D,0,-.018,z+H/2,L,.42,H,shell)
    # The uncovered narrow return in front of the adjoining wing gets spaced darker cedar façade accents.
    for u in ([-6.42,-6.09] if s=='L' else [-6.54,-6.13,-5.72]):
     F('Vertical cedar accent on stepped return',s,cx,cy,W,D,u,.16,z+H/2,.105,.14,H-.16,wood,True)
    continue
   # Solid spandrels define floor divisions, not floating overlapping fascia pieces.
   for zc,h in [(z+.095,.19),(z+H-.075,.15)]:
    F('Continuous stone floor / lintel band',s,cx,cy,W,D,0,-.02,zc,L-2*rim,.42,h,shell)
   for a in [-1,1]:
    F('Tall projecting pale stone edge pier',s,cx,cy,W,D,a*(L/2-rim/2),.035,z+H/2,rim,.53,H,trim)
   for k in range(N):
    u=-L/2+rim+(k+.5)*span
    bal=(s=='F' and (w!=0 or f%4 in [1,2])) or (s=='B' and w!=0 and f%3!=0) or (s in 'LR' and k in [1,2] and f%4 in [2,3])
    bay(w,f,k,s,cx,cy,W,D,u,span,z,H,bal,near)
   # Center dark cedar vertical ribbon bounded by high stone edge pilasters.
   if s in 'FB' and w==0:
    if f%4 in [0,3]:
     Nsl=7 if near else 5
     for j in range(Nsl):
      u=-L*.34+j*L*.68/(Nsl-1)
      F('Central cedar brise-soleil ribbons',s,cx,cy,W,D,u,.16,z+H/2,.092,.20,H-.26,wood,True)
    # Asymmetrical warm stone bronze band across 3-4 floors.
    F('Projecting thin central vertical bronze boundary',s,cx,cy,W,D,-L/2+.50,.22,z+H/2,.13,.32,H-.04,metal)
   if f in [2,6,10] or f==levels-1:
    F('Horizontal projection discreet aluminum drip cap',s,cx,cy,W,D,0,.15,z+H-.025,L+.035,.35,.13,basalt)
   elif near and f%3==1:
    F('Small bevel joint shadow fascia',s,cx,cy,W,D,0,.20,z+H-.027,L-.12,.095,.044,dark)
 # Roof layer raised above flat stone cap with actual closed top surfaces.
 box('Roof continuous pale stone cap',(cx,cy,T+.10),(W+.22,D+.22,.30),trim)
 box('Inset flat roof courtyard',(cx,cy,T+.33),(W-.30,D-.30,.20),basalt)
 for s in 'FBLR':
  L=D if s in 'LR' else W
  F('Solid roof architectural parapet',s,cx,cy,W,D,0,.01,T+.73,L,.24,.79,shell)
  F('Parapet stone drip cap',s,cx,cy,W,D,0,.025,T+1.16,L+.05,.34,.13,trim)
 # Fictional rooftop decorative volumes only, no functional layout.
 if w:
  x=cx+w*.75;y=cy+.95
  box('Decorative roof equipment housing',(x,y,T+.91),(W*.50,3.05,1.14),basalt)
  box('Slate equipment cap',(x,y,T+1.54),(W*.56,3.2,.16),trim)
  for j in range(10 if near else 6):
   n=10 if near else 6;xx=x-W*.215+j*W*.43/(n-1)
   box('Rooftop decorative equipment louver',(xx,y-1.57,T+.91),(.08,.12,.79),dark)
 else:
  # Elevated lightweight timber pavilion crown above central spine.
  for a in [-1,1]:
   for b in [-1,1]:
    box('Crown pale stone uprights',(cx+a*W*.37,cy+b*2.18,T+1.79),(.40,.44,2.67),trim)
   box('Crown cedar trellis edge',(cx+a*W*.37,cy,T+3.01),(.35,4.88,.24),wood)
  for j in range(9 if near else 6):
   n=9 if near else 6;yy=cy-2.24+j*4.48/(n-1)
   box('Floating cedar crown roof battens',(cx,yy,T+3.16),(W*.88,.16,.22),wood)
  box('Central roof canopy shade',(cx,cy,T+3.29),(W*.94,5.0,.13),basalt)
  box('Central small architectural screen volume',(cx,cy+.52,T+1.16),(W*.51,2.5,1.29),wood)
def ground(near):
 cx=0;cy=.10;W=23.25;D=15.3;front=cy-D/2;z0=5.52
 box('Pale stone podium footprint',(0,.10,.195),(23.25,15.3,.39),basalt)
 # Shadowed opaque backdrop allows one look into recessed entry, no interior floor plan.
 box('Deep ground level opaque shadow volume',(0,.45,2.76),(21.60,13.25,4.78),under)
 for s in 'FBLR':
  L=W if s in 'FB' else D;rim=.55
  N=5 if s in 'FB' else 4;span=(L-2*rim)/N
  F('Basalt podium wall base',s,cx,cy,W,D,0,-.015,.40,L,.40,.40,basalt)
  F('High continuous podium stone cornice',s,cx,cy,W,D,0,-.035,5.06,L,.50,.86,shell)
  for a in [-1,1]:F('Thick ground corner column',s,cx,cy,W,D,a*(L/2-rim/2),.008,2.61,rim,.60,4.31,trim)
  for k in range(N):
   u=-L/2+rim+(k+.5)*span
   opening=span*(.84 if s=='F' and k==2 else .70)
   A=u-opening/2;B=u+opening/2
   for x0,x1 in [(u-span/2,A),(B,u+span/2)]:
    F('Thick ground exterior basalt piers',s,cx,cy,W,D,(x0+x1)/2,-.02,2.62,x1-x0,.56,4.24,shell)
   entry=(s=='F' and k==2)
   low=.63 if entry else .89;high=4.54
   F('Lower ground stone sill',s,cx,cy,W,D,u,-.03,(.59+low)/2,opening,.46,low-.59,trim)
   F('Ground opening deep mineral reveals',s,cx,cy,W,D,u,-.32,high-.055,opening,.67,.11,dark)
   for a in [-1,1]:F('Ground wall inset jamb lining',s,cx,cy,W,D,u+a*(opening/2-.045),-.32,(low+high)/2,.10,.65,high-low,wood)
   # Entry / lounge façade distinct panes with actual bronze mullions.
   M=4 if not entry else 2
   for j in range(M):
    x=A+.08+(j+.5)*(opening-.16)/M
    F('Deep recessed ground entrance glazing' if entry else 'Deep lounge inset glazing',s,cx,cy,W,D,x,-.65,(low+high)/2,(opening-.16)/M-.065,.035,high-low-.17,warm[j%4] if entry or k%3==1 else glass[(j+k)%5],True)
   for j in range(M+1):
    x=A+.08+j*(opening-.16)/M;F('Bronze ground sliding door / window frames',s,cx,cy,W,D,x,-.59,(low+high)/2,.075,.075,high-low-.11,dark,True)
   for h in [low+.10,high-.10,3.48]:F('Deep ground glazing crossrails',s,cx,cy,W,D,u,-.58,h,opening-.13,.10,.075,metal,True)
   if entry:
    for a in [-1,1]:F('Hotel door slim bronze pull',s,cx,cy,W,D,u+a*.24,-.49,1.89,.085,.14,.51,metal)
   elif (k+s.count('F'))%2==0:
    # Entry-adjacent wood grille, free standing separate slats and a translucent recessed window behind.
    n=9 if near else 6
    for j in range(n):F('Ground cedar screen fins',s,cx,cy,W,D,A+.12+(j+.5)*(opening-.24)/n,.14,2.55,.12,.27,3.8,wood,True)
    for h in [.68,4.42]:F('Ground wooden grille headers',s,cx,cy,W,D,u,.15,h,opening,.32,.13,wood)
 # Distinct pale corner stones close outer wall junctions and cover coplanar edge coincidence.
 for a in [-1,1]:
  for b in [-1,1]:
   box('Ground pale chamfer-inspired corner junction',(a*(W/2-.045),cy+b*(D/2-.045),2.75),(.27,.27,5.04),trim)
 box('Continuous solid top of podium',(0,.10,5.43),(23.34,15.36,.18),trim)
 # Ground portico: three-dimensional understated Japanese inspired overhanging layered timber and stone canopy.
 box('Entry wide steel raised doorstep',(0,front-.28,.51),(5.55,1.82,.19),basalt)
 for y,z,d in [(front-1.24,.10,1.2),(front-.91,.26,1.16),(front-.58,.42,1.18)]:
  box('Broad shallow decorative entry steps',(0,y,z),(5.65,d,.20),trim)
 box('Deep upper entrance canopy slab',(0,front-1.40,4.17),(5.8,3.12,.20),basalt)
 box('Overhanging cedar entrance canopy fascia',(0,front-2.94,4.11),(5.87,.22,.39),wood)
 box('Canopy bronze slim fascia line',(0,front-3.055,4.31),(5.88,.075,.06),metal)
 for a in [-1,1]:
  box('Entrance thick pale stone freestanding side pier',(a*2.63,front-2.23,2.20),(.38,.51,3.84),trim)
  box('Cedar inset canopy side fascia',(a*2.83,front-1.45,4.13),(.13,3.26,.28),wood)
 for j in range(13 if near else 7):
  N=13 if near else 7;x=-2.65+j*5.3/(N-1)
  box('Portico individually modelled cedar ceiling strips',(x,front-1.48,4.015),(.12,2.89,.12),wood)
 for x in [-1.72,1.72]:
  box('Inset frosted entrance lantern',(x,front-1.59,3.92),(.23,.23,.16),opal)
 # Intentional layered thin stone sign tablet and actual carved raised letters.
 box('Entrance dark sign backing',(0,front-.37,4.76),(4.03,.19,.50),basalt)
 for x in [-3.43,3.43]:
  box('Slim wood-clad wall lantern backing',(x,front-.29,2.44),(.24,.18,.70),wood)
  box('Wall lantern opal shaded vertical housing',(x,front-.42,2.44),(.145,.10,.51),opal)
def import_prop(c,asset,places,length,n):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/asset));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH']
 pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices];lo=Vector(min(v[k] for v in pts) for k in range(3));hi=Vector(max(v[k] for v in pts) for k in range(3));a=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=length/max(hi.x-lo.x,hi.y-lo.y);angle=0 if hi.x-lo.x>=hi.y-lo.y else pi/2
 parts=[(o.data,o.matrix_world.copy()) for o in ms]
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 for loc in places:
  T=Matrix.Translation(Vector(loc))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-a)
  for me,mw in parts:
   o=bpy.data.objects.new('CC0 '+n,me);c.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
def build(l):
 global LOD,G;LOD=l;G={};near=l==0;c=bpy.data.collections.new('LOD'+str(l)+' / Sora Court');sc.collection.children.link(c)
 box('Pale stone small exterior art presentation forecourt',(0,-1.6,-.13),(25.8,20.3,.26),floor)
 # Alternate fine forecourt seams subtly weighted; no exact city location.
 for j in range(13):
  x=-12.0+j*2;box('Forecourt thin pavement joints',(x,-9.95,.001),(.025,2.7,.013),basalt)
 ground(near)
 z0=5.52;H=3.0
 # Adjoining slim volumes; vertically staggered rooflines and setbacks, no real internal plans.
 for w,cx,cy,W,D,levels in [(-1,-7.30,.55,8.65,13.40,12),(0,0,-.15,5.95,14.45,14),(1,7.30,1.00,8.65,12.30,11)]:
  tower(w,cx,cy,W,D,levels,z0,H,near)
 # Narrow continuous ties spanning the visible small offsets at upper front corners and rear.
 for x in [-2.975,2.975]:
  # Central taller side wall intentionally exposed above adjacent wings, and narrow extension strips at step boundaries.
  # Add separate visible segmented cedar accent at center front exterior edge, away from side wall.
  for f in range(14):
   box('Central vertical dark bronze stone articulation',(x*.965,-7.56,z0+f*H+H/2),(.115,.20,H-.034),metal)
 for (n,mn),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('L'+str(l)+' / '+n,me);c.objects.link(o);m=bpy.data.materials[mn];me.materials.append(m)
  if m in [shell,trim,wood,basalt]:
   uv=me.uv_layers.new(name='Tiled UV')
   for p in me.polygons:
    a=max(range(3),key=lambda q:abs(p.normal[q]));S=2.6 if m==shell else 2.2 if m==wood else 3.0
    for li in p.loop_indices:
     v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((v.y if a==0 else v.x)/S,(v.y if a==2 else v.z)/S)
 sign('S O R A   C O U R T',(0,-8.030,4.77),.285,c,trim)
 import_prop(c,'vaso_planta.glb',[(-4.1,-9.25,.01),(4.15,-9.25,.01),(-10.7,-9.1,.01),(10.7,-9.1,.01)],.83,'Planter / reused decorative asset')
 import_prop(c,'banco_praca.glb',[(-7.28,-9.5,.01),(7.28,-9.5,.01)],1.7,'Bench / reused decorative asset')
 return c
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('SoraCourt-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Soft city art studio');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.65,.73,.77,1);bg.inputs[1].default_value=.54
sun=light('Warm sunlight','SUN',(-21,-39,64),(0,0,19),(1,.87,.71),3.1,.090);fill=light('Soft reflected daylight','AREA',(35,-23,32),(0,0,20),(.68,.80,.96),2500,34)
entry=light('Entrance warm glow','AREA',(0,-10.9,3.90),(0,-9.4,0),(1,.56,.28),15,4.0)
bpy.ops.mesh.primitive_plane_add(size=260,location=(0,0,-.268));p=bpy.context.object;p.name='Art studio backdrop only';p.data.materials.append(M('Neutral warm grey studio plane',(.24,.257,.26),.88))
cam=bpy.data.cameras.new('Fixed camera');o=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='ORTHO';cam.ortho_scale=60.5;o.location=(53,-87,56);aim(o,(0,0,25.3))
sc.render.engine='CYCLES';sc.cycles.samples=20;sc.cycles.use_denoising=False;sc.cycles.seed=595;sc.render.resolution_x=1030;sc.render.resolution_y=1320;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
def lighting(night):
 sun.data.energy=.50 if night else 3.1;sun.data.color=(.92,.66,.46) if night else (1,.87,.71);fill.data.energy=250 if night else 2500;bg.inputs[0].default_value=(.17,.27,.44,1) if night else (.65,.73,.77,1);bg.inputs[1].default_value=.31 if night else .54;entry.data.energy=350 if night else 15
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.05 if m in warm else 2.6) if night else .060
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'SoraCourt.blend'),compress=True)
if '--entrance-only' not in sys.argv:
 for c,night,name in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
  show(c);lighting(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=40;o.location=(7.6,-25.6,5.2);aim(o,(0,-7.8,3.9));sc.render.resolution_x=1280;sc.render.resolution_y=820;sc.cycles.samples=26;sc.render.filepath=str(P/'06-Entry.jpg');bpy.ops.render.render(write_still=True)
