import bpy,math,hashlib,json
from mathutils import Vector,Matrix
from pathlib import Path
from collections import defaultdict
P=Path(__file__).resolve().parent
# fictional contemporary narrow triangular boutique residence, decorative geometry only
TAU=math.tau
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for args in [('Ivory aggregate',(.66,.61,.51),.6,.04,0),('Warm deep concrete',(.38,.29,.19),.62,.08,0),('Obsidian bronze',(.13,.094,.062),.34,.68,0),('Brushed copper',(.44,.255,.135),.36,.56,0),('Green-grey zinc',(.132,.245,.225),.46,.45,0),('Marine glazing',(.07,.18,.205),.22,.38,0),('Fog glazing',(.15,.275,.275),.29,.34,0),('Dusk wheat',(.63,.45,.25),.48,.08,.29),('Dusk amber',(.83,.51,.22),.46,.07,.56),('Deep shadow',(.044,.048,.046),.61,0,0),('Dark pavers',(.155,.175,.18),.71,.07,0),('Paving grout',(.089,.101,.104),.82,0,0),('Brushed silver',(.33,.41,.395),.46,.55,0),('Warm entrance strip',(.92,.75,.42),.47,.1,.8),('Deck aggregate',(.29,.325,.31),.78,0,0)]:
  n,c,r,m,e=args;ma=bpy.data.materials.new(n);ma.diffuse_color=(*c,1);ma.use_nodes=True;pr=ma.node_tree.nodes.get('Principled BSDF')
  pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Metallic'].default_value=m;pr.inputs['Roughness'].default_value=r;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e;M[n]=ma
def mesh(group,material,verts,faces):
 v,f=G[(group,material)];k=len(v);v.extend(verts);f.extend(tuple(k+i for i in x) for x in faces)
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(g,m,x,y,z,w,d,h,ang=0,faces=None):
 c,s=math.cos(ang),math.sin(ang);v=[(x+a*w*c/2-b*d*s/2,y+a*w*s/2+b*d*c/2,z+k*h/2) for k in [-1,1] for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 mesh(g,m,v,CF if faces is None else [CF[i] for i in faces])
def prism(g,m,p,z,h,cap=True):
 n=len(p);v=[(*xy,k) for k in [z,z+h] for xy in p]
 f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 if cap:f+=[tuple(reversed(range(n))),tuple(range(n,2*n))]
 mesh(g,m,v,f)
def contour(s,cx=0,cy=0):
 p=[Vector((0,-9.4)),Vector((7.0,6.6)),Vector((-7.0,6.6))]
 pp=[]
 for i,v in enumerate(p):
  aa=v.lerp(p[i-1],.15);bb=v.lerp(p[(i+1)%3],.15)
  pp.extend(((aa.x*s+cx,aa.y*s+cy),(bb.x*s+cx,bb.y*s+cy)))
 return [Vector(v) for v in pp]
def facepane(g,m,a,b,z,height,margin=.0,out=0):
 t=(b-a).normalized();n=Vector((t.y,-t.x));aa=a+t*margin+n*out;bb=b-t*margin+n*out
 mesh(g,m,[(*aa,z),(*bb,z),(*bb,z+height),(*aa,z+height)],[(0,1,2,3)])
def facade(g,m,a,b,u,z,w,d,h,offset=0,far=False):
 t=(b-a).normalized();n=Vector((t.y,-t.x));p=a+t*u+n*offset
 # +local y lies inward; outer face is local -y. Remove rear and cap faces only on far.
 box(g,m,p.x,p.y,z,w,d,h,math.atan2(t.y,t.x),[2,3,5] if far else None)
def strip(g,m,a,b,u,z,w,h,out):
 t=(b-a).normalized();n=Vector((t.y,-t.x));p=a+t*u
 facepane(g,m,p-t*w/2,p+t*w/2,z-h/2,h,0,out)
def batch_create():
 for (part,m),(v,f) in G.items():
  md=bpy.data.meshes.new(part+' – '+m);md.from_pydata(v,[],f);md.update();md.materials.append(M[m])
  ob=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(ob)
def planter():
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/vaso_planta.glb'))
 imported=[ob for ob in bpy.data.objects if ob not in before];mo=[o for o in imported if o.type=='MESH']
 bb=[o.matrix_world@Vector(v) for o in mo for v in o.bound_box];lo=Vector([min(p[i] for p in bb) for i in range(3)]);hi=Vector([max(p[i] for p in bb) for i in range(3)]);s=1.04/(hi.z-lo.z);tr=Matrix.Scale(s,4)@Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
 for x in [-2.98,2.98]:
  t=Matrix.Translation(Vector((x,-8.3,.2)))@tr
  for o in mo:
   ob=o.copy();ob.data=o.data;ob.parent=None;ob.matrix_world=t@o.matrix_world;ob.name='CC0 planter '+str(x);bpy.context.collection.objects.link(ob)
 for o in imported:bpy.data.objects.remove(o,do_unlink=True)
def gen(near):
 setup()
 basez=4.5;h=2.85
 # sculpted wedge-shaped plaza and shallow entrance landing
 pp=[(-8.9,8.1),(-8.9,-.4),(-2.7,-11.2),(2.7,-11.2),(8.9,-.4),(8.9,8.1)]
 prism('Triangular site','Dark pavers',[Vector(xy) for xy in pp],0,.2)
 if near:
  for i in range(16): box('Entry stone seams','Paving grout',0,-10.8+i*.20,.209,5.14,.016,.01)
  for i in range(7):box('Entry stone seams','Paving grout',-2.4+i*.8,-9.3,.209,.014,3.28,.012)
 p=contour(1.02)
 prism('Lobby sandstone footing','Ivory aggregate',contour(1.06),.2,.30)
 prism('Lobby parapet','Warm deep concrete',contour(1.06),4.05,.45)
 for j in range(6):
  a,b=p[j],p[(j+1)%6];L=(b-a).length;n=max(1,round(L/2.0));t=(b-a).normalized()
  for k in range(n):
   u=L*(k+.5)/n
   facepane('Recessed lobby glass','Marine glazing',a+t*L*k/n,a+t*L*(k+1)/n,.46,3.64,.095,-.17)
   facade('Lobby structural piers','Ivory aggregate',a,b,L*k/n,2.18,.19,.36,3.69,.02,far=not near)
   if near:facade('Lobby bronze trim','Obsidian bronze',a,b,u,2.20,.055,.14,3.52,-.08)
   else:strip('Lobby bronze trim','Obsidian bronze',a,b,u,2.20,.055,3.52,-.01)
 # nose entrance faces toward y negative
 Y=min(v.y for v in p)
 box('Nose deep doorway frame','Obsidian bronze',0,Y-.11,2.01,2.17,.32,3.20)
 for x in [-.495,.495]:
  box('Front door leaf','Fog glazing',x,Y-.30,1.99,.91,.095,3.03)
  if near:box('Door pull handle','Brushed copper',x*.30,Y-.37,1.70,.07,.07,.65)
 # canopy is an independent bevelled six-sided floating awning
 cp=[(-2.9,Y-.37),(-2.4,Y-2.8),(2.4,Y-2.8),(2.9,Y-.37),(2.2,Y+.7),(-2.2,Y+.7)]
 prism('Entry cantilever roof','Ivory aggregate',[Vector(x) for x in cp],3.42,.26)
 prism('Entry cantilever underside','Green-grey zinc',[Vector(x)*.99 for x in cp],3.26,.15)
 for x in [-2.23,2.23]:box('Entry columns','Brushed copper',x,Y-2.38,1.75,.16,.16,3.10)
 box('Canopy underlight','Warm entrance strip',0,Y-2.50,3.245,4.25,.052,.027)
 box('Entry threshold','Ivory aggregate',0,Y-1.18,.265,2.6,2.18,.14)
 # triangular roof taper at first two setbacks, same geometry/window pattern in both LODs
 for i in range(16):
  z=basez+h*i;s=1.0-.005*i-(.075 if i>=6 else 0)-(.10 if i>=11 else 0)-(.04 if i>=14 else 0)
  p=contour(s,0,.045*i)
  prism('01 cornice','Ivory aggregate',contour(s+.025,0,.045*i),z,.18)
  prism('02 spandrel shadow band','Warm deep concrete',p,z+.17,.29,near)
  for j in range(6):
   a,b=p[j],p[(j+1)%6];L=(b-a).length;t=(b-a).normalized()
   n=1 if j%2==0 else max(3,round(L/2.10));step=L/n
   for k in range(n):
    q=i*983+j*127+k*719+i*k*53+(i+j+1)*(k+3)**2;mat=['Marine glazing','Marine glazing','Fog glazing','Marine glazing','Dusk wheat','Marine glazing','Fog glazing','Marine glazing','Dusk amber','Marine glazing','Fog glazing'][q%11]
    u=(k+.5)*step
    a2,b2=a+t*step*k,a+t*step*(k+1)
    facepane('03 recessed windows',mat,a2,b2,z+.40,h-.56,.08,-.19)
    facade('04 limestone fins','Ivory aggregate',a,b,step*k,z+h*.51,.17,.42,h-.28,.015,far=not near)
    # full dark grid placement the same both LODs to avoid emissive footprint popping
    for delta,dw,dh,dz in [(0,.058,h-.59,z+h*.53)]: 
     if near:facade('05 bronze mullions','Obsidian bronze',a,b,u+delta,dz,dw,.115,dh,-.11)
     else:strip('05 bronze mullions','Obsidian bronze',a,b,u+delta,dz,dw,dh,-.052)
    if near:facade('06 bronze transoms','Obsidian bronze',a,b,u,z+h*.73,step-.11,.11,.055,-.107)
    else:strip('06 bronze transoms','Obsidian bronze',a,b,u,z+h*.73,step-.11,.055,-.052)
    # nose has narrow balconies and projecting copper hood, others select a few patterned facade pockets
    if j==0 or (j%2==1 and k==n-1 and i%3==1):
     dep=.65 if j==0 else .42
     facade('07 balcony ledges','Ivory aggregate',a,b,u,z+.20,step*.91,dep+.05,.17,dep*.43,far=False)
     facade('08 bronze balcony cap','Brushed copper',a,b,u,z+.35,step*.91,.13,.12,dep*.88,far=not near)
     if near:facade('09 balcony rail','Green-grey zinc',a,b,u,z+.65,step*.91,.09,.50,dep*.86)
     else:strip('09 balcony rail','Green-grey zinc',a,b,u,z+.65,step*.91,.50,dep*.91)
  # three step terraces plus upper open roof deck, all silhouettes preserved
  if i in (5,10,13,15):
   prism('10 terrace decks','Deck aggregate',contour(s+.04,0,.045*i),z+h-.04,.12)
   for j in range(6):
    a,b=p[j],p[(j+1)%6];L=(b-a).length;t=(b-a).normalized()
    facade('11 deck handrails','Brushed silver',a,b,L/2,z+h+.57,L,.08,.065,.04,far=not near)
    for k in range(0,max(2,round(L/1.6))):
     u=L*(k+.2)/max(2,round(L/1.6))
     if near:facade('12 deck stanchions','Brushed silver',a,b,u,z+h+.30,.055,.07,.53,.04)
     else:strip('12 deck stanchions','Brushed silver',a,b,u,z+h+.30,.055,.53,.075)
 z=basez+16*h
 # offset triangular lantern crown: a separate screened rooftop enclosure with exposed supports
 q=contour(.46,0,1.20)
 prism('Crown floor','Ivory aggregate',contour(.48,0,1.20),z+.05,.20)
 prism('Crown lower screen','Green-grey zinc',contour(.40,0,1.20),z+.25,.94)
 for j in range(6):
  a,b=q[j],q[(j+1)%6];L=(b-a).length;n=max(2,round(L/.45))
  for k in range(n):
   facade('Crown copper louvers','Brushed copper',a,b,L*(k+.3)/n,z+1.14,.10,.15,1.54,.0,far=not near)
 prism('Crown triangular canopy','Ivory aggregate',contour(.50,0,1.20),z+1.93,.21)
 for x in [-.7,.7]:
  box('Roof equipment','Brushed silver',x,2.1,z+2.30,1.15,.91,.31)
  for k in range(3 if near else 2):box('Roof grille slits','Deep shadow',x-.32+k*.3,2.1,z+2.47,.07,.75,.02)
 # dynamic visual detail omitted from low tier only on secondary non-silhouette surfaces
 batch_create();planter()
 # sign converted to mesh, shared text and geometry in both detail tiers
 cv=bpy.data.curves.new('Prism Entrance identity',type='FONT');cv.body='P R I S M';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.205;cv.extrude=.003;cv.materials.append(M['Warm entrance strip']);ob=bpy.data.objects.new('PRISM entry sign',cv);bpy.context.collection.objects.link(ob)
 ob.location=(0,Y-2.805,3.53);ob.rotation_euler=(math.pi/2,0,0);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
 name='Prism-Near' if near else 'Prism-Far'
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
gen(True);gen(False)
