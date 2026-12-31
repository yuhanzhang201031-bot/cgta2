import bpy, math,random,json,hashlib,sys
from pathlib import Path
from mathutils import Vector,Matrix
from math import sin,cos,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def mat(n,c,rough=.68,metal=0,em=0,img=None,nm=None):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if em:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
 if img:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/img),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],p.inputs['Base Color'])
 if nm:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/nm),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.7;nt.links.new(t.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],p.inputs['Normal'])
 return m
plaster=mat('Limewashed ivory',(.68,.62,.52),.77,img='lime-plaster.jpg')
sand=mat('Dressed buff sandstone',(.59,.50,.36),.75);brick=mat('Weathered ochre brick',(.39,.19,.105),.84,img='ochre-brick.jpg',nm='brick-normal.png');cornice=mat('Pale caststone bands',(.79,.73,.59),.62)
reveal=mat('Recess shadow',(.07,.09,.087),.82);enamel=mat('Verdigris bronze trim',(.075,.16,.15),.43,.36);brass=mat('Brushed bronze handrail',(.27,.22,.12),.40,.63);glass=mat('Blue green balcony glass',(.14,.29,.30),.24,.38);glasses=[mat('Apartment pane / '+str(i), c,.25,.25) for i,c in enumerate([(.092,.18,.21),(.16,.27,.28),(.26,.35,.32),(.43,.45,.37),(.14,.22,.24)])];warm=[mat('Curtained pane amber / '+str(i), c,.3,.06,.045) for i,c in enumerate([(.71,.47,.19),(.72,.59,.37),(.51,.31,.13)])]
darkMetal=mat('Weathered iron rail',(.085,.123,.12),.39,.52);stone=mat('Textured terrace paving',(.40,.385,.34),.86);wood=mat('Oiled timber screens',(.31,.20,.085),.75);canvas=mat('Natural flax shade',(.75,.63,.42),.81);green=mat('Juniper leaf sage',(.13,.23,.13),.9);green2=mat('Leaf olive',(.18,.285,.135),.9);soil=mat('Planter soil',(.14,.10,.07),.9);lamp=mat('Warm opal lighting',(.97,.67,.34),.22,0,.06)
baseMat=mat('Neutral paved presentation base',(.235,.25,.255),.82)
letters=mat('Brushed bronze cut-out letters',(.27,.20,.10),.39,.62)
geom={};LOD=0
def add(group,vs,fs,m):
 V,F=geom.setdefault((group,m.name),([],[]));k=len(V);V.extend(vs);F.extend([tuple(k+i for i in f) for f in fs])
def box(g,xyz,s,m):
 x,y,z=xyz;a,b,c=[k/2 for k in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(g,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def tube(g,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.01:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a)
 v=[tuple(k+r*(cos(2*pi*j/N)*a+sin(2*pi*j/N)*b)) for k in (p,q) for j in range(N)];add(g,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(j,(j+1)%N,N+(j+1)%N,N+j) for j in range(N)],m)
def prism(g,front,back,mm):
 n=len(front);add(g,front+back,[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mm)
def faceframe(side,W,D,u,n,z):
 # Local longitudinal coordinate u along facade and outward n from facade plane.
 if side=='F':return (u,-D/2-n,z)
 if side=='B':return (u,D/2+n,z)
 if side=='L':return (-W/2-n,u,z)
 return (W/2+n,u,z)
def fbox(g,s,W,D,u,n,z,length,thick,height,m):
 if LOD==1:
  thin={'Recessed door glazing','Window bronze vertical mullions','Window bronze transom','Opening rear frame','Privacy screen louvres','Balcony bronze-railed panels'}
  heavy={'Facade separating piers','Window jambs','Residential bottom lintel','Residential upper lintel','Corner piers'}
  # Front-facing glazing/slender trim needs only its visible surface; broad reveals keep side planes.
  simple=(g in thin and thick<=.081 and m not in (brass,darkMetal))
  visible3=(g in heavy)
  if simple or visible3:
   a=u-length/2;b=u+length/2;z1=z-height/2;z2=z+height/2;f=n+thick/2;back=n-thick/2
   v=[faceframe(s,W,D,a,f,z1),faceframe(s,W,D,b,f,z1),faceframe(s,W,D,b,f,z2),faceframe(s,W,D,a,f,z2)];fs=[(0,1,2,3) if s in 'FR' else (3,2,1,0)]
   if visible3:
    v.extend([faceframe(s,W,D,a,back,z1),faceframe(s,W,D,b,back,z1),faceframe(s,W,D,b,back,z2),faceframe(s,W,D,a,back,z2)]);fs.extend([(0,3,7,4),(1,5,6,2)] if s in 'FR' else [(4,7,3,0),(2,6,5,1)])
   add(g,v,fs,m);return
 xyz=faceframe(s,W,D,u,n,z);dim=(length,thick,height) if s in 'FB' else (thick,length,height);box(g,xyz,dim,m)
def fbeam(g,s,W,D,u0,n0,z0,u1,n1,z1,r,m,N=6):
 tube(g,faceframe(s,W,D,u0,n0,z0),faceframe(s,W,D,u1,n1,z1),r,m,N)
def label(g,txt,loc,size,m,c):
 cu=bpy.data.curves.new(g,'FONT');cu.body=txt;cu.size=size;cu.align_x='CENTER';cu.align_y='CENTER';cu.extrude=.006;cu.resolution_u=3;cu.bevel_depth=.001
 o=bpy.data.objects.new(g,cu);c.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
def arc(g,x,zspring,r,outer,y0,y1,segments):
 # A true open semicircular arch ring in front of visibly recessed commercial glazing.
 for j in range(segments):
  a=j*pi/segments;b=(j+1)*pi/segments
  v=[(x+r*cos(a),y0,zspring+r*sin(a)),(x+r*cos(b),y0,zspring+r*sin(b)),(x+outer*cos(b),y0,zspring+outer*sin(b)),(x+outer*cos(a),y0,zspring+outer*sin(a))]
  prism(g,v,[(xx,y1,zz) for xx,yy,zz in v],sand)
  # Brick spandrel outside arch; geometry follows actual opening.
  top=4.55
  vv=[(x+outer*cos(a),y0+.035,zspring+outer*sin(a)),(x+outer*cos(b),y0+.035,zspring+outer*sin(b)),(x+outer*cos(b),y0+.035,top),(x+outer*cos(a),y0+.035,top)]
  prism('Arcade spandrels',vv,[(xx,y1,zz) for xx,yy,zz in vv],brick)
def win_material(level,k,side):
 r=random.Random(8013+level*217+k*31+ord(side)*17)
 return r.choice(warm) if r.random()<.36 else r.choice(glasses)
def balcony_planter(g,s,W,D,u,n,z,wide,near):
 fbox(g,s,W,D,u,n,z+.17,wide,.40,.34,sand);fbox(g,s,W,D,u,n,z+.345,wide-.045,.36,.028,soil)
 # Medium-distance faceted leafy masses remain in both; LOD0 adds sprigs.
 for j in range(max(3,int(wide/.38))):
  x=u-wide/2+.19+j*(wide-.38)/max(2,int(wide/.38)-1);k=(j%3)
  fbox(g,s,W,D,x,n,z+.47,.23,.23,.23+(k*.044),green if j%2 else green2)
  if near:
   for dx in [-.08,.075]:
    v=faceframe(s,W,D,x+dx,n,z+.61+k*.025);l=faceframe(s,W,D,x+dx+.09,n+.03,z+.68+k*.025);q=faceframe(s,W,D,x+dx-.07,n-.055,z+.68+k*.025);add(g,[v,l,q],[(0,1,2)],green2)
def raiL(g,s,W,D,amin,amax,n,z,near):
 length=amax-amin;segments=max(1,round(length/(1.52 if near else 2.45)))
 fbox(g,s,W,D,(amin+amax)/2,n,z+.17,length,.13,.34,cornice)
 for j in range(segments):
  a=amin+length*j/segments;b=amin+length*(j+1)/segments
  fbox(g,s,W,D,(a+b)/2,n,z+.68,b-a-.085,.050,.63,glass)
  fbox(g,s,W,D,a+.023,n,z+.71,.066,.076,.68,darkMetal)
 fbox(g,s,W,D,amax-.015,n,z+.69,.066,.076,.68,darkMetal)
 fbox(g,s,W,D,(amin+amax)/2,n,z+1.02,length,.081,.054,brass)
def room_floor(f,W,D,z,H,c,near):
 # Set the envelope behind individually modelled jambs, glass openings, balcony reveals and slab edges.
 box('Inboard residential shadow body',(0,0,z+H/2),(W-.60,D-.60,H-.05),reveal)
 box('Continuous interior floor edge',(0,0,z+.06),(W,D,.13),cornice)
 for side in 'FBLR':
  length=W if side in 'FB' else D;N=round(length/(3.55 if side in 'FB' else 3.4));step=(length-1.0)/N
  u0=-step*N/2
  fbox('Residential bottom lintel',side,W,D,0,0,z+.25,length,.18,.39,plaster);fbox('Residential upper lintel',side,W,D,0,0,z+H-.35,length,.18,.68,plaster)
  fbox('Corner piers',side,W,D,-length/2+.25,0,z+H/2,.50,.22,H,plaster);fbox('Corner piers',side,W,D,length/2-.25,0,z+H/2,.50,.22,H,plaster)
  isbal=side=='F' or side=='R' or (side=='L' and f%3==0)
  for k in range(N):
   u=u0+(k+.5)*step;T=step-.75;win=win_material(f,k,side)
   fbox('Facade separating piers',side,W,D,u-step/2,0,z+H/2,.27,.25,H,plaster)
   if k==N-1:fbox('Facade separating piers',side,W,D,u+step/2,0,z+H/2,.27,.25,H,plaster)
   # Distinct deep individual openings; facade flanks are solid cream.
   for a in [-1,1]:fbox('Window jambs',side,W,D,u+a*(step+T)/4,0,z+1.43,(step-T)/2+.03,.22,2.25,plaster)
   fbox('Opening rear frame',side,W,D,u,-.145,z+1.46,T+.13,.10,2.19,enamel)
   for j in [0,1]:
    uu=u+(j-.5)*T/2;fbox('Recessed door glazing',side,W,D,uu,-.086,z+1.48,T/2-.074,.032,2.08,win if j==0 else glasses[(f+k+j)%len(glasses)])
   for j in [-1,0,1]:fbox('Window bronze vertical mullions',side,W,D,u+j*T/2,-.04,z+1.46,.054,.075,2.16,enamel)
   fbox('Window bronze transom',side,W,D,u,-.042,z+1.89,T,.065,.055,enamel)
   if near:
    fbox('Door handle',side,W,D,u+.09,-.005,z+1.27,.05,.055,.21,brass)
   if (f*3+k+ord(side))%9==0:
    x=u+T*.40;fbox('Timber privacy screen',side,W,D,x,.12,z+1.40,.61,.10,2.06,wood)
    for p in range(8 if near else 4):fbox('Privacy screen louvres',side,W,D,x-.245+p*.49/(7 if near else 3),.20,z+1.40,.035,.063,1.94,brass)
  if not isbal:continue
  # Wide loggia slabs with transparent-pattern glazed railing, visible structural edges and privacy fins.
  ext=2.40 if side=='F' else 1.58
  fbox('Overhanging balcony slabs',side,W,D,0,ext/2,z+.015,length+.10,ext+.20,.24,stone)
  fbox('Balcony projecting stone noses',side,W,D,0,ext+.08,z-.035,length+.20,.15,.32,cornice)
  raiL('Balcony bronze-railed panels',side,W,D,-length/2+.12,length/2-.12,ext,z+.14,near)
  for end in [-1,1]:
   # Visible short return panels at each balcony end; geometric railing continues around wrap.
   a=end*(length/2-.12)
   fbox('Balcony privacy divider',side,W,D,a,ext/2,z+.91,.13,max(.8,ext-.18),1.60,plaster)
  for k in range(1,N):
   if k%2==0:
    u=u0+k*step;fbox('Paired loggia partitions',side,W,D,u,ext*.41,z+1.28,.104,ext*.64,2.40,plaster)
  if side=='F':
   for k in range(N):
    u=u0+(k+.50)*step
    if (k+f)%3==0:balcony_planter('Planters along terrace rail',side,W,D,u,ext-.33,z+.15,min(1.25,step*.65),near)
    if near and (f+k)%7==0:
     # Simple visible bistro furniture behind rail.
     fbox('Outdoor table',side,W,D,u,ext*.57,z+.87,.72,.62,.08,wood)
     fbox('Outdoor table leg',side,W,D,u,ext*.57,z+.47,.10,.10,.77,darkMetal)
     fbox('Outdoor chair seat',side,W,D,u+.55,ext*.55,z+.58,.45,.44,.07,wood)
     fbox('Outdoor chair back',side,W,D,u+.55,ext*.30,z+.79,.43,.07,.40,wood)
    if (f+2*k)%8==0:
     # Understated fabric shade, tessellated in near detail only.
     x=u;stepA=min(step*.86,2.8);fbox('Flax solar shade',side,W,D,x,.52,z+2.61,stepA,.95,.064,canvas)
     fbox('Shade edge',side,W,D,x,.98,z+2.57,stepA,.075,.14,wood)
def tierterrace(g,W,D,z,near):
 box('Setback amenity deck',(0,0,z-.035),(W+.25,D+.25,.22),stone)
 for s in 'FBLR':
  length=W if s in 'FB' else D;raiL(g,s,W,D,-length/2+.12,length/2-.12,.07,z+.09,near)
  if s in 'FR':
   for u in [-length/2+1.3,length/2-1.3]:
    balcony_planter('Communal terrace garden',s,W,D,u,-.62,z+.05,1.95,near)
def build(lod):
 global geom,LOD
 LOD=lod;geom={};near=lod==0;c=bpy.data.collections.new('LOD'+str(lod)+' / Quay Gardens');sc.collection.children.link(c)
 # Base + deep lower brick arcade, a single public glazed retail/lobby frontage.
 box('Landmark-independent podium base',(0,0,-.12),(33.5,20.4,.24),stone)
 box('Podium dressed plinth',(0,0,.18),(31.6,17.5,.42),sand)
 W=31.6;D=17.5;front=-D/2
 box('Arcade inner shadow core',(0,.62,2.48),(30.9,15.7,4.15),reveal)
 box('Arcade back wall',(0,D/2-.03,2.45),(31.5,.26,4.26),brick)
 for s in [-1,1]:
  box('Arcade returned masonry flank',(s*(W/2-.15),.0,2.43),(.30,D-.4,4.36),brick)
  for i in range(4):
   y=-5.8+i*3.85;box('Side deep stone opening frame',(s*(W/2+.005),y,2.44),(.22,2.50,2.90),sand)
   box('Side arcade recessed glazing',(s*(W/2+.133),y,2.45),(.035,2.27,2.56),glasses[i%5])
   box('Side arcade mullion',(s*(W/2+.153),y,2.45),(.04,.058,2.58),enamel)
 n=9;step=3.35
 for k in range(n):
  x=(k-(n-1)/2)*step
  # Door is physically behind the free front arch, with visible interior reveals.
  box('Arcade shop glazing inset',(x,front+.65,2.16),(2.59,.065,3.17),warm[k%3] if k in [1,4,6,8] else glasses[k%5])
  for j in [-1,0,1]:box('Arcade shop slender mullions',(x+j*1.23,front+.58,2.14),(.075,.10,3.18),enamel)
  box('Arcade shop bronze transom',(x,front+.57,3.13),(2.49,.12,.06),enamel)
  if near:
   for a in [-1,1]:box('Arcade door handles',(x+a*.16,front+.47,1.40),(.045,.085,.34),brass)
  for e in [-1,1]:
   xx=x+e*(1.37+.21)
   if k==n-1 or e==-1:
    box('Real stone arch piers',(xx,front-.07,1.64),(.42,.68,2.88),sand);box('Pier stone base',(xx,front-.07,.38),(.55,.78,.36),cornice);box('Impost trim',(xx,front-.07,3.01),(.59,.77,.14),cornice)
    # The red brick outer pier surface continues into the arch spandrel.
    box('Outer brick pilasters',(x+e*(step/2-.08),front+.11,1.71),(.19,.49,2.55),brick)
  arc('Arcade masonry voussoirs',x,3.0,1.34,1.56,front-.39,front+.22,20 if near else 12)
  if k in [0,4,8]:
   tube('Arcade lamp sleeve',(x,front+.48,3.80),(x,front+.48,3.57),.071,brass,8);tube('Arcade warm fixture',(x,front+.48,3.57),(x,front+.48,3.47),.13,lamp,8)
 # Lower facade header, course lines, recessed inscription.
 box('Arcade terminating fascia',(0,front-.21,4.61),(31.81,.65,.43),sand)
 box('Stone podium cornice',(0,0,4.87),(32.05,17.96,.23),cornice)
 box('Arcade name plaque',(0,front-.55,4.62),(7.5,.095,.34),enamel)
 if near:label('QuayGardens bronze title','QUAY  GARDENS',(0,front-.608,4.62),.26,letters,c)
 # 13 occupied residential floors: stepped 5 + 5 + 3 program; the arcade counts as separate usable level.
 z0=5.06;H=3.00
 for f in range(1,14):
  W,D=(29.2,15.65) if f<=5 else ((24.4,13.6) if f<=10 else (18.8,11.6))
  h=z0+(f-1)*H
  room_floor(f,W,D,h,H,c,near)
  if f in [5,10,13]:
   z=h+H;outW,outD=W+.20,D+.20
   # Wider recessed terraces at changes in massing. The slab extends beyond the upper floor dimensions.
   tierterrace('Shared upper terrace rail',outW,outD,z,near)
   box('Stepped caststone belt',(0,0,z-.10),(W+.55,D+.53,.28),cornice)
 # Roof as occupied roof garden only; no functional internals or detailed engineering.
 top=z0+13*H
 box('Roof access pavilion',(0,1.5,top+1.02),(7.2,4.2,2.04),plaster);box('Roof pavilion cap',(0,1.5,top+2.10),(7.54,4.52,.18),cornice)
 box('Pavilion glass entry',(0,-.66,top+1.12),(2.3,.095,1.89),glasses[1]);box('Pavilion glass vertical bronze',(0,-.73,top+1.12),(.074,.05,1.93),enamel)
 box('Screened roof furniture cabinet',(-5.1,2.65,top+.68),(2.4,1.9,1.30),enamel)
 for i in range(9 if near else 5):box('Roof cosmetic louvre detailing',(-5.1,1.67,top+.20+i*(.96/(8 if near else 4))),(2.30,.07,.042),brass)
 for x in [-6.5,6.5]:
  for y in [-3.3,-1.0]:box('Rooftop terrace timber pergola posts',(x,y,top+1.15),(.14,.14,2.30),wood)
  for y in [-3.4,-2.2,-.9]:box('Pergola beam',(x,y,top+2.3),(2.65,.13,.14),wood)
  for k in range(5 if near else 3):box('Pergola shade rafters',(x-1.21+k*2.42/(4 if near else 2),-2.12,top+2.37),(.09,2.65,.08),wood)
 # Build editable grouped geometry with stable world-aligned UV.
 for (group,mn),(vs,fs) in geom.items():
  me=bpy.data.meshes.new(group);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new('L'+str(lod)+' / '+group,me);c.objects.link(ob);m=bpy.data.materials[mn];ob.data.materials.append(m)
  if m in [brick,plaster]:
   uv=me.uv_layers.new(name='Tile UV')
   for pl in me.polygons:
    no=pl.normal;axis=max(range(3),key=lambda k:abs(no[k]));S=2.96 if m==brick else 4.30
    for i in pl.loop_indices:
     v=me.vertices[me.loops[i].vertex_index].co;uv.data[i].uv=((v.y if axis==0 else v.x)/S, (v.y if axis==2 else v.z)/S)
 # Licensed original planter as two low plaza accents. Uniform scale and placement only, original mesh/materials preserved.
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/vaso_planta.glb'));obs=[o for o in sc.objects if o not in before];mes=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@v.co for o in mes for v in o.data.vertices];lo=Vector(min(v[k] for v in pts) for k in range(3));hi=Vector(max(v[k] for v in pts) for k in range(3));anchor=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));H=hi.z-lo.z;scale=.95/H
 src=[(o.data,o.matrix_world.copy()) for o in mes]
 for o in obs:bpy.data.objects.remove(o,do_unlink=True)
 for x in [-12.55,12.55]:
  T=Matrix.Translation(Vector((x,-9.44,0.0)))@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-anchor)
  for me,mw in src:
   o=bpy.data.objects.new('CC0 licensed planter / L'+str(lod),me);c.objects.link(o);o.matrix_world=T@mw;o['credits']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
 return c
c0=build(0);c1=build(1)
for l,c in enumerate([c0,c1]):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/('QuayGardens-LOD'+str(l)+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_extras=True,export_texcoords=True)
# Camera and studio lights shared between fixed comparison captures; no light/camera in GLBs.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,target,col,pow,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,target);d.color=col;d.energy=pow
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
bpy.ops.mesh.primitive_plane_add(size=325,location=(0,0,-.27));bpy.context.object.name='Art studio only';bpy.context.object.data.materials.append(baseMat)
world=bpy.data.worlds.new('Coastal studio');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.62,.72,.78,1);bg.inputs[1].default_value=.50
sun=light('Sun','SUN',(-24,-45,47),(0,0,10),(1,.82,.64),3.35,.09)
fill=light('Broad soft reflected daylight','AREA',(35,-45,27),(0,0,18),(.64,.78,1),2800,28)
entry=light('Arcade soft light','AREA',(0,-9.4,3.85),(0,-11,0),(1,.66,.39),9,7)
cam=bpy.data.cameras.new('Fixed comparison camera');co=bpy.data.objects.new('Fixed comparison camera',cam);sc.collection.objects.link(co);sc.camera=co;cam.type='ORTHO';cam.ortho_scale=56.4;co.location=(58,-92,46);aim(co,(0,0,22.1))
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.cycles.seed=313;sc.render.resolution_x=1000;sc.render.resolution_y=1260;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(c):
 for j in [c0,c1]:j.hide_render=j!=c;j.hide_viewport=j!=c
def lighting(night):
 sun.data.energy=.55 if night else 3.35;sun.data.color=(1,.58,.35) if night else (1,.82,.64);bg.inputs[0].default_value=(.17,.26,.46,1) if night else (.62,.72,.78,1);bg.inputs[1].default_value=.30 if night else .50;fill.data.energy=250 if night else 2800;entry.data.energy=400 if night else 9
 for m in warm+[lamp]:m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(2.15 if m in warm else 3.2) if night else .045
def render(c,night,n):
 show(c);lighting(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
show(c0);lighting(False);sc.render.filepath=str(P/'01-Near-day.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'QuayGardens.blend'),compress=True)
pairs=[(c0,False,'01-Near-day.jpg'),(c1,False,'02-Far-day.jpg'),(c0,True,'03-Near-night.jpg'),(c1,True,'04-Far-night.jpg')]
if '--far-only' in sys.argv:pairs=[v for v in pairs if v[0]==c1]
for c,night,n in pairs:render(c,night,n)
