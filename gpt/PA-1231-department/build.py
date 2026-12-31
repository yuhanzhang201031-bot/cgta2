import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector,Matrix
from collections import defaultdict
P=Path(__file__).resolve().parent
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for n,c,r,m,e in [
 ('Warm limestone',(.67,.56,.40),.64,.06,0),('Sandstone sill',(.80,.72,.55),.54,.06,0),('Deep oxblood brick',(.37,.11,.052),.76,.03,0),('Copper-brown trim',(.34,.15,.07),.37,.52,0),('Glazed petrol enamel',(.067,.218,.225),.31,.45,0),('Interior recess',(.044,.052,.056),.73,0,0),('Midnight glazing',(.045,.105,.125),.24,.34,0),('Teal glass',(.095,.245,.255),.26,.4,0),('Cloud glass',(.171,.275,.28),.31,.24,0),('Display honey',(.82,.51,.23),.42,.06,.58),('Display cream',(.62,.52,.36),.51,.02,.31),('Storefront mint',(.25,.49,.41),.46,.05,.18),('Storefront blush',(.65,.26,.18),.49,.05,.14),('Storefront lamp',(.96,.80,.48),.42,.05,.85),('Walkway stone',(.28,.29,.27),.76,.03,0),('Paving seam',(.10,.12,.12),.80,.03,0),('Street asphalt',(.091,.111,.115),.72,.03,0),('Roof green',(.116,.237,.18),.68,.06,0),('Leaf olive',(.174,.29,.12),.82,0,0),('Service silver',(.33,.395,.39),.43,.6,0)]:
  ma=bpy.data.materials.new(n);ma.diffuse_color=(*c,1);ma.use_nodes=True;pr=ma.node_tree.nodes.get('Principled BSDF')
  pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=r;pr.inputs['Metallic'].default_value=m;pr.inputs['Emission Color'].default_value=(*c,1);pr.inputs['Emission Strength'].default_value=e;M[n]=ma
def mesh(g,m,v,f):
 vv,ff=G[(g,m)];k=len(vv);vv.extend(v);ff.extend(tuple(i+k for i in a) for a in f)
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(g,m,x,y,z,w,d,h,a=0,front_only=False):
 c,s=math.cos(a),math.sin(a);v=[(x+i*w*c/2-j*d*s/2,y+i*w*s/2+j*d*c/2,z+k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 if front_only and g in ('Showcase iron frames','Display mullions'):
  # A face at the original visible front plus full-depth center strip, 4 tris; all exterior axes covered.
  v2=[(x+a*w*c/2-b*d*s/2,y+a*w*s/2+b*d*c/2,z+k*h/2) for k in (-1,1) for a,b in [(0,-1),(0,1)]]
  mesh(g,m,v,[(0,1,5,4)]);mesh(g,m,v2,[(0,1,3,2)])
 elif front_only and g=='Display horizontal divider':
  # Long divider: keep front, top and bottom at exact original surfaces; delete negligible end faces.
  mesh(g,m,v,[CF[i] for i in [0,1,2]])
 else:
  ids=([0,1,2,3,5] if d>=.30 or h<=.16 else [2,3,5])
  if g in ('Deep vertical stone jamb','Ground pier limestone'):ids=[2,3,5]
  mesh(g,m,v,[CF[j] for j in ids] if front_only else CF)
def prism(g,m,p,z,h,cap=True):
 n=len(p);v=[(x,y,k) for k in [z,z+h] for x,y in p];f=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
 if cap:f.extend([tuple(reversed(range(n))),tuple(range(n,2*n))])
 mesh(g,m,v,f)
def contour(rx,ry,c=1.0,cy=0):
 # chamfered south-east corner, offset roof mass; original stylized site
 return [Vector(v) for v in [(-rx+1.25*c,-ry+cy),(rx-3.75*c,-ry+cy),(rx,-ry+3.75*c+cy),(rx,ry-1.25*c+cy),(rx-1.25*c,ry+cy),(-rx+1.25*c,ry+cy),(-rx,ry-1.25*c+cy),(-rx,-ry+1.25*c+cy)]]
def basis(a,b,u,out):
 t=(b-a).normalized();n=Vector((t.y,-t.x));return a+t*u+n*out,t,n
def facade(g,m,a,b,u,z,w,d,h,out=0,far=False):
 p,t,n=basis(a,b,u,out);box(g,m,p.x,p.y,z,w,d,h,math.atan2(t.y,t.x),far)
def panel(g,m,a,b,u,z,w,h,out):
 p,t,n=basis(a,b,u,out);a2=p-w*t/2;b2=p+w*t/2
 mesh(g,m,[(*a2,z-h/2),(*b2,z-h/2),(*b2,z+h/2),(*a2,z+h/2)],[(0,1,2,3)])
def stage_text(text,x,y,z,size,material='Storefront lamp',angle=0):
 cv=bpy.data.curves.new('Identity '+text,type='FONT');cv.body=text;cv.align_x='CENTER';cv.align_y='CENTER';cv.size=size;cv.extrude=.0025;cv.materials.append(M[material]);ob=bpy.data.objects.new('Street sign '+text,cv);bpy.context.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler=(math.pi/2,0,angle);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
def finalize():
 for (group,m),(v,f) in G.items():
  md=bpy.data.meshes.new(group+' • '+m);md.from_pydata(v,[],f);md.update();md.materials.append(M[m]);ob=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(ob)
def streetlamps():
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/poste_luz.glb'));ob=[o for o in bpy.data.objects if o not in before];mo=[o for o in ob if o.type=='MESH'];bb=[o.matrix_world@Vector(v) for o in mo for v in o.bound_box];lo=Vector(tuple(min(v[i] for v in bb) for i in range(3)));hi=Vector(tuple(max(v[i] for v in bb) for i in range(3)));s=3.35/(hi.z-lo.z);tr=Matrix.Scale(s,4)@Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
 for x,y in [(-11.2,-11.9),(12.8,-8.9)]:
  m=Matrix.Translation(Vector((x,y,.18)))@tr
  for o in mo:
   n=o.copy();n.data=o.data;n.parent=None;n.matrix_world=m@o.matrix_world;n.name='CC0 public lamppost';bpy.context.collection.objects.link(n)
 for o in ob:bpy.data.objects.remove(o,do_unlink=True)
def build(near):
 setup();r=13.7;d=9.6
 # stylized charcoal and warm-stone plaza, no real location
 box('Road-edge island','Walkway stone',0,-.7,.085,33.2,26.1,.17)
 box('Pavement stripe','Sandstone sill',0,-12.91,.175,33.0,.49,.20)
 box('Asphalt apron','Street asphalt',0,-13.65,.07,33.2,1.05,.14)
 if near:
  for i in range(37):box('Stone paver joints','Paving seam',-16+i*.88,-11.27,.177,.019,3.0,.014)
  for i in range(4):box('Stone paver joints','Paving seam',0,-12.55+i*.88,.177,32.8,.019,.014)
 p=contour(r,d)
 prism('Footing','Sandstone sill',contour(r+.14,d+.13),.17,.28)
 prism('Lower parapet shade','Deep oxblood brick',p,4.58,.40)
 # Ground floor is 4.45 m shop and public concourse, recessed display panels and canopy
 for j in range(8):
  a,b=p[j],p[(j+1)%8];L=(b-a).length;n=max(1,round(L/3.15)) if j%2==0 else 1;step=L/n
  for k in range(n):
   u=(k+.5)*step
   color=['Display honey','Storefront mint','Storefront blush','Display cream','Midnight glazing'][(j*7+k*3+2)%5]
   # broad rectangular showcase with deep edge returns and non-flat material blocks
   panel('Lobby dark backing','Midnight glazing',a,b,u,2.44,step-.17,4.08,-.60)
   panel('Display backing color',color,a,b,u,2.03,step*.66,2.65,-.55)
   panel('Display accent strip','Storefront lamp',a,b,u,3.39,step*.84,.085,-.40)
   facade('Display lower masonry','Warm limestone',a,b,u,.52,step-.12,.75,.47,-.20,far=not near)
   facade('Ground pier limestone','Sandstone sill',a,b,step*k,2.56,.24,1.07,4.39,-.035,far=not near)
   facade('Deep reveal head','Glazed petrol enamel',a,b,u,4.39,step,.78,.45,-.11,far=not near)
   for k2 in [-1,0,1]:
    pos=u+k2*(step-.25)/3
    if near:facade('Showcase iron frames','Copper-brown trim',a,b,pos,2.48,.068,.16,3.89,-.395)
    else:facade('Showcase iron frames','Copper-brown trim',a,b,pos,2.48,.068,.16,3.89,-.395,far=True)
   # raised slim display stool rails/abstract mannequins behind the opening
   if True:
    for k2 in [-.25,.25]:
     facade('Showcase decorative blocks','Storefront mint' if k%2 else 'Storefront blush',a,b,u+k2*step,1.10,.26,.29,.91,-.30)
 # Large public entrance extends across the right middle of front street.
 # Exact positions form visual art, not a structural plan.
 Y=-d;X=2.8
 box('Main portal surround','Glazed petrol enamel',X,Y-.24,2.23,6.54,.80,4.18)
 box('Main portal dark','Interior recess',X,Y-.72,2.13,5.94,.28,3.76)
 for k in range(4):
  x=X+(k-1.5)*1.40;box('Entry leaf','Teal glass',x,Y-.90,2.13,1.29,.11,3.48)
  if near:box('Bronze pull handle','Copper-brown trim',x+.41,Y-.99,1.99,.08,.065,.58)
 canopy=[(X-4.3,Y+.35),(X-4.2,Y-2.93),(X-3.55,Y-3.18),(X+3.55,Y-3.18),(X+4.2,Y-2.93),(X+4.3,Y+.35)]
 prism('Public entrance canopy','Glazed petrol enamel',canopy,3.60,.31)
 prism('Canopy stone rim','Sandstone sill',canopy,3.90,.17)
 for x in [X-3.65,X+3.65]:
  box('Porch columns','Copper-brown trim',x,Y-2.62,1.87,.20,.20,3.41)
 box('Porch glow','Storefront lamp',X,Y-2.98,3.585,6.86,.065,.027)
 box('Entrance stone threshold','Sandstone sill',X,Y-1.34,.265,6.12,2.0,.16)
 # 7 additional exterior occupied floors = 8 including ground.
 # Alternating copper sunshades on front bays, each level has a true window recess.
 base=4.99;h=3.10
 for i in range(7):
  z=base+i*h
  tier=0 if i<4 else 1 if i<6 else 2
  rx=[13.7,12.2,10.6][tier];ry=[9.6,8.2,6.8][tier];cy=[0,.25,.70][tier]
  p=contour(rx,ry,[1,.88,.76][tier],cy)
  prism('Floor horizontal seam','Sandstone sill',contour(rx+.18,ry+.18,[1,.88,.76][tier],cy),z,.19)
  prism('Deep red parapet strip','Deep oxblood brick',p,z+.19,.46,cap=True)
  prism('Facade crown divider','Warm limestone',contour(rx+.05,ry+.05,[1,.88,.76][tier],cy),z+h-.20,.21,cap=True)
  for j in range(8):
   a,b=p[j],p[(j+1)%8];L=(b-a).length;n=max(1,round(L/3.37)) if j%2==0 else 1;step=L/n
   for k in range(n):
    u=(k+.5)*step
    # Near/far both use identical per-window lamp patterns.
    code=(i*983+j*127+k*719+i*k*53+(i+j+1)*(k+3)**2)%17
    colors=['Midnight glazing','Teal glass','Cloud glass','Midnight glazing','Display cream','Teal glass','Midnight glazing','Display honey','Teal glass','Cloud glass','Midnight glazing','Teal glass','Display honey','Midnight glazing','Cloud glass','Teal glass','Display cream']
    col=colors[code]
    panel('Recessed rectangular display bays',col,a,b,u,z+1.72,step-.24,2.28,-.44)
    facade('Deep vertical stone jamb','Warm limestone',a,b,step*k,z+1.68,.23,.93,2.48,-.02,far=not near)
    facade('Deep upper window lintel','Warm limestone',a,b,u,z+2.80,step-.12,.71,.14,-.08,far=not near)
    # Front bronze baffle and light-catching teal spandrel, geometry rather than textures.
    facade('Petrol enamel sill panel','Glazed petrol enamel',a,b,u,z+.63,step-.29,.39,.31,.025,far=not near)
    if k%3==1 and i%2==0 and j in [0,1,2,3]:
     facade('Copper shading visor','Copper-brown trim',a,b,u,z+2.72,step*.88,.47,.12,.16,far=not near)
    for q in [-1,0,1]:
     s=u+q*(step-.24)/3
     if near:facade('Display mullions','Copper-brown trim',a,b,s,z+1.71,.056,.14,2.26,-.31)
     else:facade('Display mullions','Copper-brown trim',a,b,s,z+1.71,.056,.14,2.26,-.31,far=True)
    if near:facade('Display horizontal divider','Copper-brown trim',a,b,u,z+2.18,step-.24,.11,.072,-.32)
    else:facade('Display horizontal divider','Copper-brown trim',a,b,u,z+2.18,step-.24,.11,.072,-.32,far=True)
  # roof step terraces at top of levels 4, 6, 7
  if i in [3,5,6]:
   prism('Stepped outdoor terrace deck','Walkway stone',contour(rx+.11,ry+.11,[1,.88,.76][tier],cy),z+h-.035,.13)
   for j in range(8):
    a,b=p[j],p[(j+1)%8];L=(b-a).length;n=max(2,round(L/2.3))
    facade('Terrace handrail','Service silver',a,b,L/2,z+h+.65,L,.09,.065,.08,far=not near)
    for k in range(n):
     u=L*(k+.1)/n
     if near:facade('Terrace posts','Service silver',a,b,u,z+h+.31,.072,.083,.60,.08)
     else:panel('Terrace posts','Service silver',a,b,u,z+h+.31,.072,.60,.12)
 # Rooftop service volume and stylized conservatory/colored metal decor.
 Z=base+h*7
 box('Roof clerestory lower base','Sandstone sill',-4.3,1.7,Z+.35,8.1,4.7,.70)
 box('Roof clerestory glass','Teal glass',-4.3,1.7,Z+1.47,7.7,4.3,1.6)
 box('Roof clerestory top','Glazed petrol enamel',-4.3,1.7,Z+2.33,8.2,4.8,.19)
 for k in range(8):
  box('Clerestory copper frame','Copper-brown trim',-7.8+k*.95,-.50,Z+1.45,.095,.09,1.6)
  box('Clerestory copper frame','Copper-brown trim',-7.8+k*.95,3.9,Z+1.45,.095,.09,1.6)
 box('Service enclosure lower','Deep oxblood brick',4.8,2.3,Z+.78,5.4,3.3,1.48)
 box('Service enclosure cap','Glazed petrol enamel',4.8,2.3,Z+1.58,5.68,3.5,.16)
 for j in range(8):
  box('Roof service louver fins','Service silver',2.62+j*.59,.57,Z+.81,.10,.13,1.19)
 for j in range(3):
  box('Mechanical roof decoration','Service silver',2.9+j*1.68,2.4,Z+1.89,1.31,.93,.45)
  for k in range(4 if near else 2):box('Machine vent grooves','Interior recess',2.50+j*1.68+k*.23,2.4,Z+2.123,.06,.75,.02)
 # Terrace planters with planted silhouettes; identical outside geometry
 for j in range(3):
  x=-6.8+j*2.6;box('Terrace planted trough','Glazed petrol enamel',x,-4.2,Z+.32,2.2,.72,.51)
  box('Terrace foliage strip','Leaf olive',x,-4.2,Z+.66,2.12,.66,.30)
 finalize();streetlamps()
 stage_text('M E R I D I A N',X,Y-3.185,3.99,.39,'Storefront lamp')
 stage_text('H A L L',X,Y-3.20,3.70,.18,'Sandstone sill')
 name='Meridian-Near' if near else 'Meridian-Far'
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
build(True);build(False)
