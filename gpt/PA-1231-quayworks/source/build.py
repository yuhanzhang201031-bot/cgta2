"""Blue Kiln Quayside. Static, fictional civilian art. No navigation, transportation operations or gameplay."""
import bpy, math, random, json, hashlib
from pathlib import Path
from mathutils import Vector,Matrix
from math import sin,cos,pi
P=Path(__file__).resolve().parent.parent; S=P/'source/assets'; R=P/'renders'
rng=random.Random(54031)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def group(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
def move(o,c): 
 for prev in list(o.users_collection):prev.objects.unlink(o)
 c.objects.link(o)
def load(fn):
 old=set(bpy.data.objects);bm=set(bpy.data.materials);bpy.ops.import_scene.gltf(filepath=str(S/fn));return [o for o in bpy.data.objects if o not in old],set(bpy.data.materials)-bm
def count(objs):
 n=0
 for o in objs:
  if o.type=='MESH':o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return n
assets={}; groups={}
def add(fn,label,xyz,ang=0,scale=1,remove=()):
 raw,mats=load(fn);n=count(raw);meshes=[o for o in raw if o.type=='MESH'];members=[];removed=[];c=group(label);root=bpy.data.objects.new(label+' | origin',None);c.objects.link(root)
 for o in meshes:
  if o.name.startswith(remove): removed.append(o.name);continue
  w=o.matrix_world.copy();o.parent=root;o.matrix_world=w;move(o,c);o['source_file']=fn;members.append(o)
 for o in raw:
  if o not in members:bpy.data.objects.remove(o,do_unlink=True)
 root.location=xyz;root.rotation_euler.z=math.radians(ang);root.scale=(scale,)*3;bpy.context.view_layer.update()
 v=[o.matrix_world@Vector(p) for o in members for p in o.bound_box]
 bounds=[[round(f(vv[i] for vv in v),5) for i in range(3)] for f in [min,max]]
 assets[label]={'file':fn,'sha256':sha(S/fn),'import_triangles_before_scene_crop':n,'retained_triangles':count(members),'retained_meshes':len(members),'removed_scene_only_display_geometry':removed,'position_visual_units':xyz,'rotation_Z':ang,'scale':scale,'bounds':bounds};groups[label]=(c,mats)
 return c
# Independent copy/composition, old source GLBs not changed. Preserve all facade geometry, exclude independent display bases.
add('NorthFold-LOD0.glb','NorthFold civilian warehouse',(-4.0,12.5,0),0,1,('LOD0 / Yard apron',))
add('Rivet-Works.glb','Rivet civic workshop gallery',(25.0,9.1,0),0,1,('Forecourt pavers','Joint in pavement'))
add('Tideline.glb','Tideline waterfront shops',(-34.7,7.5,-.025),0,1,('Quay dressed stone foundation','Individually jointed paving','Stone quay edge','Quiet tidal foreground','Tidal glints','Turned mooring posts','Bollard heads','Foot bolts'))
# Sideward and backward offset shop fronts for distant street termination.
add('Rill.glb','Rill shop far west',(-52.,18.2,0),12,1,('Modular sidewalk tile','Street curb','Paver groove'))
add('Loom.glb','Loom shop far west',(-44.5,19.78,0),12,1,('Modular sidewalk tile','Street curb','Paver groove'))
# One separate street façade at the opposite end (reused Rill, not new identity).
add('Rill.glb','Rill far east reuse',(47.1,18.0,0),-9,1,('Modular sidewalk tile','Street curb','Paver groove'))
# Organic scene background. Tree source parts retain local appearance. No new external sources.
foliage=group('Reused CC0-MIT CreekGarden vegetation');trees={};treerecords=[]
for fn in ['CreekGarden_LOD1.glb','CreekGarden_LOD2.glb']:
 raw,_=load(fn)
 for name in ['River_Ash','Park_Oak','Slender_Ash']:
  o=[a for a in raw if a.type=='MESH' and a.name.startswith(name)]
  vs=[a.matrix_world@Vector(v) for a in o for v in a.bound_box]
  low=Vector((min(p.x for p in vs),min(p.y for p in vs),min(p.z for p in vs)));hi=Vector((max(p.x for p in vs),max(p.y for p in vs),max(p.z for p in vs)))
  trees[(fn,name)]=([(a.data,a.matrix_world.copy()) for a in o],Vector(((low.x+hi.x)/2,(low.y+hi.y)/2,low.z)),hi.z-low.z,count(o))
 for o in raw:bpy.data.objects.remove(o,do_unlink=True)
def tree(x,y,h,far=False,z=0):
 fn='CreekGarden_LOD2.glb' if far else 'CreekGarden_LOD1.glb';name=rng.choice(['River_Ash','Park_Oak','Slender_Ash'])
 m,anchor,H,tri=trees[(fn,name)];s=h/H;rot=rng.uniform(0,2*pi);T=Matrix.Translation(Vector((x,y,z)))@Matrix.Rotation(rot,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-anchor)
 for i,(data,w) in enumerate(m):
  o=bpy.data.objects.new('%s %03i/%i'%(name,len(treerecords),i),data);foliage.objects.link(o);o.matrix_world=T@w;o['source_file']=fn
 treerecords.append({'file':fn,'species':name,'sha256':sha(S/fn),'position':(x,y,z),'height':h,'triangles':tri})
for x,y,h in [(-24.1,3.8,4.7),(-21.0,21.6,5.5),(14.7,7,5.9),(15.8,21.6,4.8),(38.6,8.1,5.3),(-50.5,2.8,4.5),(43.5,4.5,5.0),(-17.8,-6.3,3.7),(32.4,-6.2,3.8)]:tree(x,y,h)
for i in range(30):
 x=-64+i*4.4+rng.uniform(-1,1);y=31+rng.uniform(-2,7);tree(x,y,rng.uniform(5.0,9),True)
for i in range(41):
 x=-100+i*5.0+rng.uniform(-1.2,1.2);y=42+rng.uniform(-3.2,4.1);tree(x,y,rng.uniform(5.8,9.5),True)
# CC0 street lamp model retained at single-source scale adapted to visual pedestrian size.
lamps=group('Inherited CC0 street lamps');raw,_=load('poste_luz.glb');meshes=[o for o in raw if o.type=='MESH'];vs=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box];h=max(p.z for p in vs)-min(p.z for p in vs);base=min(p.z for p in vs)
lampdata=[(o.data,o.matrix_world.copy()) for o in meshes];lamptri=count(meshes);lamp_positions=[-45,-30,-11,6,23,43]
for i,x in enumerate(lamp_positions):
 T=Matrix.Translation(Vector((x,-6.2,.07)))@Matrix.Rotation(pi/2,4,'Z')@Matrix.Diagonal((3.6/h,3.6/h,3.6/h,1))@Matrix.Translation(Vector((0,0,-base)))
 for data,w in lampdata:
  o=bpy.data.objects.new('CC0 promenade lamp %02d'%i,data);lamps.objects.link(o);o.matrix_world=T@w;o['source_file']='poste_luz.glb'
for o in raw:bpy.data.objects.remove(o,do_unlink=True)
surface=group('Original continuous waterfront ground');rail=group('Original decorative public railing');back=group('Original fictional distant scenery');decor=group('Original civic fixtures');lights=group('Photography illumination and camera')
def mat(n,c,r=.69,metal=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*c,1);b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=metal;return m
def mottled(n,c,scale,bump=.016,r=.78):
 m=mat(n,c,r);nt=m.node_tree;b=nt.nodes.get('Principled BSDF');tc=nt.nodes.new('ShaderNodeTexCoord');nn=nt.nodes.new('ShaderNodeTexNoise');nn.inputs['Scale'].default_value=scale;nn.inputs['Detail'].default_value=2.7;nt.links.new(tc.outputs['Object'],nn.inputs['Vector']);ra=nt.nodes.new('ShaderNodeValToRGB');ra.color_ramp.elements[0].color=(*(v*.63 for v in c),1);ra.color_ramp.elements[1].color=(*(v*1.24 for v in c),1);nt.links.new(nn.outputs['Fac'],ra.inputs[0]);nt.links.new(ra.outputs[0],b.inputs['Base Color']);bu=nt.nodes.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.26;bu.inputs['Distance'].default_value=bump;nt.links.new(nn.outputs['Fac'],bu.inputs['Height']);nt.links.new(bu.outputs[0],b.inputs['Normal']);return m
stones=[mottled('Pavers / flecked limestone %i'%i,(.36+i*.013,.343+i*.013,.304+i*.012),17,.012) for i in range(5)]
grout=mottled('Pavement recessed seams',(.145,.15,.142),13,.012);curb=mottled('Continuous cut granite edging',(.39,.415,.397),12,.013)
earth=mottled('Soil below the root planting',(.09,.071,.052),8,.018);green=mottled('Surrounding verge',(.108,.159,.08),1.1,.035)
seawall=[mottled('Salt-marked grey stone %i'%i,(.25+i*.022,.283+i*.016,.273+i*.015),5.5,.035) for i in range(5)]
wall_dark=mottled('Shaded seawall mortar',(.09,.12,.115),7,.026)
rust=mat('Patinated marine railing iron',(.058,.112,.116),.48,.62);iron=mat('Recessed bronze base flanges',(.115,.126,.115),.52,.65);wood=mottled('Warm weathered cedar seat',(.29,.18,.098),24,.017,.67)
paint=mottled('Worn ivory street seam',(.53,.53,.45),20,.006,.79)
# Existing original road albedo and roughness, cropped unmarked corner (preserved input hashes).
road=mat('Morrow Road aggregate texture, display plane',(.11,.12,.12),.76);nt=road.node_tree;b=nt.nodes.get('Principled BSDF');tc=nt.nodes.new('ShaderNodeTexCoord');sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(tc.outputs['Object'],sep.inputs[0]);uv=nt.nodes.new('ShaderNodeCombineXYZ')
for a in ['X','Y']:
 q=nt.nodes.new('ShaderNodeMath');q.operation='MULTIPLY';q.inputs[1].default_value=.12;nt.links.new(sep.outputs[a],q.inputs[0]);f=nt.nodes.new('ShaderNodeMath');f.operation='FRACT';nt.links.new(q.outputs[0],f.inputs[0]);v=nt.nodes.new('ShaderNodeMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=.32;v.inputs[2].default_value=.075;nt.links.new(f.outputs[0],v.inputs[0]);nt.links.new(v.outputs[0],uv.inputs[a])
imgs={}
for fn,slot in [('road-albedo.jpg','Base Color'),('road-rough.jpg','Roughness')]:
 tx=nt.nodes.new('ShaderNodeTexImage');tx.image=bpy.data.images.load(str(S/fn));tx.image.pack()
 if slot=='Roughness':tx.image.colorspace_settings.name='Non-Color'
 nt.links.new(uv.outputs[0],tx.inputs['Vector']);nt.links.new(tx.outputs['Color'],b.inputs[slot]);imgs[fn]=tx.image
b.inputs['Coat Weight'].default_value=.17;b.inputs['Coat Roughness'].default_value=.3
# PA37-v2 original unique normal and roughness data are reused only as decorative surface.
water=mat('PA37-v2 gray-teal water, visual surface',(.046,.108,.119),.21);nt=water.node_tree;b=nt.nodes.get('Principled BSDF');b.inputs['IOR'].default_value=1.333;b.inputs['Coat Weight'].default_value=.56;b.inputs['Coat Roughness'].default_value=.12
tc=nt.nodes.new('ShaderNodeTexCoord');normal=nt.nodes.new('ShaderNodeTexImage');normal.image=bpy.data.images.load(str(S/'Sea-unique-normal.jpg'));normal.image.colorspace_settings.name='Non-Color';normal.image.pack();rough=nt.nodes.new('ShaderNodeTexImage');rough.image=bpy.data.images.load(str(S/'Sea-unique-rough.jpg'));rough.image.colorspace_settings.name='Non-Color';rough.image.pack();nt.links.new(tc.outputs['UV'],normal.inputs['Vector']);nt.links.new(tc.outputs['UV'],rough.inputs['Vector']);nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.57;nt.links.new(normal.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],b.inputs['Normal']);mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs['To Min'].default_value=.16;mr.inputs['To Max'].default_value=.33;nt.links.new(rough.outputs['Color'],mr.inputs['Value']);nt.links.new(mr.outputs['Result'],b.inputs['Roughness'])
nv=nt.nodes.new('ShaderNodeVectorMath');nv.operation='MULTIPLY';nv.inputs[1].default_value=(.27,1.9,1);nt.links.new(tc.outputs['Object'],nv.inputs[0]);noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=1.9;noise.inputs['Detail'].default_value=3.2;noise.inputs['Roughness'].default_value=.68;nt.links.new(nv.outputs[0],noise.inputs['Vector']);micro=nt.nodes.new('ShaderNodeBump');micro.inputs['Strength'].default_value=.27;micro.inputs['Distance'].default_value=.021;nt.links.new(noise.outputs['Fac'],micro.inputs['Height']);nt.links.new(nm.outputs['Normal'],micro.inputs['Normal']);nt.links.new(micro.outputs[0],b.inputs['Normal'])
# Batched new art only; remain independently editable by material + object class.
parts={}
def append(n,vs,fs,m,c=surface):
 v,f=parts.setdefault((c,n,m),([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+j for j in q) for q in fs)
def box(n,xyz,dims,m,c=surface):
 x,y,z=xyz;a,d,h=[v/2 for v in dims];v=[(x+i*a,y+j*d,z+k*h) for k in(-1,1) for j in(-1,1) for i in(-1,1)];append(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m,c)
def plane(n,x0,x1,y0,y1,z,m,c=surface):
 append(n,[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],[(0,1,2,3)],m,c)
def pipe(n,p,q,r,m,c=rail,N=12):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.01:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(v+r*(a*cos(j*2*pi/N)+b*sin(j*2*pi/N))) for v in [p,q] for j in range(N)];f=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)];append(n,v,f,m,c)
# Visual composition surface. No real location represented.
box('Continuous quay solid substrate',(0,28,-.49),(135,74,.92),wall_dark)
plane('Subtle street aggregate',-66,66,-4.85,.65,.014,road)
plane('Paved apron under all buildings',-66,66,.72,26.8,.017,grout)
plane('Water-edge pedestrian paving underlay',-66,66,-8.93,-5.0,.060,grout)
plane('Continuous verge underfill',-280,280,-8.9,390,-.085,green,back)
# paved area: shallow running bond stone tiles. Avoid concealed extra surfaces on distant ground.
for a,d,z in [(-8.94,-5.02,.085),(.72,9.20,.031)]:
 for iy in range(math.ceil((d-a)/.57)):
  b0=a+iy*.57+.012;b1=min(d,b0+.545)
  for ix in range(132):
   x0=-66+.5*(iy%2)+ix;x1=min(66,x0+.978)
   if x1>x0 and b1>b0:plane('Exposed running bond promenade pavers',x0,x1,b0,b1,z,rng.choice(stones))
for y in [-8.97,-4.96,.70]:
 for i in range(132):box('Granite kerb edge',(-65.5+i,y,.045),(.984,.18,.125),curb)
for x in range(-62,65,8):box('Subtle broken surface line',(x,-2.1,.025),(2.4,.085,.009),paint)
# Rubble-grain lower face and running-bond seawall texture dimensional geometry.
box('Continuous dark bedding behind facing blocks',(0,-9.10,-.79),(132,.34,1.68),wall_dark)
for k in range(4):
 for i in range(88):
  lo=max(-66,-66+i*1.5+.75*(k%2));hi=min(66,-66+(i+1)*1.5+.75*(k%2))
  if hi-lo<.05:continue
  box('Staggered aged stone face',((lo+hi)/2,-9.31,-1.37+k*.375),(hi-lo-.018,.30,.350),rng.choice(seawall))
for i in range(88):
 box('Overhanging coping',(i*1.5-65.25,-9.22,.016),(1.481,.54,.24),curb)
# Railings are static generic aesthetic fixtures, not engineering or safety drawings.
for i in range(67):
 x=-65+2*i
 pipe('Static decorative cast posts',(x,-8.77,.10),(x,-8.77,1.14),.052,rust)
 pipe('Small post caps',(x,-8.77,1.12),(x,-8.77,1.18),.070,iron)
 box('Visual base foot',(x,-8.77,.124),(.17,.18,.07),iron,rail)
for y,z,r in [(-8.77,1.13,.043),(-8.77,.65,.028),(-8.77,.31,.023)]:
 pipe('Continuous rail trim',(-65,y,z),(67,y,z),r,rust)
# Land-facing decorative seating and plants, located away from original objects.
for x in [-39,-23,-3,16,37,53]:
 y=-7.70
 for off in [-.80,.80]:
  pipe('Bench legs',(x+off,y-.22,.10),(x+off,y-.22,.6),.054,iron,decor)
  pipe('Bench back supports',(x+off,y+.2,.10),(x+off,y+.2,1.01),.049,iron,decor)
 for i in range(5):box('Bench seat slats',(x,y-.22+.098*i,.57),(2.04,.083,.065),wood,decor)
 for i in range(3):box('Bench back slats',(x,y+.235,.75+i*.092),(2.04,.066,.078),wood,decor)
for x,y in [(-17.8,-6.3),(32.4,-6.2),(-24.1,3.8),(14.7,7),(38.6,8.1),(-50.5,2.8),(43.5,4.5)]:
 box('Decorative rectangular tree setting',(x,y,.07),(2.25,1.65,.14),earth,decor)
 for off in [-1,1]:
  box('Stone planter curb',(x+off*1.16,y,.12),(.13,1.9,.18),curb,decor)
  box('Stone planter curb',(x,y+off*.9,.12),(2.2,.13,.18),curb,decor)
# Single continuous landscape surface (fictional, static). No arbitrary suspended ridge edges.
m=mottled('Distant land / mottled foliage colors',(.100,.157,.094),.31,.025,.89)
vs=[];rows=91;cols=141
for iy in range(rows):
 y=28+iy*3.9
 for ix in range(cols):
  x=-280+ix*4.0
  rise=max(0,min(1,(y-48)/29))
  ridge=(15+6*sin(x/24+.8)+4*cos(x/15.7)+2*sin(x/8.4+.7))*math.exp(-((y-92-7*sin(x/38))/29)**2)
  distant=(23+7*sin(x/35+1.9)+4*cos(x/19.4+2)+2.7*cos(x/11.4))*math.exp(-((y-169-17*cos(x/54))/49)**2)
  furrow=1.55*sin(x/8+y/23)*cos(y/11+x/19)+.64*cos(x/4.9-y/14.8)
  zz=.005+rise*(max(0,ridge)+max(0,distant)+furrow)
  vs.append((x,y,zz))
fs=[(iy*cols+ix,iy*cols+ix+1,(iy+1)*cols+ix+1,(iy+1)*cols+ix) for iy in range(rows-1) for ix in range(cols-1)]
append('Distant layered hillside visual',vs,fs,m,back)
# Shaded sea plane mapped to previously authored, static water image. Small-scale ripples are decorative.
plane('One continuous visual water surface',-170,170,-155,-9.48,-.71,water)
for (coll,n,m),(v,f) in parts.items():
 md=bpy.data.meshes.new(n);md.from_pydata(v,[],f);md.update();o=bpy.data.objects.new(n,md);coll.objects.link(o);o.data.materials.append(m)
 if m==water:
  uv=md.uv_layers.new(name='Art normal orientation')
  for i,l in enumerate(md.loops):
   pos=md.vertices[l.vertex_index].co;uv.data[i].uv=((pos.x+170)/340,(pos.y+155)/145.52)
 if n.startswith('Distant layered'):
  for p in md.polygons:p.use_smooth=True
# Light and art direction. Views #1 and #2 are matching broad views, #3 viewer-height detail.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(n,typ,loc,target,c,e,size):
 d=bpy.data.lights.new(n,typ);o=bpy.data.objects.new(n,d);lights.objects.link(o);o.location=loc;aim(o,target);d.color=c;d.energy=e
 if typ=='AREA':d.shape='DISK';d.size=size
 if typ=='SUN':d.angle=size
 return o
sun=lamp('Sun', 'SUN',(-35,-29,21),(0,0,0),(1,.84,.68),2.8,.075)
fill=lamp('Wide sky bounce','AREA',(5,-22,24),(0,4,1),(.78,.88,1),3300,32)
warmlamps=[]
for x in lamp_positions:warmlamps.append(lamp('Promenade amber light','AREA',(x,-6.2,3.31),(x,-7,.1),(1,.68,.40),0,.43))
for x,y,z in [(-12.0,5.2,4.35),(-4,5.2,4.35),(4,5.2,4.35),(-35,3.3,2.5),(-30,3.3,2.5),(18,3.1,3.0),(24,3.1,3),(31,3.1,3.0)]:
 warmlamps.append(lamp('Window / sheltered warm light','AREA',(x,y,z),(x,y-2.6,0.4),(1,.55,.27),0,1.3))
# User-editable three states. No animation or simulation.
world=bpy.data.worlds.new('Art directed coastal light');world.use_nodes=True;sc.world=world;nd=world.node_tree.nodes;lk=world.node_tree.links;bg=nd.get('Background');t=nd.new('ShaderNodeTexCoord');sep=nd.new('ShaderNodeSeparateXYZ');lk.new(t.outputs['Generated'] if False else t.outputs['Normal'],sep.inputs[0]);mp=nd.new('ShaderNodeMapRange');mp.inputs['From Min'].default_value=-.12;mp.inputs['From Max'].default_value=.68;lk.new(sep.outputs[2],mp.inputs['Value']);ramp=nd.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=0;ramp.color_ramp.elements[1].position=1;lk.new(mp.outputs['Result'],ramp.inputs[0]);lk.new(ramp.outputs[0],bg.inputs[0])
def worldstate(frame,low,high,strength):
 for e,col in zip(ramp.color_ramp.elements,[low,high]):e.color=(*col,1);e.keyframe_insert(data_path='color',frame=frame)
 bg.inputs[1].default_value=strength;bg.inputs[1].keyframe_insert('default_value',frame=frame)
def lightstate(frame,day):
 for o,energy,color in [(sun,2.65 if day else .36,(1,.83,.68) if day else (1,.44,.22)),(fill,2800 if day else 600,(.75,.87,1) if day else (.49,.67,1))]:
  o.data.energy=energy;o.data.color=color;o.data.keyframe_insert('energy',frame=frame);o.data.keyframe_insert('color',frame=frame)
 for i,o in enumerate(warmlamps):o.data.energy=(0 if day else (55 if i<len(lamp_positions) else 110));o.data.keyframe_insert('energy',frame=frame)
 # Existing illuminated materials retained but brighter at dusk. Original GLB hashes unchanged.
 for m in bpy.data.materials:
  if not m.use_nodes:continue
  b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
  if not b:continue
  if any(s in m.name for s in ['Warm office glass','Lit interior pane','Gallery warm cove lights','Lamp glass','Porcelain lamp','flor_amarela']):
   em=b.inputs['Emission Color'];es=b.inputs['Emission Strength']
   em.default_value=(1,.58,.27,1);em.keyframe_insert('default_value',frame=frame);es.default_value=(.17 if day else 1.6);es.keyframe_insert('default_value',frame=frame)
for f,day in [(1,True),(2,False),(3,False)]:
 lightstate(f,day);worldstate(f,(.54,.66,.76) if day else (.36,.23,.22),(.28,.48,.71) if day else (.064,.137,.265),.80 if day else .47)
co=bpy.data.cameras.new('Editable viewfinder');cam=bpy.data.objects.new('Viewfinder',co);lights.objects.link(cam);sc.camera=cam
for f,loc,at,lens in [(1,(5.0,-61.5,11.8),(-3,8.0,4.25),31),(2,(5.0,-61.5,11.8),(-3,8.0,4.25),31),(3,(31.8,-7.65,1.72),(10.0,3.6,2.35),26)]:
 cam.location=loc;aim(cam,at);co.lens=lens;cam.keyframe_insert('location',frame=f);cam.keyframe_insert('rotation_euler',frame=f);co.keyframe_insert('lens',frame=f)
co.clip_end=480;sc.frame_start=1;sc.frame_end=3
sc.render.engine='CYCLES';sc.cycles.use_denoising=False;sc.cycles.samples=48;sc.cycles.max_bounces=7;sc.cycles.transparent_max_bounces=10;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.resolution_x=1240;sc.render.resolution_y=720;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=95;sc.render.threads_mode='FIXED';sc.render.threads=4
# Save independent packed editable artifact then render actual source. 
sc.frame_set(1);bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'Blue-Kiln-Quayside.blend'),compress=True)
sourceinfo={'asset_placements':assets,'tree_placements':treerecords,'light_mesh_count':len(lamp_positions),'street_lamp_triangles_per_instance':lamptri,'source_asset_files':{p.name:sha(p) for p in S.glob('*')},'scene_meshes':len([o for o in sc.objects if o.type=='MESH']),'scene_mesh_triangles':count(sc.objects),'images':len([i for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE']),'frames':{'1':'day overview','2':'dusk overview matching camera','3':'dusk promenade viewer height'},'all_building_scale_one':all(a['scale']==1 for a in assets.values()),'new_building_count':0}
(P/'composition.json').write_text(json.dumps(sourceinfo,indent=2,ensure_ascii=False)+'\n')
for f,fn in [(1,'01-day-overview.jpg'),(2,'02-dusk-overview.jpg'),(3,'03-dusk-promenade.jpg')]:
 sc.frame_set(f);sc.render.filepath=str(R/fn);bpy.ops.render.render(write_still=True)
