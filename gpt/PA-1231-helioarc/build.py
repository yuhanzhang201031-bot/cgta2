import bpy,math,random,json
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def M(n,c,rough=.58,metal=0,em=0,tex=None):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if em:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
 if tex:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],p.inputs['Base Color'])
 return m
cer=M('Mist white ceramic',(.66,.69,.68),.61,.07,tex='porcelain.jpg')
stone=M('Fine limestone',(.55,.52,.44),.76,0,tex='lime-stone.jpg');bronze=M('Bronze anodized blades',(.27,.20,.13),.40,.67,tex='anodized-bronze.jpg')
steel=M('Brushed stainless mullions',(.31,.38,.39),.41,.72);ink=M('Dark graphite window reveals',(.034,.052,.059),.44,.38);shade=M('Neutral spandrel',(.12,.19,.21),.55,.22);pearl=M('Pearl glazed ceramic',(.68,.73,.71),.35,.17);roof=M('Roof gray pavers',(.29,.32,.32),.78);timber=M('Satin timber plaza',(.36,.25,.14),.70);soil=M('Garden soil',(.15,.12,.095),.85)
g=[M('Curtain pane / '+str(i),c,.205,.39) for i,c in enumerate([(.085,.19,.24),(.11,.25,.30),(.17,.31,.34),(.21,.30,.33),(.14,.23,.29),(.24,.38,.40)])]
warm=[M('Office interior shade / '+str(i),c,.29,.08,.06) for i,c in enumerate([(.66,.40,.17),(.81,.65,.39),(.73,.57,.26)])]
green=[M('Planter leaf '+str(i),(.12+i*.026,.23+i*.026,.11+i*.013),.86) for i in range(3)]
entry=M('Atrium blue-green glazing',(.135,.28,.29),.23,.36);opal=M('Entrance warm glass',(.92,.59,.23),.26,0,.08)
G={};LOD=0
def add(group,vs,faces,mat):
 V,F=G.setdefault((group,mat.name),([],[]));n=len(V);V.extend([tuple(v) for v in vs]);F.extend([tuple(n+i for i in f) for f in faces])
def box(g,xyz,s,m):
 x,y,z=xyz;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(g,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def cylinder(g,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a)
 v=[tuple(c+r*(cos(t*2*pi/N)*a+sin(t*2*pi/N)*b)) for c in (p,q) for t in range(N)];add(g,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(j,(j+1)%N,N+(j+1)%N,N+j) for j in range(N)],m)
def beam(n,p0,p1,width,depth,m):
 p=Vector(p0);q=Vector(p1);d=(q-p).normalized();u=d.cross(Vector((0,0,1)))
 if u.length<.001:u=d.cross(Vector((1,0,0)))
 u.normalize();v=d.cross(u).normalized()
 verts=[tuple(c+s*u*width/2+t*v*depth/2) for c in [p,q] for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 add(n,verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
def make_path(wing):
 C=[Vector(v) for v in ([(-26,7),(-28,-6),(-16,-11),(-3.8,-3)] if wing==0 else [(3.8,-3),(13,-11.5),(26,-6.5),(26,5.5)])]
 def calc(t):
  u=1-t;p=C[0]*u**3+3*C[1]*u*u*t+3*C[2]*u*t*t+C[3]*t**3;v=(3*u*u*(C[1]-C[0])+6*u*t*(C[2]-C[1])+3*t*t*(C[3]-C[2])).normalized();return p,v,Vector((v.y,-v.x))
 # Stations approximately equal in physical distance, but slight alternating panel widths enrich curtain wall rhythm.
 dense=[calc(i/720)[0] for i in range(721)];cum=[0]
 for a,b in zip(dense,dense[1:]):cum.append(cum[-1]+(b-a).length)
 r=random.Random(323+wing);weights=[r.uniform(.74,1.26) for j in range(25 if wing==0 else 23)];total=sum(weights);targets=[0]+[sum(weights[:i+1])/total*cum[-1] for i in range(len(weights))]
 import bisect
 ts=[]
 for x in targets:
  j=bisect.bisect_left(cum,x);ts.append(0 if j<1 else min(1,(j-1+(x-cum[j-1])/(cum[j]-cum[j-1]+1e-9))/720))
 out=[];W=4.7 if wing==0 else 4.35
 for t in ts:
  p,v,n=calc(t);out.append(p+n*W)
 pe,ve,ne=calc(1)
 # A semicircular outer tip; inner central connection has a flat end.
 if wing==1:
  for j in range(1,13):a=pi*j/13;out.append(pe+W*(ne*cos(a)+ve*sin(a)))
 for t in ts[::-1]:
  p,v,n=calc(t);out.append(p-n*W)
 ps,vs,ns=calc(0)
 if wing==0:
  for j in range(1,13):a=pi*j/13;out.append(ps+W*(-ns*cos(a)-vs*sin(a)))
 # Remove numerical duplicate vertices.
 contour=[]
 for v in out:
  if not contour or (v-contour[-1]).length>.0001:contour.append(v)
 return contour
def frames(contour):
 result=[]
 for i,p in enumerate(contour):
  q=contour[(i+1)%len(contour)];v=q-p;length=v.length;d=v.normalized();n=Vector((d.y,-d.x));result.append((p,d,n,length))
 return result
def xyz(s,u,d,z):
 p,v,n,L=s;q=p+v*u+n*d;return (q.x,q.y,z)
def rect(group,s,u0,u1,d,z0,z1,thick,m,flat=False,reveal=False):
 # About the curved edge segment : true volume unless deliberately simplified at far detail.
 front=d+thick/2;back=d-thick/2
 V=[xyz(s,u0,front,z0),xyz(s,u1,front,z0),xyz(s,u1,front,z1),xyz(s,u0,front,z1)]
 if flat:
  add(group,V,[(0,1,2,3)],m);return
 V += [xyz(s,u0,back,z0),xyz(s,u1,back,z0),xyz(s,u1,back,z1),xyz(s,u0,back,z1)]
 add(group,V,[(0,1,2,3),(1,5,6,2),(4,0,3,7)] if reveal else [(0,1,2,3),(4,7,6,5),(1,5,6,2),(4,0,3,7),(0,4,5,1),(3,2,6,7)],m)
def prismatic_ring(g,contour,z0,z1,mat,cap=True):
 n=len(contour);v=[(p.x,p.y,z) for z in (z0,z1) for p in contour]
 f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 if cap:f.extend([tuple(range(n-1,-1,-1)),tuple(range(n,2*n))])
 add(g,v,f,mat)
def scaled(contour,scale):
 c=sum(contour,Vector((0,0)))/len(contour)
 return [c+(v-c)*scale for v in contour]
def pane(wing,f,i,j):
 r=random.Random(19974+wing*12527+f*383+i*21+j)
 return r.choice(warm) if r.random()<.36 else r.choice(g)
def segment_facade(wing,F,contour,c,near):
 z0=5.1;H=3.3;T=z0+F*H
 ccore=scaled(contour,.94)
 prismatic_ring('Recessed dark wing volume',ccore,.31,T+.06,ink)
 S=frames(contour)
 for i,s in enumerate(S):
  p,d,n,L=s
  # Ground: repeated deep entrances/retail height windows with individual stone lintels and jambs.
  rect('Ground stone plinth',s,0,L,.01,.18,.59,.20,stone,reveal=not near)
  rect('Ground stone head',s,0,L,.05,4.42,5.02,.26,stone,reveal=not near)
  rect('Deep ground jamb',s,-.05,.12,.04,.50,4.49,.34,stone,reveal=not near)
  rect('Deep ground jamb',s,L-.11,L+.04,.04,.50,4.49,.34,stone,reveal=not near)
  rect('Ground inset glazing',s,.12,L-.10,-.18,.62,4.40,.06,entry if (i+wing)%4 else g[i%6],flat=not near)
  rect('Ground panel crossbar',s,.14,L-.11,-.11,2.84,2.91,.085,steel,flat=not near)
  rect('Ground slender vertical muntin',s,L*.50-.026,L*.50+.026,-.11,.62,4.40,.065,steel,flat=not near)
  if near and i%4==0:
   rect('Ground subtle bronze handle',s,L*.57,L*.57+.04,-.095,1.40,1.67,.09,bronze)
 # Floors feature a sequence of different width, height & framed pane groups, not long unpartitioned bands.
 for f in range(F):
  z=z0+H*f
  for i,s in enumerate(S):
   p,d,n,L=s;style=(i+2*f+wing*3)%7
   lip=.09 if f%4!=0 else .22
   lo=z+(.32 if style in [0,1,4] else .53)
   hi=z+H-(.29 if style in [2,4,6] else .47)
   if style==3:lo=z+.72;hi=z+2.72
   mat=cer if style in [0,1,3,5] else shade
   # Projecting panel spandrels and curved ceramic horizontal course (each following this local edge).
   rect('Individual low spandrel',s,-.006,L+.006,lip/2,z+.08,lo,lip+.11,mat,reveal=not near)
   rect('Individual high spandrel',s,-.006,L+.006,lip/2,hi,z+H-.055,lip+.11,mat,reveal=not near)
   if f%4==0:rect('Curving floor belt',s,-.011,L+.011,.105,z-.025,z+.123,.24,cer,reveal=not near)
   else:rect('Thin sill edge',s,.015,L-.015,.04,z+.015,z+.064,.12,steel,flat=not near)
   # Distinct wide and narrow panels with the actual inset glass reveal behind the jamb plane.
   divide=.21 if style in [2,6] else .12
   uv0=divide;uv1=L-.10
   if uv1-uv0<.36:uv0,uv1=.08,L-.08
   rect('Deep curtain wall metal jamb',s,-.045,uv0,.018,lo,hi,.28,ink,reveal=not near)
   rect('Deep right jamb',s,uv1,L+.035,.018,lo,hi,.28,ink,reveal=not near)
   if style in [2,6]:
    rect('Vertical porcelain infill',s,.055,.20,.098,lo,hi,.18,pearl,reveal=not near)
   parts=3 if style in [0,5] else (1 if style in [3] else 2)
   for j in range(parts):
    a=uv0+(uv1-uv0)*j/parts;b=uv0+(uv1-uv0)*(j+1)/parts
    rect('Recessed individual glazing',s,a+.026,b-.026,-.134,lo+.045,hi-.045,.038,pane(wing,f,i,j),flat=not near)
    if j>0:rect('Vertical bronze pane bars',s,a-.025,a+.025,-.093,lo,hi,.085,bronze,flat=not near)
    if style in [1,3,4]:
     cross=lo+(hi-lo)*(.58 if (i+f)%2==0 else .38)
     rect('Horizontal pane crossbar',s,a+.01,b-.01,-.088,cross-.024,cross+.024,.080,steel,flat=not near)
   # Real vertical bent fins at varied positions/depth, creating multiple rhythmic lines around curved wings.
   ext=.27+(.13 if (i+wing)%4==0 else 0)+(.14 if (i+f)%9==0 else 0)
   a=-.047;b=.077;h0=z-.01;h1=z+H+.01
   profile=[(a,.045),(b,.045),(b+.025,ext),(a-.015,ext+.07)]
   vv=[xyz(s,u,d,h) for h in (h0,h1) for u,d in profile]
   add('Folded vertical sun fins',vv,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],bronze if (i+wing)%3==0 else steel)
   if near and (i+f+wing)%5==0:
    rect('Tiny transom shade lip',s,uv0+.03,uv1-.03,.025,hi-.055,hi-.018,.115,steel)
   if style==3 and (i+f)%3==0:
    # One decorative diagonal on select panels, visibly distinct from the neighboring regular window partitions.
    a=xyz(s,uv0+.035,.09,lo+.12);b=xyz(s,uv1-.035,.09,hi-.12)
    beam('Intermittent diagonal decorative fin',a,b,.072,.044,bronze)
 # Roof wrap and cosmetic equipment
 prismatic_ring('Curved roof cap',scaled(contour,1.014),T-.10,T+.12,cer)
 prismatic_ring('Outer roof backing cap',scaled(contour,.97),T+.115,T+.21,roof)
 for s in S:
  L=s[3];rect('Rounded roof parapet',s,-.006,L+.006,.055,T+.20,T+1.00,.16,cer,reveal=False)
  rect('Continuous top metal coping',s,-.008,L+.008,.075,T+.99,T+1.10,.24,steel,reveal=False)
 # Art roof equipment, canopy and terraced roof gardens only for outer appearance.
 cen=sum(contour,Vector((0,0)))/len(contour);cx,cy=cen
 box('Roof pavilion',(cx,cy,T+1.09),(5.8,3.4,1.82),cer)
 box('Roof pavilion cap',(cx,cy,T+2.04),(6.1,3.7,.22),pearl)
 box('Roof pavilion glaze',(cx,cy-1.728,T+1.1),(4.95,.061,1.48),g[2])
 for j in range(3):box('Roof pavilion thick mullion',(cx-1.65+j*1.65,cy-1.77,T+1.1),(.078,.060,1.51),steel)
 box('Roof equipment screen',(cx+3.4,cy+1.15,T+.79),(1.85,2.60,1.29),shade)
 for j in range(10 if near else 5):box('Roof screen louvres',(cx+3.4,cy-.19,T+.28+j*.96/(9 if near else 4)),(1.71,.10,.040),steel)
 for x in [cx-3.75,cx+3.75]:
  box('Roof sculptural planter',(x,cy-.25,T+.39),(1.1,2.95,.34),stone);box('Roof planter mulch',(x,cy-.25,T+.58),(1.,2.81,.05),soil)
  for j in range(5 if near else 3):box('Roof garden greenery',(x+.09*sin(j*2.3),cy-1.5+j*2.5/(4 if near else 2),T+.78),(.37,.41,.32+.1*cos(j)),green[j%3])
def atrium(near):
 # A faceted central glass connector contrasts 1–3-pane office bays with tall broad framed glass sheets.
 # Flat central front receives actual deep public entrance; no internal floorplan.
 poly=[Vector(v) for v in [(-4.3,-3.4),(-2.9,-6.76),(2.9,-6.76),(4.3,-3.4),(4.1,4.2),(-4.1,4.2)]]
 S=frames(poly);T=5.1+12*3.3+1.3
 prismatic_ring('Atrium inset shadow volume',scaled(poly,.86),.5,T-.19,ink)
 for i,s in enumerate(S):
  L=s[3];rect('Atrium broad base',s,0,L,.02,.19,.60,.26,stone,reveal=not near)
  if i==1:
   # Recessed lobby door plane and stone jambs; above-door upper glass.
   rect('Lobby left solid pier',s,-.04,.68,.07,.43,4.78,.39,stone)
   rect('Lobby right solid pier',s,L-.68,L+.04,.07,.43,4.78,.39,stone)
   for k in range(4):
    a=.76+(L-1.52)*k/4;b=.76+(L-1.52)*(k+1)/4
    rect('Lobby four deep glazing doors',s,a+.05,b-.05,-.49,.50,3.18,.035,entry,flat=not near)
    rect('Lobby tall bronze jamb',s,a-.035,a+.035,-.442,.49,3.24,.085,bronze)
    if near:rect('Lobby door handles',s,(a+b)/2-.025,(a+b)/2+.025,-.39,1.44,1.82,.095,bronze)
   rect('Lobby tall above-door glazing',s,.74,L-.73,-.42,3.30,4.63,.055,warm[1],flat=not near)
   rect('Lobby stone transom header',s,-.055,L+.055,.10,4.64,5.01,.44,stone)
  else:
   rect('Atrium inset ground glass',s,.08,L-.08,-.20,.61,4.61,.048,entry,flat=not near)
  for f in range(12):
   z=5.1+3.3*f;N=max(1,round(L/1.95))
   for j in range(N):
    a=L*j/N;b=L*(j+1)/N
    rect('Atrium deep tall glazed sheets',s,a+.045,b-.045,-.12,z+.17,z+3.10,.048,pane(2,f,i,j),flat=not near)
    rect('Atrium visible vertical mullions',s,a-.038,a+.038,.017,z+.03,z+3.29,.175,steel,flat=not near)
    if f%3==1:
     # Large decorative diagonal cross grid; both LODs retain it.
     p=xyz(s,a+.035,.13,z+.20);q=xyz(s,b-.035,.13,z+3.10)
     if (j+i)%2: p,q=xyz(s,b-.035,.13,z+.20),xyz(s,a+.035,.13,z+3.10)
     beam('Tall atrium decorative diagonal mullions',p,q,.12,.11,bronze)
   rect('Atrium curved floor-edge beam',s,-.02,L+.02,.06,z+.025,z+.158,.23,steel,reveal=not near)
  rect('Atrium upper dark coping',s,0,L,.045,T-.5,T+.10,.26,shade,reveal=False)
 prismatic_ring('Atrium crown with opaque border',scaled(poly,1.017),T-.06,T+.19,pearl)
 # Deep entrance canopy with real underside, curving corners and glazed upper panel.
 canopy=[Vector(v) for v in [(-4.0,-6.32),(-4.14,-8.95),(-2.6,-10.07),(2.6,-10.07),(4.14,-8.95),(4.0,-6.32)]]
 prismatic_ring('Folded broad lobby canopy',canopy,3.58,3.83,bronze)
 prismatic_ring('Glazed canopy inset',scaled(canopy,.86),3.82,3.89,entry)
 for x in [-3.32,3.32]:
  cylinder('Visible slender entrance supports',(x,-8.50,.23),(x,-8.50,3.65),.094,steel,10)
  box('Low entrance lamp sconce',(x,-6.89,2.76),(.145,.095,.36),opal)
def text(c):
 cu=bpy.data.curves.new('Title label','FONT');cu.body='HELIO ARC';cu.align_x='CENTER';cu.align_y='CENTER';cu.size=.37;cu.extrude=.005;cu.resolution_u=3;ob=bpy.data.objects.new('Bronze entry title',cu);c.objects.link(ob);ob.location=(0,-10.087,3.70);ob.rotation_euler=(pi/2,0,0);ob.data.materials.append(pearl);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');ob.select_set(False)
def build(l):
 global LOD,G
 LOD=l;G={};near=l==0;c=bpy.data.collections.new('LOD'+str(l)+' / Helio Arc');sc.collection.children.link(c)
 # Small independent presentation plaza under both curvilinear wings, no streets or geographic plan.
 base=[Vector(p) for p in [(-32,-15),(31,-15),(35,-10),(35,13),(29,18),(-30,18),(-35,13),(-35,-10)]]
 prismatic_ring('Continuous civic plaza foundation',base,-.18,.18,stone)
 for wing,F in [(0,16),(1,12)]:segment_facade(wing,F,make_path(wing),c,near)
 atrium(near)
 # Architectural plaza accents; shallow curved benches and planters, not actual occupied floor plans.
 for xx in [-17.8,16.3]:
  box('Decorative planter bed',(xx,-13.3,.38),(3.6,1.02,.39),stone);box('Planter soil cover',(xx,-13.3,.59),(3.47,.91,.028),soil)
  for j in range(10 if near else 6):box('Small planter foliage',(xx-1.58+j*3.16/(9 if near else 5),-13.3,.82),(.36,.38,.41+.06*cos(j)),green[j%3])
 for x in [-8.9,9.2]:
  for a in [-.76,.76]:cylinder('Satin bench supports',(x+a,-12.3,.18),(x+a,-12.3,.63),.045,steel,8)
  for i in range(5 if near else 3):box('Timber bench seat plank',(x,-12.59+i*.40/(4 if near else 2),.65),(1.82,.085 if near else .14,.065),timber)
 if near:text(c)
 for (n,mn),(v,f) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update();ob=bpy.data.objects.new('L'+str(l)+' / '+n,me);c.objects.link(ob);m=bpy.data.materials[mn];me.materials.append(m)
  if m in (stone,bronze,cer):
   uv=me.uv_layers.new(name='Material repeat')
   for p in me.polygons:
    axis=max(range(3),key=lambda k:abs(p.normal[k]));scale=3.1 if m==stone else 2.35
    for li in p.loop_indices:
     q=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((q.y if axis==0 else q.x)/scale,(q.y if axis==2 else q.z)/scale)
 # Licensed original drinking fountain component, only its scale and placement changed.
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/'bebedouro.glb'));obs=[o for o in sc.objects if o not in before];parts=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@v.co for o in parts for v in o.data.vertices];lo=Vector(min(v[k] for v in pts) for k in range(3));hi=Vector(max(v[k] for v in pts) for k in range(3));anchor=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));s=1.06/(hi.z-lo.z);assets=[(o.data,o.matrix_world.copy()) for o in parts]
 for ob in obs:bpy.data.objects.remove(ob,do_unlink=True)
 T=Matrix.Translation(Vector((-7.2,-11.5,.18)))@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-anchor)
 for me,mw in assets:
  ob=bpy.data.objects.new('CC0 plaza fountain',me);c.objects.link(ob);ob.matrix_world=T@mw;ob['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
 return c
c0,c1=build(0),build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('HelioArc-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_extras=True,export_texcoords=True)
# Photography only. Ground studio / lights / camera excluded from GLBs.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.energy=E;d.color=col
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
w=bpy.data.worlds.new('Soft coastal studio');w.use_nodes=True;sc.world=w;bg=w.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.54,.65,.73,1);bg.inputs[1].default_value=.55
sun=light('Warm daylight','SUN',(-34,-54,64),(0,0,27),(1,.83,.66),3.20,.10)
fill=light('Cool bounced daylight','AREA',(45,-38,45),(0,0,27),(.65,.80,1),3300,34)
lobby=light('Lobby warm spill','AREA',(0,-8.9,3.48),(0,-11,0),(1,.63,.31),12,5)
bpy.ops.mesh.primitive_plane_add(size=360,location=(0,0,-.20));o=bpy.context.object;o.name='Art studio backdrop only';o.data.materials.append(M('Neutral studio backdrop',(.215,.235,.245),.87))
cam=bpy.data.cameras.new('Fixed camera');o=bpy.data.objects.new('Fixed camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='ORTHO';cam.ortho_scale=94;o.location=(76,-116,72);aim(o,(0,0,28.8))
sc.render.engine='CYCLES';sc.cycles.samples=22;sc.cycles.use_denoising=False;sc.cycles.seed=3153;sc.render.resolution_x=1320;sc.render.resolution_y=1160;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for ob in [c0,c1]:ob.hide_render=ob!=c;ob.hide_viewport=ob!=c
def lighting(night):
 sun.data.energy=.50 if night else 3.20;sun.data.color=(1,.57,.36) if night else (1,.83,.66);fill.data.energy=290 if night else 3300;bg.inputs[0].default_value=(.16,.25,.46,1) if night else (.54,.65,.73,1);bg.inputs[1].default_value=.31 if night else .55;lobby.data.energy=460 if night else 12
 for m in warm+[opal]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.0 if m in warm else 2.9) if night else .06
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'HelioArc.blend'),compress=True)
for c,night,name in [(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]:
 show(c);lighting(night);sc.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);cam.type='PERSP';cam.lens=36;o.location=(11,-28,5.3);aim(o,(0,-5.5,5.0));sc.render.resolution_x=1280;sc.render.resolution_y=820;sc.cycles.samples=24;sc.render.filepath=str(P/'06-Lobby-detail.jpg');bpy.ops.render.render(write_still=True)
