"""Independent scenery revision only. No game, navigation, structure or simulation behavior."""
import bpy,math,random,numpy as np,json,hashlib,sys
from pathlib import Path
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent; B=R.parent;OLD=B/'PA-1231-stone-creek';TREES=B/'PA-1231-treecanopy/pack'
far='far' in sys.argv
bpy.ops.wm.open_mainfile(filepath=str(OLD/'Creek-Arch-editable.blend'));bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
if far:
 for o in list(S.objects):
  if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
 bpy.ops.import_scene.gltf(filepath=str(OLD/'Creek-Arch-LOD1.glb'))
def col(n):
 c=bpy.data.collections.new(n);S.collection.children.link(c);return c
D=col('PA42-v2 • Scenery art only')
def objs():return [o for o in S.objects if o.type=='MESH']
def protected(o):
 n=o.name
 return n.startswith('01 •') or n.startswith('Existing cottage scale context') or any(t in n for t in ['Continuous cobbled','Segmented natural verge','Approach paving','Approach side stone','Small cottage stone apron','Dry laid shoulder','Retaining wall coping'])
def digest(o):
 me=o.data;h=hashlib.sha256()
 h.update(np.array(o.matrix_world,dtype='<f8').tobytes());h.update(np.array([tuple(v.co) for v in me.vertices],dtype='<f4').tobytes())
 h.update(str([tuple(p.vertices) for p in me.polygons]).encode())
 for uv in me.uv_layers:h.update(np.array([tuple(a.uv) for a in uv.data],dtype='<f4').tobytes())
 h.update(str([m.name for m in me.materials]).encode())
 h.update(str([(m.type,m.name) for m in o.modifiers]).encode());return h.hexdigest()
locked={o.name:digest(o) for o in objs() if protected(o)}
print('protected',len(locked))
for o in objs():
 if any(x in o.name for x in ['Original decorative trees','Pointed evergreen','Tapered fir trunk','Fine downst','Sedge and grass b']):bpy.data.objects.remove(o,do_unlink=True)
banks=[o for o in objs() if o.name.startswith('Creek bank continuous slope')]
waters=[o for o in objs() if o.name.startswith('Creek water')]
assert len(banks)==2 and len(waters)==1
def center(y):return .62*math.sin(y*.105)+.24*math.sin(y*.22)+6.5*(max(0,y-11)/18)**1.85
def hw(y):return 3+.21*math.sin(y*.16-.5)+.18*math.cos(y*.29)-.65*max(0,y-12)/17
def roadcx(side,y):return center(y)*.54+side*(6.7+.18*math.sin(y*.17))
def clamp(q):return max(0,min(1,q))
def ease(a,b,q):
 t=clamp((q-a)/(b-a));return t*t*(3-2*t)
def noise2(x,y,z=3.14):return noise.noise_vector(Vector((x,y,z)))[1]
def gruv(x,y):return ((x+35)/70,(y+20)/80)
def gruvback(x,y):return gruv(x*.755,10+y*.69)
def wuv(x,y):return ((x+8)/23,(y+18)/47)
def maketextured(name,texnames,rough,metal=0,trans=0,nstrength=1):
 m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N.get('Principled BSDF');b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Transmission Weight'].default_value=trans
 if trans:b.inputs['IOR'].default_value=1.333
 for kind,inp in [('color','Base Color'),('rough','Roughness'),('normal','Normal')]:
  p=R/'texture'/f'{texnames}-{kind}.jpg';I=bpy.data.images.load(str(p),check_existing=True);I.pack();t=N.new('ShaderNodeTexImage');t.image=I;t.extension='EXTEND';t.interpolation='Linear'
  if kind!='color':I.colorspace_settings.name='Non-Color'
  if kind=='normal':
   nm=N.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=nstrength;L.new(t.outputs['Color'],nm.inputs['Color']);L.new(nm.outputs['Normal'],b.inputs[inp])
  else:L.new(t.outputs['Color'],b.inputs[inp])
 return m
ground=maketextured('V2 • Meadow, damp gravel and real leaf litter art','bank',.88,nstrength=.83)
water=maketextured('V2 • Nonperiodic fine creek ripple art','water',.24,0,.36,nstrength=.83)
def attach_uv(o,m,uvfun):
 me=o.data;me.materials.clear();me.materials.append(m)
 for a in list(me.color_attributes):me.color_attributes.remove(a)
 for p in me.polygons:p.material_index=0;p.use_smooth=True
 if not me.uv_layers:me.uv_layers.new(name='World atlas')
 uv=me.uv_layers.active
 for l in me.loops:
  v=o.matrix_world@me.vertices[l.vertex_index].co;uv.data[l.index].uv=uvfun(v.x,v.y)
def safe_soft(x,y):
 c=center(y);s=1 if x>=c else -1;r=abs(x-c)-hw(y)
 # preserve bridge, road strips, original cottage pads; no terrain lift below any stone pavement.
 if r<.22 or abs(y)<2.35 or (7.1<y<15.0 and abs(x)>9.05) or (y<18.95 and abs(x-roadcx(s,y))<1.7):return 0
 return ease(.22,1.3,r)*ease(1.7,2.40,abs(x-roadcx(s,y))) if y<18.95 else ease(.22,1.3,r)
# Sculpt gently irregular relief, only ordinary ground art outside protected fixtures.
for o in banks:
 M=o.matrix_world.copy();iv=M.inverted()
 for v in o.data.vertices:
  w=M@v.co;x,y=w.x,w.y
  w.z+=safe_soft(x,y)*(.10*noise2(x*.57,y*.67,10)+.085*noise2(x*1.35,y*1.14,15)+.14*noise2(x*.22,y*.25,6))
  v.co=iv@w
 o.data.update();attach_uv(o,ground,gruv)
for o in waters:
 M=o.matrix_world.copy();iv=M.inverted()
 for v in o.data.vertices:
  w=M@v.co;w.z=.025+.007*noise2(w.x*.82,w.y*1.7,11)+.008*noise2(w.x*3.5,w.y*4.5,16);v.co=iv@w
 o.data.update();attach_uv(o,water,wuv)
# Outer apron is visual only: blend at existing land perimeter, not extended roadway.
def newmesh(n,V,F,ma,uv=None,colors=None):
 me=bpy.data.meshes.new(n);me.from_pydata(V,[],F);me.validate(verbose=False);me.update();me.materials.append(ma);o=bpy.data.objects.new(n,me);D.objects.link(o)
 if uv:attach_uv(o,ma,uv)
 if colors is not None:
  a=me.color_attributes.new(name='Blade tints',type='FLOAT_COLOR',domain='POINT')
  for v,t in zip(a.data,colors):v.color=(*t,1)
 return o
# continuous visual grass skirt, matching actual outer bank border height by interpolation
for o in banks:
 left=(sum((o.matrix_world@v.co).x for v in o.data.vertices)/len(o.data.vertices))<0
 # x outer boundary is +/-16 in source's design; use actual imported max points (may split vertices by UV).
 side=-1 if left else 1
 E=sorted(set((round((o.matrix_world@v.co).y,5),(o.matrix_world@v.co).z) for v in o.data.vertices if abs((o.matrix_world@v.co).x-side*16)<.0005))
 assert len(E)>4
 Y,Z=np.array(E).T
 ys=np.unique(Y);ny=len(ys)-1;nx=28 if not far else 16;V=[];F=[]
 for i,y in enumerate(ys):
  z0=float(np.interp(y,Y,Z))
  for j in range(nx+1):
   u=j/nx;x=side*(15.997+19.003*u);d=z0+.5+1.15*noise2(x*.13,y*.095,27)+.65*noise2(x*.27,y*.17,11);z=z0+(d-z0)*ease(0,1,u);z+=ease(.02,.45,u)*(.32*noise2(x*.63,y*.47,9)+.1*noise2(x*1.15,y*.96,6));V.append((x,y,z))
 for i in range(ny):
  for j in range(nx):
   k=i*(nx+1)+j;f=(k,k+1,k+nx+2,k+nx+1);F.append(f if side>0 else tuple(reversed(f)))
 newmesh('V2 • Outer meadow irregular skirt '+str(side),V,F,ground,gruv)
# Low unchanged-background support hides tiny sky cracks where finite stage meets new skirt.
newmesh('V2 • Recessed background earth support',[(-35,-19,-.49),(35,-19,-.49),(35,65,-.49),(-35,65,-.49)],[(0,1,2,3)],ground,gruv)
# Rear asymmetrical hill silhouettes extend outside the finite art stage and mask the abrupt cutoff.
# Not building geography; no functional changes to original road.
backmat=ground
for j in range(2):
 nx=90 if not far else 48;ny=38 if not far else 23;V=[];F=[];xa=-35-10*j;xb=35+10*j;ya=28.3+17*j;yb=53+17*j
 for k in range(ny+1):
  y=ya+(yb-ya)*k/ny;t=k/ny
  for i in range(nx+1):
   x=xa+(xb-xa)*i/nx;h=5.4+2.8*noise2(x*.11,y*.075,8+j)+1.6*noise2(x*.22,y*.14,3+j)
   z=1.8+j*2.7+(4+j*4)*ease(0,1,t)+(h-3+1.4*noise2(x*.17,y*.18,5))*math.sin(math.pi*(.09+.83*t))
   # low notch for visually disappearing stream continuation
   z-=3.2*math.exp(-((x-8.8)/5.7)**2)*math.exp(-((y-29)/8.7)**2)
   V.append((x,y,z))
 for k in range(ny):
  for i in range(nx):
   p=k*(nx+1)+i;F.append((p,p+1,p+nx+2,p+nx+1))
 newmesh('V2 • Layered foliage hill backdrop '+str(j),V,F,backmat,gruvback)
 if j==0:
  # Taper the distant hill front down to existing creek-bed level so low
  # cameras cannot look under an otherwise open elevated terrain surface.
  edge=V[:nx+1];rows=9 if not far else 5;w=[];f=[]
  for k in range(rows+1):
   t=k/rows
   for x,y,z in edge:w.append((x,y-1.6*(1-t),-.38+(z+.38)*ease(0,1,t)))
  for k in range(rows):
   for i in range(nx):
    z=k*(nx+1)+i;f.append((z,z+1,z+nx+2,z+nx+1))
  newmesh('V2 • Sloping distant hillside toe',w,f,ground,gruvback)
bpy.context.view_layer.update()
# Actual ray-hit texture placement on new and old slope surfaces only.
land=banks+[o for o in D.objects if 'Outer meadow' in o.name or 'Layered foliage hill' in o.name]
d=bpy.context.evaluated_depsgraph_get()
# world coordinates merge, acceleration for grass contact
V=[];F=[]
for o in land:
 M=o.matrix_world;me=o.data;off=len(V);V.extend([tuple(M@v.co) for v in me.vertices]);F.extend([tuple(off+i for i in p.vertices) for p in me.polygons])
tree=BVHTree.FromPolygons(V,F,all_triangles=False)
def hit(x,y):
 p,n,idx,dist=tree.ray_cast(Vector((x,y,50)),Vector((0,0,-1)),65);return p.z if p is not None else None
# New PA41 model copies. Retain source textures, artist geometry and mesh-sharing.
placements=[
 ('Pine',-11.6,4.8,.36,17),('Pine',13.35,4.7,.30,128),
 ('Maple',-11.1,-8.4,.43,67),('Maple',13.35,-9.2,.48,245),
 ('Pine',-11.0,16.8,.45,118),('Maple',13.7,17.7,.53,240),
 ('Maple',-9.1,20.9,.56,65),('Pine',-14,25,.66,167),
 ('Maple',-4.9,26.8,.53,215),('Maple',10.3,21,.60,131),
 ('Pine',14.0,25,.48,229),('Pine',.6,27.4,.36,84),
 ('Pine',-20.0,12.9,.59,135),('Maple',20.0,11.2,.49,218),
 ('Pine',-21.5,23.5,.54,30),('Pine',19.5,23.5,.52,72),
 ('Pine',-12,34,.50,172),('Maple',5.9,35.2,.43,99),
 ('Pine',-2.9,39.6,.55,239),('Pine',19.8,39.3,.57,112),
 ('Pine',-20.8,36.8,.54,208),('Maple',-28.0,33.8,.46,132),
 ('Pine',25.9,30.6,.62,257),('Maple',-20.9,29,.62,36),
 ('Maple',-16.5,33.8,.68,72),('Maple',-6.6,34.9,.62,113),
 ('Pine',-10.6,39.0,.69,181),('Maple',-18.0,41.1,.65,96),
 ('Maple',-25.0,39.6,.60,107),('Maple',26.1,36.7,.60,179),
 ('Pine',14.2,36.1,.65,154),('Maple',10.9,43,.61,239),
 ('Maple',20.6,44.9,.66,43),('Maple',-1.8,45.3,.65,81),
 ('Pine',-27,47.2,.72,179),('Maple',26.2,48,.67,236),
 ('Maple',-20.1,20.3,.45,64),('Maple',-22.2,7.4,.52,114),
 ('Pine',-26.3,2.6,.61,157),('Maple',-24,13.6,.63,13),
 ('Pine',-27.5,19.8,.53,234),('Maple',23.2,7.0,.57,118)]
# Prevent roof/façade obstruction with position changes away from protected footprints.
rng=random.Random(421232)
cache={};placement_log=[]
for i,(species,x,y,scale,rot) in enumerate(placements):
 z=hit(x,y)
 if z is None:continue
 lod=2 if far or y>25 or abs(x)>18 else (0 if y<8 else 1)
 k=(species,lod)
 if k not in cache:
  before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(TREES/f'{species}-LOD{lod}.glb'));new=[o for o in S.objects if o not in before];parts=[]
  for o in new:
   if o.type=='MESH':parts.append((o.data,o.matrix_world.copy(),o.name))
  cache[k]=parts
  for o in new:bpy.data.objects.remove(o,do_unlink=True)
 M=Matrix.Translation((x,y,z+.015))@Matrix.Rotation(math.radians(rot),4,'Z')@Matrix.Diagonal((scale,scale,scale,1))
 for me,m,n in cache[k]:
  inst=bpy.data.objects.new(f'V2 • PA41 {species} tree {i+1:02d} | {n}',me);D.objects.link(inst);inst.matrix_world=M@m
 placement_log.append({'species':species,'x':x,'y':y,'z':z,'scale':scale,'rotation_deg':rot,'LOD':lod})
# small ordinary meadow tufts; true geometry, constrained to exposed landscape.
def solidmat(n,c):
 m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.94
 a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Blade tints';m.node_tree.links.new(a.outputs['Color'],b.inputs['Base Color']);return m
grass=solidmat('V2 • Meadow varied blade colors',(.20,.24,.08));V=[];F=[];C=[]
count=24000 if not far else 11000;grown=0
for i in range(count):
 x=rng.uniform(-31,31);y=rng.uniform(-17.8,43)
 s=1 if x>center(y) else -1;r=abs(x-center(y))-hw(y)
 if abs(x)<16 and (r<.33 or abs(y)<2.38 or (y<18.92 and abs(x-roadcx(s,y))<1.64) or (7.6<y<14.85 and abs(x)>9.05)):continue
 if abs(x)<4.2 and abs(y)<3:continue
 p=ease(-.52,.35,noise2(x*.31,y*.27,7))*.64+.13*ease(-.18,.3,noise2(x*.87,y*.76,19))
 if y>17 or abs(x)>16:p*=.56
 if rng.random()>p+.13:continue
 z=hit(x,y)
 if z is None:continue
 # don't intrude into protected existing dry wall bounding regions.
 if ((4.0<y<7.2 and s<0) or (-9.0<y<-4.2 and s>0)) and abs(x-roadcx(s,y)-s*1.58)<.38:continue
 typ=rng.random();h=rng.uniform(.045,.17) if typ<.63 else rng.uniform(.14,.34);n=rng.randint(4,7) if not far else rng.randint(2,4)
 base=np.array((.047,.081,.020))*(1-typ)+np.array((.13,.155,.038))*typ
 for k in range(n):
  a=rng.uniform(0,2*math.pi);s1=rng.uniform(.65,1.21);L=h*s1;w=rng.uniform(.0038,.011);dx=math.cos(a)*L*.55;dy=math.sin(a)*L*.55
  xx=x+rng.uniform(-.07,.07);yy=y+rng.uniform(-.07,.07);zz=hit(xx,yy)
  if zz is None:continue
  zz-=.013;u=Vector((math.sin(a)*w, -math.cos(a)*w,0));p0=Vector((xx,yy,zz));p1=p0+Vector((dx*.43,dy*.43,L*.66));p2=p0+Vector((dx,dy,L))
  o=len(V);V.extend([tuple(p0-u),tuple(p0+u),tuple(p1+u*.45),tuple(p1-u*.45),tuple(p2)]);F.extend([(o,o+1,o+2,o+3),(o+3,o+2,o+4)])
  tone=base*rng.uniform(.82,1.19);tip=tone*.74+np.array((.20,.23,.067))*.26
  C.extend([tone*.75,tone*.75,tone, tone,tip])
 grown+=1
newmesh('V2 • Asymmetric meadow grass patches',V,F,grass,colors=C)
# Irregular minuscule accents in shallow reed zones, no blocking paths or bridge.
flower=solidmat('V2 • Small wildflower accent',(.55,.42,.1));V=[];F=[];C=[]
for i in range(900 if not far else 290):
 y=rng.uniform(-16,27);s=rng.choice([-1,1]);x=center(y)+s*(hw(y)+rng.uniform(.25,1.20))
 if abs(y)<2.7 or abs(x-roadcx(s,y))<1.55:continue
 z=hit(x,y)
 if z is None:continue
 for j in range(2 if far else 4):
  a=rng.uniform(0,2*math.pi);L=rng.uniform(.16,.35);w=rng.uniform(.007,.015);dx=math.cos(a)*L*.52;dy=math.sin(a)*L*.52
  u=Vector((math.sin(a)*w,-math.cos(a)*w,0));p0=Vector((x,y,z-.008));p1=p0+Vector((dx*.43,dy*.43,L*.65));p2=p0+Vector((dx,dy,L))
  o=len(V);V.extend([tuple(p0-u),tuple(p0+u),tuple(p1+u*.5),tuple(p1-u*.5),tuple(p2)]);F.extend([(o,o+1,o+2,o+3),(o+3,o+2,o+4)])
  C.extend([(.05,.09,.027),(.05,.09,.027),(.10,.16,.045),(.10,.16,.045),(.23,.27,.085)])
  if i%17==0 and j==1:
   for q in range(5):
    Q=p2+Vector((math.cos(q*math.tau/5)*.026,math.sin(q*math.tau/5)*.026,.004));U=Vector((math.sin(q*math.tau/5)*.015,-math.cos(q*math.tau/5)*.015,0));o=len(V);V.extend([tuple(p2),tuple(Q-U),tuple(Q+U)]);F.append((o,o+1,o+2));C.extend([(.26,.18,.035),(.63,.54,.24),(.52,.42,.11)])
newmesh('V2 • Riverbank reed blades and tiny blossoms',V,F,flower,colors=C)
# near shore foam omitted intentionally; irregular specular pattern from unique baked normal replaces stylized curves.
bpy.context.view_layer.update()
for n,h in locked.items():assert digest(bpy.data.objects[n])==h,n
print('protected exactly matched',len(locked),'trees',len(placement_log),'tufts',grown)
bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
if not far:
 S.camera=bpy.data.objects['01 Creek village wide'];S.render.filepath=str(R/'preview.jpg')
 bpy.ops.wm.save_as_mainfile(filepath=str(R/'Creek-v2-editable.blend'),compress=True)
for o in S.objects:o.select_set(o.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(R/f'Creek-v2-LOD{1 if far else 0}.glb'),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
summary={'protected_source_geometry_transform_uv_material_modifiers_sha256':locked,'tree_placements':placement_log,'ground_tufts':grown,'existing_bridge_road_house_objects_unchanged':True,'source_model':str(OLD.name),'actual_visual_only':True}
(R/f'build-{"far" if far else "near"}.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False))
