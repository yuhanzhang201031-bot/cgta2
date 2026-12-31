import bpy,math,json,random,hashlib
from pathlib import Path
from mathutils import Vector,Matrix
from collections import defaultdict
P=Path(__file__).resolve().parent
W=6.8;F=-3.0;BACK=4.52
SHOPS=[
 dict(id='Rill',sign='R I L L',sub='FRESH MARKET',theme='market',height=7.7,wall='Rust brick',trim='Limestone',frame='Moss enamel',roof='Slate blue',awn='Moss canvas',awn2='Natural canvas'),
 dict(id='Loom',sign='L O O M',sub='TAILOR  &  REPAIR',theme='tailor',height=8.45,wall='Wine brick',trim='Warm stone',frame='Cobalt paint',roof='Slate wine',awn='Cobalt canvas',awn2='Natural canvas'),
 dict(id='Aster',sign='A S T E R',sub='FLORAL STUDIO',theme='florist',height=7.95,wall='Honey brick',trim='Terracotta trim',frame='Olive paint',roof='Slate green',awn='Terracotta canvas',awn2='Natural canvas'),
 dict(id='Harbor',sign='H A R B O R',sub='NEIGHBORHOOD CAFE',theme='cafe',height=8.20,wall='Grey brick',trim='Limestone',frame='Walnut wood',roof='Slate blue',awn='Cream canvas',awn2='Cobalt canvas')]
PALETTE={
 'Rust brick':(.37,.14,.076),'Wine brick':(.27,.068,.046),'Honey brick':(.63,.41,.22),'Grey brick':(.36,.38,.355),'Limestone':(.72,.65,.53),'Warm stone':(.60,.43,.28),'Terracotta trim':(.50,.19,.09),'Moss enamel':(.09,.20,.14),'Cobalt paint':(.055,.13,.275),'Olive paint':(.20,.28,.12),'Walnut wood':(.23,.12,.069),
 'Slate blue':(.09,.145,.18),'Slate wine':(.17,.095,.09),'Slate green':(.11,.17,.13),'Moss canvas':(.13,.27,.18),'Natural canvas':(.83,.73,.51),'Cobalt canvas':(.08,.18,.34),'Terracotta canvas':(.60,.22,.115),'Cream canvas':(.77,.63,.42),'Dark recess':(.036,.052,.061),'Glass blue':(.088,.20,.235),'Glass teal':(.12,.28,.27),'Warm window':(.77,.45,.16),'Pale window':(.68,.58,.39),'Copper hardware':(.36,.23,.105),'Drain metal':(.10,.14,.15),'Charcoal asphalt':(.075,.091,.10),'Grey pavers':(.32,.33,.31),'Grout':(.12,.14,.15),'Stone curb':(.53,.53,.47),'Earth soil':(.16,.11,.08),'Plant green':(.12,.29,.13),'Leaf green':(.24,.38,.14),'Fruit orange':(.83,.34,.045),'Fruit yellow':(.80,.64,.07),'Fruit red':(.62,.095,.06),'Linen cream':(.75,.69,.52),'Fabric cobalt':(.10,.21,.39),'Fabric blush':(.72,.26,.25),'Cafe cup':(.84,.75,.58),'Store warm strip':(.93,.73,.43),'Warm sign':(.88,.75,.50),'Brick mortar':(.27,.25,.22),'Roof flashing':(.35,.38,.36)
}
def setup():
 global G,M
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={}
 for n,c in PALETTE.items():
  mat=bpy.data.materials.new(n);mat.diffuse_color=(*c,1);mat.use_nodes=True;b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1)
  metal=.5 if n in ['Copper hardware','Drain metal','Roof flashing'] else .0
  rough=.23 if 'Glass' in n else .4 if n in ['Copper hardware','Drain metal','Moss enamel','Cobalt paint','Olive paint'] else .68
  emi={'Warm window':.52,'Pale window':.24,'Store warm strip':.68,'Warm sign':.28}.get(n,0)
  b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emi;M[n]=mat
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def mesh(g,m,v,f):
 vv,ff=G[(g,m)];n=len(vv);vv.extend(v);ff.extend(tuple(n+i for i in a) for a in f)
def box(g,m,x,y,z,w,d,h,a=0):
 c,s=math.cos(a),math.sin(a);v=[(x+i*w*c/2-j*d*s/2,y+i*w*s/2+j*d*c/2,z+k*h/2) for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 # Flat exterior cladding retains exact outside surface, no invisible side thickness.
 faceids=range(6)
 if g in ['Relief masonry course','Short masonry joints']:faceids=[2]
 elif g in ['Side wall brick courses','Party wall short mortar joints']:faceids=[3 if x>0 else 5]
 elif g in ['Rear wall brick courses']:faceids=[4]
 elif g in ['Paver groove','Slate row seams']:faceids=[1]
 elif g in ['Upper painted frame','Upper painted transom','Display transom','Deep display vertical frame','Display head frame','Long door pull','Display sill','Upper head stone','Upper stone side jamb','Upper stone sill','Front string course','Upper art-deco copper spine','Roof greenhouse mullions','Cafe skylight mullion','Dormer trim','Canopy cantilever support','Shop display warm strip','Door hardware','Roof ridge cap','Small grocery packages','Display produce shelf','Display crate top','Display work table','Cafe pastry ledge','Drain grate slats','Juliet rail slender bars','Juliet bronze handrail','Rear window muntin']:faceids=[0,1,2,3,5]
 mesh(g,m,v,[CF[i] for i in faceids])
def cyl(g,m,a,b,r,seg=10,r2=None):
 if g in ['Decorative cloth rolls','Flower pots','Flower stems','Cafe cup','Cafe stool legs','Cafe stool seat','Outdoor cafe table','Round wood table top']:seg=min(seg,6 if g!='Round wood table top' else 8)
 a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((1,0,0)))
 if u.length<.01:u=d.cross(Vector((0,1,0)))
 u.normalize();v=d.cross(u);r2=r if r2 is None else r2
 q=[tuple(p+(math.cos(2*math.pi*j/seg)*u+math.sin(2*math.pi*j/seg)*v)*rr) for p,rr in [(a,r),(b,r2)] for j in range(seg)]
 f=[tuple(reversed(range(seg))),tuple(range(seg,seg*2))]+[(j,(j+1)%seg,(j+1)%seg+seg,j+seg) for j in range(seg)]
 mesh(g,m,q,f)
def orb(g,m,x,y,z,r,seg=8):
 # Distinct original colored pieces remain, with eight-face faceted far silhouette.
 vs=[(x-r,y,z),(x,y-r,z),(x+r,y,z),(x,y+r,z),(x,y,z-r),(x,y,z+r)]
 mesh(g,m,vs,[(4,1,0),(4,2,1),(4,3,2),(4,0,3),(5,0,1),(5,1,2),(5,2,3),(5,3,0)])
def arch(g,m,cx,y,z,r,w,d,segments=12):
 for j in range(segments):
  a,b=math.pi*j/segments+.014,math.pi*(j+1)/segments-.014
  pts=[(cx+rr*math.cos(t),z+rr*math.sin(t)) for rr,t in [(r,a),(r+w,a),(r+w,b),(r,b)]]
  mesh(g,m,[(x,yy,h) for yy in [y-d/2,y+d/2] for x,h in pts],[CF[i] for i in [0,2,3,4,5]])
def awning(g,m1,m2,cx,w,z,depth,stripcount=11,curved=False):
 for j in range(stripcount):
  x0=cx-w/2+w*j/stripcount;x1=cx-w/2+w*(j+1)/stripcount
  mm=m1 if j%2==0 else m2
  yy=[(F-.07,z),(F-depth,z-.43)] if not curved else [(F-.07,z),(F-depth*.25,z-.03),(F-depth*.51,z-.12),(F-depth*.74,z-.30),(F-depth,z-.62)]
  pts=[(x,y,h) for x in [x0,x1] for y,h in yy];n=len(yy)
  mesh(g,mm,pts,[(i,i+n,i+n+1,i+1) for i in range(n-1)])
  box(g,mm,(x0+x1)/2,yy[-1][0],yy[-1][1]-.095,x1-x0,.025,.19)
def text(n,caption,x,y,z,size,m='Warm sign'):
 cv=bpy.data.curves.new(n,type='FONT');cv.body=caption;cv.align_x='CENTER';cv.align_y='CENTER';cv.size=size;cv.extrude=.002;cv.materials.append(M[m]);ob=bpy.data.objects.new(n,cv);bpy.context.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler=(math.pi/2,0,0);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
def source(name,loc,height):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/(name+'.glb')));allob=[o for o in bpy.data.objects if o not in before];mo=[o for o in allob if o.type=='MESH'];bb=[o.matrix_world@Vector(v) for o in mo for v in o.bound_box]
 lo=Vector(tuple(min(v[i] for v in bb) for i in range(3)));hi=Vector(tuple(max(v[i] for v in bb) for i in range(3)));T=Matrix.Translation(Vector(loc))@Matrix.Scale(height/(hi.z-lo.z),4)@Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
 for o in mo:
  ob=o.copy();ob.data=o.data;ob.parent=None;ob.matrix_world=T@o.matrix_world;ob.name='CC0 '+name;bpy.context.collection.objects.link(ob)
 for o in allob:bpy.data.objects.remove(o,do_unlink=True)
def wall_segment(g,m,x1,x2,z1,z2,brick=True):
 if x2-x1<.02 or z2-z1<.02:return
 box(g,m,(x1+x2)/2,F+.14,(z1+z2)/2,x2-x1,.40,z2-z1)
 if brick:
  # geometry mortar joints & alternating narrow relief courses only on solid wall pieces
  nr=max(1,round((z2-z1)/.26));pitch=(z2-z1)/nr
  for i in range(nr):
   z=z1+(i+.5)*pitch
   box('Relief masonry course',m,(x1+x2)/2,F-.075,z,x2-x1,.034,pitch-.024)
   for k in range(int((x2-x1)/.52)+1):
    x=x1+((i%2)*.25)+k*.52
    if x1+.08<x<x2-.08:box('Short masonry joints','Brick mortar',x,F-.095,z,.014,.012,pitch-.045)
def upstairs(s):
 h=s['height'];theme=s['theme'];wall=s['wall'];trim=s['trim'];frame=s['frame']
 # independent deep upper wall opening segments: no window texture over flat wall
 zlo=4.32;zhi=h-.43
 xs=[-2.03,0,2.03] if theme in ['market','tailor'] else [-1.56,1.56]
 widths=[1.42]*3 if len(xs)==3 else [1.78,1.78]
 wb=5.00 if theme!='tailor' else 5.03;wt=zhi-.39
 wall_segment('Upper masonry base',wall,-3.31,3.31,zlo,wb)
 wall_segment('Upper masonry head',wall,-3.31,3.31,wt,zhi)
 cursor=-3.31
 for k,(x,w) in enumerate(zip(xs,widths)):
  wall_segment('Upper brick pier',wall,cursor,x-w/2,wb,wt)
  cursor=x+w/2
  glass='Warm window' if (k+len(s['id']))%3==0 else 'Pale window' if (k+len(s['id']))%3==1 else 'Glass blue'
  box('Upper recessed glazing',glass,x,F+.36,(wb+wt)/2,w-.04,.095,wt-wb-.08)
  # stone frame perimeter, recessed opening with slender physical central jamb
  for a in [-1,1]:
   box('Upper stone side jamb',trim,x+a*(w/2+.068),F-.10,(wb+wt)/2,.135,.40,wt-wb+.12)
   box('Upper painted frame',frame,x+a*w*.24,F+.10,(wb+wt)/2,.060,.17,wt-wb-.07)
  box('Upper stone sill',trim,x,F-.12,wb-.074,w+.31,.64,.14)
  box('Upper painted transom',frame,x,F+.085,(wb+wt)/2,w-.02,.18,.058)
  box('Upper head stone',trim,x,F-.11,wt+.08,w+.24,.43,.155)
  if theme in ['market','florist']:
   arch('Ornamental arch stone',trim,x,F-.18,wt-.20,w*.50,.14,.22,10)
  if theme=='tailor':
   box('Upper art-deco copper spine','Copper hardware',x,F-.21,wt+.12,.10,.18,.30)
  if theme=='florist':
   # small decorative Juliet railing and plants
   box('Upper Juliet deck',trim,x,F-.34,wb-.17,w+.36,.64,.13)
   box('Juliet bronze handrail','Copper hardware',x,F-.62,wb+.36,w+.30,.090,.075)
   for j in range(7):box('Juliet rail slender bars','Drain metal',x-w*.47+j*w*.155,F-.62,wb+.12,.027,.035,.48)
 wall_segment('Upper outer masonry pier',wall,cursor,3.31,wb,wt)
 box('String course',trim,0,F-.05,4.43,6.64,.53,.24)
 box('Upper eaves sill',trim,0,F-.06,zhi+.12,6.66,.49,.21)
def roof(s):
 h=s['height'];t=s['theme'];wall=s['wall'];trim=s['trim'];roofmat=s['roof']
 box('Roof structural edge',wall,0,(F+BACK)/2,h-.25,6.56,BACK-F,.55)
 if t in ['market','tailor']:
  # low gabled roof with ridge parallel to street, visible slate slope and eaves
  y0=F-.12;y1=BACK+.12;cen=(y0+y1)/2;hh=1.10 if t=='market' else 1.38
  pts=[(-3.28,y0,h),(-3.28,cen,h+hh),(-3.28,y1,h),(3.28,y0,h),(3.28,cen,h+hh),(3.28,y1,h)]
  mesh('Slate pitched roof',roofmat,pts,[(0,3,4,1),(1,4,5,2),(2,5,3,0),(0,1,2),(3,5,4)])
  for i in range(12):
   y=y0+(cen-y0)*i/12;z=h+hh*(y-y0)/(cen-y0)
   box('Slate row seams','Roof flashing',0,y,z+.018,6.5,.022,.016)
  box('Roof ridge cap','Roof flashing',0,cen,h+hh+.065,6.60,.14,.13)
  if t=='tailor':
   box('Dormer casing',wall,0,cen-.70,h+1.34,1.72,1.25,1.15)
   box('Dormer glazing','Glass blue',0,cen-1.36,h+1.41,1.28,.075,.82)
   box('Dormer roof','Slate wine',0,cen-.70,h+2.02,1.85,1.39,.22)
   box('Dormer trim','Warm stone',0,cen-1.38,h+.97,1.48,.24,.13)
 else:
  box('Flat roof deck',roofmat,0,(F+BACK)/2,h+.01,6.63,BACK-F+.18,.14)
  for x in [-3.24,3.24]:box('Roof parapets',wall,x,(F+BACK)/2,h+.25,.18,BACK-F,.43)
  for y in [F,BACK]:box('Roof parapets',wall,0,y,h+.25,6.55,.18,.43)
  box('Parapet coping',trim,0,F-.03,h+.50,6.67,.34,.13)
  if t=='florist':
   # decorative glazed greenhouse cap with green enclosure
   box('Roof greenhouse base','Olive paint',0,1.0,h+.25,3.65,2.55,.37)
   box('Roof greenhouse glazing','Glass teal',0,1.0,h+.85,3.45,2.36,1.03)
   box('Roof greenhouse cover','Moss enamel',0,1.0,h+1.40,3.75,2.66,.16)
   for j in range(6):box('Roof greenhouse mullions','Drain metal',-1.5+j*.6,-.20,h+.87,.05,.07,1.02)
  else:
   box('Cafe skylight surround','Roof flashing',.65,.65,h+.29,2.55,2.10,.44)
   box('Cafe skylight','Glass blue',.65,.65,h+.54,2.37,1.96,.10)
   for k in [-1,0,1]:box('Roof skylight mullion','Drain metal',.65+k*.60,.65,h+.60,.055,1.98,.04)
 box('Rain collector visual chimney',wall,-2.25,3.25,h+.52,.85,.85,1.52)
 box('Chimney cap',trim,-2.25,3.25,h+1.31,1.04,1.02,.20)
def generate(s):
 setup();random.seed(102+len(s['id']))
 frame=s['frame'];wall=s['wall'];trim=s['trim'];theme=s['theme']
 # Each unit independent width 6.8 and depth 10.72, consistent street-edge origin
 box('Modular sidewalk tile','Grey pavers',0,-.80,.085,6.8,10.72,.17)
 box('Street curb','Stone curb',0,-6.00,.15,6.80,.31,.23)
 for i in range(8):
  x=-3.4+i*.85;box('Paver groove','Grout',x+.006,-4.53,.177,.012,2.79,.012)
 for i in range(4):box('Paver groove','Grout',0,-5.80+i*.78,.177,6.79,.014,.012)
 box('Foundation plinth',trim,0,(F+BACK)/2,.30,6.60,BACK-F,.28)
 # actual side/rear walls; front is independent perforated assembly
 for x in [-3.23,3.23]:box('Lateral solid masonry',wall,x,(F+BACK)/2,s['height']/2,0.16,BACK-F,s['height']-.38)
 box('Back wall',wall,0,BACK-.14,s['height']/2,6.50,.22,s['height']-.32)
 # Party walls remain independent but also carry brick relief if placed at the end of a row.
 for side in [-1,1]:
  for i in range(int((s['height']-.55)/.29)):
   z=.49+i*.29
   box('Side wall brick courses',wall,side*3.325,(F+BACK)/2,z,.030,BACK-F-.12,.263)
   if i%2==0:
    for k in range(12):
     y=F+.21+(i%4)*.12+k*.61
     if y<BACK-.11:box('Party wall short mortar joints','Brick mortar',side*3.343,y,z,.009,.017,.23)
 for i in range(int((s['height']-.5)/.29)):
  z=.49+i*.29
  box('Rear wall brick courses',wall,0,BACK+.005,z,6.48,.028,.261)
 # Rear decorative windows in exposed masonry, no functional doors/interior.
 for x in [-1.64,1.64]:
  box('Rear window casing',trim,x,BACK+.044,5.62,1.35,.18,1.66)
  box('Rear recessed pane','Glass blue',x,BACK+.152,5.62,1.11,.045,1.40)
  box('Rear window muntin',frame,x,BACK+.183,5.62,.056,.045,1.45)
 box('Upper level slab','Dark recess',0,(F+BACK)/2,3.99,6.48,BACK-F-.20,.23)
 # ground retail opening and door layout: each design keeps individual widths
 doorX={'market':1.96,'tailor':-2.03,'florist':0,'cafe':1.98}[theme];doorW=1.46 if theme!='florist' else 1.30
 intervals=[]
 if doorX>-2.9+doorW/2+.1:intervals.append((-2.94,doorX-doorW/2-.12))
 if doorX+doorW/2<2.84:intervals.append((doorX+doorW/2+.12,2.94))
 box('Full-width shop front head',frame,0,F-.10,3.80,6.57,.40,.62)
 box('Ground footing',trim,0,F-.10,.48,6.58,.48,.47)
 for x in [-3.05,3.05]:box('Ground masonry piers',trim,x,F-.04,2.10,.45,.44,3.79)
 for a,b in intervals:
  mid=(a+b)/2;wid=b-a
  if wid<.2:continue
  box('Deep display shadow pane','Dark recess',mid,F+.46,2.02,wid,.12,2.84)
  box('Colored display rear pane','Glass teal' if theme in ['market','florist'] else 'Glass blue',mid,F+.32,2.05,wid-.08,.055,2.67)
  box('Display sill',frame,mid,F-.12,.86,wid,.48,.19)
  box('Display head frame',frame,mid,F-.11,3.32,wid,.45,.15)
  box('Shop display warm strip','Store warm strip',mid,F+.12,3.245,wid-.12,.07,.052)
  for x in [a,b,mid]:
   box('Deep display vertical frame',frame,x,F-.12,2.08,.082,.40,2.56)
  box('Display transom',frame,mid,F-.12,2.81,wid,.40,.070)
  if theme=='market':
   box('Display produce shelf','Walnut wood',mid,F+.04,1.14,wid-.17,.34,.12)
   for j in range(max(1,int((wid-.17)/.26))):
    xx=a+.14+j*.25;orb('Display fruit',['Fruit orange','Fruit yellow','Fruit red','Leaf green'][j%4],xx,F-.13,1.26,.115,8)
   box('Display crate top','Warm stone',mid,F+.04,1.62,wid-.19,.30,.13)
   for j in range(max(1,int((wid-.30)/.39))):
    xx=a+.19+j*.36;box('Small grocery packages','Linen cream',xx,F-.09,1.78,.19,.19,.21)
  elif theme=='tailor':
   for j in range(max(1,int(wid/.55))):
    xx=a+.24+j*.55;mat=['Fabric cobalt','Fabric blush','Linen cream'][j%3]
    cyl('Decorative cloth rolls',mat,(xx,F+.02,1.02),(xx,F+.02,2.21),.145,8)
   box('Display work table','Walnut wood',mid,F+.02,.98,wid*.88,.27,.11)
  elif theme=='florist':
   for j in range(max(1,int(wid/.37))):
    xx=a+.18+j*.37;cyl('Flower pots','Terracotta trim',(xx,F-.04,1.02),(xx,F-.04,1.25),.10,8,.145)
    cyl('Flower stems','Plant green',(xx,F-.04,1.25),(xx,F-.04,1.65),.023,6)
    orb('Display flower heads',['Fabric blush','Fruit yellow','Linen cream'][j%3],xx,F-.04,1.71,.107,8)
  else:
   box('Cafe pastry ledge','Walnut wood',mid,F+.07,1.19,wid*.88,.39,.12)
   for j in range(max(1,int(wid/.39))):
    xx=a+.19+j*.37
    cyl('Cafe cup','Cafe cup',(xx,F-.08,1.25),(xx,F-.08,1.39),.075,8,.105)
    orb('Cafe bun','Fruit orange',xx,F+.08,1.35,.085,8)
 # Full physical door and threshold
 box('Portal deep surround',frame,doorX,F-.08,2.0,doorW+.14,.51,3.32)
 box('Door glazed inlay','Glass teal',doorX,F-.36,2.0,doorW-.22,.115,2.98)
 box('Long door pull','Copper hardware',doorX+doorW*.31,F-.45,1.74,.065,.065,.67)
 box('Stone doorstep',trim,doorX,F-.51,.335,doorW+.27,.87,.16)
 # Individual roofline canopy/awning. Loom has solid copper angled canopy, Aster curved textile.
 if theme=='tailor':
  box('Tailor slim projecting eave','Copper hardware',-.08,F-.52,3.41,6.31,1.14,.17)
  for x in [-2.55,2.55]:box('Canopy cantilever support','Drain metal',x,F-.40,3.31,.075,.70,.095)
 else:awning('Woven awning',s['awn'],s['awn2'],0,6.30,3.52,1.15 if theme=='cafe' else .94,11,theme=='florist')
 # Café has real little outdoor stools/two-top; other shops have own ground prop layouts.
 if theme=='cafe':
  for x in [-1.90,-.38]:
   cyl('Outdoor cafe table','Drain metal',(x,-4.88,.18),(x,-4.88,.86),.050,10)
   cyl('Round wood table top','Walnut wood',(x,-4.88,.83),(x,-4.88,.91),.31,14)
   for dy in [-.47,.47]:
    yy=-4.88+dy;cyl('Cafe stool seat','Walnut wood',(x,yy,.53),(x,yy,.59),.16,10)
    for k in [-1,1]:cyl('Cafe stool legs','Drain metal',(x+k*.115,yy,.19),(x+k*.09,yy,.54),.025,6)
 # Decorative drainage continuity: gutter and vertical downpipe and ground drain grille
 cyl('Front rain gutter','Drain metal',(-3.16,F-.29,s['height']-.13),(3.17,F-.29,s['height']-.13),.076,10)
 x=3.13;z=s['height']-.15
 path=[(x,F-.30,z),(x,F-.55,z-.25),(x,F-.43,1.00),(x,F-.58,.70),(x,F-.58,.22)]
 for a,b in zip(path,path[1:]):cyl('Rain downpipe','Drain metal',a,b,.046,10)
 box('Ground drain frame','Drain metal',x-.20,-5.68,.194,.44,.35,.034)
 for j in range(6):box('Drain grate slats','Roof flashing',x-.38+j*.064,-5.68,.215,.032,.29,.018)
 upstairs(s);roof(s)
 for (group,m),(v,faces) in G.items():
  md=bpy.data.meshes.new(group+' · '+m);md.from_pydata(v,[],faces);md.update();md.materials.append(M[m]);ob=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(ob)
 if theme=='florist':
  source('vaso_planta',(-2.55,-4.53,.18),.89);source('vaso_planta',(2.52,-4.49,.18),.66)
 if theme=='market':
  source('barril_chuva',(2.82,3.45,.18),.94)
 if theme=='cafe':
  source('vaso_planta',(2.82,-4.31,.18),.84)
 text('Shop sign',s['sign'],0,F-.328,3.88,.31,'Warm sign')
 text('Shop subtitle',s['sub'],0,F-.333,3.64,.103,'Linen cream')
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(P/'editable'/(s['id']+'-Far.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/'models'/(s['id']+'-Far.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
for shop in SHOPS:generate(shop)
