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
ash=M('Honey limestone ashlar',(.59,.47,.33),.79,tex='honey-ashlar.jpg',normal='ashlar-normal.png');stone=M('Carved pale limestone',(.68,.57,.42),.72,tex='carved-stone.jpg');brown=M('Warm darker stone trim',(.47,.36,.23),.74);granite=M('Dark speckled plinth',(.26,.25,.23),.87);slate=M('Blue-grey mineral slate',(.15,.19,.22),.78,tex='blue-slate.jpg');copper=M('Verdigris bronze roof ridge',(.21,.31,.27),.47,.65)
ink=M('Dark recessed opening',(.053,.053,.043),.79);frame=M('Mahogany stained window frames',(.135,.085,.043),.44,.18);rail=M('Wrought iron small railwork',(.065,.075,.073),.39,.55);brass=M('Polished bronze fittings',(.55,.36,.113),.34,.70);shade=M('Muted crimson fabric',(.29,.041,.045),.76);opal=M('Milk glass wall lantern',(.98,.61,.26),.28,0,.065)
g=[M('Guest sash glass / '+str(i),c,.25,.25) for i,c in enumerate([(.095,.157,.18),(.20,.268,.267),(.16,.235,.24),(.285,.32,.29),(.105,.19,.20)])]
warm=[M('Guest curtains / '+str(i),c,.34,.06,.055) for i,c in enumerate([(.73,.45,.15),(.81,.64,.31),(.56,.32,.13)])]
pave=M('Quiet forecourt limestone',(.38,.36,.32),.83);soil=M('Planter earth',(.13,.095,.06),.91);green=[M('Leaf '+str(i),(.11+i*.024,.225+i*.02,.105+i*.014),.84) for i in range(3)]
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
def fbox(n,s,cx,cy,W,D,u,d,z,len_,depth,H,m):
 if LOD==1 and (n in {'Rect inset glazing','Window thin vertical sash','Window thin transom','Fanlight visible segment','Juliet small bars'} and depth<.11 or n in {'Window stone side jamb','Exterior stone wall strips','Upper masonry lintel','Lower masonry band','Stone pilaster shaft'}):
  a=u-len_/2;b=u+len_/2;l=z-H/2;h=z+H/2;f=d+depth/2;back=d-depth/2
  v=[xyz(s,cx,cy,W,D,a,f,l),xyz(s,cx,cy,W,D,b,f,l),xyz(s,cx,cy,W,D,b,f,h),xyz(s,cx,cy,W,D,a,f,h)]
  faces=[(0,1,2,3) if s in 'FR' else (3,2,1,0)]
  if n in {'Window stone side jamb','Exterior stone wall strips','Upper masonry lintel','Lower masonry band','Stone pilaster shaft'}:
   v.extend([xyz(s,cx,cy,W,D,a,back,l),xyz(s,cx,cy,W,D,b,back,l),xyz(s,cx,cy,W,D,b,back,h),xyz(s,cx,cy,W,D,a,back,h)])
   faces.extend([(0,3,7,4),(1,5,6,2)] if s in 'FR' else [(4,7,3,0),(2,6,5,1)])
  add(n,v,faces,m);return
 p=xyz(s,cx,cy,W,D,u,d,z);di=(len_,depth,H) if s in 'FB' else (depth,len_,H);box(n,p,di,m)
def prism(n,s,cx,cy,W,D,points,d0,d1,m,flat=False):
 v=[xyz(s,cx,cy,W,D,u,d0,z) for u,z in points];J=len(v)
 if flat:add(n,v,[tuple(range(J)) if s in 'FR' else tuple(range(J-1,-1,-1))],m);return
 v+=[xyz(s,cx,cy,W,D,u,d1,z) for u,z in points];faces=[tuple(range(J)),tuple(range(2*J-1,J-1,-1))]+[(j,(j+1)%J,(j+1)%J+J,j+J) for j in range(J)];add(n,v,faces,m)
def tube(n,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)];add(n,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],m)
def sign(text,loc,size,c,m=brass):
 cu=bpy.data.curves.new('Entry inscription','FONT');cu.body=text;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.006;cu.resolution_u=3;o=bpy.data.objects.new('Hotel engraved title',cu);c.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
def winmat(wing,f,k,s,p=0):
 r=random.Random(120750+wing*1511+f*229+k*29+ord(s)*5+p)
 return r.choice(warm) if r.random()<.34 else r.choice(g)
def arch_ring(group,s,cx,cy,W,D,u,sz,rh,rv,band,front,back,near,top=None,wallmat=ash):
 N=16 if near else 10
 for j in range(N):
  a=pi*j/N;b=pi*(j+1)/N
  inner1=(u+rh*cos(a),sz+rv*sin(a));inner2=(u+rh*cos(b),sz+rv*sin(b));outer2=(u+(rh+band)*cos(b),sz+(rv+band)*sin(b));outer1=(u+(rh+band)*cos(a),sz+(rv+band)*sin(a))
  prism(group,s,cx,cy,W,D,[inner1,inner2,outer2,outer1],front,back,stone)
  if top:
   # Spandrel genuinely follows each stone arch without crossing across the opening.
   prism('Stone masonry shaped above arch',s,cx,cy,W,D,[outer1,outer2,(outer2[0],top),(outer1[0],top)],front-.055,back,wallmat)
 # Slight projecting carved keystone at arch crown.
 fbox('Stone arch key blocks',s,cx,cy,W,D,u,front+.035,sz+rv+band-.025,.21,.17,band+.12,brown)
def shallow_arch_window(wing,f,k,s,cx,cy,W,D,u,step,z,H,near):
 w=step*.62;rh=w/2;lo=z+.42;sz=z+1.94;rv=.64;band=.13;top=z+H-.22
 mat=winmat(wing,f,k,s)
 # Rear glass physically set back from outer stone frame.
 fbox('Rect inset glazing',s,cx,cy,W,D,u,-.17,(lo+sz)/2,w-.07,.035,sz-lo,mat)
 for j in [-1,0,1]:fbox('Window thin vertical sash',s,cx,cy,W,D,u+j*(w/2),-.125,(lo+sz)/2,.057,.065,sz-lo,frame)
 fbox('Window thin transom',s,cx,cy,W,D,u,-.12,sz-.035,w,.065,.055,frame)
 pts=[(u-rh,sz),(u+rh,sz)]+[(u+rh*cos(i*pi/12),sz+rv*sin(i*pi/12)) for i in range(1,12)]
 prism('Arch fanlight glazing',s,cx,cy,W,D,pts,-.163,-.18,winmat(wing,f,k,s,1),flat=not near)
 if near:
  for a in [pi/4,pi/2,pi*3/4]:
   tube('Fanlight bronze thin radial bar',xyz(s,cx,cy,W,D,u,-.113,sz),xyz(s,cx,cy,W,D,u+rh*cos(a),-.113,sz+rv*sin(a)),.019,frame,6)
 arch_ring('Carved window voussoirs',s,cx,cy,W,D,u,sz,rh,rv,band,.19,-.075,near,top)
 # Stone jambs beside the real opening; separate left/right flanks built by caller.
 for a in [-1,1]:fbox('Window stone side jamb',s,cx,cy,W,D,u+a*(rh+.055),.095,(lo+sz)/2,.12,.31,sz-lo,stone)
 fbox('Deep carved window sill',s,cx,cy,W,D,u,.16,lo-.055,w+.34,.46,.15,stone)
def rectwin(wing,f,k,s,cx,cy,W,D,u,step,z,H,near):
 w=step*(.62 if k%2==0 else .60);lo=z+.43;hi=z+H-.43;mat=winmat(wing,f,k,s)
 fbox('Recess shadow rectangle',s,cx,cy,W,D,u,-.23,(lo+hi)/2,w+.14,.04,hi-lo+.09,ink)
 for j in range(2):
  a=u+(j-.5)*w/2;fbox('Rect inset glazing',s,cx,cy,W,D,a,-.17,(lo+hi)/2,w/2-.065,.035,hi-lo-.07,mat if j==0 else winmat(wing,f,k,s,1))
 for j in [-1,0,1]:fbox('Window thin vertical sash',s,cx,cy,W,D,u+j*w/2,-.125,(lo+hi)/2,.057,.065,hi-lo,frame)
 fbox('Window thin transom',s,cx,cy,W,D,u,-.122,lo+(hi-lo)*(.57 if f%2 else .47),w,.065,.057,frame)
 for a in [-1,1]:fbox('Window stone side jamb',s,cx,cy,W,D,u+a*(w/2+.07),.073,(lo+hi)/2,.16,.31,hi-lo+.13,stone)
 fbox('Carved stone deep sill',s,cx,cy,W,D,u,.16,lo-.05,w+.37,.43,.14,stone)
 fbox('Carved stone lintel',s,cx,cy,W,D,u,.12,hi+.045,w+.37,.36,.155,stone)
 if (f in [2,6,9] and s=='F') or ((f+k)%8==0 and s=='R'):
  # Restrained curved lintel ornament above individual opening, not strip windows.
  pts=[(u-w/2-.16,hi+.19),(u+w/2+.16,hi+.19),(u+w/2+.07,hi+.24),(u,hi+.34),(u-w/2-.07,hi+.24)]
  prism('Individual shallow lintel pediment',s,cx,cy,W,D,pts,.22,.03,stone)
 if near and (f+k)%3==0:
  fbox('Sash handles',s,cx,cy,W,D,u+.11,-.085,lo+.82,.037,.052,.17,brass)
def juliet(s,cx,cy,W,D,u,step,z,near):
 w=step*.71;d=.38
 fbox('Small Juliet stone apron',s,cx,cy,W,D,u,d/2,z+.36,w+.14,d+.26,.13,stone)
 N=7 if near else 4
 for j in range(N):fbox('Juliet small bars',s,cx,cy,W,D,u-w/2+j*w/(N-1),d,z+.76,.032,.065,.72,rail)
 fbox('Juliet iron top rail',s,cx,cy,W,D,u,d,z+1.14,w+.06,.09,.05,rail)
def hotelwing(wing,cx,cy,W,D,F,z0,H,near):
 T=z0+F*H;front=cy-D/2
 # Recessed solid internal shadow — outer visible geometry forms the actual individual openings.
 box('Recessed hotel volume',(cx,cy,(z0+T)/2),(W-.59,D-.59,T-z0),ink)
 sides='FBLR'
 for s in sides:
  # Adjoining interior flanks are concealed by the central mass; only outer visible side/rear/front walls need detailed openings.
  if (wing==-1 and s=='R') or (wing==1 and s=='L') or (wing==0 and s in 'LR'):
   fbox('Concealed joining masonry',s,cx,cy,W,D,0,0,(z0+T)/2,D,.24,T-z0,ash);continue
  length=W if s in 'FB' else D;N=3 if s in 'FB' else 5
  step=(length-.95)/N;u0=-N*step/2
  for f in range(F):
   z=z0+f*H;hiBand=z+H-.41;loBand=z+.35
   fbox('Lower masonry band',s,cx,cy,W,D,0,0,z+.17,length,.22,.34,ash)
   fbox('Upper masonry lintel',s,cx,cy,W,D,0,0,z+H-.205,length,.22,.41,ash)
   for a in [-1,1]:
    fbox('Stone pilaster shaft',s,cx,cy,W,D,a*(length/2-.23),.06,z+H/2,.47,.34,H,stone)
    if near and (f%3==0):
     for k in range(3):fbox('Corner masonry quoin',s,cx,cy,W,D,a*(length/2-.23),.22,z+.63+k*.83,.61 if k%2==0 else .80,.10,.16,brown)
   for k in range(N):
    u=u0+(k+.5)*step;w=step*.62
    for a in [-1,1]:
     fbox('Exterior stone wall strips',s,cx,cy,W,D,u+a*(step+w)/4,0,z+H/2,(step-w)/2,.20,H-.46,ash)
    # Certain upper prestige floors use arched sash. More plain guest rooms punctuate every façade.
    arched=(s=='F' and f in ([0,4,8,9] if wing==0 else [0,5,9])) or (s in 'LR' and f in [0,9])
    if arched:shallow_arch_window(wing,f,k,s,cx,cy,W,D,u,step,z,H,near)
    else:rectwin(wing,f,k,s,cx,cy,W,D,u,step,z,H,near)
    if ((wing==0 and f in [1,5,8] and s=='F') or (wing!=0 and s=='F' and f==5 and k==1)):
     juliet(s,cx,cy,W,D,u,step,z,near)
    if k<N-1 and (wing==0 or f<3 or s in 'FB'):
     # Real vertical classical pilaster, crossing floor breaks via separate stones and headers.
     x=u+step/2;fbox('Stone pilaster shaft',s,cx,cy,W,D,x,.066,z+H/2,.21,.29,H-.06,stone)
     if f in [0,4,8]:fbox('Pilaster carved capital',s,cx,cy,W,D,x,.15,z+H-.28,.37,.39,.23,brown)
   if f in [0,3,7,9]:
    for offset,hgt,ext,mm in [(.04,.12,.22,brown),(.12,.105,.40,stone),(.225,.08,.49,stone)]:
     fbox('Distinct multi-storey stone cornice',s,cx,cy,W,D,0,ext/2,z+H+offset,length+.18,ext,hgt,mm)
 # Ground levels have individual tall openings and physical rusticated wall, not arcade spans.
 for s in sides:
  if (wing==-1 and s=='R') or (wing==1 and s=='L') or (wing==0 and s in 'LR'):continue
  length=W if s in 'FB' else D;N=3 if s in 'FB' else 5;step=(length-.95)/N;u0=-N*step/2
  fbox('Ground deep stone plinth',s,cx,cy,W,D,0,.08,.49,length,.35,.66,brown)
  fbox('Ground cornice fascia',s,cx,cy,W,D,0,.095,4.46,length+.08,.36,.46,stone)
  fbox('Continuous guest-floor transition course',s,cx,cy,W,D,0,.09,4.735,length+.08,.34,.22,stone)
  for k in range(N):
   u=u0+(k+.5)*step
   if wing==0 and s=='F' and k==1:continue
   rh=step*.32;rv=.58;sz=3.38;lo=.80
   fbox('Ground opening dark backing',s,cx,cy,W,D,u,-.29,2.35,2*rh+.15,.08,3.08,ink)
   for a in [-1,1]:
    fbox('Ground masonry thick sides',s,cx,cy,W,D,u+a*(step+2*rh)/4,.045,2.24,(step-2*rh)/2,.28,3.94,ash)
    fbox('Ground opening stone jamb',s,cx,cy,W,D,u+a*(rh+.065),.16,(lo+sz)/2,.20,.42,sz-lo,stone)
    if near:
     for j in range(4):fbox('Rustication stone joint bands',s,cx,cy,W,D,u+a*(step+2*rh)/4,.20,.98+j*.70,(step-2*rh)/2-.04,.085,.055,brown)
   fbox('Ground recessed lounge panes',s,cx,cy,W,D,u,-.25,(lo+sz)/2,2*rh-.06,.039,sz-lo,warm[(k+wing)%3] if k%2 else g[(k+3)%5])
   for j in [-1,0,1]:fbox('Ground dark window sash',s,cx,cy,W,D,u+j*rh,-.19,(lo+sz)/2,.066,.085,sz-lo,frame)
   fbox('Ground window tall transom',s,cx,cy,W,D,u,-.185,sz-.04,2*rh,.08,.063,frame)
   points=[(u-rh,sz),(u+rh,sz)]+[(u+rh*cos(j*pi/12),sz+rv*sin(j*pi/12)) for j in range(1,12)]
   prism('Ground arch fanlight',s,cx,cy,W,D,points,-.23,-.27,g[k%5],flat=not near)
   arch_ring('Ground carved arch surround',s,cx,cy,W,D,u,sz,rh,rv,.17,.29,-.02,near,4.30,ash)
   fbox('Ground window projecting ledge',s,cx,cy,W,D,u,.16,.73,2*rh+.43,.46,.16,stone)
  for a in [-1,1]:fbox('Ground corner ending pier',s,cx,cy,W,D,a*(length/2-.24),.08,2.28,.49,.38,4.06,stone)
 # Roof base: actual four-sided mansard with changing slope and prominent cornice offsets.
 roofH=4.65 if wing==0 else 4.02
 rings=[]
 for z,ws,ds in [(T+.28,1.035,1.03),(T+2.63,.80,.77),(T+roofH-.13,.45,.39),(T+roofH,.45,.39)]:
  rings.append([(cx+W*ws*a/2,cy+D*ds*b/2,z) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]])
 for i in range(len(rings)-1):
  V=rings[i]+rings[i+1];add('Mansard slate double slopes',V,[(j,(j+1)%4,4+(j+1)%4,4+j) for j in range(4)],slate)
 add('Upper roof slate closure',rings[-1],[(0,1,2,3)],slate)
 box('Deep stone roof cornice',(cx,cy,T+.20),(W*1.075,D*1.06,.28),stone)
 for s in sides:
  if (wing==-1 and s=='R') or (wing==1 and s=='L') or (wing==0 and s in 'LR'):continue
  length=W if s in 'FB' else D;N=3 if s in 'FB' else 4
  step=(length-1.45)/N
  for k in range(N):
   u=(k-(N-1)/2)*step;rw=1.31 if wing==0 else 1.19;lo=T+.66;hi=T+2.24
   # Actual deep dormer geometry projects from the lower steep slate roof.
   fbox('Mansard dormer stone body',s,cx,cy,W,D,u,-.36,(lo+hi)/2,rw+.25,1.08,hi-lo+.31,stone)
   fbox('Dormer recessed dark surround',s,cx,cy,W,D,u,.22,(lo+hi)/2,rw,.10,hi-lo,frame)
   fbox('Dormer individual glass',s,cx,cy,W,D,u,.275,(lo+hi)/2,rw-.16,.039,hi-lo-.15,winmat(wing,F,k,s))
   fbox('Dormer center sash',s,cx,cy,W,D,u,.309,(lo+hi)/2,.075,.056,hi-lo-.12,frame)
   fbox('Dormer individual sill',s,cx,cy,W,D,u,.27,lo-.09,rw+.22,.35,.13,stone)
   v=[(u-rw*.61,hi+.02),(u+rw*.61,hi+.02),(u,hi+.55)]
   prism('Dormer stone miniature pediments',s,cx,cy,W,D,v,.34,-.69,stone)
   # Slate miniature gabled canopy, with actual roof surfaces.
   A=xyz(s,cx,cy,W,D,u-rw*.64,.39,hi+.055);B=xyz(s,cx,cy,W,D,u+rw*.64,.39,hi+.055);C=xyz(s,cx,cy,W,D,u,.39,hi+.64);D0=xyz(s,cx,cy,W,D,u-rw*.64,-.78,hi+.055);E=xyz(s,cx,cy,W,D,u+rw*.64,-.78,hi+.055);F0=xyz(s,cx,cy,W,D,u,-.78,hi+.64)
   add('Dormer mini slate gable roofs',[A,C,F0,D0,B,E],[(0,1,2,3),(1,4,5,2)],slate)
 # Ornament above slate only, not functional roof infrastructure.
 box('Mansard upper bronze ridge',(cx,cy,T+roofH+.06),(W*.46,.125,.18),copper)
 for x in [cx-W*.25,cx+W*.25]:
  box('Roof decorative capped masonry stacks',(x,cy+D*.11,T+roofH-.48),(.66,.70,1.11),ash);box('Roof stack carved ornamental cap',(x,cy+D*.11,T+roofH+.12),(.83,.85,.16),stone)
 if wing==0:
  # Higher center crown, low sculpted stone urns and architectural decorative screen.
  box('Raised central carved roof ridge cap',(cx,cy,T+roofH+.19),(W*.50,.24,.25),stone)
  for x in [cx-W*.20,cx+W*.20]:
   tube('Stone finial pedestal',(x,cy,T+roofH+.28),(x,cy,T+roofH+.56),.135,stone,12 if near else 8)
   tube('Stone finial top',(x,cy,T+roofH+.56),(x,cy,T+roofH+.72),.08,stone,10 if near else 8)
def build(lod):
 global G,LOD
 G={};LOD=lod;near=lod==0;c=bpy.data.collections.new('LOD'+str(lod)+' / Auburn House');sc.collection.children.link(c)
 box('Stone presentation courtyard',(0,-.70,-.13),(34.2,22.6,.26),pave)
 box('Long foundation stone base',(0,0,.23),(31.2,17.2,.42),granite)
 z0=4.78;H=3.15;F=10
 for wing,cx,cy,W,D in [(-1,-10.18,.40,10.5,15.4),(0,0,-.37,10.1,16.86),(1,10.18,.40,10.5,15.4)]:hotelwing(wing,cx,cy,W,D,F,z0,H,near)
 # Join original offset facade volumes at ground with actual carved return walls; align lower cornice and plinth.
 for a in [-1,1]:
  x=a*5.105
  box('Ground carved connecting return',(x,-8.01,2.325),(.30,1.79,4.24),ash)
  box('Return base carved plinth',(x,-8.01,.42),(.41,1.85,.48),stone)
  box('Return upper limestone lintel',(x,-8.01,4.42),(.46,1.84,.37),stone)
  box('Return intermediate guest-floor course',(x,-8.01,4.73),(.46,1.84,.23),stone)
  if near:
   for j in range(3):box('Return subtle stone course',(x,-8.01,1.1+j*.90),(.32,1.79,.045),brown)
 # Physically recessed central entry, not repetitive arcade.
 cx=0;cy=-.37;W=10.1;D=16.86;front=cy-D/2;sz=2.91;rh=1.42;rv=1.02
 box('Deep entrance interior shadow',(0,front+.64,2.03),(3.28,.065,3.76),ink)
 for a in [-1,1]:
  x=a*.72;box('Entrance real door frame',(x,front+.53,1.72),(1.36,.104,2.80),frame);box('Entry inset glass sash',(x,front+.461,1.86),(1.19,.033,2.25),warm[1]);box('Entry lower carved panel',(x,front+.432,.44),(1.15,.037,.37),brown);box('Bronze door handles',(x-a*.45,front+.37,1.42),(.058,.088,.36),brass)
  box('Massive stone entrance pier',(a*1.59,front-.035,1.73),(.35,.65,2.75),stone)
  box('Entrance pier carved stone plinth',(a*1.59,front-.04,.47),(.60,.85,.34),brown)
  box('Carved stone entrance capital',(a*1.59,front-.02,2.94),(.60,.80,.18),stone)
  box('Lobby wall lantern bronze back',(a*1.96,front-.42,2.38),(.18,.11,.42),rail);box('Lobby milk glass wall lantern',(a*1.96,front-.53,2.40),(.13,.14,.30),opal)
 pts=[(-rh,sz),(rh,sz)]+[(rh*cos(i*pi/16),sz+rv*sin(i*pi/16)) for i in range(1,16)]
 prism('Lobby upper shaped window','F',cx,cy,W,D,pts,-.39,-.45,g[1],flat=not near)
 arch_ring('Grand entrance real stone arch','F',cx,cy,W,D,0,sz,rh,rv,.23,.42,-.10,near,4.35,ash)
 box('Entrance upper stone header',(0,front-.22,4.35),(3.85,.55,.38),stone)
 # Solid projected bronze marquee with signage, small fabric detail.
 box('Hotel bronze canopy',(0,front-1.02,3.50),(4.22,1.45,.15),rail)
 box('Decorative canopy front fascia',(0,front-1.77,3.48),(4.25,.10,.33),frame)
 box('Gilt canopy top edge',(0,front-1.82,3.64),(4.27,.062,.055),brass)
 box('Crimson canopy inset panel',(0,front-1.827,3.48),(3.75,.027,.25),shade)
 if near:sign('AUBURN HOUSE',(0,front-1.848,3.48),.205,c)
 for x in [-1.91,1.91]:
  tube('Bronze canopy upright',(x,front-1.36,.27),(x,front-1.36,3.42),.054,rail,10 if near else 6)
  tube('Canopy visual diagonal bracket',(x,front-.36,3.15),(x,front-1.31,3.47),.035,brass,8 if near else 6)
 # Broad shallow steps and decorative ornamental stone planters.
 for j in range(3):
  box('Lobby cascading stone entry steps',(0,front-1.20-j*.15,.20+.055*(2-j)),(3.78,.70+j*.31,.12),stone)
 for x in [-2.85,2.85]:
  tube('Outside stone urn plinth',(x,front-.95,.14),(x,front-.95,.49),.28,stone,12 if near else 8)
  tube('Outside urn plant body',(x,front-.95,.49),(x,front-.95,.80),.38,brown,12 if near else 8)
  tube('Outside urn stone rim',(x,front-.95,.79),(x,front-.95,.86),.42,stone,12 if near else 8)
  for j in range(7 if near else 4):
   a=2*pi*j/(7 if near else 4);box('Urn ornamental leaves',(x+.22*cos(a),front-.95+.22*sin(a),.97+.04*cos(j)),(.23,.24,.31),green[j%3])
 for (n,mn),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('L'+str(lod)+' / '+n,me);c.objects.link(o);m=bpy.data.materials[mn];me.materials.append(m)
  if m in [ash,stone,slate]:
   uv=me.uv_layers.new(name='Tiled material')
   for poly in me.polygons:
    a=max(range(3),key=lambda k:abs(poly.normal[k]));S=3.2 if m==ash else (3.0 if m==stone else 2.5)
    for li in poly.loop_indices:
     q=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((q.y if a==0 else q.x)/S,(q.y if a==2 else q.z)/S)
 # Upstream permitted decorative promenade bench, source retained unmodified.
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/'banco_praca.glb'));obs=[o for o in sc.objects if o not in before];ms=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices];lo=Vector(min(v[k] for v in pts) for k in range(3));hi=Vector(max(v[k] for v in pts) for k in range(3));a=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=1.84/max(hi.x-lo.x,hi.y-lo.y);angle=0 if hi.x-lo.x>hi.y-lo.y else pi/2
 parts=[(o.data,o.matrix_world.copy()) for o in ms]
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 for x in [-10.2,10.2]:
  T=Matrix.Translation(Vector((x,-9.84,.02)))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-a)
  for me,mw in parts:
   o=bpy.data.objects.new('CC0 stone-court bench',me);c.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
 return c
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('AuburnHouse-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
w=bpy.data.worlds.new('Coastal limestone day studio');w.use_nodes=True;sc.world=w;bg=w.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.62,.71,.77,1);bg.inputs[1].default_value=.54
sun=light('Warm sunlight','SUN',(-32,-50,46),(0,0,20),(1,.83,.64),3.2,.085)
fill=light('Soft reflected daylight','AREA',(32,-38,28),(0,0,21),(.66,.79,.95),2600,30)
entry=light('Entrance warm glow','AREA',(0,-10.1,3.4),(0,-11,0),(1,.58,.29),11,4.4)
bpy.ops.mesh.primitive_plane_add(size=320,location=(0,0,-.27));p=bpy.context.object;p.name='Art studio backdrop only';p.data.materials.append(M('Neutral art studio plane',(.21,.225,.23),.86))
cam=bpy.data.cameras.new('Fixed camera');o=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='ORTHO';cam.ortho_scale=59.0;o.location=(57,-92,49);aim(o,(0,0,21.7))
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.cycles.seed=501;sc.render.resolution_x=1080;sc.render.resolution_y=1320;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for ob in [c0,c1]:ob.hide_render=ob!=c;ob.hide_viewport=ob!=c
def lightmode(night):
 sun.data.energy=.52 if night else 3.2;sun.data.color=(1,.58,.34) if night else (1,.83,.64);fill.data.energy=240 if night else 2600;bg.inputs[0].default_value=(.17,.27,.46,1) if night else (.62,.71,.77,1);bg.inputs[1].default_value=.32 if night else .54;entry.data.energy=390 if night else 11
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.1 if m in warm else 2.8) if night else .055
show(c0);lightmode(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'AuburnHouse.blend'),compress=True)
if '--entrance-only' not in sys.argv:
 for c,night,name in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
  show(c);lightmode(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
show(c0);lightmode(False);cam.type='PERSP';cam.lens=42;o.location=(7.0,-24,3.9);aim(o,(0,-8.5,3.3));sc.render.resolution_x=1280;sc.render.resolution_y=820;sc.cycles.samples=28;sc.render.filepath=str(P/'06-Entrance-detail.jpg');bpy.ops.render.render(write_still=True)
