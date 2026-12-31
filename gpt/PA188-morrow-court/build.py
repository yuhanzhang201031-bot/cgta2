"""One independent fictional external architectural art asset. No reality, room layouts, engineering or physical simulation."""
import bpy,math,random,json,hashlib
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
R=Path.cwd();P=R/'PA188-morrow-court/pack';W=R/'PA188-morrow-court/work';I=W/'images'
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
 mk('Dark fired-clay brick • original patterned art',(.20,.09,.05),.78,0,0,'brick-art-color.jpg','brick-art-normal.png',.75)
 mk('Pale limestone art frame',(.58,.55,.46),.7,0,0,'stone-art-color.jpg','stone-art-normal.png',.32)
 mk('Pale underside shadow',(.38,.35,.29),.69)
 mk('Chocolate painted metal',(.092,.061,.046),.43,.55)
 mk('Bronze fine trim',(.28,.176,.097),.38,.59)
 mk('Dark exterior decorative backing',(.045,.033,.024),.72)
 mk('Blue smoked window',(.089,.172,.195),.24,.36)
 mk('Muted jade window',(.105,.195,.175),.24,.31)
 mk('Grey blind window',(.178,.181,.145),.34,.18)
 mk('Amber warmly lit window',(.64,.40,.19),.41,.12,.68)
 mk('Cream lit window',(.57,.45,.29),.4,.06,.48)
 mk('Opaque lobby dark glazing',(.058,.132,.125),.22,.3)
 mk('Balcony frosted dark panel',(.12,.20,.188),.39,.18)
 mk('Warm sign line',(.86,.59,.31),.42,0,1.1)
 mk('Paving ash',(.25,.27,.253),.84)
 mk('Paving joint',(.102,.108,.10),.89)
 mk('Roof deck dark mineral',(.22,.24,.21),.85)
 mk('Planter warm dark rim',(.25,.157,.095),.73)
 mk('CC0 photographed gravel planter surface',(.22,.18,.12),.84,0,0,'cc0-gravel-color.jpg','cc0-gravel-normal.jpg',.40)
 mk('Original leaf shadow',(.048,.11,.035),.82)
 mk('Original olive leaf',(.12,.23,.066),.77)
 mk('Original fresh leaf',(.18,.30,.083),.76)
 mk('Original flower muted ivory',(.68,.63,.43),.82)
 mk('Screened roof equipment',(.23,.245,.232),.58,.32)
 mk('Equipment shadow line',(.058,.065,.058),.68,.1)
Brick='Dark fired-clay brick • original patterned art';Stone='Pale limestone art frame';Shade='Pale underside shadow';Metal='Chocolate painted metal';Bronze='Bronze fine trim';Back='Dark exterior decorative backing';Gl=['Blue smoked window','Muted jade window','Grey blind window','Amber warmly lit window','Cream lit window']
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
 count=88 if near else 18
 for k in range(count):
  th=rng.random()*math.tau;r=math.sqrt(rng.random())*.38*scale
  jz=(.15+.43*math.sqrt(max(0,1-(r/(.45*scale))**2))+rng.uniform(-.12,.10))*scale
  leaf('Original decorative foliage surfaces',colors[k%3],(x+r*math.cos(th),y+r*math.sin(th),z+jz),th+rng.uniform(-.8,.8),rng.uniform(.13,.23)*scale,rng.uniform(.065,.104)*scale,rng.uniform(-.25,.65))
 # broad shadow leaves inside cluster, fewer near/far, not painted green sphere
 for k in range(9 if near else 5):
  th=k*math.tau/(9 if near else 5);leaf('Original decorative foliage inner leaves','Original leaf shadow',(x+.14*scale*math.cos(th),y+.14*scale*math.sin(th),z+.35*scale),th,.40*scale,.22*scale,.3)
def planter(x,y,z,w,d,near,seed):
 box('Planter decorative warm shell','Planter warm dark rim',x,y,z+.235,w,d,.47)
 box('Planter pale upper rim',Stone,x,y,z+.49,w+.055,d+.055,.08)
 box('Planter inner art surface','CC0 photographed gravel planter surface',x,y,z+.54,w-.10,d-.10,.035)
 n=max(2,int(max(w,d)/.60));rng=random.Random(seed)
 for k in range(n):
  if w>d:xx=x-w*.42+w*.84*(k+.5)/n;yy=y+rng.uniform(-.11*d,.11*d)
  else:yy=y-d*.42+d*.84*(k+.5)/n;xx=x+rng.uniform(-.11*w,.11*w)
  shrub(xx,yy,z+.56,near,seed+k,rng.uniform(.8,1.05))
pts=lambda q:[Vector(v)for v in q]
# one connected exterior mass; an asymmetric narrow front crevasse, not separate twin towers.
main=pts([(-8.8,-5.9),(-2.7,-5.9),(-2.7,-3.2),(2.1,-3.2),(2.1,-5.9),(8.7,-5.9),(8.7,5.7),(-8.8,5.7)])
top=pts([(-8.8,-3.92),(-2.7,-3.92),(-2.7,-2.24),(2.1,-2.24),(2.1,-3.92),(8.7,-3.92),(8.7,5.7),(-8.8,5.7)])
def rail(a,b,u,z,w,dep,near,panel=False):
 # ornamental balcony frame with actual front silhouette. No structural/safety design.
 sb('Balcony pale projection slab',Stone,a,b,u,z+.08,w,dep+.10,.16,dep*.43)
 sb('Balcony dark fascia',Metal,a,b,u,z+.20,w,.13,.095,dep*.88)
 sb('Balcony pale lower trim',Shade,a,b,u,z+.025,w,.15,.085,dep*.89)
 sb('Balcony dark top decorative bar',Metal,a,b,u,z+1.025,w,.09,.075,dep*.89)
 if panel:st('Occasional balcony frosted panel','Balcony frosted dark panel',a,b,u,z+.62,w-.15,.52,dep*.88)
 else:
  for k in range(7):
   x=u-w*.435+w*.87*k/6
   if near:sb('Balcony fine front pickets',Metal,a,b,x,z+.62,.055,.074,.74,dep*.89)
   else:st('Balcony fine front pickets',Metal,a,b,x,z+.62,.055,.74,dep*.91)
 # short decorative side screen, both tiers keep silhouette
 t=(b-a).normalized();n=Vector((t.y,-t.x));p=a+t*u
 for side in(-1,1):
  q=p+t*(w*.48*side)+n*(dep*.44)
  box('Balcony short side art frame',Metal,q.x,q.y,z+.98,dep*.87,.064,.072,math.atan2(n.y,n.x))
  if near:
   for k in range(3):
    qq=q+n*((k-1)*dep*.27);box('Balcony side fine art picket',Metal,qq.x,qq.y,z+.63,.065,.06,.69)
def gen(near):
 setup()
 prism('Display base','Paving ash',[(-10.1,-8.5),(10.0,-8.5),(10.0,7.25),(-10.1,7.25)],0,.16)
 if near:
  for i in range(-9,10):box('Entry paving subtle joints','Paving joint',i,-7.21,.164,.011,2.44,.006)
  for i in range(6):box('Entry paving subtle joints','Paving joint',0,-8.43+i*.45,.164,19.92,.011,.006)
 prism('Low art plinth',Stone,[tuple(v)for v in main],.16,.42)
 base=5.00;H=3.0;floors=14;zterr=base+12*H;ztop=base+floors*H
 # tall lower facade, same notch. Opaque decorative surfaces only.
 for j in range(8):
  a,b=main[j],main[(j+1)%8];L=(b-a).length;t=(b-a).normalized();n0=[3,1,3,1,4,6,9,6][j];step=L/n0
  fplane('Ground tier exterior dark backing',Back,a,b,.38,4.65,-.43)
  # continuous decorative clay transition between tall lower band and upper windows, removes dark uncovered art seam
  fplane('Ground tier continuous brick transition',Brick,a,b,4.785,.26,0)
  sb('Ground tier pale decorative transition edge',Stone,a,b,L/2,4.99,L,.28,.14,.045)
  for k in range(n0):
   u=(k+.5)*step;a2=a+t*k*step;b2=a+t*(k+1)*step;ww=step*.71
   fplane('Ground tier recessed opaque lobby glass','Opaque lobby dark glazing',a2,b2,.56,4.08,-.26,.135*step)
   sb('Ground tier fired-clay pier',Brick,a,b,k*step,2.64,step*.26,.38,4.50,-.09)
   bevel_trim('Ground tier pale window facing',Stone,a,b,u-ww/2,2.62,.125,.32,4.12,.03,near)
   bevel_trim('Ground tier pale window facing',Stone,a,b,u+ww/2,2.62,.125,.32,4.12,.03,near)
   sb('Ground tier upper pale band',Stone,a,b,u,4.66,step,.38,.25,.04)
   if near:sb('Ground tier bronze center mullion',Metal,a,b,u,2.63,.063,.11,3.99,-.18)
   else:st('Ground tier bronze center mullion',Metal,a,b,u,2.63,.063,3.99,-.12)
 # visible center lobby facade at back of narrow front cleft; canopy reaches half-way into cleft, not a real floorplan.
 cx=-.3;cy=-3.20
 for x in (-2.1,1.50):
  box('Entry pale carved portal',Stone,x,cy-.25,2.10,.31,.54,3.68)
 box('Entry portal top lintel',Stone,cx,cy-.16,3.96,3.99,.55,.33)
 for k in range(4):
  x=cx-1.20+k*.80
  box('Entry decorative dark glass doors','Opaque lobby dark glazing',x,cy-.28,1.90,.75,.075,3.00)
  box('Door decorative narrow frame',Bronze,x-.38,cy-.324,1.90,.052,.06,3.05)
  if near:box('Door ornamental pull',Metal,x+.24,cy-.34,1.66,.042,.045,.50)
 can=[(-2.22,cy-.17),(1.65,cy-.17),(1.65,-5.96),(1.18,-6.31),(-1.75,-6.31),(-2.22,-5.96)][::-1]
 prism('Recessed entry floating pale awning',Stone,can,3.54,3.80);prism('Entry bronze underlining',Metal,[(x,y)for x,y in can],3.40,3.52)
 box('Warm entrance line','Warm sign line',cx,-6.30,3.58,2.9,.028,.05)
 for x in (-2.1,1.45):
  box('Slender ornamental canopy post',Bronze,x,-5.81,1.92,.095,.105,2.82)
 for x in (-6.85,6.45):
  planter(x,-6.65,.16,2.40,.70,near,18840+int(x*11))
 # upper repeated punched facade: actual pale frame around inset window, staggered balconies per side.
 for i in range(floors):
  p=main if i<12 else top;z=base+i*H;counts=[3,1,3,1,4,6,9,6] if i<12 else [3,1,3,1,4,5,9,5]
  level={'exterior_layer':i+2,'start_art':z,'window_count':0,'balconies':0,'upper_setback':i>=12}
  for j in range(8):
   a,b=p[j],p[(j+1)%8];L=(b-a).length;t=(b-a).normalized();cnt=counts[j];step=L/cnt
   fplane('Opaque decorative exterior backing',Back,a,b,z+.015,H-.03,-.45)
   fplane('Fired-clay patterned lower spandrel',Brick,a,b,z,.70,0)
   fplane('Fired-clay patterned upper spandrel',Brick,a,b,z+H-.245,.245,0)
   # slender pale band every four storeys, not full-grid repetition
   if i%4==3:sb('Occasional pale decorative belt',Stone,a,b,L/2,z+H-.055,L,.24,.105,.05)
   for k in range(cnt):
    u=(k+.5)*step;ww=step*(.66 if j in(1,3)else .72)
    s=(i*971+j*131+k*191+(i+3)*(k+4)*(j+1))%29
    mat=Gl[0] if s%3==0 else Gl[1]
    if s in (3,17,26,24):mat=Gl[3] if s in (17,24)else Gl[4]
    elif s in (6,11,23):mat=Gl[2]
    fplane('Recessed punched window glazing',mat,a+t*(u-ww/2),a+t*(u+ww/2),z+.72,H-1.03,-.27)
    level['window_count']+=1
    # Brick piers physically protrude beside each inset pane. Only exterior art depth.
    sb('Fired-clay deep side pier',Brick,a,b,k*step,z+H*.54,step-ww,.30,H-.92,-.05)
    # pale punched opening frame actual projecting shallow sill lintel & jambs, no flat texture rectangle.
    fw=.13 if j in (1,3)else .165
    for side in(-1,1):
     bevel_trim('Pale punched window jambs',Stone,a,b,u+side*(ww/2+fw*.25),z+1.70,fw,.31,H-1.02,.025,near)
    bevel_trim('Pale punched opening lintels',Stone,a,b,u,z+H-.265,ww+fw*1.90,.36,.14,.045,near)
    bevel_trim('Pale projecting window sills',Stone,a,b,u,z+.65,ww+fw*2.0,.43,.155,.09,near)
    if near:
     sb('Deep dark inset window reveal',Back,a,b,u-ww/2+.05,z+1.70,.105,.33,H-1.13,-.17)
     sb('Window center recessed mullion',Metal,a,b,u,z+1.70,.046,.10,H-1.13,-.18)
     sb('Window recessed upper trim',Metal,a,b,u,z+2.18,ww-.04,.10,.045,-.18)
    else:
     st('Deep dark inset window reveal',Back,a,b,u-ww/2+.05,z+1.70,.105,H-1.13,-.12)
     st('Window center recessed mullion',Metal,a,b,u,z+1.70,.047,H-1.13,-.13)
     st('Window recessed upper trim',Metal,a,b,u,z+2.18,ww-.04,.045,-.13)
    # visibly offset balcony rhythm across the left/right front wings.
    balcony=(j==0 and k==(1 if i%2==0 else 2)) or (j==4 and k==(1 if i%2==0 else 0)) or (j in (5,7) and k==((2+i%2) if j==5 else 3) and i%3==(0 if j==5 else 2))
    # top terraces hold separate planters, keep two last upper rows small and same visual design.
    if balcony:
     dep=.95 if j in (0,4) else .79;w=ww*.96+fw*1.5
     rail(a,b,u,z+.49,w,dep,near,(i+j+k)%5==1)
     level['balconies']+=1
     if (i+j+k)%6==0 and j in (0,4):
      p0=a+t*(u-w*.30)+Vector((t.y,-t.x))*.61
      # one petite art box, offset side, actual plants primarily silhouette/painted arrangement
      box('Balcony small decorative planter','Planter warm dark rim',p0.x,p0.y,z+.79,.47,.38,.28)
      shrub(p0.x,p0.y,z+.92,near,18880+i*23+j*7+k,.46)
  rec.append(level)
 # single continuous front roof terrace setback, not stacks or twin buildings
 prism('Front single setback roof terrace','Roof deck dark mineral',[tuple(v)for v in main],zterr-.035,zterr+.14)
 for j in(0,1,2,3,4):
  a,b=main[j],main[j+1];L=(b-a).length;t=(b-a).normalized()
  sb('Setback parapet brick lower',Brick,a,b,L/2,zterr+.30,L,.22,.39,.015)
  sb('Setback parapet pale coping',Stone,a,b,L/2,zterr+.54,L,.27,.10,.04)
  sb('Setback decorative bronze top',Bronze,a,b,L/2,zterr+1.10,L,.085,.075,.085)
  N=max(1,round(L/.81))
  for k in range(N):
   u=L*(k+.35)/N
   if near:sb('Setback slender bronze rail ornaments',Metal,a,b,u,zterr+.79,.044,.074,.52,.085)
   else:st('Setback slender bronze rail ornaments',Metal,a,b,u,zterr+.79,.046,.52,.121)
 # one long roof garden strip per shoulder: clear visible foliage and pale coping.
 planter(-6.00,-4.91,zterr+.14,3.8,.72,near,18910)
 planter(5.52,-4.91,zterr+.14,3.80,.72,near,18950)
 # low central roof green strip behind notch edge, no actual access plans
 planter(-.20,-2.80,zterr+.14,2.12,.48,near,18965)
 # ornamental pergola one end (not construction detail); decorative exposed slats 
 for x in(3.70,7.45):
  for y in(-5.41,-4.06):box('Setback pergola art post',Bronze,x,y,zterr+1.35,.09,.09,2.30)
 for y in(-5.41,-4.06):box('Setback pergola long border',Bronze,5.58,y,zterr+2.55,3.93,.09,.12)
 for j in range(12 if near else 7):
  x=3.73+j*3.72/(11 if near else 6);box('Setback pergola light trim slats',Stone,x,-4.72,zterr+2.60,.11,1.53,.13)
 # rooftop decorative cap and equipment behind cut front, broad planted deck on visible corners
 prism('Crown roof deck','Roof deck dark mineral',[tuple(v)for v in top],ztop-.06,ztop+.13)
 for j in range(8):
  a,b=top[j],top[(j+1)%8];L=(b-a).length
  sb('Roof visible dark brick parapet',Brick,a,b,L/2,ztop+.46,L,.25,.69,.045)
  sb('Roof pale coping trace',Stone,a,b,L/2,ztop+.84,L,.31,.09,.045)
 box('Rooftop equipment exterior volume','Screened roof equipment',-.10,2.14,ztop+1.09,4.70,2.45,1.83)
 box('Rooftop screen upper pale cut',Stone,-.10,2.14,ztop+2.09,4.99,2.65,.19)
 for j in range(12 if near else 7):
  x=-2.43+j*4.66/(11 if near else 6)
  box('Rooftop decorative grille front slats',Bronze,x,.86,ztop+1.15,.085,.14,1.71)
 for x in(-1.41,1.23):
  box('Roof decorative equipment top box','Screened roof equipment',x,2.14,ztop+2.29,1.40,.88,.24)
  for j in range(5 if near else 3):
   box('Roof equipment narrow shadow grooves','Equipment shadow line',x-.54+j*1.08/(4 if near else 2),2.14,ztop+2.418,.05,.68,.018)
 planter(-6.25,3.83,ztop+.13,3.21,.76,near,18980)
 planter(5.61,1.12,ztop+.13,3.14,.76,near,18982)
 # Batch actual meshes by semantic exterior part, same UV projection to preserve materials at both detail levels.
 for (cat,mat),(v,f)in G.items():
  md=bpy.data.meshes.new(cat+' | '+mat);md.from_pydata(v,[],f);md.materials.append(M[mat]);md.update()
  uv=md.uv_layers.new(name='Original exterior artistic UV')
  for poly in md.polygons:
   n=poly.normal;ax=max(range(3),key=lambda i:abs(n[i]))
   # Brick art courses horizontal with tile width about 1.4 art unit, 14 staggered rows/vertical.
   for li in poly.loop_indices:
    p=md.vertices[md.loops[li].vertex_index].co
    u,w=(p.y,p.z)if ax==0 else (p.x,p.z)if ax==1 else (p.x,p.y)
    if mat==Brick:uv.data[li].uv=(u*.72,w*.84)
    elif mat==Stone:uv.data[li].uv=(u*.69,w*.69)
    else:uv.data[li].uv=(u*.61,w*.61)
  ob=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(ob)
 cv=bpy.data.curves.new('Morrow Court art lettering',type='FONT');cv.body='M O R R O W   C O U R T';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.185;cv.extrude=.003;cv.materials.append(M[Metal])
 ob=bpy.data.objects.new('MORROW COURT decorative fictional identity',cv);bpy.context.collection.objects.link(ob);ob.location=(cx,-6.328,3.687);ob.rotation_euler=(math.pi/2,0,0)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
 bpy.context.view_layer.update()
 for o in bpy.data.objects:
  if o.type=='MESH':o.data.calc_loop_triangles()
 tier='Near'if near else'Far'
 proof={'tier':tier,'visible_art_levels':15,'exterior_forms':1,'main_art_contour':[list(x)for x in main],'upper_art_contour':[list(x)for x in top],'level_records':rec,'actual_source_triangles':sum(len(o.data.loop_triangles)for o in bpy.data.objects if o.type=='MESH'),'objects':sum(o.type=='MESH'for o in bpy.data.objects),'geometry_scope':'exterior decorative appearance only; no real geography, construction, room plans, physics or engineering'}
 (W/f'{tier}-build-proof.json').write_text(json.dumps(proof,indent=2))
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/f'MorrowCourt-{tier}.blend'),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/f'MorrowCourt-{tier}.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False,export_tangents=True)
gen(True);gen(False)
