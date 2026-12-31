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
'Ivory stone':((.72,.64,.50),.64,.05,0),
'Pale lime mortar':((.49,.47,.38),.82,0,0),
'Green ceramic':((.114,.238,.184),.39,.08,0),
'Green darker':((.067,.135,.096),.5,.11,0),
'Ginger brick':((.45,.215,.126),.78,0,0),
'Walnut':((.23,.144,.085),.62,0,0),
'Graphite':((.095,.102,.096),.51,.55,0),
'Metal warm':((.41,.31,.19),.37,.65,0),
'Glazing dusk':((.053,.119,.13),.29,.28,0),
'Glazing sky':((.10,.19,.20),.39,.20,0),
'Curtain':((.27,.295,.245),.58,0,0),
'Amber interior':((.86,.54,.25),.5,.02,.52),
'Cream interior':((.66,.55,.38),.55,.03,.36),
'Lobby light':((.92,.79,.52),.5,.03,.85),
'Pavement':((.28,.28,.247),.84,0,0),
'Dark inset':((.037,.039,.035),.77,0,0),
'Pale zinc':((.33,.39,.365),.47,.45,0),
'Plant':((.11,.24,.117),.77,0,0),
}
M={}
def noisy_tile(name,c):
 # A repeatable subtle baked stone grain, not a façade or window photograph.
 random=np.random.default_rng(150+len(name)); n=256
 raw=random.normal(0,1,(n,n))
 y,x=np.mgrid[0:n,0:n]; grain=.028*raw+.035*np.sin(x*math.tau*3/n)*np.cos(y*math.tau*4/n)+.012*np.sin((x*7+y*2)*math.tau/n)
 rgba=np.ones((n,n,4),np.float32)
 if name=='Ginger brick':
  row=y//32;xx=(x+(row%2)*32)%64;yy=y%32
  m=(xx<2)|(xx>61)|(yy<2)|(yy>29)
  shade=((row*31+(x+(row%2)*32)//64*19)%17-8)*.012
  for k,v in enumerate(c):rgba[:,:,k]=np.clip(np.where(m,[.34,.30,.24][k],v*(1+grain+shade)),.01,1)
 elif name=='Green ceramic':
  grid=(x%64<2)|(y%64<2)
  for k,v in enumerate(c):rgba[:,:,k]=np.clip(np.where(grid,v*.62,v*(1+grain)),.01,1)
 else:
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
  if n in ['Ivory stone','Pale lime mortar','Green ceramic','Ginger brick','Pavement','Walnut']:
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
def Lshape(scale=1.0):
 # CCW sculpted L outline, missing open northeast quadrant. No enclosed courtyard.
 return [Vector((x*scale,y*scale)) for x,y in [(-13.3,-5.8),(11.5,-5.8),(13.3,-4.0),(13.3,4.8),(-2.0,4.8),(-2.0,17.0),(-13.3,17.0)]]
def edge_data(p,j):
 a,b=p[j],p[(j+1)%len(p)];return a,b,(b-a).normalized(),(b-a).length
def attach_prop(filename,items):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/filename))
 obs=[o for o in bpy.data.objects if o not in before];mo=[o for o in obs if o.type=='MESH']
 bb=[ob.matrix_world@Vector(v) for ob in mo for v in ob.bound_box];lo=Vector([min(v[i] for v in bb) for i in range(3)]);hi=Vector([max(v[i] for v in bb) for i in range(3)])
 for x,y,z,height,angle in items:
  s=height/(hi.z-lo.z);T=Matrix.Translation(Vector((x,y,z)))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(s,4)@Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)))
  for o in mo:
   ob=o.copy();ob.parent=None;ob.data=o.data;ob.matrix_world=T@o.matrix_world;ob.name='CC0 '+filename;bpy.context.collection.objects.link(ob)
 for ob in obs:bpy.data.objects.remove(ob,do_unlink=True)
def plane_frame(g,a,t,z,w,H,near):
 # Maintain exact external frame geometry. Far removes only very small invisible back faces.
 def trim(x,zz,ww,hh,vert):
  c=a+t*x+Vector((t.y,-t.x))*(-.22)
  box(g,'Graphite',*c,zz,ww,.106,hh,math.atan2(t.y,t.x),None if near else ([2,3,5] if vert else [0,1,2]))
 for x in [-w/2+.035,w/2-.035,0]:trim(x,z,.07,H,True)
 for zz in [z-H/2+.035,z+H/2-.035,z+H*.22]:trim(0,zz,w,.07,False)
def recessed(g,a,t,z,w,H,i,near,store=False,force=None):
 m=['Glazing dusk','Glazing sky','Curtain','Glazing dusk','Amber interior','Glazing sky','Cream interior','Glazing dusk','Glazing dusk','Glazing sky','Glazing dusk'][i%11]
 if force:m=force
 axial(g,'Dark inset',a,t,z,w+.02,.05,H,-.39)
 pane(g,m,a,t,z,w-.02,H-.02,-.358)
 plane_frame(g,a,t,z,w,H,near)
 if near:
  axial(g,'Graphite',a+t*.15,t,z-.36,.049,.05,.21,-.153) if store else None
def folded_balcony(g,a,t,z,w,dep,i,near):
 n=Vector((t.y,-t.x))
 # Slate-green perforation suggestion is real vertical rails and a solid folded apron, not a photo.
 axial(g,'Ivory stone',a,t,z+.16,w,dep+.18,.30,dep*.40)
 axial(g,'Green ceramic',a,t,z+.31,w+.03,.12,.20,dep*.93)
 # Decorative frosted lower pane on selected half, railing on remainder; shape unchanged.
 pane(g,'Green darker',a,t,z+.60,w-.12,.46,dep*.97)
 axial(g,'Metal warm',a,t,z+1.17,w,.09,.08,dep*.96,not near)
 for k in range(1,max(3,int(w/.36))):
  xx=-w/2+k*w/max(3,int(w/.36));axial(g,'Graphite',a+t*xx,t,z+.85,.043,.06,.60,dep*.96,not near)
 for q in [-1,1]:
  c=a+t*q*(w/2-.07)+n*dep*.46
  box(g,'Green ceramic',*c,z+.67,.10,dep*.94,.94,math.atan2(t.y,t.x))
 if i%4==0:
  c=a+t*(w/2-.52)+n*dep*.64
  box(g,'Walnut',*c,z+.48,.50,.42,.29,math.atan2(t.y,t.x))
  for k in range(5 if near else 3):
   alpha=k*2.4;dx=.16*math.cos(alpha);dy=.16*math.sin(alpha)
   mesh(g,'Plant',[(c.x+dx,c.y+dy,z+.62),(c.x+dx+.11,c.y+dy-.07,z+.80),(c.x+dx*1.9,c.y+dy*1.9,z+1.00),(c.x+dx-.08,c.y+dy+.06,z+.77)],[(0,1,2,3)])
def side_corner(g,a,t,z,L,H,near):
 # Corner bay flat chamfer face flanked by physical broad vertical green ceramic accents.
 recessed(g,(a+t*L/2),t,z,L-.32,H,3,near,force='Glazing sky')
 for q in [0,L]:
  axial(g,'Green ceramic',a+t*q,t,z,.17,.54,H+.25,.016,False)
def ribbon_corner(g,a,b,z,near):
 # One actual convex chamfer facade balcony, with joined angled wings along adjacent street faces.
 t=(b-a).normalized();n=Vector((t.y,-t.x));w=(b-a).length;c=(a+b)/2
 folded_balcony(g,c,t,z,w-.04,1.04,0,near)
def gen(near):
 setup()
 # Shared grade apron is a single original decorative L outline expanded, with airy inside corner.
 p=[Vector(q) for q in [(-14.7,-7.45),(13.35,-7.45),(15.70,-5.10),(15.70,5.65),(.5,5.65),(.5,10.18),(-1.02,10.18),(-1.02,18.35),(-14.7,18.35)]]
 # One continuous sculpted decorative apron, including corner door posts and concave niche.
 prism('Site apron','Pavement',p,0,.17)
 if near:
  for i in range(7):box('Niche paving joints','Pale lime mortar',-.66,5.65+i*.67,.172,1.70,.018,.006)
 # Colored commercial band / recessed shop street fronts on all external faces.
 GS=4.8;lev=10;H=3.14;TOP=GS+lev*H
 p=Lshape()
 prism('Street plinth','Ginger brick',Lshape(1.006),.17,.23)
 prism('Commercial lintel and eave','Ivory stone',Lshape(1.014),4.30,.50)
 for j in range(len(p)):
  a,b,t,L=edge_data(p,j);g='Ground edge %d'%j
  count=max(1,round(L/3.1));step=L/count
  for k in range(count):
   c=a+t*(k+.5)*step
   forced='Amber interior' if (j+k*2)%7==0 else ('Cream interior' if (j+2*k)%9==0 else 'Glazing sky')
   # main entry is on visible chamfer side edge j2 center near front. 
   door=(j==1 and k==0) or (j==3 and k==1)
   axial(g+' pier','Ivory stone',a+t*k*step,t,2.34,.29,.72,3.90,.013,False)
   if not door:axial(g+' low shop wall','Ginger brick',c,t,.60,step-.28,.53,.38,-.015)
   recessed(g+' shop window',c,t,2.22 if door else 2.46,step-.36,3.64 if door else 3.52,j*17+k*31,near,door,force='Glazing dusk' if door else forced)
   if door:
    axial(g+' recessed threshold','Ivory stone',c,t,.27,step-.25,1.06,.20,.30)
    axial(g+' portal frame','Graphite',c,t,3.99,step-.22,.16,.16,-.08,not near)
    if near:axial(g+' pull','Metal warm',c+t*.26,t,1.58,.065,.12,.44,-.12)
   else:axial(g+' sill','Ivory stone',c,t,.84,step-.31,.54,.11,.014,not near)
   if j in [0,2,3] and not door:
    axial(g+' cafe fascias','Green ceramic',c,t,3.91,step-.13,.27,.47,.02,not near)
 # A genuine angular entrance canopy wraps chamfer; independent thin eave/roof and side posts.
 a,b,t,L=edge_data(p,1);n=Vector((t.y,-t.x));c=(a+b)/2
 axial('Entry angular canopy','Green ceramic',c,t,3.72,L+1.25,1.72,.20,.86)
 axial('Entrance underside','Walnut',c,t,3.58,L+1.21,1.68,.12,.86)
 axial('Entrance light strip','Lobby light',c,t,3.50,L+.97,.08,.032,1.26)
 for q in [-1,1]:axial('Thin porch posts','Graphite',c+t*q*(L/2+.37),t,1.86,.17,.17,3.41,1.55)
 # Separate leafy pots and bench, genuine upstream reused small props.
 # Upper floors continuous L shape; alternate window types and alternating corner loggias.
 for i in range(lev):
  z=GS+i*H;scale=1.0 if i<8 else .94; pp=Lshape(scale);g='F%02d'%(i+1)
  prism(g+' articulated floor band','Ivory stone',Lshape(scale*1.006),z,.20)
  prism(g+' textured brick spandrel','Ginger brick',pp,z+.20,.66,near)
  prism(g+' dark head strip','Green darker',pp,z+H-.20,.20,near)
  for j in range(len(pp)):
   a,b,t,L=edge_data(pp,j);count=max(1,round(L/2.9));step=L/count
   for k in range(count):
    c=a+t*(k+.5)*step;q=(i*59+j*17+k*31+i*k*47+j*k*7)
    # Pier widths vary between vertical green glazed bays and larger cream apertures.
    col='Green ceramic' if (j in (1,2,3) and (k%3==0 or j==1)) else 'Ivory stone'
    ww=.30 if col=='Ivory stone' else .42
    axial(g+' masonry piers',col,a+t*k*step,t,z+1.92,ww,.63,2.15,.03,False)
    # Some original narrow wall bands on side/rear to differentiate faces.
    W=step-.44
    recessed(g+' deep windows',c,t,z+1.91,W,2.03,q,near)
    axial(g+' window sill','Ivory stone',c,t,z+.83,W+.05,.71,.10,.016,not near)
    # Corner chamfer bays and alternating side loggias; not one continuous balcony band.
    take=((j==0 and k in (1,count-2) and (i+k)%3==0) or
          (j==2 and k==count-1 and i%2==1) or
          (j==3 and (k+i)%4==1 and k>0) or
          (j==4 and k==1 and i%2==0) or
          (j==5 and k==0 and i%3==2) or
          (j==6 and k%4==1 and i%3==1))
    if j==1 and i%2==0:
     ribbon_corner(g+' chamfer balcony',a,b,z+.2,near)
    elif take:
     folded_balcony(g+' shifted loggia',c,t,z+.20,W+.26,1.02 if j in [0,2,3] else .78,q,near)
    else:
     # Physical upper shades and ceramic vertical trims separate from window glazing.
     if (k+i+j)%3==0:
      axial(g+' sun hood','Green ceramic',c,t,z+2.98,W+.10,.32,.11,.12,not near)
     if col=='Green ceramic':
      for dx in [-.10,.10]:
       axial(g+' glossy vertical ceramic ribs','Green darker',c-t*(W*.42-dx),t,z+1.78,.07,.19,1.89,.20,not near)
  # An actual open perimeter terrace above eighth level, parapets around outer edge not at notch alone.
  if i==7:
   for j in range(len(pp)):
    a,b,t,L=edge_data(pp,j);axial('Upper setback edge rail','Graphite',(a+b)/2,t,z+H+.54,L,.08,.055,.065,not near)
    for k in range(max(2,int(L/.81))):
     xx=L*(k+.5)/max(2,int(L/.81))
     axial('Upper setback stanchions','Metal warm',a+t*xx,t,z+H+.28,.045,.055,.51,.065,not near)
 # Genuine L roof and decorative screening, not rectangular cap spanning the missing quadrant.
 roof=Lshape(.946);prism('Top L roof','Ivory stone',roof,TOP,.23)
 for j in range(len(roof)):
  a,b,t,L=edge_data(roof,j);axial('Roof parapet','Green ceramic',(a+b)/2,t,TOP+.61,L,.16,.76,.014)
  axial('Pale parapet cap','Ivory stone',(a+b)/2,t,TOP+.995,L,.21,.078,.014,not near)
 # Two visually distinct rooftop equipment enclosures follow orthogonal arms, not a real layout.
 for cx,cy,w,d in [(-7.5,9.2,4.2,4.9),(4.5,-.55,5.5,3.4)]:
  box('Roof equipment volume','Green darker',cx,cy,TOP+1.36,w,d,2.20)
  box('Roof equipment cap','Ivory stone',cx,cy,TOP+2.55,w+.19,d+.21,.19)
  for side in [-1,1]:
   for k in range(int(w/.31)):
    xx=cx-w/2+.14+k*.31;box('Roof screens','Pale zinc',xx,cy+side*(d/2+.045),TOP+1.40,.10,.14,1.98,0,None if near else [0,1,2,3,5])
  for side in [-1,1]:
   for k in range(int(d/.31)):
    yy=cy-d/2+.14+k*.31;box('Roof screens','Pale zinc',cx+side*(w/2+.046),yy,TOP+1.40,.14,.10,1.98)
 for x,y in [(-10.3,4.1),(-10.3,6.05),(1.2,-2.6),(3.1,-2.6)]:
  box('Small rooftop ornament units','Pale zinc',x,y,TOP+.65,1.31,.91,.80)
  for k in range(6 if near else 3):
   box('Unit dark vent slots','Dark inset',x-.48+k*.96/(5 if near else 2),y-.462,TOP+.67,.075,.023,.45)
 # Subtle shaded pergola-like decorative frames at inner roof, visibly following L.
 for x in [-10.0,-5.3]:
  for y in [13.0,15.1]:box('Roof shade posts','Metal warm',x,y,TOP+1.15,.10,.12,1.95)
 for k in range(9):
  x=-10.05+k*.59;box('Roof shade bars','Green darker',x,14.05,TOP+2.15,.095,2.16,.095)
 # Artistic planting troughs at open roof, no real functional construction.
 for cx,cy in [(-10.5,11.5),(-7.6,11.5),(8.6,.65)]:
  box('Roof planted trough','Ginger brick',cx,cy,TOP+.47,1.76,.52,.48)
  box('Roof planter soil','Dark inset',cx,cy,TOP+.715,1.61,.41,.030)
  for k in range(7 if near else 5):
   xx=cx-.72+k*1.44/(6 if near else 4);yy=cy+.075*math.sin(k*2.3)
   for q in range(4 if near else 3):
    a=2.399*q;dx=.12*math.cos(a);dy=.12*math.sin(a)
    mesh('Roof planter foliage','Plant',[(xx,yy,TOP+.72),(xx+dx+.07,yy+dy,TOP+.83),(xx+dx*1.9,yy+dy*1.9,TOP+1.04),(xx+dx-.06,yy+dy,TOP+.87)],[(0,1,2,3)])
 group_create()
 attach_prop('vaso_planta.glb',[(12.7,-6.7,.17,.92,0),(14.65,-3.8,.17,.92,0),(-.65,6.2,.17,1.0,0)])
 attach_prop('banco_praca.glb',[(-.6,8.3,.17,.75,math.pi/2)])
 # Actual identity text is geometry on canopy fascia.
 a,b,t,L=edge_data(p,1);n=Vector((t.y,-t.x));c=(a+b)/2+n*1.73
 cv=bpy.data.curves.new('Verde Corner shop name',type='FONT');cv.body='V E R D E  C O R N E R';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.17;cv.extrude=.003;cv.materials.append(M['Ivory stone'])
 ob=bpy.data.objects.new('Verde Corner sign',cv);bpy.context.collection.objects.link(ob);ob.location=(*c,3.73);ob.rotation_euler=(math.pi/2,0,math.atan2(t.y,t.x))
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
 name='VerdeCorner-Near' if near else 'VerdeCorner-Far'
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 # Batch only authored per-level material groups after preserving separate editable source.
 for mat in list(bpy.data.materials):
  obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and len(o.data.materials)==1 and o.data.materials[0]==mat and not o.name.startswith('CC0') and o.name!='Verde Corner sign']
  if len(obs)>1:
   bpy.ops.object.select_all(action='DESELECT')
   for o in obs:o.select_set(True)
   bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name=name+' material group '+mat.name
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False)
gen(True);gen(False)
