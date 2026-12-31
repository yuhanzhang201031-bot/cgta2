"""FOLDLIGHT COURT / original fictional mixed-use residential exterior. Blender 4."""
import bpy, math, random, os, sys, json, struct
from pathlib import Path
from mathutils import Vector, Matrix
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(714); M={}
def mat(name,col,r=.55,metal=0,em=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal
 if em:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=em
 M[name]=m
mat('Ivory limestone',(.66,.55,.40),.7);mat('Muted terra-cotta',(.39,.14,.073),.76);mat('Stone trim',(.80,.72,.55));mat('Patinated green',(.097,.24,.20),.42,.22)
mat('Bronze metal',(.20,.13,.082),.40,.45);mat('Recess shadow',(.052,.067,.066));mat('Shop glazing',(.095,.20,.22),.25,.3);mat('Blue glazing',(.12,.245,.31),.26,.31);mat('Cloud glazing',(.21,.32,.35),.32,.16)
mat('Dusk pale',(.60,.45,.27),.48,.05,.23);mat('Dusk gold',(.84,.45,.17),.43,.07,.55);mat('Dusk linen',(.72,.58,.38),.5,.05,.31)
mat('Concrete paving',(.45,.43,.39));mat('Paving joint',(.26,.26,.24));mat('Leaf green',(.15,.24,.13));mat('Sage leaves',(.25,.32,.17));mat('Shop lamp',(.94,.70,.38),.44,0,1.8);mat('Blackened steel',(.049,.061,.06),.45,.43)
mat('Awning linen',(.67,.54,.36));mat('Light gravel',(.56,.52,.45));mat('Clay pot',(.38,.18,.10))
G={}; part=''; lod=0
def geom(n,vs,fs):
 k=(part,n)
 if k not in G:G[k]=[[],[]]
 verts,faces=G[k];i=len(verts);verts.extend(vs);faces.extend([tuple(i+v for v in f) for f in fs])
def box(x,y,z,a,b,c,m):
 if min(a,b,c)<=0:return
 vs=[(x+i*a/2,y+j*b/2,z+k*c/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
 geom(m,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
def prism(points,z,h,m):
 n=len(points);geom(m,[(x,y,k) for k in [z,z+h] for x,y in points],[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def ring(x,y,z,ra,h,m,n=8,s=1):
 prism([(x+ra*math.cos(2*math.pi*i/n),y+ra*s*math.sin(2*math.pi*i/n)) for i in range(n)],z,h,m)
def wing(cx,w,d,y,levels,index):
 global part
 h=2.85
 for i in range(levels):
  part=('West' if index==0 else 'East')+'_%02d'%(i+1)
  base=4.5+h*i
  inset=(.67 if i>=levels-4 else 0)+(.98 if i>=levels-2 else 0)
  ww=w-inset;dd=d-2*inset; xx=cx+(-.5 if index==0 else .5)*inset
  glist=['Blue glazing','Cloud glazing','Dusk linen','Dusk pale','Dusk gold']
  box(xx,y,base+h*.47,ww-.75,dd-.75,h*.96,'Recess shadow'); box(xx,y,base+.12,ww+.12,dd+.12,.24,'Stone trim');box(xx,y,base+h-.15,ww,dd,.26,'Ivory limestone')
  for dx,dy,sign in [(1,0,1),(1,0,-1),(0,1,1),(0,1,-1)]:
   # parameter along front/back or side, with positive outward depth
   length=ww if dx else dd; cnt=max(2,round(length/2.95));pitch=length/cnt
   def face(u,out,z,sw,dep,hh,m):
    xx2=xx+u if dx else xx+sign*(ww/2+out);yy2=y+sign*(dd/2+out) if dx else y+u
    box(xx2,yy2,z,sw if dx else dep,dep if dx else sw,hh,m)
   def flat_face(u,out,z,sw,dep,hh,m):
    # Near's original window trims reduced to a front quad, at the actual exposed surface.
    xx2=xx+u if dx else xx+sign*(ww/2+out+dep/2);yy2=y+sign*(dd/2+out+dep/2) if dx else y+u
    vs=[(xx2+dx*du,yy2+dy*du,z+dz) for du,dz in [(-sw/2,-hh/2),(sw/2,-hh/2),(sw/2,hh/2),(-sw/2,hh/2)]]
    geom(m,vs,[(3,2,1,0) if (dx and sign==1) or (dy and sign==-1) else (0,1,2,3)])
   front=dx and sign==-1
   for j in range(cnt):
    u=-length/2+pitch*(j+.5);code=(i*23+j*13+index*7+sign+dx*3)%11
    glass=glist[0 if code<4 else 1 if code<7 else 2 if code<9 else 3 if code<10 else 4]
    face(u,-.335,base+h*.51,pitch-.26,.10,h-.54,glass)
    flat_face(u,-.25,base+h*.47,.055,.08,h-.48,'Bronze metal')
    flat_face(u,-.25,base+1.86,pitch-.23,.08,.055,'Bronze metal')
    if code in [2,4,6,8]:flat_face(u-.29,-.20,base+2.14,(pitch-.27)*.66,.05,.52,'Awning linen')
    if True:face(u-pitch*.5,.005,base+h/2,.24,.80,h-.23,'Muted terra-cotta' if index==0 and j%3<2 else 'Ivory limestone')
    if front and (j+index)%3==(i//3)%2 and i!=levels-1:
     ext=.96
     face(u,ext/2,base+.12,pitch*.94,ext+.10,.22,'Stone trim')
     face(u,ext-.08,base+.56,pitch*.94,.13,.81,'Patinated green')
     if True:
      for side in [-1,1]:face(u+side*(pitch*.46-.06),ext*.48,base+.52,.10,ext,.75,'Patinated green')
     flat_face(u,ext-.08,base+1.00,pitch*.98,.14,.065,'Bronze metal')
     for k in [-1,0,1]:flat_face(u+k*pitch/4,ext,base+.56,.026,.025,.66,'Bronze metal')
    elif front:
     flat_face(u,.0,base+.43,pitch-.29,.42,.145,'Ivory limestone')
 # stepped roof enclosure and decorative framework
 part=('West' if index==0 else 'East')+'_crown'; z=4.5+h*levels
 ww=w-1.65;dd=d-3.3;xx=cx+(-.5 if index==0 else .5)*1.65
 box(xx,y,z,ww,dd,.25,'Light gravel')
 for sg in [-1,1]:
  box(xx,y+sg*dd/2,z+.28,ww,.20,.56,'Muted terra-cotta')
  box(xx+sg*ww/2,y,z+.28,.20,dd,.56,'Muted terra-cotta')
 box(xx+.2,y+.8,z+.82,ww*.44,dd*.48,1.60,'Patinated green')
 if True:
  box(xx+.2,y+.8,z+1.71,ww*.47,dd*.52,.20,'Bronze metal')
  for j in range(6):box(xx-ww*.20+j*.64,y-.1,z+1.05,.18,dd*.41,1.7,'Ivory limestone')
 for j in range(2):
  ring(xx-ww*.30,y+dd*(.05+j*.19),z+.13,.53,.59,'Blackened steel',12)
def generate(level):
 global lod,part,G
 lod=level;G={}
 global prefix;prefix='L'+str(lod)+'_'
 part='Plinth';box(0,0,.14,22.8,18.1,.28,'Concrete paving')
 if lod<2:
  for a in range(-5,6):box(a*2.0,0,.286,.023,18.0,.012,'Paving joint')
  for a in range(-4,5):box(0,a*2.0,.286,22.7,.023,.012,'Paving joint')
 box(0,.45,.40,19.65,12.65,.28,'Ivory limestone');box(0,.48,2.42,18.2,11.2,4.15,'Recess shadow');box(0,.42,4.34,20.15,12.9,.36,'Stone trim')
 part='Arcade_Ground';y=-5.65
 for b in range(7):
  x=(b-3)*2.64
  box(x,y,2.45,2.50,.16,3.57,'Shop glazing')
  if True:
   box(x,y-.10,2.47,.075,.06,3.72,'Bronze metal')
   box(x,y-.10,3.28,2.58,.06,.08,'Bronze metal')
  box(x+1.28,y-.24,2.39,.24,.58,3.8,'Ivory limestone')
  if b in (0,1,4,5,6):
   box(x,y-.69,3.34,2.67,1.35,.17,'Patinated green')
   if lod==0:
    for j in range(4):box(x-.95+j*.60,y-1.30,3.30,.31,.10,.18,'Awning linen')
  else:
   box(x,y-1.05,3.73,2.68,2.45,.23,'Muted terra-cotta')
   if True:
    box(x,y-.63,3.56,.68,.12,.10,'Shop lamp')
    box(x+1.14,y-1.80,1.98,.12,.14,3.33,'Bronze metal')
 for b in range(5):
  for sg in [-1,1]:
   yy=-4.4+b*2.35;box(sg*9.55,yy,2.40,.18,2.10,3.59,'Shop glazing');box(sg*9.61,yy-1.05,2.40,.58,.19,3.7,'Muted terra-cotta')
 for i in [-1,1]:
  xx=8.1*i;box(xx,-7.67,.58,2.38,.88,.53,'Muted terra-cotta');box(xx,-7.67,.90,2.3,.80,.26,'Leaf green')
  if lod==0: 
   for k in [-1,0,1]:ring(xx+k*.56,-7.67,1.02,.35,.20,'Sage leaves',8)
 if True:
  part='Portals_and_signs'
  for xx,wd in [(-6.58,4.55),(-1.28,4.62),(6.50,4.63)]:
   box(xx,-5.98,3.03,wd,.18,.41,'Patinated green')
  for xx in [-7.92,-5.28,-2.64,0,2.64,5.28,7.92]:
   box(xx,-5.80,1.9,.13,.08,2.69,'Bronze metal')
   if lod==0:
    for off in [-.18,.18]:box(xx+off,-5.86,1.54,.04,.11,.42,'Stone trim')
    for side in [-1,1]:box(xx+side*.78,-5.77,.76,.84,.12,.30,'Muted terra-cotta')
  for xx in [-6.2,6.6]:
   box(xx,-7.62,.67,1.36,.41,.13,'Awning linen')
   for k in (-.48,.48):box(xx+k,-7.62,.48,.09,.28,.36,'Blackened steel')
 # connected inner spine, west tower, stepped east wing 
 wing(-5.30,9.1,11.95,.4,15,0);wing(5.16,8.81,10.15,.78,12,1)
 part='Lantern_Stair';box(.03,1.3,21.45,1.83,8.7,34,'Patinated green')
 for i in range(12):
  z=4.85+i*2.85;box(.03,-3.10,z+1.0,1.44,.12,1.96,'Cloud glazing');box(.03,-3.29,z+2.22,1.84,.47,.18,'Bronze metal')
 objs=[]
 for (section,material),(v,f) in G.items():
  mesh=bpy.data.meshes.new(section+' '+material);mesh.from_pydata(v,[],f);mesh.materials.append(M[material]);mesh.update()
  ob=bpy.data.objects.new(prefix+section+' / '+material,mesh);coll.objects.link(ob);objs.append(ob)
 if lod<2:
  for xx,txt in [(-6.58,'LEAF  /  TEA'),(-1.28,'FOLDLIGHT  COURT'),(6.50,'PAPER  /  GOODS')]:
   cv=bpy.data.curves.new('Shop identity',type='FONT');cv.body=txt;cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.28;cv.extrude=.005;cv.materials.append(M['Stone trim']);ob=bpy.data.objects.new('Shop letters '+txt,cv);coll.objects.link(ob);ob.location=(xx,-6.083,3.03);ob.rotation_euler=(math.pi/2,0,0)
   bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');objs.append(ob)
 return objs
def select(objs):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objs:o.select_set(True)
 if objs:bpy.context.view_layer.objects.active=objs[0]
def imported_rack(level):
 # genuine upstream rack; glTF files converted in scene through Blender's importer.
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(root/'source/bicicletario.glb'));objs=[o for o in bpy.data.objects if o not in before];meshes=[o for o in objs if o.type=='MESH']
 points=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box];mn=Vector([min(v[i] for v in points) for i in range(3)]);mx=Vector([max(v[i] for v in points) for i in range(3)]);s=2.4/max(mx.x-mn.x,mx.y-mn.y);trans=Matrix.Translation(Vector((3.30,-7.50,.29)))@Matrix.Scale(s,4)@Matrix.Translation(Vector((-(mn.x+mx.x)/2,-(mn.y+mx.y)/2,-mn.z)))
 for o in meshes:
  world=o.matrix_world.copy();o.parent=None;o.matrix_world=trans@world;o.name='CC0_Cycle_Stand_'+o.name
  for c in list(o.users_collection):c.objects.unlink(o)
  coll.objects.link(o)
 for o in objs:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 return meshes

coll=bpy.data.collections.new('EDITABLE • LOD2 Night Continuity');scene.collection.children.link(coll);objs=generate(2)
# Editable scene remains by structural section before runtime batching.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Foldlight-Far-v2.blend'),compress=True)
groups={}
for o in objs:
 if o.type=='MESH':groups.setdefault(tuple(m.name for m in o.data.materials if m),[]).append(o)
for names,group in groups.items():
 select(group)
 if len(group)>1:bpy.ops.object.join()
 group[0].name='LOD2 batch · '+('/'.join(names) or 'Default')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(root/'Foldlight-Far-v2.glb'),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_animations=False)
