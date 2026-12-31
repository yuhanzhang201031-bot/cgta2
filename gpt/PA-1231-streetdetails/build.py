import bpy,math,json,random
from mathutils import Vector,Matrix
from math import sin,cos,pi
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def M(name,color,rough=.68,metal=0,tex=None):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;n=m.node_tree;bs=n.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if tex:
  im=n.nodes.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);im.image.pack();n.links.new(im.outputs['Color'],bs.inputs['Base Color'])
 return m
con=M('Pale worn concrete',(.42,.40,.35),.88,0,'paving.jpg')
green=M('Worn green powdercoat enamel',(.20,.30,.22),.61,.16,'weathered-enamel.jpg')
teal=M('Dark teal painted utility',(.14,.23,.23),.54,.20)
steel=M('Weathered brushed stainless steel',(.43,.46,.47),.34,.75,'brushed-metal.jpg')
iron=M('Dark weathered cast iron',(.12,.11,.098),.72,.53,'cast-iron.jpg')
dark=M('Dark matte shadow and liner',(.045,.053,.048),.83)
rubber=M('Rubber tire black',(.055,.055,.050),.87)
bronze=M('Subtle bronze fixing',(.36,.22,.10),.52,.68)
white=M('Pale label enamel',(.83,.83,.76),.62)
accent=M('Rust weathering faint detail',(.28,.16,.09),.81,.12)
G={};meta={}
def add(n,vs,fs,m,smooth=False):
 V,F=G.setdefault((n,m.name,smooth),([],[]));k=len(V);V.extend([tuple(v) for v in vs]);F.extend([tuple(k+i for i in f) for f in fs])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)]
 add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def tube(n,p,q,r,m,N=10):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.0001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)];add(n,v,[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)],m,True)
def torus(n,c,R,r,m,N,K,axis='Z'):
 c=Vector(c);v=[]
 for j in range(N):
  a=2*pi*j/N
  for k in range(K):
   b=2*pi*k/K;q=(R+r*cos(b));x=q*cos(a);y=q*sin(a);z=r*sin(b)
   v.append(tuple(c+Vector((x,y,z) if axis=='Z' else (z,x,y))))
 add(n,v,[(j*K+k,((j+1)%N)*K+k,((j+1)%N)*K+(k+1)%K,j*K+(k+1)%K) for j in range(N) for k in range(K)],m,True)
def cylinder_ring(n,c,z0,z1,R0,R1,r0,r1,m,N):
 x,y=c;v=[]
 for R,z in [(R0,z0),(R1,z1),(r0,z0),(r1,z1)]:
  v.extend([(x+R*cos(j*2*pi/N),y+R*sin(j*2*pi/N),z) for j in range(N)])
 fs=[]
 for j in range(N):
  k=(j+1)%N;fs.extend([(j,k,N+k,N+j),(2*N+k,2*N+j,3*N+j,3*N+k),(N+j,N+k,3*N+k,3*N+j),(k,j,2*N+j,2*N+k)])
 add(n,v,fs,m,True)
def text_mesh(text,loc,size,c,m,rx=pi/2,rz=0):
 cu=bpy.data.curves.new('Decorative lettering','FONT');cu.body=text;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=.001;cu.resolution_u=3
 o=bpy.data.objects.new(text,cu);c.objects.link(o);o.location=loc;o.rotation_euler=(rx,0,rz);o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False)
def import_rework(asset,c,S,selector):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/asset));objs=[o for o in sc.objects if o not in before]
 counts={}
 for ob in [o for o in objs if o.type=='MESH']:
  me=ob.data;verts=[ob.matrix_world@v.co for v in me.vertices]
  for p in me.polygons:
   matname=me.materials[p.material_index].name.split('.')[0];vs=[verts[i] for i in p.vertices];result=selector(matname,vs)
   counts.setdefault(matname,{'kept_faces':0,'replaced_faces':0});counts[matname]['kept_faces' if result else 'replaced_faces']+=1
   if result:
    name,m=result;offset=Vector((0,0,.052 if asset=='bicicletario.glb' and 'bicycle' in name else 0))
    add('Upstream retained '+name,[tuple(v*S+offset) for v in vs],[tuple(range(len(vs)))],m)
 for ob in objs:bpy.data.objects.remove(ob,do_unlink=True)
 return counts
def finalize(c):
 global G
 for (n,mat,smooth),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new(n,me);c.objects.link(ob);m=bpy.data.materials[mat];me.materials.append(m)
  if smooth:
   for f in me.polygons:f.use_smooth=True
  if m in [con,green,steel,iron]:
   uv=me.uv_layers.new(name='Projected tactile tile UV')
   for f in me.polygons:
    a=max(range(3),key=lambda k:abs(f.normal[k]));S=.40 if m in [iron,steel,green] else 1.2
    for li in f.loop_indices:
     v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((v.y if a==0 else v.x)/S,(v.y if a==2 else v.z)/S)
 G={}
def bin_prop(c,L):
 global G;G={};near=L==0;S=2.0
 # Keep exact normalized upstream mounting post / base shapes; replace only coarse basket and cap.
 def sel(m,v):
  return ('base',con) if m=='concreto' else ('mount post and bracket',iron) if m=='metal_escuro' else None
 meta[f'bin LOD{L}']=import_rework('lixeira.glb',c,S,sel)
 cy=.150;N=40 if near else 22
 # Real three-dimensional hollow bin with slightly tapered sleeve and separated vertical vent fins.
 cylinder_ring('Deep tapered shadow liner',(0,cy),.40,.838,.167,.191,.155,.178,dark,N)
 cylinder_ring('Lower raised steel reinforcing band',(0,cy),.397,.457,.19,.196,.169,.176,green,N)
 cylinder_ring('Upper green solid rim base',(0,cy),.791,.84,.209,.214,.188,.188,green,N)
 num=32 if near else 20
 for j in range(num):
  a=2*pi*j/num;step=2*pi/num;aa=a+step*.09;bb=a+step*.91;v=[]
  for rad,z in [(0.195,.451),(.210,.797),(.182,.451),(.197,.797)]:
   v.extend([(rad*cos(aa),cy+rad*sin(aa),z),(rad*cos(bb),cy+rad*sin(bb),z)])
  add('Individual dark green metal ventilated bin panels',v,[(0,1,3,2),(5,4,6,7),(4,5,1,0),(2,3,7,6),(0,2,6,4),(1,5,7,3)],green)
 # Rolled open mouth ring gives actual depth; lower disk inside the liner remains separate and shaded.
 cylinder_ring('Actual open steel lip with hollow center',(0,cy),.839,.865,.219,.220,.180,.180,steel,N)
 torus('Rounded stainless rim bead',(0,cy,.858),.206,.014,steel,N,9 if near else 6)
 tube('Recessed bin base interior', (0,cy,.406),(0,cy,.426),.156,dark,N)
 cylinder_ring('Lower exposed iron foot of basket',(0,cy),.385,.410,.177,.189,.169,.169,iron,N)
 # Separate brushed label small plate and actual raised lettering on near side, not a fake opening.
 box('Street waste label plate',(0,cy+.218,.656),(.118,.014,.077),steel)
 # Slightly protruding plate supports and fasteners.
 for x in [-.045,.045]:
  tube('Label small screw', (x,cy+.230,.657),(x,cy+.234,.657),.004,bronze,8 if near else 5)
 for a in [0,pi/2,pi,pi*1.5]:
  x=.078*cos(a);y=-.12+.078*sin(a)
  tube('Base anchor cap', (x,y,.04),(x,y,.052),.011,steel,8 if near else 6)
 finalize(c);text_mesh('WASTE',(0,cy+.228,.656),.022,c,dark,rz=pi)
def sweep(n,pts,r,m,K):
 # Bent U hoop smooth connected tube, no disconnected intersecting elbows.
 v=[]
 for j,p in enumerate(pts):
  p=Vector(p);d=(Vector(pts[min(j+1,len(pts)-1)])-Vector(pts[max(j-1,0)])).normalized();a=Vector((1,0,0));b=d.cross(a).normalized()
  for k in range(K):
   a0=2*pi*k/K;v.append(tuple(p+r*(cos(a0)*a+sin(a0)*b)))
 N=len(pts);fs=[tuple(range(K-1,-1,-1)),tuple((N-1)*K+i for i in range(K))]
 fs.extend([(i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j) for i in range(N-1) for j in range(K)])
 add(n,v,fs,m,True)
def rack_prop(c,L):
 global G;G={};near=L==0;S=2.60
 # Preserve source concrete base, bicycle frame, original hub pieces and seat/handle.
 # Source yellow low-sided hoop shape and filled black tire discs replaced with new detailed visible geometry at same nominal positions.
 def sel(m,vs):
  if m=='amarelo':return None
  if m=='concreto':return ('concrete rack pad',con)
  if m=='vermelho':return ('bicycle frame tubes',teal)
  if m=='metal':return ('bicycle hub / original metal detail',steel)
  if m=='escuro':
   wheel=max(v.z for v in vs)<=.235 and min(abs(v.y) for v in vs)>=.079
   return None if wheel else ('bicycle saddle and grip elements',rubber)
  return None
 meta[f'rack LOD{L}']=import_rework('bicicletario.glb',c,S,sel)
 for x in [-.30*S,0,.30*S]:
  # smooth connected rack hoop, same height and support span as original source.
  R=.120*S;z0=.03*S;top=.26*S;joint=top-.105
  pts=[(x,-R,z0),(x,-R,joint)]
  N=12 if near else 6
  for j in range(1,N):
   a=pi-j*pi/N;pts.append((x,R*cos(a),joint+.105*sin(a)))
  pts.extend([(x,R,joint),(x,R,z0)])
  sweep('Continuous curved stainless cycle hoop',pts,.035,steel,12 if near else 7)
  for y in [-R,R]:
   box('Cycle hoop base steel pad',(x,y,z0+.009),(.13,.13,.020),iron)
   for a in [-1,1]:
    for b in [-1,1]:
     tube('Cycle rack small base bolt',(x+a*.043,y+b*.043,z0+.020),(x+a*.043,y+b*.043,z0+.031),.011,steel,8 if near else 5)
 # Actual open wheels with dark toroidal tires, inner rim and multiple spokes; not filled black disks.
 for y in [-.20*S,.20*S]:
  cx=.15*S;z=.12*S+.052;R=.110*S
  torus('Actual open bicycle rubber tire',(cx,y,z),R-.014,.014,rubber,44 if near else 24,9 if near else 6,'X')
  torus('Brushed bicycle wheel metal rim',(cx,y,z),R-.030,.008,steel,44 if near else 24,8 if near else 5,'X')
  for j in range(20 if near else 10):
   N=20 if near else 10;a=2*pi*j/N
   tube('Individual radial bicycle spokes',(cx+(j%2-.5)*.018,y,z),(cx,y+(R-.032)*cos(a),z+(R-.032)*sin(a)),.0021 if near else .003,steel,5 if near else 4)
  tube('Bike axle stub',(cx-.052,y,z),(cx+.052,y,z),.010,steel,10 if near else 6)
 # Retained frame plus simple small visual reflector and pedal caps.
 box('Rear bicycle amber reflector',(.15*S,.30*S,.17*S+.052),(.075,.028,.032),accent)
 for s in [-1,1]:
  tube('Ordinary bike pedal spindle',(.15*S,-.015*S,.12*S+.052),(.15*S+s*.095,-.015*S,.12*S+.052),.009,steel,8 if near else 6)
  box('Bicycle grip pedal pad',(.15*S+s*.103,-.015*S,.12*S+.052),(.079,.044,.020),rubber)
 finalize(c)
def grate_prop(c,L):
 global G;G={};near=L==0
 # Original art-only decorative weathered grate. Open physical bars over shallow opaque shadow insert;
 # no drainage flow, engineering specification, infrastructure blueprint or functional design.
 W=.78;D=.435
 box('Subtle shallow concrete decorative recess frame',(0,0,.028),(W+.16,D+.16,.056),con)
 # Pale stone coping is visually level with the raised wear faces; four separate non-overlapping pieces.
 for y in [-D/2-.04,D/2+.04]:box('Flush pale decorative transverse coping',(0,y,.096),(W+.16,.08,.080),con)
 for x in [-W/2-.04,W/2+.04]:box('Flush pale decorative side coping',(x,0,.096),(.08,D,.080),con)
 box('Dark visual insert bottom plane',(0,0,.058),(W-.12,D-.12,.022),dark)
 for x in [-W/2+.036,W/2-.036]:box('Cast iron broad edge frame',(x,0,.094),(.075,D,.080),iron)
 for y in [-D/2+.038,D/2-.038]:box('Cast iron transverse perimeter',(0,y,.094),(W-.15,.075,.080),iron)
 # Bars spaced with actual open recess between them; far retains count and width but omits decorative end bevels.
 for j in range(17):
  x=-.329+j*.0411
  box('Individual visible cast-iron slotted grate bars',(x,0,.095),(.022,D-.144,.070),iron)
  if near:
   box('Raised narrow wear face on individual metal bar',(x,0,.132),(.013,D-.154,.008),steel)
  else:
   q=(D-.154)/2;add('Far preserved visible metal bar wear surface',[(x-.0065,-q,.136),(x+.0065,-q,.136),(x+.0065,q,.136),(x-.0065,q,.136)],[(0,1,2,3)],steel)
 for x in [-.355,.355]:
  for y in [-.180,.180]:
   tube('Decorative flush bolt head',(x,y,.133),(x,y,.141),.012,steel,8 if near else 5)
 # Two faint oxidative cast marks inset on long outer edges, non-functional.
 for x in [-.21,.20]:
  box('Muted rusty trim discoloration',(x,-.199,.134),(.082,.022,.003),accent)
 finalize(c)
def make(kind,L,fn):
 c=bpy.data.collections.new(f'{kind} LOD{L}');sc.collection.children.link(c);fn(c,L)
 # Export at native art origin. No ground-scene dependency.
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/f'{kind}-LOD{L}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_animations=False)
 return c
allc=[]
for L in [0,1]:
 for n,fn,pos in [('StreetBin',bin_prop,(-1.42,.57,.0)),('CycleRack',rack_prop,(.94,.34,.0)),('DrainGrate',grate_prop,(-.45,-.92,-.136))]:
  c=make(n,L,fn);allc.append((L,n,c))
  for ob in c.objects:
   T=Matrix.Translation(Vector(pos))
   if n=='StreetBin':T=T@Matrix.Rotation(pi,4,'Z')
   ob.matrix_world=T@ob.matrix_world;ob['origin_offset_visual_scene']=list(pos)
(P/'source-retention.json').write_text(json.dumps(meta,indent=2)+'\n')
# Small ordinary sidewalk art setting with real paving joints, not a road/network or map.
G={};studio=bpy.data.collections.new('Small art presentation surface');sc.collection.children.link(studio)
# Art-only aperture in the independent studio tile display: grate wear-face meets surrounding pavement.
gx0=-.45-.475;gx1=-.45+.475;gy0=-.92-.302;gy1=-.92+.302
def slab(x0,x1,y0,y1):
 if x1-x0>.008 and y1-y0>.008:box('Individual slightly varied pavement slabs',((x0+x1)/2,(y0+y1)/2,-.075),(x1-x0,y1-y0,.145),con)
for j in range(11):
 for k in range(6):
  x=-3.25+j*.65;y=-1.73+k*.67;x0=x-.319;x1=x+.319;y0=y-.329;y1=y+.329
  A=max(x0,gx0);B=min(x1,gx1);C=max(y0,gy0);D=min(y1,gy1)
  if A>=B or C>=D:slab(x0,x1,y0,y1)
  else:
   slab(x0,A,y0,y1);slab(B,x1,y0,y1);slab(A,B,y0,C);slab(A,B,D,y1)
box('Raised curb decorative stone backing',(0,1.96,.02),(7.1,.26,.18),con)
for j in range(12):
 x=-3.25+j*.59;box('Fine curb blocks',(x,1.98,.122),(.58,.27,.124),con)
# Plain subdued studio background; no real layout.
box('Dark neutral background surface',(0,0,-.20),(35,30,.15),M('Quiet studio background',(.18,.19,.19),.88))
finalize(studio)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,color,energy,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=color;d.energy=energy
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
w=bpy.data.worlds.new('Soft neutral art daylight');w.use_nodes=True;sc.world=w;bg=w.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.60,.68,.72,1);bg.inputs[1].default_value=.65
light('Sun','SUN',(-4,-6,8),(0,0,0),(1,.85,.70),3.0,.095);light('Soft fill','AREA',(3,-4,5),(0,0,0),(.74,.87,1),200,5)
d=bpy.data.cameras.new('Fixed inspection camera');o=bpy.data.objects.new('Fixed inspection camera',d);sc.collection.objects.link(o);sc.camera=o;d.type='ORTHO';d.ortho_scale=5.15;o.location=(4.3,-6.7,4.05);aim(o,(-.15,.03,.37))
sc.render.engine='CYCLES';sc.cycles.samples=22;sc.cycles.use_denoising=False;sc.cycles.seed=733;sc.render.resolution_x=1320;sc.render.resolution_y=850;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def show(L):
 for l,n,c in allc:c.hide_render=l!=L;c.hide_viewport=l!=L
show(0);sc.render.filepath=str(P/'01-Near-detail.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'StreetDetails.blend'),compress=True)
for L,n in [(0,'01-Near-detail.jpg'),(1,'02-Far-detail.jpg')]:
 show(L);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
