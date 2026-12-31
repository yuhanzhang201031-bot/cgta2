import bpy,math,random,sys,json
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
P=Path(__file__).resolve().parent
TAU=math.tau
def new():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 global geo,mats;geo=defaultdict(lambda: [[],[]]);mats={}
def mat(n,c,m=0,r=.5,e=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;b=a.node_tree.nodes.get("Principled BSDF")
 for k,v in {'Base Color':(*c,1),'Metallic':m,'Roughness':r,'Emission Color':(*c,1),'Emission Strength':e}.items():b.inputs[k].default_value=v
 mats[n]=a
def palette():
 for args in [('Chalk limestone',(.64,.66,.61),.09,.43),('Golden anodized fin',(.47,.29,.105),.65,.33),('Bronze reveal',(.14,.105,.067),.65,.38),('Muted night office',(.05,.109,.142),.52,.22),('Blue glazing',(.075,.195,.245),.62,.2),('Cloud glazing',(.17,.287,.305),.42,.24),('Office warm',(.85,.51,.215),.13,.4,.38),('Office linen',(.55,.52,.39),.17,.4,.18),('Night graphite',(.065,.084,.087),.45,.52),('Plant light',(.12,.22,.15),0,.79),('Walkway granite',(.285,.31,.29),.08,.63),('Brushed steel',(.37,.41,.4),.67,.4),('Wet paving dark',(.116,.14,.142),.14,.58),('Threshold line',(.86,.57,.26),.1,.4,.8)]:mat(*args)
def shape(group,mt,v,f):
 vs,fs=geo[(group,mt)];i=len(vs);vs.extend(v);fs.extend([tuple(i+x for x in a) for a in f])
cube=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(g,mt,x,y,z,dx,dy,dz,a=0):
 co,si=math.cos(a),math.sin(a)
 v=[(x+u*dx*co/2-v*dy*si/2,y+u*dx*si/2+v*dy*co/2,z+w*dz/2) for w in (-1,1) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 shape(g,mt,v,cube)
def pts(rx,ry,x,y,N,d=0):
 return [(x+(rx+d)*math.cos(TAU*j/N),y+(ry+d)*math.sin(TAU*j/N)) for j in range(N)]
def slab(g,mt,p,z,h):
 n=len(p);v=[(x,y,zz) for zz in (z,z+h) for x,y in p]
 shape(g,mt,v,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)])
def complete():
 for (g,mt),(v,f) in geo.items():
  me=bpy.data.meshes.new(g+' | '+mt);me.from_pydata(v,[],f);me.materials.append(mats[mt]);me.update()
  ob=bpy.data.objects.new(g+' | '+mt,me);bpy.context.collection.objects.link(ob)
def source(filename,name,loc,scale):
 bpy.ops.import_scene.gltf(filepath=str(P/'sources'/(filename+'.glb')))
 for o in bpy.context.selected_objects.copy():
  if o.parent is None: o.location=loc;o.scale=(scale,)*3
  o.name=name+' | '+o.name
def model(near=True):
 new();palette()
 N=32 if near else 16;h=2.65;basez=4.75
 box('P01 city block','Walkway granite',0,0,.09,37,27,.18)
 box('P02 public pavements','Wet paving dark',0,-10.1,.112,36.7,6.25,.14)
 if near:
  for i in range(43):box('P03 paving joints','Night graphite',-17.8+i*.85,-10.14,.185,.018,6.25,.016)
  for i in range(6):box('P03 paving joints','Night graphite',0,-12.72+i*.95,.185,36.5,.018,.016)
 # a gently-curved concourse behind entrance frame, plus canopy and door mullions
 p=pts(13.5,7.25,-.6,.45,N)
 slab('Podium facade','Blue glazing',p,.2,4.24)
 slab('Lobby sill','Chalk limestone',pts(13.9,7.65,-.6,.45,N),.20,.32)
 slab('Lobby cornice','Chalk limestone',pts(14.25,8,-.6,.45,N),4.1,.65)
 if near:
  for x,y in p:
   a=math.atan2((y-.45)/7.25,(x+.6)/13.5)
   box('Lobby fins','Golden anodized fin',x,y,2.27,.25,.38,3.87,a)
 box('South entrance','Bronze reveal',-1.1,-6.92,2.1,6.25,.55,3.8)
 for j in range(4):
  box('Entrance glazing','Cloud glazing',-3.31+j*1.48,-7.25,2.1,1.38,.15,3.58)
 if near:
  for x in [-2.1,-.03]:box('Pull handles','Golden anodized fin',x,-7.4,1.7,.065,.065,.74)
 box('Floating entrance roof','Chalk limestone',-1.15,-8.28,3.92,10.5,3.47,.38)
 box('Canopy shadow / bronze','Bronze reveal',-1.15,-8.31,3.68,10.28,3.36,.15)
 for x in [-5.55,3.22]:box('Canopy columns','Golden anodized fin',x,-9.34,1.96,.21,.21,3.58)
 if near:box('Canopy luminaire','Threshold line',-1.2,-9.85,3.59,9.4,.05,.03)
 for i in range(16):
  z=basez+i*h
  tier=0 if i<7 else 1 if i<12 else 2
  rx=[13.45,11.95,10.28][tier];ry=[7.15,6.53,5.92][tier];cx=[-.65,.18,1.29][tier];cy=[.44,.88,1.2][tier]
  pp=pts(rx-.33,ry-.33,cx,cy,N);out=pts(rx,ry,cx,cy,N)
  slab('Horizontal sills','Chalk limestone',pts(rx+.23,ry+.23,cx,cy,N),z,.21)
  if near:slab('Sunshade shadow band','Bronze reveal',out,z+.23,.12)
  for j in range(N):
   a=pp[j];b=pp[(j+1)%N]
   col=['Blue glazing','Muted night office','Blue glazing','Cloud glazing','Blue glazing','Office linen','Cloud glazing','Office warm'][(j*11+i*7+int(5*math.sin(j*3+i*.65)))%8]
   shape('Inlaid panes',col,[(a[0],a[1],z+.17),(b[0],b[1],z+.17),(b[0],b[1],z+h),(a[0],a[1],z+h)],[(0,1,2,3)])
   if near or j%2==0:
    aa=TAU*j/N
    box('Exterior bronze blades','Golden anodized fin',out[j][0],out[j][1],z+h*.52,.7,.128 if near else .20,h*.97,aa)
   if near:
    qx=(a[0]+b[0])/2;qy=(a[1]+b[1])/2;ang=math.atan2(b[1]-a[1],b[0]-a[0])
    box('Inlaid dark mullion','Night graphite',qx,qy,z+h*.57,.065,.115,h*.82,ang)
    box('Transom','Bronze reveal',qx,qy,z+h*.76,math.dist(a,b),.08,.062,ang)
  # terrace upper parapets (geometry in the open setback)
  if i in (6,11,15):
   slab('Terraces / roof','Walkway granite',pts(rx+.1,ry+.1,cx,cy,N),z+h,.18)
   ring=pts(rx+.08,ry+.08,cx,cy,N)
   for j in range(N):
    a=ring[j];b=ring[(j+1)%N];ang=math.atan2(b[1]-a[1],b[0]-a[0])
    box('Terrace rails','Brushed steel',(a[0]+b[0])/2,(a[1]+b[1])/2,z+h+.74,math.dist(a,b),.08,.065,ang)
    if near:box('Terrace posts','Brushed steel',a[0],a[1],z+h+.46,.07,.07,.62)
 z=basez+16*h
 # offset crescent of ledges and bronze crown above rounder roof
 slab('Crown eaves','Chalk limestone',pts(8.32,4.12,1.86,1.5,N),z+.85,.36)
 slab('Plant enclosure','Night graphite',pts(7.15,3.3,1.9,1.57,N),z+.22,1.68)
 slab('Crown cap','Bronze reveal',pts(7.38,3.55,1.9,1.56,N),z+1.9,.19)
 if near:
  for j in range(18):
   aa=TAU*j/18;box('Crown louvers','Golden anodized fin',1.90+7.22*math.cos(aa),1.57+3.37*math.sin(aa),z+1.62,.27,.12,.69,aa)
  for i in range(3):
   box('Plant equipment','Brushed steel',-1.1+i*2.22,1.6,z+2.40,1.65,1.3,.60)
   for k in range(6):box('Equipment grille','Night graphite',-1.73+i*2.22+k*.245,1.6,z+2.712,.065,1.03,.03)
 # pocket landscaping and water basin by doors
 for x in [-12,10.8]:
  box('Stone seating rim','Chalk limestone',x,-6.2,.42,4.65,1.45,.56)
  box('Planter bed','Plant light',x,-6.2,.75,4.38,1.20,.14)
 if near:box('Plaza miniature plinth','Chalk limestone',8.2,-8.05,.72,2.90,2.45,1.04)
 complete()
 if near:
  source('bicicletario','A | CC0 cycle rack',(-9.4,-9.3,.19),3.7)
  source('escritorio','B | CC0 civic scale model',(8.2,-8.05,1.24),1.13)
 fn='Arcstep-'+('Near' if near else 'Far')+'.glb'
 bpy.ops.export_scene.gltf(filepath=str(P/fn),export_format='GLB',export_cameras=False,export_lights=False,export_yup=True)
def track(ob,p):ob.rotation_euler=(Vector(p)-ob.location).to_track_quat('-Z','Y').to_euler()
def stage():
 sc=bpy.context.scene
 sc.render.engine='CYCLES';sc.cycles.samples=18;sc.cycles.use_denoising=False
 sc.render.resolution_x=850;sc.render.resolution_y=900;sc.render.resolution_percentage=100
 sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=90
 sc.world=bpy.data.worlds.new('Architectural cyclorama');sc.world.use_nodes=True
 bpy.ops.mesh.primitive_plane_add(size=600,location=(0,0,-.019));o=bpy.context.object;o.name='Studio floor | render only';mat('Studio ground',(.17,.20,.203),.04,.71);o.data.materials.append(mats['Studio ground'])
 bpy.ops.object.camera_add();sc.camera=bpy.context.object
 def light(n,pos,energy,col,sz):
  d=bpy.data.lights.new(n,'AREA');d.energy=energy;d.color=col;d.shape='DISK';d.size=sz
  o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=pos;track(o,(0,0,22));return o
 light('Long diffuse window',(-30,-42,49),11900,(.86,.94,1),33);light('Rim',(23,24,36),17500,(.72,.83,1),25)
 sun=bpy.data.lights.new('Afternoon sun','SUN');sunob=bpy.data.objects.new(sun.name,sun);sc.collection.objects.link(sunob);sunob.location=(26,-35,55);track(sunob,(0,0,14));sun.angle=math.radians(12)
 for n,loc,target,lens,world,energy,sun_col in [('01-day-wide',(56,-87,50),(0,0,21),57,(.55,.66,.74),2.45,(1,.89,.72)),('02-dusk-wide',(-47,-73,33),(0,0,21),49,(.15,.235,.39),1.2,(1,.62,.29))]:
  for k in ['Office warm','Office linen']:
   b=mats[k].node_tree.nodes.get('Principled BSDF');b.inputs['Emission Strength'].default_value=(.08 if n=='01-day-wide' else 1.95)*(1 if k=='Office warm' else .7)
  sun.energy=energy;sun.color=sun_col
  bg=sc.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(*world,1);bg.inputs[1].default_value=.85
  sc.camera.location=loc;sc.camera.data.lens=lens;track(sc.camera,target);sc.render.filepath=str(P/(n+'.jpg'))
  if n=='01-day-wide':bpy.ops.wm.save_as_mainfile(filepath=str(P/'Arcstep.blend'),compress=True)
  bpy.ops.render.render(write_still=True)
model(False);model(True);stage()
