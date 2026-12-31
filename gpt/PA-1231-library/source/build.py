"""Tidemark Library: a fictional standalone civic street art asset, not a real plan."""
import os,random,math,bpy,json
from mathutils import Vector, Matrix
from math import pi,sin,cos
root=os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
os.chdir(root)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
def material(n,c,r=.6,m=0,ec=None,es=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True
 p=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Roughness',r),('Metallic',m),('Emission Color',(*(ec or c),1)),('Emission Strength',es)]:p.inputs[k].default_value=v
 return a
sand=material('Siliceous limestone',(.67,.57,.43)); white=material('Pale limestone',(.78,.73,.62)); pale=material('Cool concrete cap',(.49,.52,.50)); charcoal=material('Slate frame',(.034,.060,.066),.38,.38)
red=material('Wine enamel',(.255,.036,.031),.39,.38); copper=material('Brushed copper',(.36,.15,.065),.36,.64)
dark=material('Burnished bronze',(.14,.082,.048),.44,.58);oak=material('Oiled oak',(.39,.209,.102),.59)
gl=[material('Glass '+str(i),v,.22,.28,(1,.57,.26),.015) for i,v in enumerate([(.091,.185,.216),(.07,.14,.155),(.12,.22,.245),(.165,.24,.243)])]
joints=material('Stone joints',(.26,.26,.24));tiles=[material('Basalt %d'%i,(.39+i*.017,.384+i*.014,.36+i*.014)) for i in range(4)]
soil=material('Soil',(.095,.081,.062)); leaves=[material('Grasses %i'%i,c) for i,c in enumerate([(.21,.27,.11),(.31,.36,.14),(.39,.38,.19)])]
light=material('Linear lights',(.98,.87,.65),.35,0,(1,.74,.42),1)
rng=random.Random(123127)
sections={}; sect='A'
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)];SG=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def mesh(n,vs,fs,mat,level=0):
 k=(sect,n,mat,level);v,f=sections.setdefault(k,([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+i for i in poly) for poly in fs)
def box(n,x,y,z,w,d,h,m,level=0,theta=0):
 co,si=cos(theta),sin(theta);mesh(n,[(x+i*w/2*co-j*d/2*si,y+i*w/2*si+j*d/2*co,z+k*h/2) for i,j,k in SG],F,m,level)
def beam(n,a,b,w,d,m,level=0):
 a,b=Vector(a),Vector(b); u=(b-a).normalized()
 i=u.cross(Vector((0,0,1)) if abs(u.z)<.9 else Vector((1,0,0))).normalized()*w/2;j=u.cross(i).normalized()*d/2
 mesh(n,[tuple((a if z<0 else b)+i*x+j*y) for x,y,z in SG],F,m,level)
def text(n,t,x,y,z,sz,mat,level=1):
 d=bpy.data.curves.new(n,'FONT');d.body=t;d.size=sz;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.013;d.space_character=1.12
 o=bpy.data.objects.new(n,d);s.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=(pi/2,0,0);d.materials.append(mat)
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);o['detail']=level
# One clean plinth, paving set in mortar with narrow expressed joints.
sect='Ground';box('Plaza base',0,-1.35,-.10,38.5,27,.20,joints)
for i in range(14):
 for j in range(12):
  w=2.75; h=2.25;x=-19.25+(i+.5)*w;y=-14.85+(j+.5)*h
  box('Slab',x,y,.025,w-.023,h-.022,.05,tiles[(i*17+j*3)%4],1)
# All four facades have actual projecting stone returns and separate glass planes.
# Each ring is a distinct bar of the public building, set back above its predecessor.
def facade(cx,cy,w,d,z,h,axis,sign,ns,kind,story):
 length=w if axis=='y' else d; dep=d if axis=='y' else w; norm=(dep/2)*sign
 def native(n,k,offset,zz,a,thick,hh,ma,lev=0):
  if axis=='y':box(n,cx+k,cy+norm+sign*offset,zz,a,thick,hh,ma,lev)
  else:box(n,cx+norm+sign*offset,cy+k,zz,thick,a,hh,ma,lev)
 pitch=length/ns
 for i in range(ns):
  k=-length/2+pitch*(i+.5)
  native('Glazing',k,-.335,z+h/2,pitch-.018,.065,h-.12,gl[(story*7+i*5+(axis=='x'))%4])
  isdoor = (sect=='Gallery podium' and axis=='y' and sign==-1 and 3.2<k<8.6)
  if isdoor:
   native('Flush entry threshold',k,-.045,.078,pitch,.69,.046,charcoal)
   native('Door kick plate',k,-.223,.26,pitch-.03,.08,.20,dark,1)
   native('Vision stripe',k,-.240,1.26,pitch-.12,.044,.045,white,1)
   for ofs in (-pitch*.43,pitch*.39):
    native('Bronze pull handle',k+ofs,-.11,1.12,.060,.09,.54,copper,1)
  else:
   native('Recessed sill',k,-.065,z+.29,pitch,.57,.39,sand)
  native('Transom',k,-.263,z+h*.66,pitch,.10,.055,charcoal,1)
  for off in [0,.5]:native('Mullion',k+(off-.5)*pitch,-.245,z+h*.49,.063,.135,h*.9,charcoal,1)
  if kind=='louver' and i%5!=0:
   # bronze blade profile with dark face and copper edge; silhouette remains at far LOD
   for off in [-.29,.29]:
    v=k+off*pitch
    native('Folded screen',v,.10,z+h*.50,.13,.83,h*.89,copper,0 if off<0 else 1)
    native('Oxide edge',v+.053,.096,z+h*.50,.039,.82,h*.89,dark,1)
  else:
   native('Limestone fin',k-pitch*.5,.035,z+h*.51,.115 if isdoor else .255,.60 if isdoor else .73,h*.97,white)
   native('Reveal',k-pitch*.5+.135,-.015,z+h*.5,.039,.59,h*.86,sand,1)
 native('Stone cap',0,.045,z+h-.13,length+.12,.85,.26,white)
 native('Shadow line',0,-.04,z+h-.315,length,.59,.085,charcoal)
def level(id,cx,cy,w,d,z,h,ny,nx,louver):
 global sect
 sect=id
 box('Dark roof',cx,cy,z+h-.19,w-.06,d-.06,.19,charcoal)
 box('Inner matte shell',cx,cy,z+h*.5,w-.85,d-.85,h-.25,gl[1])
 for a,ct in [('y',ny),('x',nx)]:
  for sg in [-1,1]:facade(cx,cy,w,d,z,h,a,sg,ct,'louver' if louver and (a=='x' or sg==-1) else '',int(z/4))
 for xx in (-1,1):
  for yy in (-1,1):
   box('Quoin return',cx+xx*w/2,cy+yy*d/2,z+h*.5,.42,.42,h-.05,white)
   box('Closed cap corner',cx+xx*w/2,cy+yy*d/2,z+h-.095,1.04,1.04,.265,white)
 return z+h
level('Gallery podium',0,1.55,31,15,.10,4.0,13,6,False)
level('West stacks I',-3.2,2.55,24.6,13.0,4.1,3.25,10,5,True)
level('West stacks II',-3.2,2.55,24.6,13.0,7.35,3.25,10,5,True)
level('Reading room',-5.9,3.55,18.6,10.9,10.6,3.35,8,4,False)
level('Lantern',-8.65,4.15,12.9,8.75,13.95,2.9,6,4,True)
# Low discrete roof furniture; slatted penthouse as an asymmetrical crown.
sect='Lantern cap'
for base,w,d,hh in [(-10.1,4.0,1.7,.95),(-5.6,2.6,1.25,.68)]:
 box('Equipment hood',base,5.31,16.83+hh/2,w,d,hh,charcoal)
 box('Light cover',base,5.31,16.86+hh,w+.11,d+.11,.105,pale)
 for j in range(9):
  box('Acoustic louvre',base+(j-4)*w/10,5.31-d/2-.02,16.84+hh/2,.065,.09,hh*.77,dark,1)
# A thick red inverted-U portal, original entry design. Labels original, Blender built-in letters.
sect='Public portal';x=5.8;y=-6.22
for xx in (x-3.9,x+3.9):box('Enamel jamb',xx,y,2.36,.43,2.20,4.65,red)
box('Portal fascia',x,y,4.45,8.22,2.22,.71,red)
box('Oak soffit',x,y,4.06,7.4,2.04,.10,oak)
box('Light inside portal',x,y-.62,4.00,7.18,.067,.028,light,1)
text('Portal lettering','TIDEMARK  LIBRARY',x,y-1.13,4.47,.385,white)

# Rooftop terraces with low raised planters and balustrade.
for sname,x1,x2,yv,z in [('Gallery terrace',9.6,15.0,-4.75,4.13),('Reading terrace',3.82,8.7,-3.6,10.62),('Top terrace',-1.6,3.0,-1.54,13.96)]:
 sect=sname
 for yy in (yv,yv+4.1):
  box('Parapet top',(x1+x2)/2,yy,z+.80,x2-x1,.085,.085,dark)
  for q in range(8):box('Picket',x1+(x2-x1)*q/7,yy,z+.4,.052,.052,.79,charcoal,1)
 box('Stone planter',(x1+x2)*.5,yv+1.22,z+.26,x2-x1-.64,.72,.52,sand)
 box('Plants',(x1+x2)*.5,yv+1.22,z+.59,x2-x1-.86,.52,.25,leaves[0])
# Monument: six angular ribs spell a book opening; not a reconstructed historical artwork.
sect='Turning pages';box('Inlay',-11,-10.10,.1,4.4,3.4,.19,charcoal)
for i in range(7):
 q=(i-3)/3
 beam('Page brass',(-11+q*.12,-10.1,.21),(-11+q*1.53,-10.1,2.90-abs(q)*.86),1.21,.12,copper)
for xa in (-5,13):
 sect='Plaza grasses'
 box('Raised bed',xa,-10.6,.36,5.4,1.04,.65,sand);box('Topsoil',xa,-10.6,.70,5.17,.84,.04,soil)
 for i in range(95):
  xx=xa+rng.uniform(-2.5,2.5);yy=-10.6+rng.uniform(-.39,.39);dx=rng.uniform(-.20,.20);dy=rng.uniform(-.2,.2);h=rng.uniform(.32,.70)
  mesh('Grasses',[(xx-.04,yy,.72),(xx+.04,yy,.72),(xx+dx,yy+dy,.72+h)],[(0,1,2)],rng.choice(leaves),1)
# Build layers in material batches.
for (sc,n,m,lev),(v,f) in sections.items():
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(m);d.update()
 o=bpy.data.objects.new(sc+' | '+n+' | '+m.name,d);s.collection.objects.link(o);o['detail']=lev
# Include the CC0 public bicycle park in the forecourt. Exact normalized placement; source archived.
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=os.path.join(root,'source/bicicletario.glb'))
inc=list(set(bpy.data.objects)-before);geo=[o for o in inc if o.type=='MESH']
pts=[o.matrix_world@Vector(v) for o in geo for v in o.bound_box];lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
k=3.4/max((hi-lo)[:2]); trans=Matrix.Translation(Vector((.4,-10.63,.052)) )@Matrix.Scale(k,4)@Matrix.Translation(Vector((-(hi.x+lo.x)/2,-(hi.y+lo.y)/2,-lo.z)))
for o in geo:
 w=o.matrix_world.copy();o.parent=None;o.matrix_world=trans@w;o.name='CC0 bicycle parking | '+o.name;o['detail']=1
for o in inc:
 if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
# Export before photographic environment, no camera/terrain contamination.
for label,lev in [('LOD0',1),('LOD1',0)]:
 bpy.ops.object.select_all(action='DESELECT')
 for o in s.objects:
  if o.type=='MESH' and o.get('detail',0)<=lev:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=os.path.join(root,'models',label+'.glb'),use_selection=True,export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
s.render.engine='CYCLES';s.cycles.samples=96;s.cycles.use_denoising=False;s.cycles.max_bounces=4
s.render.resolution_x=1000;s.render.resolution_y=680;s.render.resolution_percentage=100
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=90
s.world=bpy.data.worlds.new('Photography world');s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background')
bpy.ops.mesh.primitive_plane_add(size=1700,location=(0,0,-.205));bpy.context.object.name='Photography backdrop';bpy.context.object.data.materials.append(material('Studio clay',(.24,.265,.27),.90))
def lamp(n,typ,xyz,at,energy,col,sz):
 d=bpy.data.lights.new(n,typ);d.energy=energy;d.color=col;o=bpy.data.objects.new(n,d);s.collection.objects.link(o);o.location=xyz;o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
 if typ=='SUN':d.angle=sz
 else:d.shape='DISK';d.size=sz
 return o
sun=lamp('Afternoon sun','SUN',(30,-48,52),(0,0,0),3.25,(1,.88,.72),.13)
fill=lamp('Sky fill','AREA',(-15,-24,26),(0,0,4),17000,(.72,.84,1),22)
lan=lamp('Portico falloff','AREA',(5.8,-7,3.75),(5.8,-11,0),0,(1,.59,.25),5)
camd=bpy.data.cameras.new('Architectural view');cam=bpy.data.objects.new('Architectural view',camd);s.collection.objects.link(cam);s.camera=cam
def camat(xyz,at,lens):
 cam.location=xyz;cam.rotation_euler=(Vector(at)-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=lens
camat((32,-56,26),(0,0,7.3),49.3);bg.inputs[0].default_value=(.65,.76,.89,1);bg.inputs[1].default_value=.50
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Tidemark-Library.blend'),compress=True)
def pic(name):
 s.render.filepath=os.path.join(root,'renders',name);bpy.ops.render.render(write_still=True)
pic('01-day.jpg')
sun.data.energy=.27;sun.data.color=(.56,.67,1);fill.data.energy=1300;lan.data.energy=430
bg.inputs[0].default_value=(.21,.32,.52,1);bg.inputs[1].default_value=.33
for i,m in enumerate(gl):
 n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Emission Strength'].default_value=[.17,.035,.43,.095][i]
light.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=4
pic('02-evening.jpg')
