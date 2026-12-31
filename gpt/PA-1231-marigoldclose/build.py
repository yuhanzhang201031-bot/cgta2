import bpy,math,random,json
from pathlib import Path
from mathutils import Vector,Matrix
from math import sin,cos,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def mat(name,c,rough=.64,metal=0,em=0,tex=None,norm=None):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;nt=m.node_tree;b=nt.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if em:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em
 if tex:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
 if norm:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/norm),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.8;nt.links.new(t.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
 return m
walls=[mat('Weathered lime plaster '+n,c,.85,tex=n+'-plaster.jpg',norm='plaster-normal.png') for n,c in [('ochre',(.66,.46,.25)),('ivory',(.74,.67,.53)),('sage',(.39,.51,.41))]]
stone=mat('Worn ashlar limestone',(.52,.44,.34),.84,tex='limestone.jpg')
trim=mat('Warm locally rubbed stone',(.56,.48,.37),.80)
grey=mat('Weathered slate sill',(.24,.255,.23),.77)
wood=mat('Worn walnut door leaf',(.26,.17,.09),.75,tex='worn-wood.jpg')
darkwood=mat("Sun aged dark oak inset",(.17,.105,.067),.74,tex="worn-wood.jpg")
paint=[mat('Faded painted timber '+str(i),c,.72) for i,c in enumerate([(.12,.23,.215),(.32,.17,.095),(.195,.23,.29)])]
iron=mat('Blackened old wrought metal',(.046,.055,.051),.50,.45)
bronze=mat('Old bronze door furniture',(.32,.20,.08),.43,.56)
shadow=mat('Dark recess backing not an inside room',(.050,.043,.033),.85)
clay=mat('Fired clay mottled tile',(.41,.17,.10),.81,tex='roof-clay.jpg')
darkclay=mat('Warm brown under tile',(.22,.11,.070),.82)
pave=mat('Subtle courtyard lime pavers',(.38,.35,.29),.87)
earth=mat('Planter loam',(.077,.072,.047),.94)
greens=[mat('Dark living foliage '+str(i),c,.84) for i,c in enumerate([(.13,.23,.085),(.21,.29,.11),(.30,.30,.15)])]
glass=[mat('Recessed glass '+str(i),c,.29,.30) for i,c in enumerate([(.070,.135,.16),(.18,.23,.24),(.085,.095,.12)])]
warm=[mat('Warm curtain pane '+str(i),c,.46,.02,.04) for i,c in enumerate([(.75,.48,.20),(.70,.58,.32),(.88,.64,.32)])]
opal=mat('Warm milky lamp globe',(.92,.62,.25),.4,0,.08)
G={};LOD=0
def add(group,vs,fs,m):
 V,F=G.setdefault((group,m.name),([],[]));k=len(V);V.extend(vs);F.extend([tuple(k+i for i in f) for f in fs])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)]
 add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def xyz(s,cx,cy,W,D,u,d,z):
 if s=='F':return(cx+u,cy-D/2-d,z)
 if s=='B':return(cx-u,cy+D/2+d,z)
 if s=='R':return(cx+W/2+d,cy+u,z)
 return(cx-W/2-d,cy-u,z)
def F(n,s,cx,cy,W,D,u,d,z,L,dep,H,m,thin=False):
 if LOD and thin:
  a=u-L/2;b=u+L/2;l=z-H/2;h=z+H/2;f=d+dep/2;back=d-dep/2
  v=[xyz(s,cx,cy,W,D,a,f,l),xyz(s,cx,cy,W,D,b,f,l),xyz(s,cx,cy,W,D,b,f,h),xyz(s,cx,cy,W,D,a,f,h),xyz(s,cx,cy,W,D,a,back,l),xyz(s,cx,cy,W,D,b,back,l),xyz(s,cx,cy,W,D,b,back,h),xyz(s,cx,cy,W,D,a,back,h)]
  add(n,v,[(0,1,2,3),(0,3,7,4),(1,5,6,2)],m);return
 box(n,xyz(s,cx,cy,W,D,u,d,z),(L,dep,H) if s in 'FB' else (dep,L,H),m)
def extrude(n,s,cx,cy,W,D,points,d0,d1,m,back=True):
 N=len(points);v=[xyz(s,cx,cy,W,D,u,d,z) for d in (d0,d1) for u,z in points]
 faces=[tuple(range(N,2*N))]+([tuple(range(N-1,-1,-1))] if back else [])+[(j,(j+1)%N,(j+1)%N+N,j+N) for j in range(N)]
 add(n,v,faces,m)
def tube(n,p,q,r,m,N=7):
 p,q=Vector(p),Vector(q);d=q-p
 if d.length<1e-8:return
 d.normalize();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)]
 fs=[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
 if not LOD:fs.extend([tuple(range(N-1,-1,-1)),tuple(range(N,2*N))])
 add(n,v,fs,m)
def archpts(u,lo,top,L,r,N):
 # top semicircle with vertical reveals below. CCW exterior orientation.
 spring=top-r
 return [(u-L/2,lo),(u+L/2,lo)]+[(u+L/2*cos(pi*j/N),spring+r*sin(pi*j/N)) for j in range(N+1)]
def opening(w,s,cx,cy,W,D,u,span,z,H,door,bay,bal=False):
 m=walls[w];L=min(span-.38,1.33 if door else 1.27 if bal else 1.11)
 lo=z+(.12 if door else .19 if bal else .86);hi=z+H-.44
 radius=.31 if door else .23;spring=hi-radius;n=12
 a=u-L/2;b=u+L/2;outer=span
 # Separate solid side piers, base and upper region leave true aperture. No flat plane texture window.
 for x0,x1 in [(u-span/2,a),(b,u+span/2)]:F('Solid plaster masonry side jamb',s,cx,cy,W,D,(x0+x1)/2,-.06,(lo+spring)/2,x1-x0,.42,spring-lo,m)
 if lo>z+.025:F('Solid wall beneath inset opening',s,cx,cy,W,D,u,-.06,(z+.025+lo)/2,span,.42,lo-z-.025,stone if z<.5 and not door else m)
 F('Solid plaster upper lintel fascia',s,cx,cy,W,D,u,-.06,(hi+z+H-.02)/2,span,.42,z+H-.02-hi,m)
 # Segmented masonry quarter spandrels fill arc-to-rectangular band. Reveal depth visible as side strips.
 for j in range(n):
  aa=pi*j/n;bb=pi*(j+1)/n;x0=u+L/2*cos(aa);x1=u+L/2*cos(bb);y0=spring+radius*sin(aa);y1=spring+radius*sin(bb)
  extrude('Wall above curved window head',s,cx,cy,W,D,[(x1,y1),(x0,y0),(x0,hi),(x1,hi)],-.27,.15,m)
 for x0,x1 in [(u-span/2,a),(b,u+span/2)]:F('Masonry spring-line side fillers',s,cx,cy,W,D,(x0+x1)/2,-.06,(spring+hi)/2,x1-x0,.42,hi-spring,m)
 for j in range(n):
  aa=pi*j/n;bb=pi*(j+1)/n;Lx=L/2
  # Individually cut arch surrounds, no coincident stone lips.
  a0=aa+.008;b0=bb-.008;R=.12 if door else .08
  pts=[(u+Lx*cos(a0),spring+radius*sin(a0)),(u+(Lx+R)*cos(a0),spring+(radius+R)*sin(a0)),(u+(Lx+R)*cos(b0),spring+(radius+R)*sin(b0)),(u+Lx*cos(b0),spring+radius*sin(b0))]
  extrude('Individually cut arch voussoirs',s,cx,cy,W,D,pts,.154,.266,trim if (j+w)%4 else stone,not LOD)
 if door and w==1 and s=='F':
  F('Old slightly proud carved door keystone',s,cx,cy,W,D,u,.302,hi+.055,.19,.14,.23,trim)
 for q in [-1,1]:
  for j in range(5 if not LOD else 3):
   N=5 if not LOD else 3;h=(spring-lo)/N
   F('Deep cut stone reveal vertical jamb',s,cx,cy,W,D,u+q*(L/2+.035),.16,lo+(j+.5)*h,.13,.27,h-.014,trim)
  F('Deep shaded plaster return',s,cx,cy,W,D,u+q*(L/2-.032),-.24,(lo+spring)/2,.055,.42,spring-lo,shadow,True)
 # Real recessed arch backing with bottom portion appropriate to exterior glazing or paired door leaf.
 leaf=L-.18;low=lo+.055;cap=spring-.025
 extrude('Recessed curved upper fanlight',s,cx,cy,W,D,archpts(u,cap,hi-.045,L-.16,radius-.04,n),-.58,-.53,warm[(w+bay)%3] if door or (bay+w)%2 else glass[(w+bay)%3],False)
 if door:
  for q in [-1,1]:
   x=u+q*leaf/4
   F('Recessed separate old door leaf',s,cx,cy,W,D,x,-.495,(low+cap)/2,leaf/2-.021,.085,cap-low,wood)
   for zz in [low+.29,(low+cap)/2+.26]:
    F('Door inset panel shadow margin',s,cx,cy,W,D,x,-.447,zz,leaf/2-.12,.033,.44,shadow,True)
    F('Dark timber inset door panel',s,cx,cy,W,D,x,-.423,zz,leaf/2-.16,.026,.40,darkwood,True)
    for off in [-.165,.165]:F('Narrow timber carved panel rail',s,cx,cy,W,D,x,-.405,zz+off,leaf/2-.175,.020,.022,wood,True)
   F('Door opening outer leaf stile',s,cx,cy,W,D,u+q*(leaf/2+.026),-.43,(low+cap)/2,.075,.08,cap-low,iron,True)
  F('Door center dark stile',s,cx,cy,W,D,u,-.426,(low+cap)/2,.048,.075,cap-low,iron,True)
  F('Small brass grip plate',s,cx,cy,W,D,u+.097,-.388,low+1.06,.065,.028,.22,bronze)
  p=xyz(s,cx,cy,W,D,u+.097,-.34,low+1.02);q=xyz(s,cx,cy,W,D,u+.097,-.34,low+1.17);tube('Rounded brass door pull',p,q,.020,bronze,10 if not LOD else 6)
  F('Projecting stone threshold',s,cx,cy,W,D,u,.22,lo-.04,L+.31,.86,.13,stone)
 else:
  for j in range(2):
   x=u+(j-.5)*leaf/2
   gm=warm[(bay+j+w)%3] if (w+bay+j)%3==1 else glass[(w+j)%3]
   F('Individual recessed window pane',s,cx,cy,W,D,x,-.53,(low+cap)/2,leaf/2-.02,.046,cap-low,gm,True)
  for q in [-1,0,1]:F('Dark painted window sash',s,cx,cy,W,D,u+q*leaf/2,-.472,(low+cap)/2,.047,.071,cap-low,paint[w],True)
  F('Window transom across paired opening',s,cx,cy,W,D,u,-.454,(cap+low)/2,leaf+.045,.07,.051,paint[w],True)
  F('Real projecting weathered stone sill',s,cx,cy,W,D,u,.09,lo-.038,L+.20,.55,.105,trim)
  # Hinged-looking partly open decorative shutter leaves; fixed static art.
  if not bal and z>.5 and span>1.76:
   for q in [-1,1]:
    ww=min(.33,(span-L-.16)/2);uu=u+q*(L/2+ww/2+.10)
    F('Solid faded shutter backing',s,cx,cy,W,D,uu,.189,(low+cap)/2,ww,.078,cap-low,paint[w])
    Nsh=13
    for j in range(Nsh):
     zz=low+(j+.5)*(cap-low)/Nsh
     F('Separate shadowed shutter louvres',s,cx,cy,W,D,uu,.24,zz,ww-.052,.055,.026,paint[w],True)
 for j in [-1,1]:F('Thin curved head fanlight side stile',s,cx,cy,W,D,u+j*leaf*.25,-.474,cap+radius*.39,.023,.05,radius*.63,iron,True)
 F('Curved inset upper horizontal bar',s,cx,cy,W,D,u,-.472,cap,L-.10,.075,.051,iron,True)
 if bal:
  width=L+.52;dep=.82;deckpts=[(-width/2,.03),(-width/2,dep*.58),(-width*.38,dep*.9),(-width*.18,dep),(width*.18,dep),(width*.38,dep*.9),(width/2,dep*.58),(width/2,.03)]
  # Vertically extruded curved stone balcony deck.
  nn=len(deckpts);vv=[xyz(s,cx,cy,W,D,u+x,d,zz) for zz in [z+.03,z+.15] for x,d in deckpts]
  add('Rounded stone balcony slab with visible side faces',vv,[tuple(range(nn-1,-1,-1)),tuple(range(nn,2*nn))]+[(k,(k+1)%nn,(k+1)%nn+nn,k+nn) for k in range(nn)],trim)
  # Ornamental iron rail follows curved front polygon, not a rectangular balcony.
  for j in range(1,nn-1):
   x0,d0=deckpts[j];x1,d1=deckpts[j+1]
   for zz in [z+.23,z+.98]:tube('Balcony dark handrail along curved stone lip',xyz(s,cx,cy,W,D,u+x0,d0-.025,zz),xyz(s,cx,cy,W,D,u+x1,d1-.025,zz),.031,iron,8 if not LOD else 5)
   N=max(2,round(math.hypot(x1-x0,d1-d0)/.16))
   for i in range(N):
    f=i/(N-1);uu=u+x0+(x1-x0)*f;dd=d0+(d1-d0)*f-.025
    tube('Discrete thin balcony iron picket',xyz(s,cx,cy,W,D,uu,dd,z+.23),xyz(s,cx,cy,W,D,uu,dd,z+.98),.015,iron,6 if not LOD else 4)
  for q in [-1,1]:
   xx=u+q*width*.31;yy=dep*.56
   F('Iron bracket under projecting stone balcony',s,cx,cy,W,D,xx,.32,z-.10,.10,.58,.26,iron)
   if not LOD:
    for k in range(10):
     aa=k*pi*2/10;bb=(k+1)*pi*2/10
     tube('Fine wrought scroll silhouette',xyz(s,cx,cy,W,D,xx+.10*cos(aa),yy,z+.56+.13*sin(aa)),xyz(s,cx,cy,W,D,xx+.10*cos(bb),yy,z+.56+.13*sin(bb)),.013,iron,5)
def house(w,cx,cy,W,D,H):
 # Decorative-only opaque volume inside the real visual aperture backing; no inside room plan.
 box('Opaque dark back of deep exterior shell',(cx,cy,H/2),(W-1.48,D-1.48,H),shadow)
 # Offset ground height and separated horizontal courses.
 split=H*.49
 for s in 'FBLR':
  L=W if s in 'FB' else D;rim=.15
  N=3 if s in 'FB' else 3
  for f,(z,h) in enumerate([(0,split),(split,H-split)]):
   for q in [-1,1]:F('Thin solid corner return pier',s,cx,cy,W,D,q*(L/2-rim/2),-.06,z+h/2,rim,.42,h,walls[w])
   span=(L-2*rim)/N
   for k in range(N):
    u=-L/2+rim+(k+.5)*span;door=(f==0 and s in 'FB' and k==(w%3));bal=(f==1 and s=='F' and ((w==0 and k==1) or (w==1 and k in [0,2]) or (w==2 and k==1)))
    opening(w,s,cx,cy,W,D,u,span,z,h,door,k,bal)
  # Split seam not overlapping actual windows.
  F('Continuous projecting limestone stringcourse',s,cx,cy,W,D,0,.19,split-.025,L-.05,.20,.13,trim)
  F('Eave horizontal moulding',s,cx,cy,W,D,0,.20,H-.04,L-.05,.24,.14,trim)
 # Very distinct rainwater downpipes on separate visual outer seam, nonfunctional static.
 for q in [-1,1]:
  X=cx+q*(W/2-.22);Y=cy-D/2-.27
  tube('Weathered metal downpipe exterior only',(X,Y,.26),(X,Y,H+.03),.039,iron,9 if not LOD else 6)
  for z in [.65,split+.30,H-.15]:
   tube('Small metal pipe keeper',(X,Y,z-.06),(X,Y,z+.06),.056,bronze,8 if not LOD else 5)
 # Two exposed chimney stacks and roof surfaces; roof visible pitched left/central, terrace right.
 if w==2:
  box('Low flat terrace w raised lip',(cx,cy,H+.07),(W+.15,D+.15,.21),stone)
  for q in [-1,1]:
   box('Solid terrace parapet',(cx+q*(W/2-.08),cy,H+.49),(.27,D,.72),walls[w])
   box('Parapet separate stone cap',(cx+q*(W/2-.08),cy,H+.88),(.31,D+.10,.12),trim)
  for q in [-1,1]:
   box('Solid terrace parapet',(cx,cy+q*(D/2-.12),H+.49),(W-.43,.28,.72),walls[w])
   box('Parapet separate stone cap',(cx,cy+q*(D/2-.12),H+.88),(W-.47,.31,.12),trim)
  # Stepped tiny penthouse sculptural roof volume with tiled lip, not an interior.
  box('Set-back rooftop annex silhouette',(cx-.69,cy+.99,H+1.05),(2.73,2.92,1.96),walls[w])
  box('Annex moulded terracotta cap',(cx-.69,cy+.99,H+2.07),(2.91,3.13,.23),clay)
  box('Annex dark high recess',(cx-.69,cy-.48,H+1.22),(1.11,.07,.79),shadow)
  for x in [cx-1.12,cx-.71,cx-.29]:box('Annex narrow timber glass frames',(x,cy-.533,H+1.22),(.052,.073,.82),wood)
  for i in range(5):
   x=cx-1.88+i*.91
   box('Terrace shallow flower trough',(x,cy-D/2+.65,H+.31),(.58,.36,.29),clay)
   box('Terrace small leaves recessed in trough',(x,cy-D/2+.65,H+.50),(.52,.30,.14),greens[i%3])
 else:
  e=.26;rise=1.36 if w==0 else 1.05;zf=H+.13;ridge=zf+rise
  # Proper gable infill at pitch ends.
  for q in [-1,1]:
   x0=cx+q*(W/2-.095);x1=cx+q*(W/2+.02)
   v=[(xx,y,z) for xx in [x0,x1] for y,z in [(cy-D/2,zf),(cy+D/2,zf),(cy,ridge)]]
   add('Solid triangular roof gable',v,[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],walls[w])
  for q in [-1,1]:
   a=cy+q*(D/2+e);X0=cx-W/2-.02;X1=cx+W/2+.02
   v=[(X0,cy,ridge),(X1,cy,ridge),(X1,a,zf),(X0,a,zf),(X0,cy,ridge-.12),(X1,cy,ridge-.12),(X1,a,zf-.12),(X0,a,zf-.12)]
   add('Continuous roof backing beneath terracotta courses',v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],darkclay)
   # Continuous curves form individual tile rows with overlap in projection, geometric ridge visible from normal view.
   Nx=math.ceil((W+.04)/.31);Nr=math.ceil((D/2+e)/.47);dx=(W+.04)/Nx;dy=(D/2+e)/Nr;NT=9 if not LOD else 5
   for ix in range(Nx):
    xx=X0+dx*(ix+.5)
    for j in range(Nr):
     t0=j*dy;t1=(j+1)*dy+.024 if j<Nr-1 else (j+1)*dy
     vs=[(xx+dx*.47*cos(k*pi/(NT-1)),cy+q*t,ridge-rise*t/(D/2+e)+.038+.065*sin(k*pi/(NT-1))) for t in [t0,t1] for k in range(NT)]
     fs=[(k,k+1,k+1+NT,k+NT) if q==-1 else (k+NT,k+1+NT,k+1,k) for k in range(NT-1)]
     if not LOD:fs.append(tuple(range(NT,2*NT)) if q==1 else tuple(range(2*NT-1,NT-1,-1)))
     add('Articulated aged curved clay roof tiles',vs,fs,clay)
  for j in range(12):
   x0=cx-W/2+j*W/12;x1=cx-W/2+(j+1)*W/12
   tube('Overlapping ridge ceramic cap',(x0,cy,ridge+.07),(x1,cy,ridge+.07),.11,clay,12 if not LOD else 8)
  # Chimney decorative raised mineral caps; not functional building/duct plan.
  for j in range(1 if w==1 else 2):
   xx=cx-1.48+j*2.7;yy=cy+.35
   box('Weathered brick chimney volume',(xx,yy,ridge+.32),(.43,.47,1.13),stone)
   box('Stone chimney cap top lip',(xx,yy,ridge+.94),(.57,.61,.17),trim)
   box('Dark chimney cap inset slot',(xx,yy,ridge+1.038),(.31,.35,.04),shadow)
# Exterior lamps and sign details, decorative only.
def lamp(p):
 x,y,z=p
 tube('Wall-mounted short iron bracket',(x,y+.12,z+.05),(x,y-.15,z+.05),.029,iron,8)
 box('Small lamp dark cap',(x,y-.14,z+.04),(.16,.14,.064),iron)
 box('Small milk-glass exterior lamp',(x,y-.14,z-.07),(.13,.12,.19),opal)
 box('Lamp bottom tiny metal cap',(x,y-.14,z-.185),(.16,.14,.048),iron)
def prop(col):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/vaso_planta.glb'));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH']
 pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices];lo=Vector([min(v[i] for v in pts) for i in range(3)]);hi=Vector([max(v[i] for v in pts) for i in range(3)]);a=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=.47/max(hi.x-lo.x,hi.y-lo.y)
 parts=[(o.data,o.matrix_world.copy()) for o in ms]
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 for pos in [(-7.55,-4.07,.016),(-2.95,-4.47,.016),(5.07,-4.06,.016)]:
  T=Matrix.Translation(Vector(pos))@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-a)
  for me,mw in parts:
   o=bpy.data.objects.new('CC0 upstream decorative planter',me);col.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
def build(l):
 global G,LOD;LOD=l;G={};co=bpy.data.collections.new('LOD'+str(l)+' / Marigold Close');sc.collection.children.link(co)
 # 3 distinct exterior masses separated by narrow dark visual seam. Entire constructed set is a single candidate.
 box('Single compact slate display plinth',(0,-.42,-.13),(18.29,10.10,.26),pave)
 for x in range(-8,9):
  for j in range(3):
   X=x+(.5 if j%2 else 0)
   if X<-8.5 or X>8.5:continue
   yy=-4.71+j*.42
   box('Individual narrow paving tile',(X,yy,.010),(.972,.395,.021),stone)
 for i,(cx,cy,W,D,H) in enumerate([(-5.77,.00,5.65,6.85,6.86),(0,.38,5.72,7.38,7.32),(5.80,.05,5.68,6.72,6.58)]):
  house(i,cx,cy,W,D,H)
  lamp((cx+.63 if i==1 else cx-1.35,cy-D/2-.22,2.45))
 for (n,mn),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new('L'+str(l)+' / '+n,me);co.objects.link(ob);m=bpy.data.materials[mn];me.materials.append(m)
  if m in walls+[stone,wood,darkwood,clay]:
   UV=me.uv_layers.new(name='Triplanar exterior visual scale')
   for p in me.polygons:
    ax=max(range(3),key=lambda k:abs(p.normal[k]));S=2.45 if m in walls else 1.85 if m==stone else 1.8
    for li in p.loop_indices:
     v=me.vertices[me.loops[li].vertex_index].co;UV.data[li].uv=((v.y if ax==0 else v.x)/S,(v.y if ax==2 else v.z)/S)
 prop(co)
 return co
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in c.objects:ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('MarigoldClose-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Warm courtyard daylight');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.72,.76,.79,1);bg.inputs[1].default_value=.49
sun=light('Sunlight','SUN',(-14,-26,20),(0,0,5),(1,.85,.69),3.2,.07);fill=light('Soft daylight','AREA',(11,-17,11),(0,-2,3),(.70,.81,.96),690,13)
bpy.ops.mesh.primitive_plane_add(size=150,location=(0,0,-.261));p=bpy.context.object;p.name='Studio backdrop only';p.data.materials.append(mat('Neutral studio floor',(.21,.236,.24),.84))
cam=bpy.data.cameras.new('Fixed camera');ob=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='ORTHO';cam.ortho_scale=24.1;ob.location=(20,-37,14);aim(ob,(0,0,4.4))
sc.render.engine='CYCLES';sc.cycles.samples=22;sc.cycles.use_denoising=False;sc.cycles.seed=970;sc.render.resolution_x=1320;sc.render.resolution_y=850;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c): 
 for q in [c0,c1]:q.hide_render=q!=c;q.hide_viewport=q!=c
def lighting(night):
 sun.data.energy=.32 if night else 3.2;sun.data.color=(1,.65,.43) if night else (1,.85,.69);fill.data.energy=75 if night else 690;bg.inputs[0].default_value=(.15,.22,.38,1) if night else (.72,.76,.79,1);bg.inputs[1].default_value=.30 if night else .49
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(1.9 if m in warm else 2.3) if night else .055
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'MarigoldClose.blend'),compress=True)
for c,night,n in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=44;ob.location=(4.8,-13.0,3.65);aim(ob,(.3,-3.1,3.1));sc.render.resolution_x=1170;sc.render.resolution_y=850;sc.cycles.samples=28;sc.render.filepath=str(P/'06-Entry-detail.jpg');bpy.ops.render.render(write_still=True)
