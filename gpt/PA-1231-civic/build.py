import bpy, math, os, random, sys
from mathutils import Vector
from math import sin,cos,pi
ROOT=os.path.dirname(os.path.realpath(__file__))
os.chdir(ROOT)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; random.seed(1231)
S.render.engine='CYCLES'; S.cycles.samples=160; S.cycles.sample_clamp_indirect=1.9; S.cycles.max_bounces=5; S.cycles.use_denoising=False; bpy.context.preferences.filepaths.save_version=0
S.render.resolution_x=1120; S.render.resolution_y=710; S.render.resolution_percentage=100
S.render.image_settings.file_format='JPEG'; S.render.image_settings.quality=91
def node(m): return m.node_tree.nodes.get('Principled BSDF')
def mat(n,c,rough=.55,metal=0,em=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
 b=node(m);b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if em:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=em
 return m
paint=mat('Bottle green enamel',(.023,.14,.109),.34);ink=mat('Forest dark',(.016,.052,.047));mint=mat('Sage edge paint',(.16,.32,.23),.42)
cream=mat('Ivory limestone',(.73,.64,.50)); sand=mat('Buttered limestone',(.68,.47,.30));warm=mat('Soft chalk plaster',(.74,.65,.53))
sand2=mat('Limestone dressed',(.80,.64,.43)); wood=mat('Oiled walnut',(.24,.107,.042),.46);coral=mat('Brick oxide',(.36,.091,.044));terra=mat('Apricot clay body',(.69,.31,.15))
brass=mat('Satin brass',(.63,.41,.16),.32,.63);chrome=mat('Blackened metal',(.067,.070,.065),.40,.68); tin=mat('Weathered zinc',(.24,.29,.30),.45,.59)
pane=mat('Upper sash glass',(.054,.12,.15),.20,.46); glow=mat('Lantern',(.99,.60,.28),.23,0,3)
road=mat('Fine road asphalt',(.056,.062,.066),.72);grout=mat('Slab joints',(.15,.16,.16));pot=mat('Blue glazed stoneware',(.089,.28,.32),.22,.14);porc=mat('Warm porcelain',(.82,.75,.61),.25);leaf=mat('Laurel leaf',(.085,.19,.078))
bookcolors=[mat('Binding '+str(i),c) for i,c in enumerate([(.49,.20,.13),(.085,.27,.23),(.76,.63,.41),(.24,.38,.43),(.4,.33,.20),(.20,.21,.16),(.61,.40,.13)])]
tiles=[mat('Paving slab '+str(i),(.32+i*.020,.31+i*.021,.29+i*.022),.71) for i in range(6)]
parts={}; section='Street'
def poly(n,vs,fs,m):
 k=(section,n,m);v,f=parts.setdefault(k,([],[])); off=len(v);v.extend(vs);f.extend(tuple(off+j for j in face) for face in fs)
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(n,x,y,z,w,d,h,m):
 vs=[(x+i*w/2,y+j*d/2,z+k*h/2) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 poly(n,vs,F,m)
def extrusion(n,p,y,d,m):
 vs=[(x,yy,z) for yy in (y-d/2,y+d/2) for x,z in p];l=len(p)
 poly(n,vs,[tuple(range(l)),tuple(range(2*l-1,l-1,-1))]+[(i,i+l,(i+1)%l+l,(i+1)%l) for i in range(l)],m)
def lathe(n,x,y,z,profile,m,N=24):
 vs=[(x+r*cos(2*pi*i/N),y+r*sin(2*pi*i/N),z+h) for h,r in profile for i in range(N)];fs=[]
 for j in range(len(profile)-1):
  for i in range(N):fs.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
 fs.extend([tuple(reversed(range(N))),tuple(range((len(profile)-1)*N,len(profile)*N))])
 poly(n,vs,fs,m)
def text(n,msg,x,y,z,h,m):
 d=bpy.data.curves.new(n,'FONT');d.body=msg;d.size=h;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.004;d.bevel_depth=.001
 o=bpy.data.objects.new(n,d);S.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=(pi/2,0,0);o.data.materials.append(m)
def sphere(n,x,y,z,rx,ry,rz,m):
 vs=[(x+rx*cos(u*pi/6)*cos(i*pi/6),y+ry*cos(u*pi/6)*sin(i*pi/6),z+rz*sin(u*pi/6)) for u in range(-3,4) for i in range(12)]
 fs=[(j*12+i,j*12+(i+1)%12,(j+1)*12+(i+1)%12,(j+1)*12+i) for j in range(6) for i in range(12)]
 poly(n,vs,fs,m)
def beam(n,a,b,r,m):
 a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((1,0,0)) if abs(d.x)<.8 else Vector((0,1,0))).normalized();v=d.cross(u)
 vs=[tuple(p+r*(u*cos(i*pi/4)+v*sin(i*pi/4))) for p in (a,b) for i in range(8)]
 poly(n,vs,[tuple(reversed(range(8))),tuple(range(8,16))]+[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)],m)
# Ground: staggered natural paving, open expansion joints, drain and curb geometry
box('Road',0,-2.4,-.18,36,34,.20,road);box('Cement course',0,-1.02,-.04,13.1,2.24,.24,grout)
for row in range(4):
 for col in range(13):
  l=max(-6.54,-7.65+col*1.19+(row%2)*.59);r=min(6.54,-6.46+col*1.19+(row%2)*.59)
  if r-l>.08:box('Paving course '+str(row),(l+r)/2,-1.82+row*.515,.079,r-l-.013,.504,.037,random.choice(tiles))
for i in range(14):box('Sawn kerb',-6.30+i*.97,-2.20,-.008,.956,.247,.24,random.choice(tiles))
for x in [-4.8,3.9]:
 box('Drain frame',x,-2.43,-.073,.56,.23,.018,chrome)
 for j in range(13):box('Drain ribs',x-.246+j*.041,-2.43,-.058,.018,.21,.013,tin)
for x in [-9,-4.5,0,4.5,9]:box('Faded lane markings',x,-5.6,-.078,1.6,.072,.009,cream)
# Two structurally distinct shop enclosures with open-front display recesses
for mid,width,height,body,trim in [(-3.05,6.10,5.88,warm,cream),(3.05,6.10,5.44,terra,sand2)]:
 section='Folio' if mid<0 else 'Kiln'
 box('Back shell',mid,2.03,height/2,width,.24,height,body)
 for x in [mid-width/2+.09,mid+width/2-.09]:box('Return wall',x,1.0,height/2,.18,2.16,height,body)
 box('Interior shopfloor',mid,.94,.12,width,2.15,.095,wood)
 box('Interior ceiling',mid,1.03,3.18,width,2.02,.17,body)
 # distinct upper-window bays split solid wall physically around each opening
 a=mid-width/2;b=mid+width/2
 box('Spandrel',mid,.21,3.65,width,.49,.91,body)
 windowH=1.15 if mid<0 else .89;zb=4.10;zt=zb+windowH
 box('Above windows',mid,.21,(height+zt)/2,width,.49,height-zt,body)
 cur=a
 for wx in [mid-1.88,mid,mid+1.88]:
  hw=.64 if mid<0 else .74
  l=wx-hw;r=wx+hw
  box('Window piers',(cur+l)/2,.21,(zb+zt)/2,l-cur,.49,windowH,body);cur=r
  box('Recessed upper glazing',wx,.366,(zb+zt)/2,hw*2,.045,windowH,pane)
  for zz in (zb-.037,zt+.04):box('Stone window hoods',wx,-.074,zz,2*hw+.18,.31,.10,trim)
  for xx in (wx-hw+.04,wx,wx+hw-.04):box('Sash frames',xx,.309,(zb+zt)/2,.06,.09,windowH,ink if mid<0 else wood)
  box('Sash transom',wx,.307,zb+windowH*.62,hw*2,.09,.044,ink if mid<0 else wood)
 box('Window piers',(cur+b)/2,.21,(zb+zt)/2,b-cur,.49,windowH,body)
 for z,w,d,h,mm in [(height+.04,width+.12,.64,.12,trim),(height-.12,width+.02,.53,.09,body)]:box('Roofline',mid,.15,z,w,d,h,mm)
 box('Roof deck',mid,1.09,height+.02,width,1.99,.10,tin)
# Bookstore storefront; carved panels, recessed transoms and books visible through the opening.
section='Folio'
for x in [-5.87,-4.86,-2.49,-.23]:
 box('Fluted timber post',x,-.004,1.46,.20,.33,2.63,paint)
 for off in [-.048,.048]:box('Post flute',x+off,-.181,1.50,.018,.018,2.18,mint)
 box('Post capital',x,-.05,2.76,.30,.39,.17,paint)
for lo,hi in [(-4.74,-2.6),(-2.38,-.34)]:
 x=(lo+hi)/2
 box('Stall riser',x,.0,.48,hi-lo,.30,.70,paint)
 box('Riser panel',x,-.16,.47,hi-lo-.14,.055,.50,ink)
 box('Raised panel',x,-.193,.47,hi-lo-.28,.04,.36,paint)
 for z in [.83,2.42,2.72]:box('Show window rails',x,-.042,z,hi-lo,.19,.095,paint)
 for j in range(1,5):box('Transom lead',lo+j*(hi-lo)/5,-.045,2.56,.037,.10,.25,brass)
 box('Display sill',x,.29,.87,hi-lo,.77,.12,wood)
for x in [-5.73,-5.0]:box('Recessed door frame',x,.224,1.46,.068,.13,2.55,wood)
for z in [.22,1.0,2.69]:box('Door rail',-5.36,.223,z,.79,.12,.087,wood)
box('Door kick',-5.36,.25,.61,.73,.077,.70,paint);beam('Door pull',(-5.11,.145,1.14),(-5.11,.145,1.48),.017,brass)
box('Shop fascia',-3.05,-.047,3.058,6.10,.43,.45,paint)
for z in [2.83,3.31]:box('Crown molding',-3.05,-.12,z,6.20,.46,.085,mint)
text('Folio lettering','F O L I O',-3.05,-.28,3.06,.37,cream)
text('Left tagline','P A P E R',-5.16,-.28,3.05,.13,cream);text('Right tagline','&   P R I N T',-.99,-.28,3.05,.13,cream)
for shelf in range(3):
 z=.87+shelf*.61;box('Library shelf',-2.80,1.47,z,5.20,.42,.09,wood)
 for i in range(38):
  h=random.uniform(.20,.43);box('Book spines',-5.22+i*.13,1.34,z+.045+h/2,random.uniform(.071,.122),.20,h,random.choice(bookcolors))
for x in [-4.38,-3.55,-2.95,-1.91,-1.33,-.75]:
 for j in range(random.randrange(2,5)):box('Window book stacks',x,.21,.96+j*.065,.41,.27,.054,random.choice(bookcolors))
 box('Cover on stand',x,.45,1.32,.27,.045,.41,random.choice(bookcolors))
# Ceramic studio with THREE true arch openings, segmented sandstone voussoirs & physical cutaway.
section='Kiln'
for col in range(3):
 x=.13+(col+.5)*1.95;R=.77;cz=1.89; outer=.924; top=2.95
 for side in [-1,1]:
  xx=x+side*(R+(1.95/2-R)/2);box('Stone pier',xx,.085,(cz+.16)/2,1.95/2-R,.50,cz-.16,sand)
 for i in range(20):
  A=i*pi/20;B=(i+1)*pi/20
  p1=(x+R*cos(A),cz+R*sin(A));p2=(x+R*cos(B),cz+R*sin(B))
  extrusion('Arch wall infill',[p1,(p1[0],top),(p2[0],top),p2],.085,.50,sand)
 for i in range(11):
  A=i*pi/11+.009;B=(i+1)*pi/11-.009
  pp=[(x+r*cos(t),cz+r*sin(t)) for r,t in [(R-.017,A),(outer,A),(outer,B),(R-.017,B)]]
  extrusion('Dressed arch stone',pp,-.208,.135,sand2 if i%3 else cream)
 for side in [-1,1]:
  for i in range(5):box('Stone reveals',x+side*(R+.07),-.215,.33+i*.339,.15,.13,.33,sand2)
 for i in [-1,1]:box('Bronze window uprights',x+i*.60,.18,1.02,.048,.11,1.72,brass)
 box('Bronze transom',x,.185,1.88,1.52,.09,.036,brass)
 for i in [1,2,3]:beam('Fanlight radial',(x,.185,1.89),(x+.75*cos(i*pi/4),.185,1.89+.75*sin(i*pi/4)),.018,brass)
 if col==1:continue
 box('Pottery display plinth',x,.54,.46,1.21,.70,.61,coral if col%2==0 else sand2)
 for j,xx in enumerate([-.33,.08,.36]):
  rr=random.uniform(.105,.18);hh=random.uniform(.26,.56)
  lathe('Glazed thrown pots',x+xx,.53+random.uniform(-.10,.12),.765,[(0,rr*.7),(.10*hh,rr*.90),(.43*hh,rr*1.05),(.77*hh,rr*.75),(hh,rr*.59),(hh+.009,rr*.5),(.9*hh,rr*.5)], [pot,porc,terra][(col+j)%3])
box('Store sign band',3.05,-.06,3.17,6.05,.44,.45,sand)
text('Kiln lettering','K I L N   /   S T U D I O',3.05,-.296,3.19,.30,ink)
for col in range(12):
 for row in range(4):
  xx=.26+col*.495;zz=3.51+row*.135
  box('Terracotta frieze',xx,-.07,zz,.435,.11,.094,terra if (row+col)%3 else coral)
for x in [.32,5.78]:
 beam('Sconce arm',(x,-.20,2.99),(x,-.46,2.99),.034,chrome)
 sphere('Amber sconce',x,-.47,2.88,.092,.092,.12,glow)
# Everyday-scale signs and wear give the openings a readable scale at walking distance.
section='Folio'
beam('Forged hanger',(-5.81,-.17,3.52),(-5.81,-.95,3.52),.021,chrome)
beam('Diagonal support',(-5.81,-.17,3.24),(-5.81,-.80,3.52),.016,chrome)
for yy in [-.56,-.86]:beam('Brass sign stay',(-5.81,yy,3.52),(-5.81,yy,3.39),.014,brass)
box('Hanging bookblade',-5.81,-.73,3.22,.089,.48,.32,ink)
box('High street address plaque',-5.88,-.195,1.85,.17,.033,.18,brass)
text('Door number','18',-5.88,-.217,1.85,.105,ink)
for x in [-2.53,-.35]: 
 for z in [1.12,1.88,2.57]:box('Hinge plates',x,-.134,z,.056,.026,.088,brass)
# Quiet upper-floor roller blinds, individually set behind deep window frames.
for k,x in enumerate([-4.93,-3.05,-1.17,1.17,3.05,4.93]):
 zh=[.30,.52,.22,.36,.18,.46][k];zt=5.25 if x<0 else 4.99
 bm=mat('Linen blind '+str(k),(.46+.02*k,.39+.022*k,.28+.019*k),.88)
 box('Sash linen blinds',x,.329,zt-zh/2,1.19 if x<0 else 1.38,.020,zh,bm)
 box('Blind hem',x,.310,zt-zh,1.20 if x<0 else 1.39,.018,.022,wood)
section='Kiln'
box('Shop door recess',3.055,1.12,1.17,1.19,.095,1.97,wood)
box('Door inset',3.055,1.048,1.48,.91,.049,.94,pane)
for x in [2.58,3.53]:box('Door inner stile',x,1.002,1.43,.039,.038,1.09,brass)
box('Door kickplate',3.055,1.054,.40,.95,.039,.25,brass)
beam('Door pull',(3.43,.988,.99),(3.43,.988,1.43),.025,brass)
box('Studio threshold',3.055,.50,.181,1.25,.96,.09,sand2)
text('Studio open notice','O P E N',3.055,1.008,1.48,.12,cream)
for p in [-1,1]:
 x=3.055+p*.73
 for zz in [1.02,1.48]:box('Brass door rosette',x,-.221,zz,.07,.025,.08,brass)

# Third-party CC0 bench as a limited streetscape accent, cleaned and fit to pavement
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,'sources','banco_praca.glb'))
obs=list(bpy.context.selected_objects);meshes=[o for o in obs if o.type=='MESH']
if not meshes:raise RuntimeError('No CC0 bench mesh imported')
pts=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box]
mn=Vector([min(v[i] for v in pts) for i in range(3)]);mx=Vector([max(v[i] for v in pts) for i in range(3)])
d=mx-mn; center=(mn+mx)/2; tallax=d.y>d.x; sc=1.62/max(d.x,d.y)
for o in meshes:
 geom=o.data.copy();M=o.matrix_world.copy()
 for v in geom.vertices:
  p=M@v.co-center; p=Vector((p.y,-p.x,p.z)) if tallax else p
  v.co=p*sc+Vector((3.50,-1.17,.10+d.z*sc/2))
 new=bpy.data.objects.new('CC0_ParkBench_'+o.name,geom);S.collection.objects.link(new)
for o in obs:bpy.data.objects.remove(o,do_unlink=True)
# Bevel groups preserve semantics and precision while avoiding per-brick draw calls.
for (sec,n,m),(vs,fs) in parts.items():
 mesh=bpy.data.meshes.new(n);mesh.from_pydata(vs,[],fs);mesh.materials.append(m);mesh.update()
 o=bpy.data.objects.new(sec+' | '+n+' | '+m.name,mesh);S.collection.objects.link(o)
 if any(t in n for t in ['stone','Stone','Paving','kerb','Raised panel','Show window','Shop fascia','shelf','riser','Pier','roof','Roof','molding']):
  b=o.modifiers.new('Small weathered edge','BEVEL');b.width=.012;b.segments=2
# Original seamless procedural aggregate, stored as a packed PNG and physically sized UVs.
# Sources are mathematical signals, not third-party pictures.
import numpy as np
def stone(n,c,scale):
 N=256
 rng=np.random.default_rng(6731+len(n));yy,xx=np.mgrid[:N,:N]
 large=((np.sin(xx*2*np.pi/N*4+.8*np.sin(yy*2*np.pi/N))+np.cos(yy*2*np.pi/N*3-xx*2*np.pi/N)+.5*np.cos(xx*2*np.pi/N*12+yy*2*np.pi/N*7))/3)
 grain=rng.normal(0,1,(N,N));v=np.clip(1+.08*large+.13*grain+.07*(grain>1.2)-.12*(grain<-1.35),.54,1.58)
 if n=='Asphalt aggregate':v=np.clip(v+(grain>1.45)*.44,.45,2.25)
 rgba=np.ones((N,N,4),np.float32);rgba[:,:,:3]=np.clip(np.array(c)[None,None,:]*v[:,:,None],0,1)
 I=bpy.data.images.new(n,width=N,height=N,alpha=False);I.pixels.foreach_set(rgba.ravel());I.file_format='PNG';I.pack()
 return I
def texmat(m,I):
 tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=I;tex.interpolation='Linear';m.node_tree.links.new(tex.outputs['Color'],node(m).inputs['Base Color'])
for i,m in enumerate(tiles):texmat(m,stone('Sawn sandstone %d'%i,(.40+i*.023,.38+i*.02,.347+i*.020),1))
texmat(road,stone('Asphalt aggregate',(.24,.252,.260),1))
for o in list(S.objects):
 if o.type!='MESH' or not o.data.materials or o.data.materials[0] not in tiles+[road]:continue
 uv=o.data.uv_layers.new(name='METRIC_ROUGH_STONE')
 for p in o.data.polygons:
  ax=max(range(3),key=lambda k:abs(p.normal[k]));sc=.92 if o.data.materials[0] in tiles else 1.30
  for index in p.loop_indices:
   co=o.data.vertices[o.data.loops[index].vertex_index].co; p2=[co[k] for k in range(3) if k!=ax];uv.data[index].uv=(p2[0]/sc,p2[1]/sc)

# Lighting and camera
def light(n,t,xyz,target,power,color,size):
 dat=bpy.data.lights.new(n,t);dat.energy=power;dat.color=color
 if t=='AREA':dat.shape='DISK';dat.size=size
 else:dat.shadow_soft_size=size
 o=bpy.data.objects.new(n,dat);S.collection.objects.link(o);o.location=xyz
 if t=='AREA':o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 return o
sun=light('Broad sun','AREA',(-6,-7,11),(0,0,1.5),3100,(1,.82,.61),5)
sky=light('Cool sky','AREA',(7,-4,8),(0,1,2),1350,(.75,.85,1),7)
for x in [-4.35,-2.65,-.9,1.13,3.05,5.05]:light('Display downlight','POINT',(x,.80,2.53),None,43,(1,.69,.42),.24)
for x in [.32,5.78]:light('Porch spill','POINT',(x,-.55,2.87),None,21,(1,.64,.33),.16)
world=bpy.data.worlds.new('Street sky');world.use_nodes=True;S.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.53,.66,.80,1);bg.inputs[1].default_value=.49
camd=bpy.data.cameras.new('Street survey');cam=bpy.data.objects.new('Street survey',camd);S.collection.objects.link(cam)
cam.location=(-6.4,-17.7,6.0);cam.rotation_euler=(Vector((-.02,.06,2.42))-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=15.0;S.camera=cam
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'Folio-Kiln.blend'),compress=True)
S.render.filepath=os.path.join(ROOT,'01-day.jpg');bpy.ops.render.render(write_still=True)
bg.inputs[0].default_value=(.12,.22,.42,1);bg.inputs[1].default_value=.42;sun.data.energy=194;sun.data.color=(.64,.72,1);sky.data.energy=395;sky.data.color=(.40,.60,1)
for L in bpy.data.lights:
 if L.type=='POINT':L.energy*=3.55
S.render.filepath=os.path.join(ROOT,'02-blue-hour.jpg');bpy.ops.render.render(write_still=True)
for o in list(S.objects):
 if o.type=='FONT':
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
bs=[]
for o in S.objects:
 if o.type=='MESH':bs.extend([o.matrix_world@Vector(p) for p in o.bound_box])
import json
open(os.path.join(ROOT,'bounds.json'),'w').write(json.dumps([list(map(lambda i:min(p[i] for p in bs),range(3))),list(map(lambda i:max(p[i] for p in bs),range(3)))]))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'Folio-Kiln.glb'),export_format='GLB',export_apply=True,export_lights=False,export_cameras=False)
