"""Cascade Garden high-rise: original fictional civilian exterior art only."""
import bpy,os,math,random,json
from math import cos,sin,pi,sqrt
from mathutils import Vector, Matrix
root=os.path.dirname(os.path.dirname(os.path.realpath(__file__)));os.chdir(root)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
def mat(n,c,r=.56,m=0,emc=None,ems=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Roughness',r),('Metallic',m),('Emission Color',(*(emc or c),1)),('Emission Strength',ems)]:p.inputs[k].default_value=v
 return a
ivory=mat('Warm porcelain cladding',(.80,.74,.63),.51,.05);ivory2=mat('Shade cladding',(.67,.59,.45));joints=mat('Recessed grout',(.37,.32,.26));cement=mat('Inset slate podium',(.11,.12,.103),.72)
black=mat('Graphite bronze sash',(.048,.074,.066),.39,.45);olive=mat('Oxide green aluminum',(.080,.19,.142),.45,.45);gold=mat('Brushed champagne anodization',(.55,.32,.12),.38,.55);deck=mat('Deck stone',(.53,.43,.29),.69)
inner=mat('Shadow gap',(.045,.038,.031),.72);soil=mat('Planter organic soil',(.098,.066,.04),.85);trunk=mat('Cinnamon bark',(.19,.11,.060),.74)
grey=mat('Forecourt grout',(.29,.29,.265),.83);slabs=[mat('Forecourt stone '+str(i),(.53+.021*i,.50+.019*i,.43+.014*i),.77) for i in range(4)]
glass=[mat('Residence glazing '+str(i),c,.21,.22,(1,.55,.20),.01) for i,c in enumerate([(.073,.145,.155),(.095,.17,.18),(.118,.195,.201),(.050,.106,.12),(.16,.221,.232)])]
leaf=[mat('Oleander leaf '+str(i),c,.78) for i,c in enumerate([(.045,.12,.034),(.081,.208,.052),(.14,.265,.070),(.227,.30,.083)])]
flowers=[mat('Flowers blush',(.56,.16,.23),.66),mat('Flowers ivory',(.80,.69,.39),.64)]
lamps=mat('Warm entry lamp',(.86,.76,.55),.5,0,(1,.68,.31),2)
parts={};section='P';r=random.Random(799101)
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)];V=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def poly(n,vs,fs,m,lev=0):
 k=section,n,m,lev;v,f=parts.setdefault(k,([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+i for i in face) for face in fs)
def box(n,x,y,z,w,d,h,m,lev=0):
 poly(n,[(x+i*w/2,y+j*d/2,z+k*h/2) for i,j,k in V],F,m,lev)
def tube(n,a,b,w,m,lev=1,N=6):
 a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((0,0,1)) if abs(d.z)<.95 else Vector((0,1,0))).normalized();v=u.cross(d).normalized()
 poly(n,[tuple(p+w*(u*cos(i*2*pi/N)+v*sin(i*2*pi/N))) for p in (a,b) for i in range(N)], [tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)],m,lev)
def ell(n,x,y,z,rx,ry,rz,m,lev=0,N=9,M=5):
 vs=[(x+rx*sin(j*pi/M)*cos(i*2*pi/N),y+ry*sin(j*pi/M)*sin(i*2*pi/N),z+rz*cos(j*pi/M)) for j in range(1,M) for i in range(N)]
 vs.extend([(x,y,z+rz),(x,y,z-rz)]);l=len(vs)
 fs=[((j-1)*N+i,(j-1)*N+(i+1)%N,j*N+(i+1)%N,j*N+i) for j in range(1,M-1) for i in range(N)]+[(l-2,(i+1)%N,i) for i in range(N)]+[(l-1,(M-2)*N+i,(M-2)*N+(i+1)%N) for i in range(N)]
 poly(n,vs,fs,m,lev)
def twigleaf(n,p,sz,ma):
 p=Vector(p);az=r.uniform(0,pi*2);theta=r.uniform(-.45,.6);u=Vector((cos(az)*cos(theta),sin(az)*cos(theta),sin(theta)))*sz;v=Vector((-sin(az),cos(az),.15))*sz*.4;ridge=p+Vector((0,0,.1*sz))
 poly(n,[tuple(p-u),tuple(p-v),tuple(p+u),tuple(p+v),tuple(ridge)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],ma,1)
def plant(x,y,z,h,seed=0):
 tube('Woody stems',(x,y,z),(x,y,z+h*.84),.047*h,trunk,0,N=5)
 for i in range(3):
  a=i*2*pi/3+seed*.16;cx=x+cos(a)*h*.26;cy=y+sin(a)*h*.23;cz=z+h*.71+(.04*h if i%2==0 else 0)
  tube('Branched stems',(x,y,z+h*.4),(cx,cy,cz),h*.018,trunk,1,N=5)
  ell('Hedge cluster',cx,cy,cz,h*.37,h*.32,h*.41,leaf[(i+seed)%3],0,7,3)
  for j in range(15):
   ang=r.random()*2*pi;v=r.uniform(-1,1);rr=sqrt(1-v*v)
   twigleaf('Separate leaves',(cx+cos(ang)*rr*h*.36,cy+sin(ang)*rr*h*.31,cz+v*h*.39),h*.14,leaf[(seed+i+j)%4])
  if seed%3==0:
   for j in range(2):
    ell('Flower heads',cx+r.uniform(-.25,.25)*h,cy-.28*h,cz+r.uniform(-.25,.35)*h,h*.073,h*.07,h*.07,flowers[(seed+j)%2],1,5,3)
def planter(x,y,z,w,d,h,side=0,count=3):
 box('Raised planting rim',x,y,z+h/2,w,d,h,deck);box('Soil well',x,y,z+h+.012,w-.16,d-.16,.024,soil,1)
 for i in range(count):
  k=(i+.5)/count-.5;plant(x+(k*(w-.17) if side==0 else 0),y+(k*(d-.17) if side else 0),z+h,.72+r.random()*.53,i+int(z))
def railing(x1,y1,x2,y2,z,h=.84):
 dist=math.hypot(x2-x1,y2-y1)
 tube('Bronze rail',(x1,y1,z+h),(x2,y2,z+h),.048,gold,0,4)
 for i in range(math.ceil(dist/.66)+1):
  t=i/math.ceil(dist/.66);x=x1+(x2-x1)*t;y=y1+(y2-y1)*t
  box('Handrail mullions',x,y,z+h*.5,.057,.057,h,olive,0 if i%4==0 or i==math.ceil(dist/.66) else 1)
def label(t,x,y,z,sz):
 d=bpy.data.curves.new('Entry lettering','FONT');d.body=t;d.size=sz;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.022;d.space_character=1.15
 ob=bpy.data.objects.new(t,d);s.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler=(pi/2,0,0);d.materials.append(gold);ob['detail']=1
 bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.convert(target='MESH');ob.select_set(False);ob['detail']=1
# Ground, an elegant crescent-free forecourt of original paving. Terraced planting gives depth.
section='Ground plane';box('Tiled podium',-.2,0,-.17,36.4,27.8,.34,grey)
for i in range(13):
 for j in range(10):
  box('Staggered paving',-18.4+(i+.5)*2.8,-13.9+(j+.5)*2.78,.013,2.78,2.76,.026,slabs[(i+j*3)%4],1)
planter(-13,-10.15,.029,4.1,1.5,.42,count=4);planter(10.85,-10.15,.029,3.6,1.5,.42,count=3)
for side in [-1,1]:box('Walk strip',side*14.75,-4.5,.08,1.4,7.0,.15,deck)
# Visually occupied storey rings: from 1 to 16. Relative offsets deliberately varied.
n=16;dims=[]
for i in range(n):
 if i<4:cx,w,y,d=-.5,22.0,-.15,15.2
 elif i<7:cx,w,y,d=-1.6,19.8,.80,13.3
 elif i<10:cx,w,y,d=.3,16.0,.80,13.3
 elif i<13:cx,w,y,d=-1.5,12.4,1.80,11.3
 else:cx,w,y,d=-.30,10.0,2.20,10.5
 dims.append([cx,w,y,d,3.18*i+(1 if i>0 else 0),4.18 if i==0 else 3.18])
def side_fac(cx,w,cy,d,z,h,i,axis,sign):
 length=w if axis=='y' else d;depth=d if axis=='y' else w
 cnt=max(3,round(length/2.35));pitch=length/cnt;norm=sign*depth*.5
 def b(n,t,v,zz,tw,dd,hh,m,lev=0):
  if axis=='y':box(n,cx+t,cy+norm+v*sign,zz,tw,dd,hh,m,lev)
  else:box(n,cx+norm+v*sign,cy+t,zz,dd,tw,hh,m,lev)
 for j in range(cnt):
  t=-length/2+(j+.5)*pitch
  door=(i==0 and axis=='y' and sign==-1 and abs(t)<2.5)
  stem=cement if i==0 else (ivory2 if (j+2*i)%7==0 else ivory)
  b('Deep window bay glass',t,-.37,z+h*.50,pitch-.045,.055,h-.34,glass[(i*17+j*3+int(sign>0))%5])
  b('splayed reveal',t-pitch/2+.13,-.03,z+h*.5,.25,.66,h-.16,stem)
  if not door:
   b('Stone window apron',t,-.09,z+.38,pitch,.58,.58,stem)
   b('Inset sill shadow',t,-.14,z+.69,pitch-.30,.44,.052,inner,1)
  else:
   b('Glass door kickplate',t,-.301,z+.19,pitch-.28,.08,.24,gold,1)
   b('Door pull',t+pitch*.34,-.25,z+1.23,.065,.12,.62,gold,1)
  b('Shade head',t,.06,z+h-.18,pitch,.87,.28,stem)
  b('Aluminum mullion',t-.20*pitch,-.311,z+h*.53,.045,.07,h-.56,black,1)
  b('Transom',t,-.307,z+h*.76,pitch-.18,.08,.045,black,1)
  if i>0 and (j%3==2) and (axis=='x' or sign==1):
   b('Ceramic side panel',t+.18*pitch,.012,z+h*.52,.21,.61,h*.76,olive)
   for off in range(3):b('Vent detail',t+.18*pitch,.326,z+h*.46+off*.16,.17,.05,.037,black,1)
 # roof breadboard miter gaps covered by elevated corner stones below
 b('Projected ceramic band',0,-.01,z+h-.145,length+.19,.70,.27,ivory)
for i,(cx,w,cy,d,z,h) in enumerate(dims):
 section='F%02d'%(i+1)
 box('Opaque visual mass',cx,cy,z+h/2,w-.79,d-.79,h-.35,inner)
 # matte inner roof avoids coplanar black patches.
 box('Flat slab',cx,cy,z+h-.23,w-.11,d-.11,.19,deck)
 for axis in ['x','y']:
  for sg in [-1,1]:side_fac(cx,w,cy,d,z,h,i,axis,sg)
 for x in [-1,1]:
  for y in [-1,1]:
   box('Stone vertical quoin',cx+w*x/2,cy+d*y/2,z+h*.5,.47,.47,h-.06,ivory)
   box('Cap block',cx+w*x/2,cy+d*y/2,z+h-.10,.86,.86,.23,ivory)
 # deep shaded balconies alternate along front to break the stacked slab silhouette.
 if i>0 and i not in [4,10]:
  yfront=cy-d/2
  pos=[-w*.35-1.52,w*.35-1.52]
  if w>=16:pos.insert(1,(-.25 if i%2==0 else .25)-1.52)
  for p in pos:
   xx=cx+p+1.52;out=.94+(i%3)*.35
   box('Garden balcony overhang',xx,yfront-out/2,z+.105,3.12,out+.18,.21,ivory)
   planter(xx+.67,yfront-out+.25,z+.229,1.55,.47,.31,count=2)
   railing(xx-1.54,yfront-out,xx+1.54,yfront-out,z+.23,.76)
   railing(xx-1.54,yfront-out,xx-1.54,yfront+.06,z+.23,.76)
# A sequence of genuine open stepped exterior gardens, each filled on the setback, not planted into windows.
for i in [4,7,10,13]:
 cx,w,cy,d,z,h=dims[i];px,pw,py,pd,pz,ph=dims[i-1];section='Sky gardens %d'%(i+1)
 for side in [-1,1]:
  old=px+side*pw/2;new=cx+side*w/2
  gap=(old-new)*side
  if gap>.70:
   mid=(old+new)/2;yy=(py-pd/2+py+pd/2)/2
   box('Terrace deck',mid,yy,z+.025,gap-.13,pd-.14,.045,deck)
   railing(old-side*.19,py-pd/2+.14,old-side*.19,py+pd/2-.18,z,.95)
   for n in range(3):
    plan_y=py-pd*.31+pd*.30*n
    planter(mid,plan_y,z+.075,min(gap*.77,1.72),pd*.225,.38,side=1,count=3)
 diff=(cy-d/2)-(py-pd/2)
 if diff>.76:
  yy=((cy-d/2)+(py-pd/2))/2;box('Front terrace paving',px,yy,z+.035,pw-.08,diff-.08,.06,deck)
  railing(px-pw*.47,py-pd/2+.20,px+pw*.47,py-pd/2+.20,z,.95)
  for j in range(5):planter(px-pw*.38+j*pw*.19,yy,z+.06,min(2.3,pw*.16),min(diff*.70,1.55),.32,count=3)
# Roof garden and a visually legible shade pergola.
cx,w,cy,d,z,h=dims[-1];top=z+h;section='Roof garden'
box('Roof upper paving',cx,cy,top+.035,w-.20,d-.20,.07,deck)
for xx in [-1,1]:
 railing(cx+xx*(w/2-.17),cy-d/2+.22,cx+xx*(w/2-.17),cy+d/2-.22,top,.9)
for yy in [-1,1]:railing(cx-w*.48,cy+yy*(d/2-.17),cx+w*.48,cy+yy*(d/2-.17),top,.9)
for xx in [-1,1]:
 planter(cx+xx*(w/2-1.12),cy,top+.08,1.56,d-1.72,.43,side=1,count=5)
for xx in [-2.15,2.15]:
 for yy in [-1.85,1.85]:box('Pergola upright',cx+xx,cy+yy,top+1.06,.20,.20,2.12,gold)
for i in range(8):box('Shade slats',cx,cy-2.0+4.0*i/7,top+2.16,4.5,.18,.23,olive,0 if i%2==0 else 1)
box('Pergola fascia',cx,cy-2.0,top+2.2,4.55,.22,.40,olive)
# Opaque decorative entrances, distinguish lobby from outdoor parts without fictional site access details.
section='Entrance portals';cy,wf=dims[0][2],dims[0][1];yp=cy-dims[0][3]/2
for j in [-1,1]:box('Lobby portal pilaster',j*3.7,yp-.77,1.99,.33,1.8,3.98,olive)
box('Glass entry canopy',0,yp-1.10,3.68,7.48,2.5,.29,olive);box('Lobby warm strip',0,yp-1.15,3.52,6.9,.065,.035,lamps,1)
box('Entry sign panel',0,yp-1.89,3.92,5.8,.12,.53,olive)
label('CASCADE  GARDENS',0,yp-1.964,3.93,.31)
# Mesh assembly with human-readable floor identity.
for (sc,n,m,lev),(v,f) in parts.items():
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(m);d.update()
 ob=bpy.data.objects.new(sc+' | '+n+' | '+m.name,d);s.collection.objects.link(ob);ob['detail']=lev
# CC0 imported planter is used only on the forecourt, preserving original component art UIDs.
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=os.path.join(root,'source','vaso_planta.glb'))
new=list(set(bpy.data.objects)-before);geo=[o for o in new if o.type=='MESH'];points=[o.matrix_world@Vector(p) for o in geo for p in o.bound_box];lo=Vector([min(p[i] for p in points) for i in range(3)]);hi=Vector([max(p[i] for p in points) for i in range(3)]);scale=1.48/(hi.z-lo.z)
M=Matrix.Translation(Vector((4.25,yp-2.25,.045)))@Matrix.Scale(scale,4)@Matrix.Translation(Vector((-(hi.x+lo.x)/2,-(hi.y+lo.y)/2,-lo.z)))
for o in geo:
 original=o.matrix_world.copy();o.parent=None;o.matrix_world=M@original;o.name='CC0 forecourt planter '+o.name;o['detail']=1
 c=o.copy();c.data=o.data;s.collection.objects.link(c);c.matrix_world=Matrix.Translation(Vector((-8.5,0,0)))@o.matrix_world
for o in new:
 if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
# Record counted façade storeys from actual generated geometry before export.
occupied=sorted(set(o.name.split(' | ')[0] for o in s.objects if o.type=='MESH' and ' | Deep window bay glass | ' in o.name))
assert len(occupied)==16
with open('authoring.json','w') as f:json.dump({'occupiedVisualLevels':occupied,'levelCount':len(occupied),'scope':'exterior visual levels only'},f,indent=2)
for name,lev in [('LOD0',1),('LOD1',0)]:
 bpy.ops.object.select_all(action='DESELECT')
 for o in s.objects:
  if o.type=='MESH' and o.get('detail',0)<=lev:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=os.path.join(root,'models',name+'.glb'),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False,export_draco_mesh_compression_enable=False)
# Render image lighting; photo-only plane but tower and GLB geometry match.
s.render.engine='CYCLES';s.cycles.samples=72;s.cycles.max_bounces=4;s.cycles.use_denoising=False
s.render.resolution_x=950;s.render.resolution_y=1050;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
s.world=bpy.data.worlds.new('Sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background')
bpy.ops.mesh.primitive_plane_add(size=1600,location=(0,0,-.345));bpy.context.object.name='Render backdrop';bpy.context.object.data.materials.append(mat('Blue slate backdrop',(.21,.235,.225),.87))
def light(n,t,xyz,at,e,col,sz):
 da=bpy.data.lights.new(n,t);da.energy=e;da.color=col
 if t=='SUN':da.angle=sz
 else:da.size=sz
 ob=bpy.data.objects.new(n,da);s.collection.objects.link(ob);ob.location=xyz;ob.rotation_euler=(Vector(at)-ob.location).to_track_quat('-Z','Y').to_euler();return ob
sun=light('Sun','SUN',(45,-60,80),(0,0,21),3.1,(1,.90,.70),.14)
fill=light('Broad sky reflector','AREA',(-44,-44,67),(0,0,23),35000,(.69,.80,1),40)
entry=light('Entrance accent','AREA',(0,yp-1.8,3.45),(0,yp-5,0),0,(1,.59,.24),5)
camd=bpy.data.cameras.new('Tall tower view');cam=bpy.data.objects.new('Tall tower view',camd);s.collection.objects.link(cam);s.camera=cam
cam.location=(76,-106,76);cam.rotation_euler=(Vector((0,0,26))-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=75
bg.inputs[0].default_value=(.61,.74,.85,1);bg.inputs[1].default_value=.58
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'Cascade-Garden.blend'),compress=True)
def render(n):
 s.render.filepath=os.path.join(root,'renders',n);bpy.ops.render.render(write_still=True)
render('01-day.jpg')
sun.data.energy=.29;sun.data.color=(.57,.68,1);fill.data.energy=5800;entry.data.energy=680;bg.inputs[0].default_value=(.23,.36,.59,1);bg.inputs[1].default_value=.36
for i,m in enumerate(glass):m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=[.035,.11,.58,.035,.33][i]
lamps.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=4
render('02-evening.jpg')
