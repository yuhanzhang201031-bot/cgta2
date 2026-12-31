import bpy,math,random,json,hashlib
import numpy as np
from mathutils import Vector,Matrix
from pathlib import Path
from collections import defaultdict
P=Path(__file__).parent
# Fictional exterior visual model only; scene-sized dimensions are artistic.
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
G=defaultdict(lambda:[[],[]])
PAL={
'Sandstone':((.66,.57,.43),.7,.04,0),
'Soft concrete':((.46,.42,.35),.72,0,0),
'Terracotta':((.31,.106,.052),.53,.13,0),
'Ceramic Tint':((.48,.19,.087),.56,.11,0),
'Slate':((.10,.12,.119),.66,.09,0),
'Warm timber':((.32,.18,.082),.63,0,0),
'Bronze':((.105,.078,.058),.40,.67,0),
'Olive metal':((.12,.16,.146),.44,.5,0),
'Metal bright':((.30,.35,.33),.42,.55,0),
'Glazing 1':((.066,.13,.15),.27,.24,0),
'Glazing 2':((.125,.21,.22),.30,.27,0),
'Curtain neutral':((.25,.27,.255),.58,.0,0),
'Warm window':((.88,.61,.33),.48,.03,.65),
'Soft window':((.62,.55,.40),.52,.03,.39),
'Entry glow':((.92,.79,.50),.51,.03,.9),
'Pavement':((.24,.26,.245),.84,0,0),
'Deep reveal':((.035,.044,.042),.77,0,0),
'Leaf':((.14,.23,.11),.77,0,0),
}
M={}
def noisy_tile(name,c):
 # A repeatable subtle baked stone grain, not a façade or window photograph.
 random=np.random.default_rng(150+len(name)); n=256
 raw=random.normal(0,1,(n,n))
 y,x=np.mgrid[0:n,0:n]; grain=.028*raw+.035*np.sin(x*math.tau*3/n)*np.cos(y*math.tau*4/n)+.012*np.sin((x*7+y*2)*math.tau/n)
 rgba=np.ones((n,n,4),np.float32)
 for k,v in enumerate(c):rgba[:,:,k]=np.clip(v*(1+grain),.01,1.)
 im=bpy.data.images.new(name+' original grain',width=n,height=n)
 im.pixels.foreach_set(rgba.reshape(-1)); im.pack()
 return im
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for n,(c,r,m,e) in PAL.items():
  ma=bpy.data.materials.new(n);ma.diffuse_color=(*c,1);ma.use_nodes=True
  pr=ma.node_tree.nodes.get('Principled BSDF')
  pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Metallic'].default_value=m;pr.inputs['Roughness'].default_value=r
  pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e
  if n in ['Sandstone','Soft concrete','Terracotta','Ceramic Tint','Pavement','Warm timber']:
   tx=ma.node_tree.nodes.new('ShaderNodeTexImage');tx.image=noisy_tile(n,c);ma.node_tree.links.new(tx.outputs['Color'],pr.inputs['Base Color'])
  M[n]=ma
def mesh(g,m,v,f):
 a,b=G[(g,m)];k=len(a);a.extend(v);b.extend(tuple(k+i for i in q) for q in f)
def box(g,m,x,y,z,w,d,h,rot=0,side=None):
 c,s=math.cos(rot),math.sin(rot)
 a=[(x+c*i*w/2-s*j*d/2,y+s*i*w/2+c*j*d/2,z+q*h/2) for q in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 mesh(g,m,a,CF if side is None else [CF[i] for i in side])
def axial(g,m,a,t,z,w,d,h,out=0,far=False):
 n=Vector((t.y,-t.x));c=a+n*out
 box(g,m,*c,z,w,d,h,math.atan2(t.y,t.x),[0,1,2,3,5] if far else None)
def pane(g,m,a,t,z,w,h,out):
 n=Vector((t.y,-t.x));p=a+n*out
 u,v=p-t*w/2,p+t*w/2
 mesh(g,m,[(*u,z-h/2),(*v,z-h/2),(*v,z+h/2),(*u,z+h/2)],[(0,1,2,3)])
def prism(g,m,p,z,h,cap=True):
 n=len(p);v=[(*xy,k) for k in [z,z+h] for xy in p]
 f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 if cap:f+=[tuple(reversed(range(n))),tuple(range(n,2*n))]
 mesh(g,m,v,f)
def contour(w,d,c=.37,cy=0):
 return [Vector(q) for q in [(-w/2+c,-d/2+cy),(w/2-c,-d/2+cy),(w/2,-d/2+c+cy),(w/2,d/2-c+cy),(w/2-c,d/2+cy),(-w/2+c,d/2+cy),(-w/2,d/2-c+cy),(-w/2,-d/2+c+cy)]]
def group_create():
 for (g,m),(v,f) in G.items():
  md=bpy.data.meshes.new(g+' - '+m);md.from_pydata(v,[],f);md.update();md.materials.append(M[m])
  uv=md.uv_layers.new(name='Surface')
  # Genuine tile coordinates, projection based on each face normal.
  for po in md.polygons:
   axis=max(range(3),key=lambda i:abs(po.normal[i]));u,vv=[i for i in range(3) if i!=axis]
   for li in po.loop_indices:
    co=md.vertices[md.loops[li].vertex_index].co;uv.data[li].uv=(co[u]/.95,co[vv]/.95)
  ob=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(ob)
def planters():
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/vaso_planta.glb'))
 imported=[o for o in bpy.data.objects if o not in before];mo=[o for o in imported if o.type=='MESH']
 bb=[o.matrix_world@Vector(v) for o in mo for v in o.bound_box];lo=Vector([min(p[i] for p in bb) for i in range(3)]);hi=Vector([max(p[i] for p in bb) for i in range(3)])
 s=1.05/(hi.z-lo.z);T=Matrix.Scale(s,4)@Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
 for x in [-4.50,4.50]:
  A=Matrix.Translation(Vector((x,-9.30,.16)))@T
  for ob in mo:
   q=ob.copy();q.parent=None;q.data=ob.data;q.matrix_world=A@ob.matrix_world;q.name='CC0 foyer planter';bpy.context.collection.objects.link(q)
 for ob in imported:bpy.data.objects.remove(ob,do_unlink=True)
def leaf_cluster(g,x,y,z,near):
 # abstract small leafy architectural pots; no real-world plants claimed.
 for j in range(7 if near else 4):
  a=j*2.39996;dx=.17*math.cos(a);dy=.17*math.sin(a);hh=.24+.06*(j%3)
  a1=(x+dx,y+dy,z);a2=(x+dx*2.3,y+dy*2.3,z+hh)
  mesh(g,'Leaf',[a1,(x+dx+.09,y+dy-.07,z+.07),a2,(x+dx-.09,y+dy+.07,z+.07)],[(0,1,2,3)])
def panel_window(g,a,t,z,H,w,index,near,door=False,forced=None):
 # Recessed glass backed by dark rear plane; masonry pier + sill + lintel are exterior solids.
 m=['Glazing 1','Glazing 2','Glazing 1','Warm window','Curtain neutral','Glazing 1','Soft window','Glazing 2','Glazing 1'][index%9]
 if door:m='Glazing 2'
 if forced:m=forced
 axial(g,'Deep reveal',a,t,z,w,.035,H,-.34,False)
 pane(g,m,a,t,z,w-.05,H-.04,-.307)
 # Both LODs retain same projected emissive footprint by maintaining frames and transoms.
 for x in [-w/2+.035,w/2-.035,0]:
  if near:axial(g,'Bronze',a+t*x,t,z,.07,.105,H,-.25)
  else:
   c=a+t*x+Vector((t.y,-t.x))*(-.25);box(g,'Bronze',*c,z,.07,.105,H,math.atan2(t.y,t.x),[2,3,5])
 for zz in [z-H/2+.04,z+H/2-.04,z+H*.23]:
  if near:axial(g,'Bronze',a,t,zz,w,.105,.07,-.25)
  else:
   c=a+Vector((t.y,-t.x))*(-.25);box(g,'Bronze',*c,zz,w,.105,.07,math.atan2(t.y,t.x),[0,1,2])
 if near and door: axial(g,'Metal bright',a+t*.12,t,z-.35,.062,.08,.42,-.16)
def balconies(g,a,t,z,w,near,index,depth):
 # Deliberately staggered single-apartment boxes, with physical floor and front/rear side returns.
 n=Vector((t.y,-t.x))
 axial(g,'Soft concrete',a,t,z+.11,w,depth+.23,.22,depth*.42)
 axial(g,'Terracotta',a,t,z+.21,w+.07,.11,.14,depth*.94)
 # opaque ceramic panel on one side, separate balcony railing on other
 side=-1 if index%2==0 else 1
 b=a+t*side*(w/2-.24)+n*depth*.45
 box(g,'Ceramic Tint',*b,z+.79,.13,depth*.95,1.13,math.atan2(t.y,t.x))
 axial(g,'Bronze',a,t,z+1.23,w,.095,.09,depth*.96,not near)
 # balcony bar rails: same projected geometry and spacing; open sided far trim.
 for j in range(1, max(5,int(w/.22))):
  xx=-w/2+j*w/max(5,int(w/.22))
  if near: axial(g,'Olive metal',a+t*xx,t,z+.74,.044,.065,.91,depth*.96)
  else: pane(g,'Olive metal',a+t*xx,t,z+.74,.044,.91,depth*.993)
 if near:
  for j in [-1,1]:
   b=a+t*j*(w/2-.12)+n*depth*.47
   box(g,'Bronze',*b,z+1.23,.085,depth*.95,.08,math.atan2(t.y,t.x))
 # pots remain in silhouettes (small simplification).
 if index%3!=1:
  b=a-t*side*(w/2-.49)+n*.69*depth
  box(g,'Olive metal',*b,z+.40,.43,.35,.29,math.atan2(t.y,t.x))
  leaf_cluster(g,b.x,b.y,z+.56,near)
def gen(near):
 setup()
 W,D=10.4,16.2;GS=4.65;hh=3.13;levels=14;TOP=GS+hh*levels
 prism('Pedestrian apron','Pavement',contour(12.2,19.8,.45,cy=-.8),0,.16)
 if near:
  for j in range(20):box('Apron joints','Slate',0,-10.1+j*.95,.164,11.30,.018,.008)
  for j in range(12):box('Apron joints','Slate',-5.28+j*.96,-.7,.165,.018,19.0,.008)
 # Commercial street level, ground volume entirely articulated.
 p=contour(10.76,16.6,.45)
 prism('Street floor plinth','Slate',contour(10.92,16.76,.47),.16,.18)
 prism('Street level overhanging band','Sandstone',contour(11.05,16.85,.49),4.18,.47)
 for j in range(8):
  a,b=p[j],p[(j+1)%8];L=(b-a).length;t=(b-a).normalized()
  if j%2:axial('Rounded corner wall','Sandstone',(a+b)/2,t,2.23,L,.64,3.78,.02);continue
  count=3 if j in (0,4) else 5;s=L/count
  for k in range(count):
   c=a+t*(k+.5)*s
   axial('Stone storefront piers','Sandstone',a+t*k*s,t,2.23,.30,.64,3.78,.02)
   axial('Deep storefront recess','Deep reveal',c,t,2.32,s-.32,.06,3.52,-.46)
   panel_window('Shop glazing',c,t,2.32,3.42,s-.39,3+j*k,near,door=(j==0 and k==1),forced=('Glazing 2' if j==0 and k==2 else None))
   if j==0 and k==1:
    axial('Shop entry door surround','Bronze',c,t,2.18,s-.48,.105,3.26,-.12,not near)
    pane('Full entry glass','Glazing 1',c,t,2.18,s-.61,3.11,-.047)
    for q in [-1,1]:axial('Door mullion','Bronze',c+t*q*(s*.22),t,2.18,.07,.12,3.11,.018,not near)
    axial('Entry middle bar','Metal bright',c,t,1.42,.07,.12,.36,.02,not near)
   else:
    axial('Shop sill','Slate',c,t,.46,s-.35,.70,.18,-.10,not near)
 # Offset covered entrance, roof boards and legible shop fascia. 
 box('Porch roof slab','Sandstone',0,-8.75,3.77,8.2,2.15,.29)
 box('Porch copper soffit','Bronze',0,-8.75,3.57,8.19,2.12,.12)
 box('Porch underlight','Entry glow',0,-9.18,3.494,7.0,.10,.035)
 for x in [-3.71,3.71]:
  box('Porch posts','Bronze',x,-9.62,1.87,.18,.24,3.42)
 box('Entrance threshold','Soft concrete',0,-8.67,.225,3.20,2.42,.12)
 # Main upper slab mass varies once; open loggias alternate left/right every other storey.
 for i in range(levels):
  z=GS+i*hh;w=W if i<11 else W-.85;d=D if i<11 else D-.55
  cy=0 if i<11 else .23
  p=contour(w,d,.37,cy)
  prism('Floor separator','Soft concrete',contour(w+.11,d+.10,.40,cy),z,.21)
  prism('Upper spandrel band','Terracotta',p,z+.21,.49,near)
  prism('Head band','Sandstone',p,z+hh-.22,.22,near)
  for j in range(8):
   a,b=p[j],p[(j+1)%8];L=(b-a).length;t=(b-a).normalized();g='F%02d'% (i+1)
   if j%2:axial(g+' corner ceramic','Ceramic Tint',(a+b)/2,t,z+1.82,L,.59,2.23,-.10,not near);continue
   count=3 if j in (0,4) else 5;step=L/count
   for k in range(count):
    c=a+t*(k+.5)*step;num=i*43+j*17+k*59+i*k*31+(j+1)*k**2
    # A continuous vertical ceramic blade on left front and rear service band, selected side walls.
    pier=.34 if ((j==0 and k==0) or j==4) else .25
    axial(g+' masonry pier','Sandstone',a+t*k*step,t,z+1.81,pier,.60,2.25,.003,False)
    width=step-.40
    panel_window(g+' deep inset',c,t,z+1.82,2.12,width,num,near)
    axial(g+' window ledge','Sandstone',c,t,z+.66,width+.10,.66,.10,.014,not near)
    # Group landings in two-floor pairs offset from floor to floor; left bay larger than right.
    take=(j==0 and k==((i//2)%2)*2) or (j==2 and k==1 and i%2==0) or (j==6 and k==3 and i%2==1) or (j==4 and k==2 and i%3==0)
    if take:balconies(g+' staggered balcony',c,t,z+.21,width+.26,near,num,1.08 if j==0 else .74)
    elif (j in (0,2) and ((i+k)%3==0)):
     # two separated, genuinely projecting terracotta shutter fins.
     for q in [-1,1]:
      axial(g+' Ceramic side louvers','Ceramic Tint',c+t*q*(width*.36),t,z+1.88,.072,.27,1.89,.03,not near)
    # One continuous clay-textured rib beside front bay. Not a window texture.
    if (j==0 and k==1) or (j==2 and k==4) or (j==6 and k==0):
     axial(g+' vertical clay spine','Terracotta',c-t*width*.47,t,z+1.65,.15,.33,hh-.07,.09,not near)
     if near:
      for q in range(3):axial(g+' clay seam','Ceramic Tint',c-t*(width*.47-.042*q),t,z+1.65,.015,.09,hh-.08,.275)
  if i in (3,7,10):
   # interrupted horizontal metal accent at three floors; no continuous glass curtain.
   box('Decorative copper ribbon','Bronze',0,-d/2-.04+cy,z+hh-.14,w-.84,.13,.087)
 # Slim offset upper terrace, three-dimensional roof enclosure and independent metal louvres.
 roof=contour(W-.64,D-.34,.43,.23)
 prism('Roof finishing deck','Soft concrete',roof,TOP,.22)
 for j in [0,2,4,6]:
  a,b=roof[j],roof[(j+1)%8];t=(b-a).normalized();L=(b-a).length
  axial('Roof parapet','Sandstone',(a+b)/2,t,TOP+.66,L,.15,.88,.03)
  axial('Parapet crown','Bronze',(a+b)/2,t,TOP+1.115,L,.18,.065,.03,not near)
 for j in [1,3,5,7]:
  a,b=roof[j],roof[(j+1)%8];t=(b-a).normalized();L=(b-a).length
  axial('Roof corner return','Sandstone',(a+b)/2,t,TOP+.66,L,.15,.88,.03)
 box('Recessed rooftop screen','Slate',-.8,2.0,TOP+1.45,5.0,5.7,2.50)
 box('Rooftop cap','Sandstone',-.8,2.0,TOP+2.78,5.25,5.94,.17)
 for s in [-1,1]:
  for k in range(18):
   y=-.60+k*.306;box('Roof screen blades','Olive metal',-.8+s*2.56,y,TOP+1.53,.16,.11,2.26,0,[0,1,2,3,5] if not near else None)
  for k in range(16):
   x=-3.09+k*.307;box('Roof screen blades','Olive metal',x,2.0+s*2.91,TOP+1.53,.115,.16,2.26)
 for x,y in [(2.6,2.0),(2.6,4.1),(0,-1.8)]:
  box('Roof decorative units','Metal bright',x,y,TOP+.65,1.20,1.27,.81)
  for k in range(8 if near else 4):
   box('Rooftop unit vents','Deep reveal',x-.47+k*.94/(7 if near else 3),y-.641,TOP+.69,.057,.025,.55)
 box('Rooftop pergola roof','Olive metal',-.2,-4.4,TOP+1.64,6.1,.095,.10)
 for x in [-2.8,2.4]:
  for y in [-4.4,-2.1]:box('Pergola posts','Bronze',x,y,TOP+.93,.11,.11,1.42)
 for j in range(9):
  x=-2.82+j*.65;box('Pergola roof cross members','Olive metal',x,-3.24,TOP+1.64,.075,2.39,.11)
 group_create();planters()
 cv=bpy.data.curves.new('Sable Switch sign',type='FONT');cv.body='S A B L E   S W I T C H';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.22;cv.extrude=.004;cv.materials.append(M['Bronze'])
 ob=bpy.data.objects.new('Shop identity',cv);bpy.context.collection.objects.link(ob);ob.location=(0,-9.832,3.79);ob.rotation_euler=(math.pi/2,0,0)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
 # Save named per-floor editable objects first, then material-batch a separate export.
 bpy.context.preferences.filepaths.save_version=0
 name='SableSwitch-Near' if near else 'SableSwitch-Far'
 bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 for mat in list(bpy.data.materials):
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials)==1 and o.data.materials[0]==mat and o.name.startswith('F')]
  if len(obs)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for o in obs:o.select_set(True)
   bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name=name+' level batch '+mat.name
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
gen(True);gen(False)
