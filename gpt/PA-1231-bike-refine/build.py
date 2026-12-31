import bpy,math,struct,hashlib,json,sys
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-streetdetails'
bpy.ops.wm.open_mainfile(filepath=str(B/'StreetDetails.blend'));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
T=Matrix.Translation(Vector((.94,.34,0)))
paint=bpy.data.materials['Dark teal painted utility'];rubber=bpy.data.materials['Rubber tire black'];metal=bpy.data.materials['Weathered brushed stainless steel'];iron=bpy.data.materials['Dark weathered cast iron'];bronze=bpy.data.materials['Subtle bronze fixing']
newm=bpy.data.materials.new('Saddle subtle edge piping');newm.diffuse_color=(.095,.098,.087,1);newm.use_nodes=True;p=newm.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=newm.diffuse_color;p.inputs['Roughness'].default_value=.81
TARGET=('Upstream retained bicycle saddle and grip elements','Upstream retained bicycle frame tubes','Upstream retained bicycle hub / original metal detail')
def fp(ob):
 me=ob.data;h=hashlib.sha256();h.update(ob.name.encode());h.update(struct.pack('<16d',*(a for row in ob.matrix_world for a in row)))
 for v in me.vertices:h.update(struct.pack('<3f',*v.co))
 for f in me.polygons:
  h.update(struct.pack('<2I',len(f.vertices),f.material_index));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices))
 for u in me.uv_layers:
  h.update(u.name.encode())
  for z in u.data:h.update(struct.pack('<2f',*z.uv))
 for m in me.materials:h.update(m.name.encode())
 return h.hexdigest()
# Fingerprint source untouched meshes (all visibility collections enabled temporarily for evaluation).
hidden={c.name:(c.hide_render,c.hide_viewport) for c in sc.collection.children}
for c in sc.collection.children:c.hide_viewport=False
bpy.context.view_layer.update()
old={o.name:fp(o) for o in sc.objects if o.type=='MESH' and not any(o.name.startswith(n) for n in TARGET)}
# Actual close-up QA setup. The rack hoops and other props are hidden in the comparison view only, 
# so the original bicycle profile can be directly seen. A second context view preserves rack visibility.
cam=sc.camera;cam0=(cam.matrix_world.copy(),cam.data.type,cam.data.ortho_scale,cam.data.lens,sc.render.resolution_x,sc.render.resolution_y,sc.cycles.samples,sc.render.filepath)
all_hide={o.name:(o.hide_render,o.hide_viewport) for o in sc.objects}
def qa_setup(isolated=True):
 for c in sc.collection.children:
  if c.name.startswith(('CycleRack','StreetBin','DrainGrate')):
   c.hide_render=c.name!='CycleRack LOD0';c.hide_viewport=c.hide_render
 for o in bpy.data.collections['CycleRack LOD0'].objects:
  if o.name.startswith(('Continuous curved stainless cycle hoop','Cycle hoop base steel pad','Cycle rack small base bolt')):
   o.hide_render=isolated
 cam.data.type='ORTHO';cam.data.ortho_scale=1.92 if isolated else 2.95
 cam.location=(4.65,-1.08,1.82) if isolated else (4.65,-2.35,2.05)
 aim=(Vector((1.33,.34,.55 if isolated else .46))-cam.location);cam.rotation_euler=aim.to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_x=1320;sc.render.resolution_y=880;sc.cycles.samples=28
 b=Vector((1.33,.34,.60))
def render(n):
 sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
def restore_scene():
 for c in sc.collection.children:
  if c.name in hidden:c.hide_render,c.hide_viewport=hidden[c.name]
 for ob in sc.objects:
  if ob.name in all_hide:ob.hide_render,ob.hide_viewport=all_hide[ob.name]
 cam.matrix_world=cam0[0];cam.data.type=cam0[1];cam.data.ortho_scale=cam0[2];cam.data.lens=cam0[3];sc.render.resolution_x=cam0[4];sc.render.resolution_y=cam0[5];sc.cycles.samples=cam0[6];sc.render.filepath=cam0[7]
 bpy.context.view_layer.update()
# Save actual original near image in the exact eventual close comparison position.
if '--skip-before' not in sys.argv:
 qa_setup(True);render('01-Original-bike-close.jpg');restore_scene()
G={}
def add(n,vs,fs,m,smooth=True):
 V,F=G.setdefault((n,m.name,smooth),([],[]));k=len(V);V.extend([tuple(v) for v in vs]);F.extend([tuple(k+i for i in f) for f in fs])
def bezier(points,N):
 a,b,c,d=map(Vector,points);return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d) for j in range(N+1) for t in (j/N,)]
def sweep(n,pts,r,m,K,caps=True):
 pts=[Vector(v) for v in pts];N=len(pts);vs=[];prev=None
 for j,p in enumerate(pts):
  d=(pts[min(j+1,N-1)]-pts[max(j-1,0)]).normalized()
  if prev is None:
   ref=Vector((0,0,1)) if abs(d.z)<.93 else Vector((1,0,0));u=(ref-d*d.dot(ref)).normalized()
  else:
   u=prev-d*prev.dot(d)
   if u.length<1e-5:
    ref=Vector((1,0,0)) if abs(d.x)<.93 else Vector((0,1,0));u=ref-d*d.dot(ref)
   u.normalize()
  v=d.cross(u).normalized();prev=u
  for k in range(K):
   a=2*pi*k/K;vs.append(tuple(p+r*(u*cos(a)+v*sin(a))))
 fs=[(i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j) for i in range(N-1) for j in range(K)]
 if caps:fs.extend([tuple(range(K-1,-1,-1)),tuple((N-1)*K+j for j in range(K))])
 add(n,vs,fs,m)
def curved(n,p,r,m,L,N=11):
 sweep(n,bezier(p,N if L==0 else max(4,N//2)),r,m,12 if L==0 else 8)
def cyl(n,p,q,r,m,L):
 sweep(n,[p,q],r,m,12 if L==0 else 8)
def shaped_saddle(L):
 # Artist-shaped smooth tapered saddle, cross-sections from narrow nose to softly curved rear.
 x=.39;ys=[-.088,-.063,-.020,.026,.080,.136,.182,.204]
 widths=[.020,.035,.039,.050,.068,.083,.055,.018]
 zz=[.902,.907,.910,.911,.916,.922,.917,.912]
 hh=[.009,.013,.015,.016,.018,.018,.015,.009]
 K=14 if L==0 else 8;vs=[]
 for k,y in enumerate(ys):
  for j in range(K):
   a=2*pi*j/K;vs.append((x+widths[k]*cos(a),y,zz[k]+hh[k]*sin(a)))
 fs=[tuple(range(K-1,-1,-1)),tuple((len(ys)-1)*K+j for j in range(K))]
 fs.extend([(k*K+j,k*K+(j+1)%K,(k+1)*K+(j+1)%K,(k+1)*K+j) for k in range(len(ys)-1) for j in range(K)])
 add('Rounded tapered commuter saddle cushion',vs,fs,rubber)
 # A slim subtle curved underside edge seam, same solid volume across LODs.
 for s in [-1,1]:
  pts=[(x+s*w*.91,y,z-.004) for w,y,z in zip(widths,ys,zz)]
  sweep('Saddle curved subtle edge piping',pts,.0026,newm,8 if L==0 else 5)
 # Small silver seatpost and black collar, purely static art.
 cyl('Seatpost under cushion',(x,.095,.805),(x,.112,.904),.014,metal,L)
 cyl('Seatpost dark collar',(x,.087,.792),(x,.091,.818),.019,iron,L)
def buildbike(L,c):
 global G;G={}
 x=.39;bb=(x,-.039,.364);rear=(x,.52,.364);front=(x,-.52,.364)
 # Step-through urban silhouette made of continuous rounded tubing, no engineering model.
 # Main low sweeping frame line and upper low step-through bridge.
 curved('Continuous rounded main sloping frame tube',[(x,-.344,.694),(x,-.300,.609),(x,-.158,.424),bb],.026,paint,L,13)
 curved('Low sweeping step-through cross tube',[(x,-.339,.708),(x,-.237,.745),(x,-.050,.600),(x,.071,.651)],.022,paint,L,15)
 curved('Continuous curved upright seat frame tube',[bb,(x,-.015,.495),(x,.038,.654),(x,.087,.813)],.022,paint,L,13)
 curved('Compact rounded front steering head',[(x,-.344,.687),(x,-.348,.733),(x,-.365,.770),(x,-.376,.827)],.027,paint,L,8)
 # Paired rear slopes and lower slender supports, matching existing unchanged axles.
 for a in [-1,1]:
  X=x+a*.026
  curved('Rounded rear lower support tube',[(X,-.031,.371),(X,.165,.372),(X,.384,.345),(X,.52,.364)],.0125,paint,L,12)
  curved('Rounded paired rear seat-support tube',[(X,.085,.795),(X,.193,.666),(X,.418,.439),(X,.52,.364)],.0140,paint,L,12)
  curved('Paired curved front fork art tube',[(X,-.350,.677),(X,-.384,.593),(X,-.470,.442),(X,-.52,.364)],.014,paint,L,12)
 # Visual collar ring / pedal housing aligned to original existing pedal caps.
 cyl('Decorative rounded bottom frame collar',(x-.038,-.039,.364),(x+.038,-.039,.364),.036,iron,L)
 # Replace only the bulky source hub face with a smaller rounded decorative wheel hub cover at the same old axle.
 # Tire, actual rim, radial spokes and original axle stubs are untouched and separately byte-verified.
 for y in [-.52,.52]:
  cyl('Rounded smooth wheel hub decorative body',(x-.026,y,.364),(x+.026,y,.364),.030,metal,L)
  for a in [-1,1]:
   cyl('Rounded wheel hub decorative flange',(x+a*.025,y,.364),(x+a*.033,y,.364),.040,metal,L)
   cyl('Dark small wheel hub collar',(x+a*.032,y,.364),(x+a*.042,y,.364),.018,iron,L)
 cyl('Curved stem post exposed metal',(x,-.376,.807),(x,-.402,.905),.017,metal,L)
 curved('Rounded handlebar riser neck',[(x,-.400,.899),(x,-.417,.921),(x,-.427,.949),(x,-.431,.968)],.017,paint,L,10)
 # Rounded handlebar sweep with tapered city grip ends, close to original source width.
 for a in [-1,1]:
  curved('Curved chrome handlebar sweep',[(x,-.431,.968),(x+a*.078,-.455,.974),(x+a*.125,-.471,.981),(x+a*.172,-.494,.979)],.0135,metal,L,12)
  curved('Rounded ergonomic bicycle grip',[ (x+a*.146,-.486,.979),(x+a*.164,-.498,.980),(x+a*.188,-.511,.982),(x+a*.206,-.516,.981)],.0175,rubber,L,8)
  # Short rounded static lever silhouette, not functional.
  curved('Small curved metal control silhouette',[(x+a*.138,-.483,.965),(x+a*.154,-.458,.958),(x+a*.177,-.457,.955),(x+a*.183,-.459,.954)],.0055,metal,L,6)
  # Dark retention rings at grip inside edge, no hardware specification.
  cyl('Subtle grip collar',(x+a*.145,-.486,.980),(x+a*.155,-.494,.980),.019,iron,L)
 shaped_saddle(L)
 # A small rounded decorative bell/button near inner grip, stays within baseline top bound.
 cyl('Small silver rounded top bell',(x-.105,-.46,.974),(x-.105,-.46,1.003),.017,metal,L)
 # Tiny pale fork badge without textual branding.
 cyl('Small rounded pale frame detail',(x,-.382,.805),(x,-.387,.825),.011,metal,L)
 created=[]
 for (n,mn,smooth),(vs,fs) in G.items():
  me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update()
  ob=bpy.data.objects.new(n,me);c.objects.link(ob);ob.matrix_world=T;ob['art_revision']='PA80 visual body refinement only';ob['base_asset_credit']='Kayque Rotondo and Cláudia Dias Roxinol CC0 original rack source; revised frame/seat/handle geometry'
  m=bpy.data.materials[mn];me.materials.append(m)
  if smooth:
   for f in me.polygons:f.use_smooth=True
  if m==metal or m==iron:
   uv=me.uv_layers.new(name='Visible metal tactile projection')
   for f in me.polygons:
    a=max(range(3),key=lambda k:abs(f.normal[k]))
    for li in f.loop_indices:
     v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((v.y if a==0 else v.x)/.35,(v.y if a==2 else v.z)/.35)
  created.append(ob)
 return created
def export(c,obs,name):
 # Export selected replacement/body or complete rack at original native coordinates, then restore world transforms.
 c.hide_viewport=False;bpy.context.view_layer.update();states={o.name:o.matrix_world.copy() for o in c.objects}
 bpy.ops.object.select_all(action='DESELECT')
 for ob in c.objects:ob.matrix_world=T.inverted()@states[ob.name]
 bpy.context.view_layer.update()
 for ob in obs:ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/name),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
 for ob in c.objects:ob.matrix_world=states[ob.name]
 bpy.context.view_layer.update()
for L in [0,1]:
 c=bpy.data.collections[f'CycleRack LOD{L}'];c.hide_viewport=False
 for ob in list(c.objects):
  if any(ob.name.startswith(n) for n in TARGET):bpy.data.objects.remove(ob,do_unlink=True)
 parts=buildbike(L,c)
 export(c,parts,f'BicycleBody-v2-LOD{L}.glb')
 export(c,list(c.objects),f'CycleRack-v2-LOD{L}.glb')
# All original other objects must remain identical after rework; no material edits to originals.
for c in sc.collection.children:c.hide_viewport=False
bpy.context.view_layer.update();new={o.name:fp(o) for o in sc.objects if o.type=='MESH' and o.name in old};assert old==new
(P/'unchanged-mesh-fingerprints.json').write_text(json.dumps({'original_preserved_count':len(old),'revised_preserved_count':len(new),'byte_fingerprints_match':old==new,'original':old,'revised':new},indent=2)+'\n')
restore_scene();bpy.ops.wm.save_as_mainfile(filepath=str(P/'StreetDetails-BikeRefine.blend'),compress=True)
qa_setup(True);render('02-Revised-bike-close.jpg');restore_scene()
qa_setup(False);render('03-Revised-rack-context.jpg');restore_scene()
