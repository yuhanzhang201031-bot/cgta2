"""One independent fictional external architectural art asset. No reality, room layouts, engineering or physical simulation."""
import bpy,math,random,json,hashlib
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
R=Path.cwd();P=R/'PA191-celandine-bay/pack';W=R/'PA191-celandine-bay/work';I=W/'images'
G=None;M=None;rec=None
def setup():
 global G,M,rec
 bpy.ops.wm.read_factory_settings(use_empty=True);G=defaultdict(lambda:[[],[]]);M={};rec=[]
 def mk(name,c,rough,metal=0,emit=0,tex=None,nor=None,ns=.30):
  m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;q=m.node_tree.nodes;L=m.node_tree.links;b=q.get('Principled BSDF')
  b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
  if tex:
   a=q.new('ShaderNodeTexImage');a.image=bpy.data.images.load(str(I/tex),check_existing=True);a.image.colorspace_settings.name='sRGB';a.image.pack();L.new(a.outputs['Color'],b.inputs['Base Color'])
  if nor:
   a=q.new('ShaderNodeTexImage');a.image=bpy.data.images.load(str(I/nor),check_existing=True);a.image.colorspace_settings.name='Non-Color';a.image.pack();n=q.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=ns;L.new(a.outputs['Color'],n.inputs['Color']);L.new(n.outputs['Normal'],b.inputs['Normal'])
  M[name]=m
 mk('Ivory chalk mineral art',(.64,.60,.52),.71,0,0,'chalk-color.jpg','chalk-normal.jpg',.42)
 mk('Muted sand ceramic decorative art',(.48,.40,.31),.70,0,0,'sand-color.jpg','sand-normal.jpg',.34)
 mk('Champagne undercut',(.31,.284,.22),.64)
 mk('Charcoal trim',(.054,.067,.072),.37,.55)
 mk('Warm brushed trim',(.27,.19,.106),.41,.52)
 mk('Exterior dark backing',(.055,.062,.063),.73)
 mk('Grey smoke glazing',(.082,.133,.15),.24,.42)
 mk('Pale smoke glazing',(.163,.206,.219),.26,.40)
 mk('Soft bronze tinted glazing',(.13,.161,.157),.26,.36)
 mk('Dim amber glazing',(.45,.24,.11),.36,.10,.46)
 mk('Warm ivory glazing',(.57,.39,.23),.40,.12,.73)
 mk('Lobby dark smoked opaque glazing',(.053,.094,.103),.25,.32)
 mk('Smoked grey balcony infill',(.23,.29,.295),.35,.17)
 mk('Roof mineral surface',(.18,.21,.19),.78)
 mk('Planter dark soil stylized art',(.065,.045,.028),.86)
 mk('Planter sand decorative exterior',(.35,.26,.18),.66)
 mk('Original leaf shadow',(.047,.103,.037),.8)
 mk('Original olive leaf',(.11,.19,.072),.78)
 mk('Original fresh leaf',(.16,.24,.089),.76)
 mk('Warm sign line',(.90,.58,.25),.44,0,1.1)
 mk('Paving neutral',(.27,.29,.28),.83)
 mk('Paving deep groove',(.10,.12,.113),.92)
 mk('Roof screened trim',(.26,.29,.287),.57,.28)
Chalk='Ivory chalk mineral art';Sand='Muted sand ceramic decorative art';Under='Champagne undercut';Metal='Charcoal trim';Bronze='Warm brushed trim';Back='Exterior dark backing'
Gl=['Grey smoke glazing','Pale smoke glazing','Soft bronze tinted glazing','Dim amber glazing','Warm ivory glazing']
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def mesh(cat,mat,verts,faces):
 v,f=G[(cat,mat)];k=len(v);v.extend(verts);f.extend(tuple(k+i for i in x)for x in faces)
def box(cat,mat,x,y,z,w,d,h,a=0):
 c,s=math.cos(a),math.sin(a);v=[(x+u*w*c/2-v*d*s/2,y+u*w*s/2+v*d*c/2,z+k*h/2)for k in (-1,1)for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))];mesh(cat,mat,v,CF)
def prism(cat,mat,p,z1,z2,caps=True):
 k=len(p);v=[(*xy,z)for z in (z1,z2)for xy in p];f=[(i,(i+1)%k,(i+1)%k+k,i+k)for i in range(k)]
 if caps:f+=[tuple(reversed(range(k))),tuple(range(k,k*2))]
 mesh(cat,mat,v,f)
def fplane(cat,mat,a,b,z,h,out=0,margin=0):
 t=(b-a).normalized();n=Vector((t.y,-t.x));A=a+t*margin+n*out;B=b-t*margin+n*out;mesh(cat,mat,[(*A,z),(*B,z),(*B,z+h),(*A,z+h)],[(0,1,2,3)])
def sb(cat,mat,a,b,u,z,w,d,h,out=0):
 t=(b-a).normalized();n=Vector((t.y,-t.x));p=a+t*u+n*out;box(cat,mat,*p,z,w,d,h,math.atan2(t.y,t.x))
def st(cat,mat,a,b,u,z,w,h,out=0):
 t=(b-a).normalized();p=a+t*u;fplane(cat,mat,p-t*w/2,p+t*w/2,z-h/2,h,out)
def bevel_trim(cat,mat,a,b,u,z,w,d,h,out,near):
 # near ornamental bevel as actual geometry, far preserves dimensions. pure façade appearance.
 t=(b-a).normalized();n=Vector((t.y,-t.x));p=a+t*u+n*out
 if near:
  X=w/2;Y=d/2;c=min(.035,X*.30,Y*.30)
  q=[(-X+c,-Y),(X-c,-Y),(X,-Y+c),(X,Y-c),(X-c,Y),(-X+c,Y),(-X,Y-c),(-X,-Y+c)]
 else:q=[(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]
 prism(cat,mat,[tuple(p+t*x+n*y)for x,y in q[::-1]],z-h/2,z+h/2)
def leaf(cat,mat,c,angle,l,w,tilt):
 p=Vector(c);T=Vector((math.cos(angle),math.sin(angle),tilt)).normalized();S=Vector((-math.sin(angle),math.cos(angle),0))
 v=[p-T*l*.46,p-T*l*.12-S*w*.38,p+T*l*.19-S*w*.52,p+T*l*.54+Vector((0,0,.018)),p+T*l*.19+S*w*.52,p-T*l*.12+S*w*.38,p+Vector((0,0,.015))]
 mesh(cat,mat,[tuple(x)for x in v],[(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)])
def shrub(x,y,z,near,seed,scale=1.):
 # irregular individually folded leaves in low decorative cluster, no large smooth ball
 rng=random.Random(seed);colors=['Original leaf shadow','Original olive leaf','Original fresh leaf']
 count=66 if near else 20
 for k in range(count):
  th=rng.random()*math.tau;r=math.sqrt(rng.random())*.38*scale
  jz=(.15+.43*math.sqrt(max(0,1-(r/(.45*scale))**2))+rng.uniform(-.12,.10))*scale
  leaf('Original decorative foliage surfaces',colors[k%3],(x+r*math.cos(th),y+r*math.sin(th),z+jz),th+rng.uniform(-.8,.8),rng.uniform(.13,.23)*scale,rng.uniform(.065,.104)*scale,rng.uniform(-.25,.65))
 # broad shadow leaves inside cluster, fewer near/far, not painted green sphere
 for k in range(9 if near else 5):
  th=k*math.tau/(9 if near else 5);leaf('Original decorative foliage inner leaves','Original leaf shadow',(x+.14*scale*math.cos(th),y+.14*scale*math.sin(th),z+.35*scale),th,.40*scale,.22*scale,.3)
def planter(x,y,z,w,d,near,seed):
 box('Decorative planter shell','Planter sand decorative exterior',x,y,z+.215,w,d,.43)
 box('Decorative planter top pale edge',Chalk,x,y,z+.45,w+.04,d+.04,.065)
 box('Visible decorative planter earth','Planter dark soil stylized art',x,y,z+.48,w-.08,d-.08,.021)
 rng=random.Random(seed);count=max(2,round(max(w,d)/.58))
 for k in range(count):
  xx=x+(k+.5-count/2)*w/count*.81 if w>=d else x+rng.uniform(-.12,.12)*w
  yy=y+rng.uniform(-.1,.1)*d if w>=d else y+(k+.5-count/2)*d/count*.81
  shrub(xx,yy,z+.50,near,seed+17*k,rng.uniform(.75,.98))
# Unique art contour: elongated round rectangle with four genuine multi-segment corner curves;
# no central void, no stacked separate block. No real floorplan.
def roundpath(off=0):
 r=2.1+off;cx=7.8;cy=3.65
 q=[];kind=[]
 def seg(a,b,n,k):
  a,b=Vector(a),Vector(b)
  for j in range(n):q.append(a.lerp(b,j/n));kind.append(k)
 def arc(c,start,n,k):
  for j in range(n):
   th=math.radians(start+90*j/n);q.append(Vector((c[0]+r*math.cos(th),c[1]+r*math.sin(th))));kind.append(k)
 seg((-cx,-cy-r),(cx,-cy-r),7,'front')
 arc((cx,-cy),-90,9,'curve')
 seg((cx+r,-cy),(cx+r,cy),4,'right')
 arc((cx,cy),0,9,'curve')
 seg((cx,cy+r),(-cx,cy+r),7,'rear')
 arc((-cx,cy),90,9,'curve')
 seg((-cx-r,cy),(-cx-r,-cy),4,'left')
 arc((-cx,-cy),180,9,'curve')
 return q,kind
p,kind=roundpath(0);inner,_=roundpath(-.37);K=len(p)
def ringwall(cat,mat,patha,pathb,z1,z2):
 # decorative thin solid band consists of actual outer/inner faces and edge caps
 n=len(patha);v=[]
 for i in range(n):
  for k in (z1,z2):v.extend([(*patha[i],k),(*pathb[i],k)])
 f=[]
 for i in range(n):
  j=(i+1)%n;u=4*i;w=4*j
  f.extend([(u,w,w+2,u+2),(u+1,u+3,w+3,w+1),(u+2,w+2,w+3,u+3),(u+1,w+1,w,u)])
 mesh(cat,mat,v,f)
def band(cat,mat,a,b,z1,z2):
 # partial curved balcony ribbon with continuous real top/bottom surfaces; no structural/load calculations
 n=len(a);v=[]
 for i in range(n):
  for z in (z1,z2):v.extend([(*a[i],z),(*b[i],z)])
 f=[(1,0,2,3),(4*n-4,4*n-3,4*n-1,4*n-2)]
 for i in range(n-1):
  j=i+1;u=4*i;w=4*j
  f.extend([(u,w,w+2,u+2),(u+1,u+3,w+3,w+1),(u+2,w+2,w+3,u+3),(u+1,w+1,w,u)])
 mesh(cat,mat,v,f)
def arc_deck(i,z,near,depth):
 # selected curved front/right bank, fading at two edges. Higher groups offset starting span.
 start=2+(i//4)%2;end=19-(i//4)%2;ids=list(range(start,end+1))
 base,_=roundpath(.025);outer,_=roundpath(depth);railpath,_=roundpath(depth-.09)
 def ar(q):
  out=[]
  for j,k in enumerate(ids):
   s=.22 if j in(0,len(ids)-1) else .68 if j in(1,len(ids)-2) else 1.
   out.append(base[k].lerp(q[k],s))
  return out
 b=[base[x] for x in ids];a=ar(outer);r=ar(railpath)
 band('Sweeping asymmetric pale curved balcony floor art',Chalk,a,b,z+.035,z+.18)
 band('Curved balcony shadow lower lip',Under,a,b,z-.012,z+.035)
 # uniformly thin curved charcoal border, fine grey infill; rail screens purely ornamental
 for k in range(len(r)-1):
  A=r[k];B=r[k+1];L=(B-A).length
  sb('Curved bronze balcony edge line',Bronze,A,B,L/2,z+.21,L+.006,.08,.055,.01)
  fplane('Curved smoked balcony infill art','Smoked grey balcony infill',A,B,z+.27,.69,.015,.019)
  sb('Sweeping rounded dark balcony hand line',Metal,A,B,L/2,z+1.01,L+.006,.075,.055,.009)
  rr=max(1,round(L/.76))
  for j in range(rr):
   u=L*(j+.08)/rr
   if near:sb('Curved balcony fine vertical trim',Metal,A,B,u,z+.615,.037,.045,.76,.025)
   else:st('Curved balcony fine vertical trim',Metal,A,B,u,z+.615,.04,.76,.031)
 for x,y in((r[0].x,r[0].y),(r[-1].x,r[-1].y)):
  box('Curved balcony end ornament',Bronze,x,y,z+.61,.043,.05,.81)
 if i%4==0:
  q=r[2].lerp(r[3],.5);d=(b[2]-q).normalized();pos=q+d*.28
  box('Occasional balcony flower tub','Planter sand decorative exterior',*pos,z+.29,.53,.44,.22)
  shrub(*pos,z+.38,near,191700+i,.42)
 return len(ids)-1

def gen(near):
 setup();floorCount=14;base=4.45;H=2.96;ztop=base+H*floorCount
 prism('Presentation plinth','Paving neutral',[(-11.65,-8.1),(11.65,-8.1),(11.65,7.25),(-11.65,7.25)],0,.13)
 if near:
  for i in range(-11,12):box('Subtle paving joint strips','Paving deep groove',i,-6.98,.134,.010,2.12,.006)
  for i in range(5):box('Subtle paving joint strips','Paving deep groove',0,-8.04+.45*i,.134,23.15,.010,.006)
 prism('Rounded lower warm exterior band',Sand,p,.13,.44)
 # Ground tier is opaque exterior design, deep inner shade, no inside.
 for j in range(K):
  a,b=p[j],p[(j+1)%K];ia,ib=inner[j],inner[(j+1)%K];L=(b-a).length;t=(b-a).normalized();curve=kind[j]=='curve'
  fplane('Ground recessed exterior shadow art',Back,ia,ib,.40,4.10)
  fplane('Ground tier opaque lobby grey glazing','Lobby dark smoked opaque glazing',a,b,.64,3.39,-.20,.018 if curve else .15)
  fw=.038 if curve else .16
  sb('Ground decorative curved pillar / dividing line',Sand,a,b,0,2.35,fw,.25,3.96,-.035)
  # pale ornamental entrance frame, richer on straight panels
  if not curve:
   bevel_trim('Lower tier vertical pale opening surround',Chalk,a,b,.07,2.34,.11,.28,3.42,-.01,near)
   bevel_trim('Lower tier vertical pale opening surround',Chalk,a,b,L-.07,2.34,.11,.28,3.42,-.01,near)
   if near:sb('Lower tier center grey window mullion',Metal,a,b,L*.5,2.37,.044,.10,3.34,-.145)
   else:st('Lower tier center grey window mullion',Metal,a,b,L*.5,2.37,.047,3.34,-.13)
 # continuous real curved band avoids exposed seam, and roof line emphasizes entrance.
 out,_=roundpath(.14);ringwall('Ground tier cream cornice continuous',Chalk,out,p,4.12,4.47)
 # independent art entrance canopy on left front, two-tone slender horizontal identity sign
 cy=-5.75;cx=-3.35
 for x in(cx-1.92,cx+1.92): box('Entry sculpted mineral posts',Sand,x,cy-.34,2.05,.25,.42,3.35)
 box('Entry cross lintel',Chalk,cx,cy-.24,3.81,4.09,.54,.30)
 for k in range(4):
  x=cx-1.37+.915*k
  box('Decorative dark entrance glass panel','Lobby dark smoked opaque glazing',x,cy-.31,1.90,.85,.075,3.)
  box('Entrance slender ornamental mullion',Bronze,x-.43,cy-.372,1.90,.048,.057,3.04)
  if near:box('Entrance pull art',Metal,x+.26,cy-.405,1.65,.043,.045,.42)
 # smooth rounded canopy corners modeled as an elongated shallow curving rectangle, same silhouette both LOD
 def rectround(cx,cy,wx,wy,r,n=8):
  v=[]
  for x,y,s in ((cx+wx/2-r,cy-wy/2+r,-90),(cx+wx/2-r,cy+wy/2-r,0),(cx-wx/2+r,cy+wy/2-r,90),(cx-wx/2+r,cy-wy/2+r,180)):
   for k in range(n+1):
    th=math.radians(s+k*90/n);v.append((x+r*math.cos(th),y+r*math.sin(th)))
  return v
 can=rectround(cx,cy-.79,4.85,1.90,.47)
 prism('Curved pale entrance art canopy',Chalk,can,3.48,3.70)
 prism('Canopy warm cast-shadow band',Under,can,3.42,3.48)
 box('Entry warm thin lighting accent','Warm sign line',cx,cy-1.755,3.47,3.60,.021,.033)
 for x in(-7.35,2.05):planter(x,-6.35,.13,2.15,.68,near,19180+int(x*20))
 for i in range(floorCount):
  z=base+i*H
  fcount=0
  for j in range(K):
   a,b=p[j],p[(j+1)%K];ia,ib=inner[j],inner[(j+1)%K];L=(b-a).length;t=(b-a).normalized();curve=kind[j]=='curve'
   fplane('Exterior shadow continuous recess backing',Back,ia,ib,z+.01,H-.02)
   fplane('Chalk lower spandrel band',Chalk,a,b,z,.56)
   fplane('Chalk upper spandrel band',Chalk,a,b,z+H-.22,.22)
   if curve:
    ww=L*.94;mod=.023
   else:
    ww=L*(.78 if kind[j]=='front' else .73);mod=.14
   u=L/2
   # real window panels offset into the shell; deterministic per-panel curtain color and light
   s=(i*577+j*139+(i+2)*(j+7)*13)%37
   mat=Gl[0]if s%3==0 else Gl[2]if s%3==1 else Gl[1]
   if s in(1,7,17,29,35):mat=Gl[4]if s%2 else Gl[3]
   fplane('Recessed exterior glazing panels',mat,a+t*(u-ww/2),a+t*(u+ww/2),z+.59,H-.84,-.19)
   fcount+=1
   sb('Exterior cream bay side recess boundary',Chalk,a,b,0,z+1.69,L-ww,.23,H-.78,-.016)
   # distinguish bowed curtain wall from deeper rectangular bays, near relief includes beveled jamb and sill
   if curve:
    st('Curved fine bronze joint line',Bronze,a,b,u-ww/2,z+1.66,.025,H-.84,-.145)
   else:
    for k in(-1,1):
     bevel_trim('Straight bay deep pale jamb',Chalk,a,b,u+k*(ww/2+.025),z+1.68,mod,.23,H-.85,.03,near)
    bevel_trim('Straight bay protruding sill',Sand,a,b,u,z+.535,ww+mod*1.7,.38,.105,.065,near)
    bevel_trim('Straight bay pale lintel',Chalk,a,b,u,z+H-.245,ww+mod*1.4,.27,.095,.028,near)
    if near:
     sb('Straight bay charcoal recessed mullion',Metal,a,b,u-.20,z+1.67,.043,.075,H-.88,-.14)
     sb('Straight bay low ornamental junction',Metal,a,b,u,z+1.03,ww-.02,.075,.04,-.14)
    else:
     st('Straight bay charcoal recessed mullion',Metal,a,b,u-.20,z+1.67,.045,H-.88,-.10)
     st('Straight bay low ornamental junction',Metal,a,b,u,z+1.03,ww-.02,.04,-.10)
  # cream reveal strip forms smooth curve between bays; isolated arcs broken by quiet blank group floors
  outer,_=roundpath(.06)
  ringwall('Rounded pale edge ribbon',Chalk,outer,p,z+H-.155,z+H-.055)
  # one side sweeping balcony interrupted by calm floors; asymmetrical varying beginning/end lengths
  arc_count=0
  if i in (0,1,2,4,5,6,8,9,10,12,13):
   depth=1.33+.17*math.sin((i+.1)*.9)
   arc_count=arc_deck(i,z+.44,near,depth)
  rec.append({'exterior_layer':i+2,'window_count':fcount,'arc_balcony_one_bank':bool(arc_count),'arc_segments':arc_count,'start_art':z})
 # compact technically opaque rooftop garden with decorative curved cap, abstract shelter slats
 roof,_=roundpath(.13);prism('Rounded rooftop mineral deck','Roof mineral surface',roof,ztop-.06,ztop+.13)
 topout,_=roundpath(.17);topin,_=roundpath(-.12)
 ringwall('Roof rounded cream low wall',Chalk,topout,topin,ztop+.13,ztop+.73)
 ringwall('Roof thin dark edge decorative trim',Metal,topout,topin,ztop+.73,ztop+.80)
 # continuous sheltered roof art screen, curved outer eaves, off-center garden
 for x in(-5.8,1.5,6.0):planter(x,1.72,ztop+.13,3.0,.76,near,19220+int(x*23))
 planter(-4.4,-3.5,ztop+.13,3.40,.67,near,19301);planter(3.7,-3.5,ztop+.13,3.40,.67,near,19309)
 shx=2.0;shy=-.60
 for x in(shx-2.55,shx+2.55):
  for y in(shy-1.35,shy+1.35):box('Rooftop decorative sunshade post',Bronze,x,y,ztop+1.20,.12,.12,2.12)
 deck=rectround(shx,shy,6.20,3.45,.42)
 inward=rectround(shx,shy,5.68,2.93,.22)
 ringwall('Shelter curved pale perimeter only',Chalk,[Vector(q)for q in deck],[Vector(q)for q in inward],ztop+2.31,ztop+2.47)
 # actual open slatted shade-art, sun can be seen between fins; near/far preserve outer border and across-roof shade rhythm
 for k in range(13):
  x=shx-2.47+k*4.94/12
  box('Open rooftop canopy decorative chalk slats',Chalk,x,shy,ztop+2.38,.16,2.86,.145)
  if near:box('Open rooftop canopy thin bronze undersides',Bronze,x,shy,ztop+2.30,.12,2.86,.022)
 box('Roof slim dark screened decorative volume','Roof screened trim',-2.83,.82,ztop+.85,2.32,1.55,1.16)
 for k in range(8 if near else 5):
  x=-3.92+2.18*k/(7 if near else 4);box('Roof narrow facade decorative slats',Metal,x,.015,ztop+.87,.064,.08,.95)
 # build actual batches, all window chemistry unchanged at both levels, shape-only detail reduction; packed source
 for (cat,mat),(v,f) in G.items():
  md=bpy.data.meshes.new(cat+' | '+mat);md.from_pydata(v,[],f);md.materials.append(M[mat]);md.update()
  uv=md.uv_layers.new(name='Original exterior art UV')
  for poly in md.polygons:
   n=poly.normal;ax=max(range(3),key=lambda i:abs(n[i]))
   for li in poly.loop_indices:
    vv=md.vertices[md.loops[li].vertex_index].co
    u,w=(vv.y,vv.z)if ax==0 else(vv.x,vv.z)if ax==1 else(vv.x,vv.y)
    uv.data[li].uv=(u*.63,w*.63)
  o=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(o)
 cv=bpy.data.curves.new('Celandine Bay exterior decorative lettering',type='FONT');cv.body='C E L A N D I N E   B A Y';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.155;cv.extrude=.002;cv.materials.append(M[Metal])
 ob=bpy.data.objects.new('CELANDINE BAY original fictional identity',cv);bpy.context.collection.objects.link(ob);ob.location=(cx,cy-1.754,3.59);ob.rotation_euler=(math.pi/2,0,0)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
 bpy.context.view_layer.update()
 for ob in bpy.data.objects:
  if ob.type=='MESH':ob.data.calc_loop_triangles()
 tier='Near'if near else'Far'
 proof={'tier':tier,'visible_art_levels':floorCount+1,'exterior_identity_count':1,'contour_points':len(p),'rounded_corner_arc_segments_each':9,'outer_art_contour':[list(x)for x in p],'level_records':rec,'actual_source_triangles':sum(len(o.data.loop_triangles)for o in bpy.data.objects if o.type=='MESH'),'objects':sum(o.type=='MESH'for o in bpy.data.objects),'scope':'exterior decorative appearance only; no real geography, construction, room plans, physics or engineering'}
 (W/f'{tier}-build-proof.json').write_text(json.dumps(proof,indent=2))
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/f'CelandineBay-{tier}.blend'),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/f'CelandineBay-{tier}.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False,export_tangents=True)
gen(True);gen(False)
