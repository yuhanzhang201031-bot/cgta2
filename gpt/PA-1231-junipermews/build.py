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
brick=M('Olive gray running-bond brick',(.36,.36,.27),.84,tex='olive-brick.jpg',normal='brick-normal.png')
con=M('Warm carved cast stone',(.65,.61,.52),.78,tex='cast-stone.jpg')
base=M('Smoked charcoal mineral plinth',(.18,.18,.16),.85,tex='ground-basalt.jpg')
clay=M('Rust smoked terracotta panel',(.41,.24,.15),.76,tex='smoked-clay.jpg')
dark=M('Matte charcoal powder-coated metal',(.058,.072,.067),.39,.38)
sage=M('Oxidized sage enamel metal',(.165,.265,.22),.48,.45)
steel=M('Bronze weathered hardware',(.37,.25,.13),.42,.48)
shadow=M('Recessed opaque shadow',(.041,.045,.038),.84)
opal=M('Frosted amber exterior lamp',(.93,.52,.19),.28,0,.055)
pave=M('Forecourt stone slabs',(.38,.36,.32),.82)
earth=M('Dark ornamental planter soil',(.12,.092,.059),.89)
leaf=[M('Leaf muted green '+str(i),c,.82) for i,c in enumerate([(.095,.17,.072),(.135,.24,.085),(.19,.29,.10)])]
glass=[M('Inset glass / '+str(i),c,.29,.25) for i,c in enumerate([(.08,.16,.185),(.16,.24,.25),(.19,.26,.25),(.12,.18,.18),(.255,.30,.275)])]
warm=[M('Lit linen curtain / '+str(i),c,.36,.03,.055) for i,c in enumerate([(.78,.53,.21),(.82,.63,.34),(.58,.35,.14),(.88,.61,.30)])]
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
# Far retains identical pane and rail count, width and placement; simplify hidden backs/endcaps only.
def F(n,s,cx,cy,W,D,u,d,z,L,dep,H,m,thin=False):
 if LOD and thin:
  a=u-L/2;b=u+L/2;l=z-H/2;h=z+H/2;f=d+dep/2;back=d-dep/2
  v=[xyz(s,cx,cy,W,D,a,f,l),xyz(s,cx,cy,W,D,b,f,l),xyz(s,cx,cy,W,D,b,f,h),xyz(s,cx,cy,W,D,a,f,h)]
  faces=[(0,1,2,3) if s in 'FR' else (3,2,1,0)]
  if m in [dark,sage,steel,clay]:
   v.extend([xyz(s,cx,cy,W,D,a,back,l),xyz(s,cx,cy,W,D,b,back,l),xyz(s,cx,cy,W,D,b,back,h),xyz(s,cx,cy,W,D,a,back,h)])
   if L>H:faces.extend([(0,4,5,1),(3,2,6,7)] if s in 'FR' else [(1,5,4,0),(7,6,2,3)])
   else:faces.extend([(0,3,7,4),(1,5,6,2)] if s in 'FR' else [(4,7,3,0),(2,6,5,1)])
  add(n,v,faces,m);return
 if L<=0 or H<=0:return
 box(n,xyz(s,cx,cy,W,D,u,d,z),(L,dep,H) if s in 'FB' else (dep,L,H),m)
def tube(n,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)];add(n,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],m)
def sign(text,loc,size,c,m=steel):
 cu=bpy.data.curves.new('Entry inscription','FONT');cu.body=text;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.006;cu.resolution_u=3;o=bpy.data.objects.new('Hotel engraved title',cu);c.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
def pane(w,f,k,s,j):
 r=random.Random(67021+w*1517+f*383+k*227+ord(s)*5+j*37)
 return r.choice(warm) if r.random()<.31 else r.choice(glass)
def prismz(n,xy,lo,hi,m):
 N=len(xy);v=[(x,y,z) for z in (lo,hi) for x,y in xy]
 add(n,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(j,(j+1)%N,N+(j+1)%N,N+j) for j in range(N)],m)
def faceprism(n,s,cx,cy,W,D,coords,lo,hi,m):
 # Plan outline in local side tangent/depth; geometry has chamfered projecting edge, not a black box.
 xy=[xyz(s,cx,cy,W,D,u,d,0)[:2] for u,d in coords]
 if s in 'FR':xy.reverse()
 prismz(n,xy,lo,hi,m)
def balcony(w,f,k,s,cx,cy,W,D,u,width,z,H,near):
 B=width+.20;dep=1.30 if (w+k+f)%3 else .98
 coords=[(u-B/2,-.12),(u+B/2,-.12),(u+B/2,dep-.29),(u+B/2-.26,dep),(u-B/2+.26,dep),(u-B/2,dep-.29)]
 faceprism('Chamfered polygon solid balcony slabs',s,cx,cy,W,D,coords,z+.05,z+.27,con)
 # Railing follows planar polygon edge with true steel angle tubes, all LODs equal count.
 path=coords[2:]+[coords[0]]
 for (A,B0) in zip(path,path[1:]):
  if A[1]<0 or B0[1]<0:continue
  p=xyz(s,cx,cy,W,D,A[0],A[1],z+1.24);q=xyz(s,cx,cy,W,D,B0[0],B0[1],z+1.24)
  tube('Chamfered balcony bronze anodized top rail',p,q,.033,dark,8 if near else 5)
 # Actual vertical rods across front, dark sage solid privacy panel covers a short edge.
 for j in range(10):
  x=u-width*.43+j*width*.86/9;F('Balcony independent metal balusters',s,cx,cy,W,D,x,dep-.045,z+.76,.047,.070,.95,dark,True)
 F('Thin continuous balcony front toe rail',s,cx,cy,W,D,u,dep-.044,z+.32,width-.16,.08,.08,dark,True)
 for a in [-1,1]:
  x=u+a*(B/2-.06);F('Balcony deep low concrete side return',s,cx,cy,W,D,x,(dep-.17)/2,z+.63,.165,dep-.20,.71,con)
 edge=(-1 if (w+k+f//2)%2 else 1)
 if (k+f+w)%3!=1:
  pw=min(1.0,width*.34);X=u+edge*(width/2-pw/2-.09)
  # Thin ribbed metal panel, actual volume and individual embossed fins, same count across LODs.
  F('Sage metal balcony privacy panels',s,cx,cy,W,D,X,dep-.060,z+1.13,pw,.10,1.66,sage)
  for j in range(7):F('Privacy screen metallic embossed ribs',s,cx,cy,W,D,X-pw*.45+j*pw*.9/6,dep+.005,z+1.13,.045,.055,1.58,sage,True)
  for h in [.30,1.98]:F('Privacy screen cedar-tone upper/lower rail',s,cx,cy,W,D,X,dep-.043,z+h,pw+.04,.13,.07,dark,True)
 # Architectural horizontal drainage reveal and slab fascia.
 rim=[(u+(x-u)*1.012,(d-dep/2)*1.017+dep/2) for x,d in coords]
 faceprism('Dark balcony slab fascia rim',s,cx,cy,W,D,rim,z+.07,z+.11,base)
 if near and f%3==0:
  x=u-edge*width*.26
  F('Small balcony planter pot',s,cx,cy,W,D,x,dep*.46,z+.39,.30,.32,.25,base)
  for j in range(5):F('Balcony decorative leaf tuft',s,cx,cy,W,D,x+(j-2)*.055,dep*.49+.03*sin(j),z+.57+.035*(j%2),.13,.18,.18,leaf[j%3],True)
def window(w,f,k,s,cx,cy,W,D,u,span,z,H,bal,near):
 width=span*(.76 if bal else .64);a=u-width/2;b=u+width/2
 lo=z+(.27 if bal else .66);hi=z+H-.43;g=con if f in [2,5] else brick
 for x0,x1 in [(u-span/2,a),(b,u+span/2)]:F('Real vertical masonry window flanks',s,cx,cy,W,D,(x0+x1)/2,-.05,(lo+hi)/2,x1-x0,.49,hi-lo,g)
 F('Individual thick masonry below opening',s,cx,cy,W,D,u,-.05,(z+.22+lo)/2,span,.49,lo-z-.22,brick)
 F('Individual upper masonry lintel',s,cx,cy,W,D,u,-.05,(hi+z+H-.18)/2,span,.49,z+H-.18-hi,brick)
 for x in [a+.063,b-.063]:F('Deep charcoal jamb lining',s,cx,cy,W,D,x,-.34,(lo+hi)/2,.12,.51,hi-lo,base)
 F('Inset sill depth solid cut stone',s,cx,cy,W,D,u,-.22,lo+.045,width-.11,.60,.10,con)
 F('Dark physical opening soffit',s,cx,cy,W,D,u,-.40,hi-.055,width-.22,.41,.10,dark)
 n=3 if bal else 2
 for j in range(n):
  step=(width-.20)/n;x=a+.10+(j+.5)*step;F('Separate recessed individual pane glass',s,cx,cy,W,D,x,-.59,(lo+hi)/2,step-.052,.032,hi-lo-.16,pane(w,f,k,s,j),True)
 for j in range(n+1):F('Narrow bronze window vertical mullion',s,cx,cy,W,D,a+.10+j*(width-.20)/n,-.522,(lo+hi)/2,.055,.072,hi-lo-.11,dark,True)
 for h in [lo+.085,hi-.085,lo+(hi-lo)*(.63 if bal else .52)]:F('Narrow window transom',s,cx,cy,W,D,u,-.515,h,width-.13,.085,.052,dark,True)
 if bal:balcony(w,f,k,s,cx,cy,W,D,u,width,z,H,near)
 else:
  F('Individual window external projecting sill',s,cx,cy,W,D,u,.11,lo-.035,width+.19,.38,.125,con)
  if (k+f)%4==0:
   # Terracotta side inset panel and slim structural decorative fins; not whole wall texture.
   x=u+width/2+.09;F('Smoked terracotta vertical accent panel',s,cx,cy,W,D,x,.135,(lo+hi)/2,.16,.13,hi-lo+.2,clay)
   F('Slender individual bronze side accent',s,cx,cy,W,D,x+.092,.19,(lo+hi)/2,.036,.13,hi-lo+.19,steel,True)
 if near and (k+2*f)%3==0:F('Small sliding window handles',s,cx,cy,W,D,u+.11,-.46,(lo+hi)/2,.038,.06,.14,steel)
def levelwing(w,cx,cy,W,D,levels,z0,H,near):
 T=z0+levels*H
 box('Solid recessed upper shadow volume',(cx,cy,(z0+T)/2),(W-1.50,D-1.50,T-z0),shadow)
 for s in 'FBLR':
  L=W if s in 'FB' else D;N=3 if s in 'FB' else 3;rim=.43;span=(L-2*rim)/N
  for f in range(levels):
   z=z0+f*H
   for zz,hh in [(z+.11,.22),(z+H-.09,.18)]:F('Continuous brick band at floor edges',s,cx,cy,W,D,0,-.05,zz,L-2*rim,.49,hh,brick)
   for a in [-1,1]:
    F('Warm tall projecting stone corner pier',s,cx,cy,W,D,a*(L/2-rim/2),.027,z+H/2,rim,.61,H,con)
   for k in range(N):
    u=-L/2+rim+(k+.5)*span
    bal=(s=='F' and ((w==-1 and k in [0,2]) or (w==1 and (k+f)%3!=1))) or (s=='B' and (k+f+w)%3!=0) or (s in 'LR' and k==1 and f%3!=1)
    window(w,f,k,s,cx,cy,W,D,u,span,z,H,bal,near)
    # Physically long vertical warm clay spines divide façade into pronounced shallow panels.
    if k<N-1 and ((s in 'FR' and k==0) or (s in 'BL' and k==1)):
     F('Tall terracotta rainscreen ribbons between bays',s,cx,cy,W,D,u+span/2,.144,z+H/2,.18,.16,H-.07,clay)
   if f in [1,4] or f==levels-1:
    F('Cast stone projecting horizontal articulation belt',s,cx,cy,W,D,0,.17,z+H-.026,L+.025,.40,.14,con)
 # Warm stone flat roof/deck, deep parapet full volumes.
 box('Solid flat roof deck',(cx,cy,T+.09),(W+.18,D+.18,.28),con);box('Smoked slate rooftop gravel plane',(cx,cy,T+.245),(W-.18,D-.18,.12),base)
 for s in 'FBLR':
  # Butt-joint lengths rather than overlapping four coplanar top faces at roof corners.
  # Front/back run to both outside edges; side runs fit between their inside faces.
  L=(W+.245) if s in 'FB' else (D-.295)
  F('Continuous rooftop brick parapet',s,cx,cy,W,D,0,-.02,T+.62,L,.25,.77,brick)
  capL=(W+.385) if s in 'FB' else (D-.345)
  F('Solid parapet cap cut stone',s,cx,cy,W,D,0,.01,T+1.05,capL,.36,.13,con)
 # Decorative block roof equipment housings and small shade pergola with open volume.
 x=cx+w*.90;y=cy+D*.22
 box('Decorative roof equipment enclosure',(x,y,T+.95),(W*.45,3.0,1.35),base)
 box('Roof enclosure top rim',(x,y,T+1.65),(W*.51,3.17,.15),con)
 for j in range(9):
  X=x-W*.19+j*W*.38/8;box('Roof enclosure repeated slat decoration',(X,y-1.54,T+.95),(.078,.13,.94),dark)
 px=cx-w*2.2;py=cy-D*.17
 for a in [-1,1]:
  for b in [-1,1]:box('Open roof pergola slim metal uprights',(px+a*1.56,py+b*1.56,T+1.29),(.13,.13,2.17),sage)
  box('Open roof pergola crossbeam',(px+a*1.56,py,T+2.39),(.19,3.42,.15),sage)
 for j in range(8):
  Y=py-1.56+j*3.12/7;box('Roof pergola individual sunshade battens',(px,Y,T+2.50),(3.35,.14,.14),sage)
 # Stair-like sculptural rooftop planter troughs, not internal construction layout.
 for a in [-1,1]:
  box('Roof decorative deep stone planter',(cx+a*(W/2-1.0),cy-.30,T+.54),(1.05,3.15,.62),con)
  box('Roof planter visible dark soil',(cx+a*(W/2-1.0),cy-.30,T+.865),(.83,2.95,.05),earth)
  for j in range(6):
   for k in range(2):
    xx=cx+a*(W/2-1.0)+(k-.5)*.35;yy=cy-1.45+j*.47
    # Rounded leaf volumes / simplified angular shrubs; equal silhouettes both LODs.
    v=[(xx+.24*cos(t*pi/4),yy+.23*sin(t*pi/4),T+1.00) for t in range(8)]+[(xx,yy,T+1.24),(xx,yy,T+.83)]
    add('Roof planter low shrubs',v,[(t,(t+1)%8,8) for t in range(8)]+[((t+1)%8,t,9) for t in range(8)],leaf[(j+k)%3])
def podium(w,cx,cy,W,D,H,near):
 # Continuous deeper base shell, individual real ground floor openings and projecting entrance.
 box('Ground foundation podium slab',(cx,cy,.19),(W+.06,D+.06,.38),base)
 box('Ground opaque shadow inset',(cx,cy,H/2),(W-1.45,D-1.45,H-.33),shadow)
 for s in 'FBLR':
  L=W if s in 'FB' else D;N=3;rim=.52;span=(L-2*rim)/N
  F('Charcoal podium wall base stone',s,cx,cy,W,D,0,-.05,.41,L-2*rim,.54,.42,base)
  F('Thick continuous podium upper stone cornice',s,cx,cy,W,D,0,-.05,H-.36,L-2*rim,.54,.72,con)
  # Full-height non-coplanar continuous corner piers cover fascia junctions.
  for a in [-1,1]:F('Ground pale continuous corner pier',s,cx,cy,W,D,a*(L/2-rim/2),.020,H/2,rim,.63,H,con)
  for k in range(N):
   u=-L/2+rim+(k+.5)*span;entry=(s=='F' and k==1)
   opening=span*(.79 if entry else .66);a=u-opening/2;b=u+opening/2;lo=.57 if entry else .88;hi=H-.73
   for A,B in [(u-span/2,a),(b,u+span/2)]:F('Ground solid olive-brick outer wall piers',s,cx,cy,W,D,(A+B)/2,-.05,(.62+hi)/2,B-A,.49,hi-.62,brick)
   F('Ground cut-stone lower opening sill',s,cx,cy,W,D,u,-.05,(.62+lo)/2,opening,.49,max(.07,lo-.62),con)
   for x in [a+.055,b-.055]:F('Ground real deep window reveal',s,cx,cy,W,D,x,-.36,(lo+hi)/2,.105,.56,hi-lo,base)
   F('Ground upper reveal soffit',s,cx,cy,W,D,u,-.37,hi-.045,opening-.22,.54,.10,dark)
   n=2 if entry else 3
   for j in range(n):
    x=a+.10+(j+.5)*(opening-.20)/n
    F('Ground inset entry/lounge individual glass','F' if s=='F' else s,cx,cy,W,D,x,-.64,(lo+hi)/2,(opening-.20)/n-.075,.036,hi-lo-.18,warm[j%4] if entry or k%2==0 else glass[(j+k)%5],True)
   for j in range(n+1):F('Ground metal door sash and mullions',s,cx,cy,W,D,a+.10+j*(opening-.20)/n,-.567,(lo+hi)/2,.075,.083,hi-lo-.12,dark,True)
   for hh in [lo+.095,hi-.095,hi-.72]:F('Ground window deep horizontal sash',s,cx,cy,W,D,u,-.553,hh,opening-.12,.095,.078,dark,True)
   if entry:
    for a0 in [-1,1]:F('Entrance bronze door pull',s,cx,cy,W,D,u+a0*.19,-.466,1.66,.072,.14,.43,steel)
    # Real chamfered cast stone portal surround and compact overhang.
    F('Projecting entrance canopy stone soffit',s,cx,cy,W,D,u,.76,hi+.17,opening+.51,1.75,.18,con)
    F('Entry canopy slate edge',s,cx,cy,W,D,u,1.61,hi+.19,opening+.54,.13,.20,base)
    for a0 in [-1,1]:F('Distinct entrance portal stone vertical legs',s,cx,cy,W,D,u+a0*(opening/2+.10),.32,(lo+hi)/2,.19,.62,hi-lo+.25,con)
    F('Entry stone broad single platform',s,cx,cy,W,D,u,.66,.39,opening+.63,1.72,.35,con)
    F('Entry shallow first step',s,cx,cy,W,D,u,1.35,.11,opening+.80,.46,.22,base)
    F('Entry separate external amber lantern',s,cx,cy,W,D,u,.58,hi-.10,.31,.25,.19,opal)
   elif (k+w)%2:
    # Slightly inset green metal bracing grille for individual lower windows.
    for j in range(6):F('Ground sage vertical grille',s,cx,cy,W,D,a+.15+j*(opening-.30)/5,.11,(lo+hi)/2,.09,.18,hi-lo-.12,sage,True)
    for hh in [lo+.04,hi-.04]:F('Ground grille top bottom bronze rail',s,cx,cy,W,D,u,.11,hh,opening-.12,.20,.10,dark,True)
 # Corner closure strips deliberately one-piece 0.59m octagonal outer decoration, overlap avoided at face extents.
 for a in [-1,1]:
  for b in [-1,1]:
   xx=cx+a*(W/2-.055);yy=cy+b*(D/2-.055);l=.34;cut=.08
   xy=[(xx+X,yy+Y) for X,Y in [(-l+cut,-l),(l-cut,-l),(l,-l+cut),(l,l-cut),(l-cut,l),(-l+cut,l),(-l,l-cut),(-l,-l+cut)]]
   prismz('Ground continuous chamfered pale corner trim',xy,.26,H-.08,con)
 box('Continuous upper podium platform',(cx,cy,H-.03),(W+.10,D+.10,.14),con)
def connector(near):
 # Recessed low garden lounge facade tying the two visual masses, decorative only.
 cx=0;cy=5.;W=4.82;D=5.6;H=7.8
 box('Recessed central low lounge shell',(cx,cy,H/2),(W-.80,D-.80,H),shadow)
 for s in 'FB':
  for f in range(2):
   z=f*3.8;lo=z+.62;hi=z+3.45
   F('Center lounge upper stone band',s,cx,cy,W,D,0,-.06,z+3.63,W,.44,.35,con)
   F('Center lounge lower masonry base',s,cx,cy,W,D,0,-.03,z+.30,W,.43,.60,brick)
   for a in [-1,1]:F('Lounge flanking solid brick pier',s,cx,cy,W,D,a*(W/2-.43),-.03,(lo+hi)/2,.86,.55,hi-lo,brick)
   for j in range(3):
    x=(j-1)*1.00;F('Courtyard lounge inset pane',s,cx,cy,W,D,x,-.40,(lo+hi)/2,.94,.05,hi-lo-.13,warm[j%4] if (j+f)%2==0 else glass[j],True)
   for x in [-1.50,-.50,.50,1.50]:F('Courtyard lounge window thin mullion',s,cx,cy,W,D,x,-.335,(lo+hi)/2,.07,.10,hi-lo,dark,True)
   F('Courtyard lounge transom',s,cx,cy,W,D,0,-.33,hi-.40,3.06,.09,.075,dark,True)
 for s in 'LR':F('Recessed lounge side masonry continuous',s,cx,cy,W,D,0,-.065,H/2,D,.45,H,brick)
 box('Lounge decorative quiet flat roof',(cx,cy,H+.03),(W+.22,D+.22,.26),con)
 box('Roof parapet centrally visible planter',(0,cy,H+.55),(W*.73,D*.61,.65),brick)
 box('Roof planter raised green decorative layer',(0,cy,H+.91),(W*.65,D*.55,.08),earth)
def import_prop(c,asset,places,length,n):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/asset));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices];lo=Vector(min(v[k] for v in pts) for k in range(3));hi=Vector(max(v[k] for v in pts) for k in range(3));a=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=length/max(hi.x-lo.x,hi.y-lo.y);angle=0 if hi.x-lo.x>=hi.y-lo.y else pi/2
 parts=[(o.data,o.matrix_world.copy()) for o in ms]
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 for pos in places:
  T=Matrix.Translation(Vector(pos))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-a)
  for me,mw in parts:
   o=bpy.data.objects.new('CC0 '+n,me);c.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
def build(l):
 global LOD,G;LOD=l;G={};near=l==0;c=bpy.data.collections.new('LOD'+str(l)+' / Juniper Mews');sc.collection.children.link(c)
 box('Small independent architecture display apron',(0,-.60,-.13),(34.8,21.8,.26),pave)
 z0=3.75;H=2.83
 for w,cx,cy,W,D,levels in [(-1,-8.8,.20,12.2,14.76,5),(1,8.9,1.35,12.4,13.88,7)]:
  podium(w,cx,cy,W,D,z0,near);levelwing(w,cx,cy,W,D,levels,z0,H,near)
 connector(near)
 # Forecourt and small decorative soft landscape islands; exact location fictitious.
 for x in [-1.44,1.44]:
  box('Low courtyard raised planter enclosure',(x,-.20,.34),(.83,3.25,.64),con)
  box('Dark courtyard planter bed',(x,-.20,.67),(.69,3.02,.06),earth)
  for j in range(6):
   yy=-1.55+j*.51;xx=x
   v=[(xx+.29*cos(t*pi/4),yy+.28*sin(t*pi/4),.83) for t in range(8)]+[(xx,yy,1.14),(xx,yy,.66)]
   add('Actual courtyard shrubs',(v),[(t,(t+1)%8,8) for t in range(8)]+[((t+1)%8,t,9) for t in range(8)],leaf[j%3])
 for x in range(-16,17,2):box('Thin separated apron joint',(x,-9.0,.004),(.030,3.0,.007),base)
 for (n,mn),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new('L'+str(l)+' / '+n,me);c.objects.link(ob);m=bpy.data.materials[mn];me.materials.append(m)
  if m in [brick,base,con,clay]:
   uv=me.uv_layers.new(name='Tiled UV')
   for p in me.polygons:
    a=max(range(3),key=lambda k:abs(p.normal[k]));S=2.1 if m==brick else 3.1
    for li in p.loop_indices:
     v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((v.y if a==0 else v.x)/S,(v.y if a==2 else v.z)/S)
 sign('J U N I P E R   M E W S',(0,2.008,7.42),.28,c,steel)
 import_prop(c,'banco_praca.glb',[(-12.4,-9.05,.01),(5.15,-7.5,.01),(12.60,-7.5,.01)],1.78,'Courtyard bench, upstream')
 import_prop(c,'vaso_planta.glb',[(-6.7,-9.02,.01),(-11.0,-9.02,.01),(7.10,-7.68,.01),(10.55,-7.68,.01)],.76,'Entry planter, upstream')
 return c
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in c.objects:ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('JuniperMews-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Muted courtyard daylight');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.65,.72,.76,1);bg.inputs[1].default_value=.57
sun=light('Warm sunlight','SUN',(-31,-42,44),(0,0,10),(1,.84,.66),3.4,.087);fill=light('Soft reflected daylight','AREA',(27,-32,24),(0,0,12),(.67,.79,.96),2100,25)
entry=light('Entry warm glow','AREA',(0,1.2,3.05),(0,-2,0),(1,.58,.30),13,3.1)
bpy.ops.mesh.primitive_plane_add(size=280,location=(0,0,-.269));p=bpy.context.object;p.name='Art studio backdrop only';p.data.materials.append(M('Neutral studio floor',(.23,.25,.25),.87))
cam=bpy.data.cameras.new('Fixed camera');ob=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.ortho_scale=43.3;ob.location=(45,-68,38);aim(ob,(0,0,12.3))
sc.render.engine='CYCLES';sc.cycles.samples=20;sc.cycles.use_denoising=False;sc.cycles.seed=6701;sc.render.resolution_x=1320;sc.render.resolution_y=1060;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
def lighting(night):
 sun.data.energy=.49 if night else 3.4;sun.data.color=(1,.65,.43) if night else (1,.84,.66);fill.data.energy=210 if night else 2100;bg.inputs[0].default_value=(.17,.24,.42,1) if night else (.65,.72,.76,1);bg.inputs[1].default_value=.32 if night else .57;entry.data.energy=260 if night else 13
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.02 if m in warm else 2.55) if night else .055
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'JuniperMews.blend'),compress=True)
# First quick full and close QA views. Full fixed day/night pair can be rendered independently after review.
for c,night,n in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=36;ob.location=(3.0,-23.8,4.5);aim(ob,(0,-2.9,4.4));sc.render.resolution_x=1320;sc.render.resolution_y=820;sc.cycles.samples=23;sc.render.filepath=str(P/'06-Entry-courtyard.jpg');bpy.ops.render.render(write_still=True)
