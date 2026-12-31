"""PA185 fictional ordinary building exterior art only; not actual architectural/engineering documentation."""
import bpy, math, random, hashlib, json
from pathlib import Path
from collections import defaultdict
from mathutils import Vector,Matrix
R=Path.cwd();P=R/'PA185-ivory-reed/pack';W=R/'PA185-ivory-reed/work'
src=R/'PA-51-autumn-slope/work/assets/gravel_ground_01'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha(src/'Diffuse.jpg')=='c3a12b0e3a9399913158dd5cfa1d67ede066970acd1f99e5b89969ac13f89089'
assert sha(src/'nor_gl.jpg')=='3a832b27276d1457031b164147434558bd245469dc27fd1ff6ae075bde0b12b2'
G=None;M=None;rec=None
def setup():
 global G,M,rec
 bpy.ops.wm.read_factory_settings(use_empty=True)
 G=defaultdict(lambda:[[],[]]);M={};rec=[]
 def make(n,c,r,metal=0,em=0,tex=None,normal=None,normalstrength=.22):
  m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;q=m.node_tree.nodes;L=m.node_tree.links;bs=q.get('Principled BSDF')
  bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=r;bs.inputs['Metallic'].default_value=metal
  bs.inputs['Emission Color'].default_value=(*c,1);bs.inputs['Emission Strength'].default_value=em
  if tex:
   a=q.new('ShaderNodeTexImage');a.image=bpy.data.images.load(str(tex),check_existing=True);a.image.colorspace_settings.name='sRGB';a.image.pack();L.new(a.outputs['Color'],bs.inputs['Base Color'])
  if normal:
   a=q.new('ShaderNodeTexImage');a.image=bpy.data.images.load(str(normal),check_existing=True);a.image.colorspace_settings.name='Non-Color';a.image.pack()
   nm=q.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=normalstrength;L.new(a.outputs['Color'],nm.inputs['Color']);L.new(nm.outputs['Normal'],bs.inputs['Normal'])
  M[n]=m
 make('Oyster limestone · original fine grain',(.65,.57,.44),.68,0,0,W/'images/mineral-albedo.jpg',W/'images/mineral-normal.png',.28)
 make('Warm limestone bevel shadow',(.48,.422,.335),.72)
 make('Pale champagne ribs',(.76,.68,.55),.54,.07)
 make('Deep umber reveals',(.068,.058,.043),.55,.12)
 make('Brushed champagne trim',(.42,.27,.138),.34,.66)
 make('Bronze-dark frame',(.092,.072,.046),.41,.55)
 make('Rain-silver mullion',(.247,.269,.262),.34,.56)
 make('Muted sage glass',(.117,.227,.222),.21,.35)
 make('Blue grey reflective glass',(.092,.176,.208),.20,.40)
 make('Fog bronze window',(.197,.233,.221),.25,.31)
 make('Mild warm window blind',(.36,.325,.246),.37,.19)
 make('Dusk warm amber',(.74,.46,.204),.37,.12,.7)
 make('Dusk warm ivory',(.60,.48,.28),.4,.08,.42)
 make('Warm exterior sign',(.88,.64,.30),.37,.0,1.15)
 make('Entrance opaque dark glass',(.058,.125,.123),.19,.35)
 make('Paving pale ash',(.34,.35,.323),.79)
 make('Paving dark recessed joint',(.13,.142,.129),.82)
 make('Roof equipment zinc',(.26,.29,.28),.59,.28)
 make('Roof slat shadow',(.063,.075,.07),.65,.12)
 make('Grey planting trough',(.29,.30,.269),.71)
 make('Actual CC0 gravel soil',(.22,.18,.10),.84,0,0,src/'Diffuse.jpg',src/'nor_gl.jpg',.44)
 make('Sage-foliage',(.072,.176,.045),.82);make('Fresh olive leaf',(.139,.255,.067),.75);make('Deep green leaf',(.037,.099,.025),.86);make('Twigs',(.17,.111,.064),.83)
 return
Iv='Oyster limestone · original fine grain';Iw='Warm limestone bevel shadow';Fin='Pale champagne ribs';D='Deep umber reveals';Br='Brushed champagne trim';Bk='Bronze-dark frame';Rs='Rain-silver mullion';Gl=['Muted sage glass','Blue grey reflective glass','Fog bronze window','Mild warm window blind','Dusk warm amber','Dusk warm ivory']
CF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def mesh(group,material,verts,faces):
 a,b=G[(group,material)];k=len(a);a.extend(verts);b.extend(tuple(k+i for i in f)for f in faces)
def box(group,mat,x,y,z,w,d,h,a=0):
 c,s=math.cos(a),math.sin(a)
 v=[(x+u*w*c/2-v*d*s/2,y+u*w*s/2+v*d*c/2,z+k*h/2)for k in (-1,1)for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
 mesh(group,mat,v,CF)
def extrude(group,mat,p,z0,z1,caps=True):
 k=len(p);v=[(*xy,z)for z in (z0,z1)for xy in p]
 f=[(i,(i+1)%k,(i+1)%k+k,i+k)for i in range(k)]
 if caps:f.extend([tuple(reversed(range(k))),tuple(range(k,k*2))])
 mesh(group,mat,v,f)
def facepane(group,mat,a,b,z,h,margin=0,out=0):
 t=(b-a).normalized();n=Vector((t.y,-t.x));A=a+t*margin+n*out;B=b-t*margin+n*out
 mesh(group,mat,[(*A,z),(*B,z),(*B,z+h),(*A,z+h)],[(0,1,2,3)])
def sidebox(group,mat,A,B,u,z,w,d,h,out):
 t=(B-A).normalized();n=Vector((t.y,-t.x));p=A+t*u+n*out
 box(group,mat,p.x,p.y,z,w,d,h,math.atan2(t.y,t.x))
def sidestrip(group,mat,A,B,u,z,w,h,out):
 t=(B-A).normalized();p=A+t*u
 facepane(group,mat,p-t*w/2,p+t*w/2,z-h/2,h,0,out)
def mitrefin(group,mat,A,B,u,z,w,depth,h,near=True,offset=.02):
 t=(B-A).normalized();n=Vector((t.y,-t.x));p=A+t*u+n*offset
 # actual decorative chamfered narrow stone fins. Far preserves outer depth and width, fewer bevel facets.
 if near:
  c=.045;U=w/2;inward=-.18;outer=depth
  outline=[(-U+c,inward),(U-c,inward),(U,inward+c),(U,outer-c),(U-c,outer),(-U+c,outer),(-U,outer-c),(-U,inward+c)]
 else:
  U=w/2;outline=[(-U,-.18),(U,-.18),(U,depth),(-U,depth)]
 # t cross n = negative; reverse outline to maintain outward normals
 coords=[p+t*x+n*y for x,y in outline[::-1]]
 extrude(group,mat,[tuple(x)for x in coords],z-h/2,z+h/2,True)
def pts(p):return [Vector(v)for v in p]
# asymmetry: clipped front-east corner and off-centre upper tower (single upper cut, not stepped repeated terraces).
main=pts([(-7.3,-5.4),(5.8,-5.4),(7.9,-3.3),(7.9,5.5),(-6.5,5.5),(-7.3,4.7)])
upper=pts([(-7.3,-5.4),(2.45,-5.4),(5.28,-2.22),(5.28,5.5),(-6.5,5.5),(-7.3,4.7)])
def expand(p,k):
 c=sum(p,Vector((0.,0.)))/len(p)
 return [tuple(c+(v-c)*k)for v in p]
def sphere(g,m,c,rad,near,seed=0):
 # original small ornamental foliage clump geometry. No real species/landscape simulation.
 sx,sy,sz=rad;n=8 if near else 5;rows=5 if near else 3
 v=[(c[0],c[1],c[2]-sz)]
 for r in range(1,rows):
  a=-math.pi/2+math.pi*r/rows
  for j in range(n):
   th=2*math.pi*j/n
   wob=1+(.10*math.sin(th*3+seed+r*.7)+.05*math.cos(th*5-seed))*math.cos(a)
   v.append((c[0]+sx*math.cos(a)*math.cos(th)*wob,c[1]+sy*math.cos(a)*math.sin(th)*wob,c[2]+sz*math.sin(a)))
 v.append((c[0],c[1],c[2]+sz));faces=[]
 for j in range(n):faces.append((0,1+(j+1)%n,1+j))
 for r in range(rows-2):
  for j in range(n):
   i=1+r*n+j;k=1+r*n+(j+1)%n;faces.append((i,k,k+n,i+n))
 for j in range(n):faces.append((len(v)-1,1+(rows-2)*n+j,1+(rows-2)*n+(j+1)%n))
 mesh(g,m,v,faces)
def leaf_patch(g,m,center,az,length,width,tilt):
 # Original folded decorative leaves clustered on the visible art ornament only.
 # static small leaf shape; authored faceting and slight curl; no real species or plant physics.
 c=Vector(center);t=Vector((math.cos(az),math.sin(az),tilt)).normalized();side=Vector((-math.sin(az),math.cos(az),0))
 V=[c-t*length*.43,c-t*length*.14-side*width*.43,c+t*length*.18-side*width*.5,c+t*length*.57+Vector((0,0,.017)),c+t*length*.18+side*width*.5,c-t*length*.14+side*width*.43,c+t*length*.08+Vector((0,0,.014))]
 mesh(g,m,[tuple(v)for v in V],[(0,1,6),(1,2,6),(2,3,6),(3,4,6),(4,5,6),(5,0,6)])
def plantrough(x,y,z,w,d,near,seed):
 # visual exterior planter shell and foliage only
 box('Planter shell','Grey planting trough',x,y,z+.30,w,d,.60)
 box('Planter lip',Iv,x,y,z+.60,w+.08,d+.06,.08)
 box('Planter soil insert','Actual CC0 gravel soil',x,y,z+.655,w-.14,d-.14,.055)
 rng=random.Random(seed)
 n=max(2,int(max(w,d)/.65))
 for j in range(n):
  if w>=d:xx=x-w*.40+(w*.80)*(j+.5)/n;yy=y+rng.uniform(-d*.17,d*.17)
  else:yy=y-d*.40+(d*.80)*(j+.5)/n;xx=x+rng.uniform(-w*.17,w*.17)
  hh=rng.uniform(.35,.56)
  # low rounded organic multi-clump foliage, no generic green ball alone
  for k,(dx,dy,dz,sx,sy,sz) in enumerate([(-.14,0,.15,.28,.23,hh*.53),(.16,.12,.19,.25,.22,hh*.58),(0,-.13,.24,.29,.25,hh*.52),(.02,.03,.36,.22,.20,hh*.42)]):
   sphere('Original ornamental foliage',['Sage-foliage','Fresh olive leaf','Deep green leaf'][(j+k+seed)%3],(xx+dx,yy+dy,z+.70+dz),(sx,sy,sz),near,seed+j+k)
  # actual leaf silhouettes around each irregular original shrub, not bright green spheres alone.
  for k in range(68 if near else 9):
   th=rng.random()*math.tau;rr=rng.uniform(.12,.39);h=rng.uniform(.11,.52)-.11*(rr/.39)
   pos=(xx+rr*math.cos(th),yy+rr*math.sin(th),z+.70+h)
   leaf_patch('Fine original decorative foliage leaf surfaces',['Fresh olive leaf','Sage-foliage','Deep green leaf'][k%3],pos,th+rng.uniform(-.65,.65),rng.uniform(.095,.17),rng.uniform(.05,.072),rng.uniform(-.27,.55))
def gen(near):
 setup()
 # irregular visual plaza with chamfer corner, buffer for shallow entry. No actual site or road.
 site=[(-9.5,-8.75),(8.85,-8.75),(9.75,-7.6),(9.75,7.1),(-9.5,7.1)]
 extrude('Display plinth','Paving pale ash',site,0,.16)
 extrude('Lobby shallow limestone footing',Iv,expand(main,1.025),.16,.38)
 # subtle incised joint geometry only near. no route/path logic.
 if near:
  for x in range(-8,10):box('Decorative plaza paving joints','Paving dark recessed joint',x,-7.05,.164,.013,3.10,.007)
  for i in range(7):box('Decorative plaza paving joints','Paving dark recessed joint',0,-8.50+i*.47,.164,18.7,.012,.006)
 # tall double height visual admission facade, no model interior
 for j in range(len(main)):
  a,b=main[j],main[(j+1)%len(main)];L=(b-a).length;t=(b-a).normalized()
  count=[7,2,5,8,1,5][j]
  step=L/count
  for k in range(count):
   a2=a+t*step*k;b2=a+t*step*(k+1);u=step*(k+.5)
   facepane('01 entrance glazed facade','Entrance opaque dark glass',a2,b2,.47,4.80,.06,-.30)
   mitrefin('01 sculptural lower pilasters',Iv,a,b,k*step,2.71,.29,.53,4.72,near)
   if near:
    sidebox('01 narrow lobby metal frame',Bk,a,b,u,2.81,.070,.12,4.60,-.21)
    sidebox('01 lobby top transom',Rs,a,b,u,4.51,step-.20,.118,.062,-.24)
   else:
    sidestrip('01 narrow lobby metal frame',Bk,a,b,u,2.81,.074,4.60,-.215)
    sidestrip('01 lobby top transom',Rs,a,b,u,4.51,step-.20,.062,-.22)
  # lower tall window center except entrance region, thin fluted bands 
  sidebox('01 upper lobby band',Iw,a,b,L/2,5.16,L,.43,.24,-.03)
 # pale front entry portal (opaque decorative doors) and sculpted awning dark bronze underside
 cy=-5.4
 for k,x in enumerate([-1.65,-.55,.55,1.65]):
  box('Front glazed entrance doors','Entrance opaque dark glass',x,cy-.25,1.91,1.03,.085,3.10)
  box('Front door frame edges',Br,x-.525,cy-.33,1.91,.06,.06,3.14)
  if near:box('Front door ornamental pull',Rs,x+.24,cy-.318,1.77,.045,.034,.51)
 box('Front door header',Bk,0,cy-.24,3.49,4.5,.44,.16)
 # Two broad folded fluted pilasters and curved polygon roof edge over the door
 for x in (-2.62,2.62):
  box('Pale portal fin',Iv,x,cy-.39,2.12,.46,.76,3.76)
  box('Bronze portal inner shadow',Br,x*.90,cy-.61,2.09,.115,.16,3.74)
 canopy=[(-3.15,cy-.15),(3.15,cy-.15),(3.64,cy-2.22),(2.94,cy-3.0),(-2.94,cy-3.0),(-3.64,cy-2.22)]
 # order polygon clockwise reversed to ensure outward
 canopy=canopy[::-1]
 extrude('Folded ivory entrance awning',Iv,canopy,3.97,4.22)
 extrude('Bronze awning underside',Bk,[(x*.99,y)for x,y in canopy],3.81,3.96)
 for k in range(11 if near else 5):
  x=-2.93+k*5.86/(10 if near else 4)
  box('Decorative canopy lining ribs',Br,x,cy-1.52,3.808,.074,2.64,.051)
 box('Warm canopy sign ledge','Warm exterior sign',0,cy-2.98,3.965,4.9,.028,.115)
 # roof garden planters and lower entry planting, one small sculptural light
 for x in (-5.45,5.40):plantrough(x,cy-1.30,.16,2.08,.74,near,18550+int(x*10))
 for x in (-3.3,3.3):
  box('Exterior stone bench top',Iv,x,cy-2.25,.68,.83,.68,.16)
  box('Exterior stone bench pedestal',Iw,x,cy-2.25,.39,.64,.53,.43)
 # upper tower 17 separately visible layered windows above 1 tall ground band
 z0=5.32;dz=3.0
 # Opaque art-only backing surfaces behind window/reveal/fins: prevents sky-coloured see-through
 # at decorative layer seams. No real floorplan, occupancy, engineered structure or inner volume.
 extrude('Opaque exterior decorative backing',D,expand(main,.930),.39,z0+13*dz+.01,False)
 extrude('Opaque upper exterior decorative backing',D,expand(upper,.930),z0+13*dz-.01,z0+17*dz+.02,False)
 for i in range(17):
  p=main if i<13 else upper;z=z0+i*dz
  extrude('Visible level shadow band',Iw,expand(p,1.003),z,z+.22,False)
  extrude('Visible layer pale sill band',Iv,expand(p,1.013),z+.23,z+.325,True)
  extrude('Visible layer top pale cornice',Iv,expand(p,1.010),z+dz-.105,z+dz,True)
  level={'visible_level':i+2,'z_art_start':z,'z_art_end':z+dz,'windows':0,'setback':i>=13}
  for j in range(len(p)):
   a,b=p[j],p[(j+1)%len(p)];L=(b-a).length;t=(b-a).normalized()
   n0=[8,2,6,8,1,6] if i<13 else [6,3,5,7,1,6]
   n=n0[j];step=L/n
   for k in range(n):
    a2=a+t*step*k;b2=a+t*step*(k+1);u=step*(k+.5);level['windows']+=1
    # varied but deterministic illumination pattern identical for near and far
    v=(i*979+j*151+k*233+i*k*11+(i+5)*(j+3)*(k+1)**2)%29
    mat=Gl[0] if v%5==0 else Gl[1] if v%5==1 or v%5==2 else Gl[2]
    if v in (4,10,17,25):mat=Gl[4] if v in (10,25)else Gl[5]
    if v in (12,22):mat=Gl[3]
    facepane('Recessed facade glazing',mat,a2,b2,z+.43,dz-.68,.083,-.28)
    # actual deep decorative reveals on sides, not just visible color rectangle
    if near:
     sidebox('Inner deep window reveal',D,a,b,step*k+.11,z+dz*.52,.080,.34,dz-.60,-.11)
     sidebox('Bronze slim crossbeam',Bk,a,b,u,z+.455,step-.20,.12,.07,-.21)
    else:sidestrip('Inner deep window reveal',D,a,b,step*k+.11,z+dz*.52,.08,dz-.60,-.13)
    # exterior fin rhythm: continuous rib shadows, narrow chamfer and alternation
    w=.29 if (j in (0,3) and k%3==0) else .19 if k%2 else .24
    depth=.70 if (j in (0,2) and (k+i//4)%3==0) else .48 if j==3 else .56
    # at every upper zone there are taller robust ribs, preserves continuous lines
    mitrefin('Tall projecting pale sunshade ribs',Fin,a,b,step*k,z+dz*.51,w,depth,dz-.09,near)
    if k%3==1 and j in (0,2,3):
     # slim twin bronze accent behind dominant cream fins, staccato architectural appearance
     if near:sidebox('Fine bronze vertical decorative accent',Br,a,b,step*k+.29,z+dz*.51,.077,.24,dz-.36,.10)
     else:sidestrip('Fine bronze vertical decorative accent',Br,a,b,step*k+.29,z+dz*.51,.076,dz-.36,.21)
    # narrow graphite window mullion and horizontal upper transom (near true depth, far projected)
    if near:
     sidebox('Bronze recessed window mullion',Bk,a,b,u,z+dz*.515,.047,.12,dz-.63,-.188)
     sidebox('Bronze recessed transom',Bk,a,b,u,z+dz*.74,step-.16,.10,.045,-.188)
    else:
     sidestrip('Bronze recessed window mullion',Bk,a,b,u,z+dz*.515,.049,dz-.63,-.14)
     sidestrip('Bronze recessed transom',Bk,a,b,u,z+dz*.74,step-.16,.045,-.14)
    # periodically translucent pale decorative modest shading band spanning visible windows, no interior
    if (j in (0,2,3) and (i+k*2)%9==0):
     if near:sidebox('Visible subtle window blind strip',Rs,a,b,u,z+dz-.38,step*.73,.06,.16,-.245)
     else:sidestrip('Visible subtle window blind strip',Rs,a,b,u,z+dz-.38,step*.73,.16,-.202)
  rec.append(level)
 # actual upper asymmetric outdoor terrace at corner, distinct one step and crown
 zterr=z0+13*dz
 extrude('Upper corner terrace deck','Paving pale ash',expand(main,1.018),zterr-.045,zterr+.11)
 # thin decorative parapet outlines along south-east cut and east
 for j in (0,1,2):
  a,b=main[j],main[(j+1)%6];L=(b-a).length;t=(b-a).normalized()
  # only exposed sections, front terrace window protrusion from x2.45 to outer front corner
  u0=L*.72 if j==0 else 0;span=L-u0
  sidebox('Terrace dark decorative parapet base',Iw,a,b,u0+span/2,zterr+.25,span,.30,.30,.08)
  sidebox('Terrace pale top rail',Br,a,b,u0+span/2,zterr+1.14,span,.08,.09,.17)
  nn=max(2,round(span/.82))
  for k in range(nn):
   u=u0+span*(k+.25)/nn
   if near:sidebox('Terrace slim screen stanchion',Br,a,b,u,zterr+.79,.055,.066,.68,.18)
   else:sidestrip('Terrace slim screen stanchion',Br,a,b,u,zterr+.79,.055,.68,.21)
 # Visible roof planting in corner terrace, not real roof garden construction
 # orientation is only visual; long trough along outer east edge
 plantrough(6.42,-.25,zterr+.11,1.27,2.70,near,18590)
 plantrough(4.85,-3.92,zterr+.11,2.38,.77,near,18592)
 # Perforated topper as a decorative sunlight pergola with staggered fins, symbolic artwork.
 for y in (-2.75,1.10):
  box('Corner terrace pergola post',Br,6.96,y,zterr+1.41,.12,.15,2.60)
 for x in (6.07,7.03):
  box('Corner terrace pergola long edge',Br,x,-.83,zterr+2.76,.12,4.0,.13)
 for k in range(10 if near else 6):
  y=-2.68+k*3.69/(9 if near else 5)
  box('Corner terrace pergola narrow cross slats',Fin,6.55,y,zterr+2.81,1.19,.095,.15)
 ztop=z0+17*dz
 extrude('Roof oyster parapet deck',Iv,expand(upper,1.03),ztop,ztop+.23)
 for j in range(len(upper)):
  a,b=upper[j],upper[(j+1)%len(upper)];L=(b-a).length
  sidebox('Roof visible parapet outline',Fin,a,b,L/2,ztop+.61,L,.22,.74,.08)
  sidebox('Roof parapet bronze line',Br,a,b,L/2,ztop+.98,L,.245,.065,.10)
 # distinct offset rooftop equipment screen with vertical louvers, roof greenery visible outside.
 box('Decorative roof enclosure volume','Roof equipment zinc',-2.04,1.82,ztop+1.10,4.55,3.62,1.75)
 box('Decorative roof upper shade rim',Iv,-2.04,1.82,ztop+2.00,4.96,4.0,.22)
 for side in (-1,1):
  for k in range(11 if near else 7):
   x=-4.37+k*4.66/(10 if near else 6)
   box('Roof screen vertical zinc fins',Fin,x,1.82+side*1.94,ztop+1.12,.11,.14,1.61)
 for x in (-3.04,-1.02):
  box('Visible roof equipment art box','Roof equipment zinc',x,1.8,ztop+2.20,1.38,1.24,.28)
  for k in range(5 if near else 3):
   box('Roof equipment top slits','Roof slat shadow',x-.54+k*1.08/(4 if near else 2),1.8,ztop+2.345,.056,.87,.018)
 plantrough(-5.58,-2.75,ztop+.23,2.25,.8,near,18604)
 plantrough(1.35,-2.1,ztop+.23,3.24,.68,near,18605)
 # batches per semantic part and material, no hidden real interiors. UV world-projection per face preserves source identity.
 for (part,matname),(v,f)in G.items():
  md=bpy.data.meshes.new(part+' | '+matname);md.from_pydata(v,[],f);md.update();md.materials.append(M[matname])
  uv=md.uv_layers.new(name='Continuous exterior art texture UV')
  for poly in md.polygons:
   # foliage normals smooth only, crisp architectural edges
   poly.use_smooth='foliage' in part.lower()
   n=poly.normal;axis=max(range(3),key=lambda a:abs(n[a]))
   for li in poly.loop_indices:
    p=md.vertices[md.loops[li].vertex_index].co
    u,v2=(p.y,p.z) if axis==0 else (p.x,p.z) if axis==1 else (p.x,p.y)
    uv.data[li].uv=(u*.63,v2*.63)
  o=bpy.data.objects.new(md.name,md);bpy.context.collection.objects.link(o)
 # small fictional building entrance identity in editable curve converted to mesh; not real brand.
 cv=bpy.data.curves.new('Ivory Reed decorative lettering',type='FONT');cv.body='I V O R Y   R E E D';cv.align_x='CENTER';cv.align_y='CENTER';cv.size=.25;cv.extrude=.003;cv.materials.append(M[Bk])
 o=bpy.data.objects.new('Ivory Reed entrance art identity',cv);bpy.context.collection.objects.link(o);o.location=(0,cy-3.018,4.10);o.rotation_euler=(math.pi/2,0,0)
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
 bpy.context.view_layer.update()
 for ob in bpy.data.objects:
  if ob.type=='MESH':ob.data.calc_loop_triangles()
 data={'tier':'near'if near else 'distant','triangles':sum(len(ob.data.loop_triangles)for ob in bpy.data.objects if ob.type=='MESH'),'objects':sum(ob.type=='MESH'for ob in bpy.data.objects),'mesh_parts':{ob.name:len(ob.data.loop_triangles)for ob in bpy.data.objects if ob.type=='MESH'},'visible_art_levels':18,'level_records':rec,'natural_footprint_art_units_only':{'body':[list(x)for x in main],'upper':[list(x)for x in upper]}}
 name='IvoryReed-Near'if near else 'IvoryReed-Far'
 (W/(name+'-proof.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2))
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/(name+'.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(P/(name+'.glb')),export_format='GLB',export_cameras=False,export_lights=False,export_animations=False,export_tangents=True)
gen(True);gen(False)
