import bpy,math,sys,random,json,os
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
P=Path(__file__).resolve().parent
random.seed(1997)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
def mat(name,color,met=0,rough=.55,em=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=met
 if em:
  b.inputs['Emission Color'].default_value=(*color,1);b.inputs['Emission Strength'].default_value=em
 return m
wood=mat('Salt-worn cedar / embedded grain',(.26,.16,.08),0,.8); tex=wood.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(P/'sources/market-timber.png'));tex.image.pack();wood.node_tree.links.new(tex.outputs['Color'],wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
pales=[mat('Washed clapboard '+str(i),(.245+i*.014,.34+i*.015,.30+i*.013),0,.8) for i in range(5)]
iron=mat('Deep tidal green enamel',(.033,.098,.10),.32,.36); seam=mat('Folded copper verdigris',(.13,.31,.27),.56,.48); roof=mat('Slate teal panel',(.075,.21,.21),.45,.49)
brass=mat('Weathered brass',(.52,.30,.09),.68,.33); chrome=mat('Satin counter steel',(.32,.42,.44),.72,.34); pale=mat('Ivory enamel',(.87,.79,.57),.1,.48); cream=mat('Warm serif letters',(.96,.81,.53),.13,.33,.13)
glass=mat('Deep sea glazing',(.074,.22,.255),.56,.2); lit=mat('Lit interior pane',(.83,.49,.22),.05,.26,.38); honey=mat('Lamp glass',(.98,.58,.24),0,.3,2.4); red=mat('Saffron canvas',(.62,.24,.075),0,.79); canvas=mat('Flax canvas',(.72,.65,.43),0,.83)
stone=[mat('Cobblestone '+str(i),(.27+i*.017,.266+i*.016,.237+i*.017),0,.8) for i in range(5)]; dark=mat('Shadow joints',(.078,.093,.091),0,.86); water=mat('Tidal water',(.063,.22,.23),.48,.20); ripple=mat('Low wake',(.144,.33,.32),.48,.27)
fishm=[mat('Mackerel back',(.14,.34,.37),.6,.32),mat('Pink mullet',(.59,.28,.17),.4,.37)];eye=mat('Fish eye',(.012,.028,.03),.2,.2); ice=mat('Ice bed',(.64,.82,.80),.25,.25); black=mat('Chalkboard',(.036,.064,.060),0,.83)
D={};group='Architecture'
def msh(name,v,fs,ma):
 key=(group,name,ma.name);vs,faces=D.setdefault(key,([],[]));n=len(vs);vs.extend(v);faces.extend([tuple(n+i for i in f) for f in fs])
def box(n,xyz,dim,m):
 x,y,z=xyz;a,b,c=[v/2 for v in dim];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)]
 msh(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def beam(n,p,q,r,m,s=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.01:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(k+r*(cos(2*pi*j/s)*a+sin(2*pi*j/s)*b)) for k in(p,q) for j in range(s)];msh(n,v,[tuple(range(s-1,-1,-1)),tuple(range(s,2*s))]+[(i,(i+1)%s,s+(i+1)%s,s+i) for i in range(s)],m)
def poly(n,pts,thick,ma):
 v=pts+[(x,y+thick,z) for x,y,z in pts];k=len(pts);msh(n,v,[tuple(range(k)),tuple(range(k,2*k))[::-1]]+[(j,(j+1)%k,(j+1)%k+k,k+j) for j in range(k)],ma)
def text(n,s,x,y,z,size,ma,rot=0):
 cu=bpy.data.curves.new(n,'FONT');cu.body=s;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.004;cu.bevel_depth=.0014;cu.resolution_u=4;ob=bpy.data.objects.new(n,cu);sc.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler=(pi/2,0,rot);ob.data.materials.append(ma)
def ellipt(n,x,y,z,ax,ay,az,m):
 s=10;t=6;v=[(x+ax*sin(pi*k/t)*cos(2*pi*j/s),y+ay*sin(pi*k/t)*sin(2*pi*j/s),z+az*cos(pi*k/t)) for k in range(t+1) for j in range(s)];msh(n,v,[(k*s+j,k*s+(j+1)%s,(k+1)*s+(j+1)%s,(k+1)*s+j) for k in range(t) for j in range(s)],m)
def fish(n,x,y,z,scal,m):
 ellipt(n,x,y,z,.27*scal,.075*scal,.10*scal,m);poly(n,[(x-.20*scal,y,z),(x-.39*scal,y,z+.13*scal),(x-.37*scal,y,z-.10*scal)],.018*scal,m);ellipt(n,x+.19*scal,y-.065*scal,z+.014*scal,.021*scal,.017*scal,.021*scal,eye)
# Tiled floor and historic wharf
group='Promenade';box('Quay dressed stone foundation',(0,-.85,-.33),(16.4,10.5,.7),dark)
for row in range(35):
 y=-5.95+row*.303
 for i in range(21):
  x=-8.2+i*.8+(.4 if row%2 else 0);x1=max(-8.2,x-.395);x2=min(8.2,x+.395)
  if x2>x1:box('Individually jointed paving',((x1+x2)/2,y,.025),(x2-x1,.291,.055),random.choice(stone))
for j in range(27):
 x=-7.9+j*.612;box('Stone quay edge',(x,-6.04,-.12),(.59,.43,.32),random.choice(stone))
box('Quiet tidal foreground',(0,-7.85,-.63),(16.4,3.65,.12),water)
for i in range(100):
 x=random.uniform(-8,8);y=random.uniform(-9.4,-6.27);w=min(random.uniform(.065,1),8.16-abs(x));v=[(x-w,y,-.563),(x-w*.25,y+.017,-.555),(x+w,y+.015,-.563),(x-w*.22,y-.007,-.562)];msh('Tidal glints',v,[(0,1,2,3)],ripple)
for x in [-7.4,-3.9,.6,4.8,7.6]:
 beam('Turned mooring posts',(x,-5.86,.05),(x,-5.86,.46),.16,iron,12);beam('Bollard heads',(x,-5.86,.42),(x,-5.86,.49),.224,iron,12);beam('Foot bolts',(x,-5.86,.04),(x,-5.86,.12),.23,brass,12)
# Three adjoining gabled halls, center taller; fronts y=-2
for j,cx in enumerate([-4.7,0,4.7]):
 group=['West hall','Central market','East hall'][j];W=4.7;e=3.66 if j!=1 else 4.47;ridge=e+(1.12 if j!=1 else 1.42);front=-1.85;back=3.57
 box('Recessed masonry shell',(cx,.98,1.62),(W-.06,5.08,3.12),pales[0]);box('Indoor darkness',(cx,front+.15,1.67),(W-.17,.13,2.87),dark)
 # Front corners/trim & end gable framing
 for end in [-1,1]:
  x=cx+end*(W/2-.115);box('Timber post',(x,front, e/2),(.19,.25,e),wood);box('Iron foot',(x,front-.025,.24),(.22,.28,.39),iron)
 for y in [front+.025,back-.025]:
  poly('Gabled end',[(cx-W/2,y,e-.05),(cx+W/2,y,e-.05),(cx,y,ridge)],.12,pales[2])
 for k in range(14):
  zz=3.025+k*.145
  if zz>e+.03:break
  box('Overlapping cedar clapboard',(cx,front+.012,zz),(W-.16,.145,.132),random.choice(pales))
 if j==2:
  for k in range(25):
   zz=.16+k*.14;box('Side clapboard',(cx+W/2-.01,.90,zz),(.13,5.5,.143),random.choice(pales))
  for yy in [0,1.49,2.92]:
   box('Deep side window frame',(cx+W/2+.06,yy,1.87),(.16,1.27,1.66),wood);box('Side glazing',(cx+W/2+.149,yy,1.87),(.042,1.12,1.51),glass)
   for dy in [-.45,0,.45]:box('Side muntin',(cx+W/2+.179,yy+dy,1.85),(.05,.05,1.5),pale)
   box('Side sash',(cx+W/2+.181,yy,1.87),(.05,1.11,.045),pale)
 # Pitch metal panels (3D edges), standing seams along slopes and ridge
 for sign in (-1,1):
  x0=cx;x1=cx+sign*(W/2+.11);z0=ridge+.1;z1=e+.04;y0=front-.33;y1=back+.28
  vs=[(x0,y0,z0),(x1,y0,z1),(x1,y1,z1),(x0,y1,z0),(x0,y0,z0-.087),(x1,y0,z1-.087),(x1,y1,z1-.087),(x0,y1,z0-.087)]
  msh('Weathered zinc roof',vs,[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],roof)
  for yy in [front-.32+i*.31 for i in range(20)]:beam('Standing copper roof seams',(x0,yy,z0+.017),(x1,yy,z1+.017),.015,seam,6)
  for yy in [y0-.011,y1+.01]:beam('Wood bargeboard',(x0,yy,z0+.032),(x1,yy,z1+.032),.081,pale,6)
 beam('Ridge cap',(cx,y0-.04,z0+.04),(cx,y1+.04,z0+.04),.077,seam,10)
 # Gable fanlight, triangle pairs
 for a in [-1,1]:
  pts=[(cx+a*.09,front-.07,e+.12),(cx+a*(1.47 if j==1 else 1.30),front-.07,e+.12),(cx+a*.09,front-.07,ridge-.19)];poly('Recessed gable glazing',pts,.045,glass)
  beam('Gable clerestory strut',(cx+a*.09,front-.10,ridge-.19),(cx+a*1.3,front-.10,e+.12),.033,pale)
 for xx in [-.80,-.42,0,.42,.8]:
  hh=(ridge-e-.40)*(1-abs(xx)/1.4);box('Clerestory mullion',(cx+xx,front-.11,e+.125+hh/2),(.042,.055,max(.02,hh)),pale)
 # Display or center doors behind substantial recessed frames
 if j!=1:
  box('Worn kiosk sill',(cx,front-.16,.94),(4.04,.48,.14),wood)
  for k in range(5):
   x=cx-1.64+.82*k;box('Set-back sash',(x,front+.066,1.95),(.776,.045,1.81),glass if k%3 else lit);box('Slender transom',(x,front-.06,2.36),(.80,.08,.061),pale)
  for k in range(6):box('Display mullion',(cx-2.057+.822*k,front-.015,1.94),(.087,.16,1.98),wood)
  for k in range(15):box('Stall wainscot',(cx-1.90+k*.273,front-.035,.48),(.256,.16,.78),random.choice(pales))
 else:
  for a in [-1,1]:
   x=cx+a*.63;box('Double entry timber surround',(x,front-.012,1.45),(1.20,.23,2.79),iron);box('Set back long door glass',(x,front-.143,1.71),(.99,.018,1.78),glass);box('Brass door kickplate',(x,front-.147,.28),(1.01,.025,.28),brass);beam('Door brass pull',(x-a*.38,front-.224,1.02),(x-a*.38,front-.224,1.40),.029,brass)
  for a in [-1,1]:
   x=cx+a*1.69;box('Sidelight frame',(x,front,1.49),(.64,.17,2.73),wood);box('Sidelight glass',(x,front-.1,1.49),(.48,.019,2.57),lit);box('Sidelight mullion',(x,front-.14,1.52),(.54,.04,.055),pale)
 # Stripe geometry over shop awnings ; lower sign on front of hem
 edge=-3.14 if j!=1 else -2.85
 h=3.17 if j!=1 else 3.31;zout=h-.39;za=h+.05
 for k in range(17):
  xl=cx-2.15+k*4.3/17;xr=xl+4.3/17-.003;mm=(red if k%2==0 else canvas) if j!=1 else seam
  v=[(xl,front-.07,za),(xr,front-.07,za),(xr,edge,zout),(xl,edge,zout),(xl,edge,zout-.14),(xr,edge,zout-.14)];msh('Striped fabric roof' if j!=1 else 'Entry canopy',v,[(0,3,2,1),(3,4,5,2)],mm)
 for x in [cx-2.05,cx+2.05]:
  beam('Awning arms',(x,front-.10,h-.85),(x,edge+.05,zout-.02),.025,brass)
 if j!=1:
  box('Enamel fascia',(cx,front-.114,e-.24),(3.85,.11,.44),iron)
  text('Seafood section name',['OYSTER BAR','','DAY BOATS'][j],cx,front-.182,e-.24,.265,cream)
 else:
  box('Signboard',(cx,front-.166,3.92),(4.16,.17,.62),iron);box('Gilt sign rule',(cx,front-.258,3.65),(3.91,.023,.018),brass)
  text('Market identity','TIDELINE',cx,front-.276,3.95,.48,cream)
  text('Secondary sign','FISH  HALL   /   EST.  1936',cx,front-.277,3.69,.105,cream)
 # Arcade lamps
 for xx in [cx-2.12,cx+2.12]:
  beam('Lamp arms',(xx,front-.13,2.82),(xx,front-.40,2.82),.024,brass);beam('Lamp sleeve',(xx,front-.40,2.67),(xx,front-.40,2.81),.064,iron);ellipt('Dock lamps',xx,front-.40,2.59,.102,.102,.125,honey)
# Display counters, ice and silvery fish; two distinct stall fronts
group='Fishmongers counters'
for cx in [-4.7,4.7]:
 box('Seafood counter box',(cx,-2.50,.70),(3.53,.91,.94),iron)
 for d in [-1,1]:box('Visible counter end',(cx+d*1.73,-2.5,.78),(.09,.99,.74),wood)
 for k in range(19):box('Narrow cedar counter boards',(cx-1.62+k*.18,-2.995,.70),(.153,.04,.74),wood)
 for t in [-1.12,0,1.12]:
  x=cx+t;box('Stainless display basin',(x,-2.51,1.20),(1.06,.83,.15),chrome);box('Mounded ice',(x,-2.511,1.28),(.995,.75,.044),ice)
  for row in range(3):
   for col in range(2):fish('Fresh market catch',x-.23+col*.48,-2.74+row*.23,1.36,.62,fishm[(int(cx>0)+row//2)%2])
  for l in range(17):
   xx=x+random.uniform(-.47,.47);yy=-2.51+random.uniform(-.35,.35);a=random.uniform(.018,.039);ellipt('Crushed ice',xx,yy,1.311,a,a*.88,a*.84,ice)
 for t in [-1.15,1.15]:
  box('Slate pricecard',(cx+t,-2.94,1.45),(.43,.019,.20),black);text('Chalk price','DAILY',cx+t,-2.953,1.46,.065,pale)
# Fish shaped enamel side hanging sign faces street
group='Hanging signs and props'
beam('Hanging sign arm',(6.76,-1.96,3.23),(7.72,-1.96,3.23),.044,iron);beam('Hanging iron diagonal',(6.82,-1.96,2.93),(7.42,-1.96,3.23),.025,brass)
for xx in [7.19,7.62]:beam('Chain',(xx,-1.96,3.23),(xx,-1.96,2.94),.012,brass)
fish('Fish silhouette shingle',7.4,-1.96,2.78,1.33,brass)
for xx in [-2.85,2.85]:
 for zz in [.25,.40,.55]:box('Crate slats',(xx,-3.36,zz),(.71,.07,.10),wood);box('Crate rear',(xx,-2.94,zz),(.71,.055,.10),wood)
 for side in [-1,1]:box('Crate ends',(xx+side*.34,-3.15,.4),(.055,.46,.46),wood)
 for j in range(3):fish('Crate contents',xx,-3.3+.15*j,.57,.71,fishm[0])
# A-board menu, hand-set lines, feet
for sx in [-.34,.34]:
 beam('Menu easel',(-1.72+sx,-3.15,.07),(-1.72+sx,-2.94,1.41),.045,wood,6);beam('Easel back',(-1.72+sx,-2.72,.07),(-1.72+sx,-2.94,1.41),.035,wood,6)
box('Freestanding slate',(-1.72,-3.10,.86),(.78,.065,1.),black)
for i,st in enumerate(['TODAY','OYSTERS','SOLE','MACKEREL']):text('Market chalk menu',st,-1.72,-3.145,1.16-i*.175,.125 if i==0 else .085,pale)
# Make geometry batches with world-planar UV preserving wood grain
for (grp,n,mname),(vs,fs) in D.items():
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new(n,me);sc.collection.objects.link(ob);ob.data.materials.append(bpy.data.materials[mname]);ob['art_group']=grp
 if mname==wood.name:
  uv=me.uv_layers.new(name='Grain');verts=me.vertices
  for pl in me.polygons:
   no=pl.normal
   for ix in pl.loop_indices:
    p=verts[me.loops[ix].vertex_index].co
    uv.data[ix].uv=( (p.y if abs(no.x)>.7 else p.x)/2.41, (p.y if abs(no.z)>.7 else p.z)/.57)
# convert original labels to mesh for fully editable polygon export
for ob in list(sc.objects):
 if ob.type=='FONT':
  bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.convert(target='MESH');ob.select_set(False)
# Add authorized promenade bicycle as set dressing, kept at source proportions.
bpy.ops.import_scene.gltf(filepath=str(P/'sources/bicicleta.glb'))
bikes=list(bpy.context.selected_objects); vs=[o.matrix_world@v.co for o in bikes if o.type=='MESH' for v in o.data.vertices]
if not vs:raise Exception('bike import failed')
lo=Vector([min(v[k] for v in vs) for k in range(3)]);hi=Vector([max(v[k] for v in vs) for k in range(3)])
from mathutils import Matrix
center=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));factor=1.55/max(hi.x-lo.x,hi.y-lo.y)
T=Matrix.Translation(Vector((3.02,-3.7,.07)))@Matrix.Rotation((-.28 if hi.x-lo.x>hi.y-lo.y else pi/2-.28),4,'Z')@Matrix.Diagonal(Vector((factor,factor,factor,1)))@Matrix.Translation(-center)
for ob in bikes:
 if not ob.parent:ob.matrix_world=T@ob.matrix_world
 ob['attribution']='Kayque Rotondo and Cláudia Dias Roxinol / CC0'
# Reorganise into named collections
for ob in list(sc.objects):
 name=ob.get('art_group','Signs or CC0 bicycle'); col=bpy.data.collections.get(name) or bpy.data.collections.new(name)
 if col.name not in sc.collection.children:sc.collection.children.link(col)
 for oc in list(ob.users_collection):oc.objects.unlink(ob)
 col.objects.link(ob)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(P/'Tideline.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False,export_texcoords=True)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(n,kind,loc,p,col,en,size):
 da=bpy.data.lights.new(n,kind);o=bpy.data.objects.new(n,da);sc.collection.objects.link(o);o.location=loc;aim(o,p);da.energy=en;da.color=col;
 if kind=='AREA':da.shape='DISK';da.size=size
 else:da.angle=size
 return o
sun=lamp('Sun at opening time','SUN',(-9,-13,16),(0,0,0),(1,.84,.65),3,.055)
fill=lamp('Softbox sky','AREA',(7,-8,10),(0,-1,0),(.62,.82,1),980,10)
world=bpy.data.worlds.new('Coastal studio sky');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.51,.68,.72,1);bg.inputs[1].default_value=.48
for x in [-4.7,0,4.7]:lamp('Warm service lights','AREA',(x,-1.82,2.9),(x,-3.1,.75),(1,.64,.33),35,2)
cam=bpy.data.cameras.new('Architectural camera');co=bpy.data.objects.new('Architectural camera',cam);sc.collection.objects.link(co);sc.camera=co;cam.type='ORTHO';cam.ortho_scale=21.65;co.location=(12,-24,11.6);aim(co,(0,-1.75,1.82))
sc.render.engine='CYCLES';sc.cycles.samples=40;sc.cycles.use_denoising=False;sc.render.resolution_x=1160;sc.render.resolution_y=770;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=2;sc.view_settings.view_transform='AgX'
sc.render.filepath=str(P/'01-Quayside.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'Tideline.blend'),compress=True);bpy.ops.render.render(write_still=True)
cam.type='PERSP';cam.lens=38;co.location=(4.5,-11.9,2.78);aim(co,(.65,-1.85,2.31));sc.render.resolution_x=1180;sc.render.resolution_y=710;bg.inputs[0].default_value=(.27,.39,.53,1);bg.inputs[1].default_value=.53;sun.data.energy=1.43;sun.data.color=(1,.67,.43);fill.data.energy=650
sc.render.filepath=str(P/'02-From-the-counter.jpg');bpy.ops.render.render(write_still=True)
