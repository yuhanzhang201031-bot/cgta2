"""PA47-v2: extend independent fictional civilian street's distant context without altering any original foreground object or camera."""
import bpy,math,hashlib,json,random,sys
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent.parent;source=r.parent/'PA-1231-wetstreet/Rainline-Row.blend'
if '--' in sys.argv:source=Path(sys.argv[sys.argv.index('--')+1]).resolve()
src=r/'source/assets';oldhash='d40fd7bf6f045f9da2f12edf62524aeaf4ea7f6456d9fb952ef7b71c55152799';assert hashlib.sha256(source.read_bytes()).hexdigest()==oldhash
bpy.ops.wm.open_mainfile(filepath=str(source));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
s.frame_set(1)
original_names=set(o.name for o in s.objects);original_materials=set(bpy.data.materials)
def group(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
def move(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o)
facts={}
ctx=[
 ('Far east Arcstep office','Arcstep-Far-v2.glb','c308339997026b7fde4329a784c2ed4dcb249dc52fbdef256da3c85e53f5bebe',13564,(59,7.6,0.04),0,.09,True),
 ('Far east Tidemark public library','Tidemark-Library-LOD1.glb','24797e08980b6e0c9537726042abc845335a08eb2de275316a86828bb2c8edcf',6588,(124,-11.5,.13),-90,.19,True),
 ('Far west Foldlight residence','Foldlight-Far-v2.glb','be89379f7d9f88798a18af199c41a519772174f1ae403f615b4a83304f2e9389',14104,(-48,4.8,.12),0,.085,True),
 ('Far west Vesper hotel','Vesper-far.glb','1544b264d295fe849c56114912ca55aa1b2b423c3e1796322b9b81ab69a74737',9032,(-122,-11.5,.14),90,.20,True),
 ('Distant east tree belt','CreekGarden_LOD2.glb','025801d1cf018151e57c3a9b65962b13f5945eb65bd6eecca6e42782b8a655f5',8810,(101,-11.5,.1),90,.15,False),
 ('Distant west tree belt','CreekGarden_LOD2.glb','025801d1cf018151e57c3a9b65962b13f5945eb65bd6eecca6e42782b8a655f5',8810,(-98,-11.5,.1),90,.15,False),
]
def tint_material(m,amount,nightfactor):
 if not m.use_nodes:return
 nd=m.node_tree.nodes;lk=m.node_tree.links;p=nd.get('Principled BSDF')
 if not p:return
 base=p.inputs['Base Color'];mix=nd.new('ShaderNodeMixRGB');mix.name='Distant atmospheric color styling';mix.label='Stylized color depth only';mix.blend_type='MIX';mix.inputs[0].default_value=amount;mix.inputs[2].default_value=(.36,.45,.53,1)
 if base.is_linked:
  link=base.links[0];out=link.from_socket;lk.remove(link);lk.new(out,mix.inputs[1])
 else:mix.inputs[1].default_value=base.default_value
 lk.new(mix.outputs[0],base)
 if p.inputs['Emission Strength'].default_value>=0.001:
  em=p.inputs['Emission Strength'];base_e=em.default_value
  for frame,e in [(1,base_e),(2,base_e),(3,max(base_e*nightfactor,.7))]:
   em.default_value=e;em.keyframe_insert(data_path='default_value',frame=frame)
for name,fn,sha,n,pos,rot,haze,isbuilding in ctx:
 p=src/fn;assert hashlib.sha256(p.read_bytes()).hexdigest()==sha
 old=set(bpy.data.objects);oldm=set(bpy.data.materials);bpy.ops.import_scene.gltf(filepath=str(p));new=list(set(bpy.data.objects)-old);mesh=[o for o in new if o.type=='MESH'];created=list(set(bpy.data.materials)-oldm)
 for o in mesh:o.data.calc_loop_triangles()
 actual=sum(len(o.data.loop_triangles) for o in mesh);assert actual==n,(fn,actual)
 c=group(name);root=bpy.data.objects.new(name+' / root',None);c.objects.link(root);root.empty_display_size=1.5
 for o in mesh:
  M=o.matrix_world.copy();o.parent=root;o.matrix_world=M;move(o,c)
 for o in new:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 root.location=pos;root.rotation_euler.z=math.radians(rot);bpy.context.view_layer.update()
 for m in created:
  assert m not in original_materials
  tint_material(m,haze,1.9 if isbuilding else 1.0)
 pts=[o.matrix_world@Vector(p) for o in mesh for p in o.bound_box];lo=[round(min(v[i] for v in pts),6) for i in range(3)];hi=[round(max(v[i] for v in pts),6) for i in range(3)]
 facts[name]={'file':fn,'sha256':sha,'triangles':actual,'meshObjects':len(mesh),'position':pos,'rotation':rot,'scale':1.0,'boundsMin':lo,'boundsMax':hi,'displayTint':haze,'buildingIdentity':isbuilding}
# New street strips meet old endpoint x=-32/42; same original wet/day PBR materials and north/south side height.
c=group('Background continuation of street');geos={}
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
V=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def mat(n):return bpy.data.materials[n]
def poly(n,vs,fs,m):
 v,f=geos.setdefault((n,m),([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+k for k in face) for face in fs)
def box(n,x,y,z,w,d,h,m):
 poly(n,[(x+i*w/2,y+j*d/2,z+k*h/2) for i,j,k in V],F,m)
def quad(n,x1,x2,y1,y2,z,m):
 if x2-x1>.02 and y2-y1>.02:poly(n,[(x1,y1,z),(x2,y1,z),(x2,y2,z),(x1,y2,z)],[(0,1,2,3)],m)
rnd=random.Random(12277);road=mat('Morrow original asphalt sample — dry/wet');stone=[mat('Sidewalk cream stone %i'%k) for k in range(5)];grout=mat('Visible joint bed');kerb=mat('Cut curb limestone');paint=mat('Subtle worn ivory painted bars')
for x1,x2 in [(-99,-32),(42,102)]:
 x=(x1+x2)/2;w=x2-x1
 box('Distant roadway extension',x,-10.47,-.12,w,8.61,.26,road)
 box('Distant north paving foundation',x,5.6,-.03,w,23.58,.26,grout)
 box('Distant south walkway foundation',x,-18.20,.044,w,7.06,.20,grout)
 for side,(lo,hi) in enumerate([(-21.72,-14.68),(-6.17,16.95)]):
  for row in range(math.ceil((hi-lo)/.62)):
   a=lo+row*.62+.014;b=min(hi,a+.597)
   for col in range(math.ceil(w/1.18)+1):
    p=max(x1,x1-1.18+(col+.5*(row%2))*1.18+.012);q=min(x2,x1-1.18+(col+.5*(row%2))*1.18+1.167)
    if q<=p:continue
    # Keep same dry/wet functioning tile shades. Under far stands this may be hidden under the original base.
    quad('Continued pavement setts',p,q,a,b,.153 if side==0 else .127,stone[rnd.randrange(5)])
 for i in range(math.ceil(w)):
  l=x1+i;rr=min(x2,l+.986)
  if rr-l<.03:continue
  box('Continuous stone curb',(l+rr)/2,-14.56,.107,rr-l,.245,.20,kerb)
  box('Continuous stone curb',(l+rr)/2,-6.17,.107,rr-l,.24,.20,kerb)
 # Restrained distant white strips, visual only; no real traffic plan or logic.
 for i in range(3,math.ceil(w),10):
  xx=x1+i
  if xx+1.6<x2:box('Faded distant stripe',xx,-10.35,.015,2.8,.09,.009,paint)
# Distant pedestrian forecourts visually close the empty road ends, using existing paving material.
for x1,x2 in [(102,110),(-111,-99)]:
 box('Distant pedestrian terminal paving bed',(x1+x2)/2,-10.35,-.055,x2-x1,16.0,.18,grout)
 for i in range(math.ceil((x2-x1)/1.15)):
  for j in range(14):
   l=x1+i*1.15+.012;rr=min(x2,l+1.126);b=-18+j*1.12+.01;t=min(-2.2,b+1.096)
   quad('Terminal forecourt tiles',l,rr,b,t,.134,stone[rnd.randrange(5)])
for (name,m),(v,f) in geos.items():
 d=bpy.data.meshes.new(name);d.from_pydata(v,[],f);d.materials.append(m);d.update();o=bpy.data.objects.new(name+' / '+m.name,d);c.objects.link(o)
for o in c.objects:o.data.calc_loop_triangles()
facts_geo=sum(len(o.data.loop_triangles) for o in c.objects)
# All four existing far building bounds must remain outside the original near blocks and each other.
origman=json.loads((source.parent/'composition.json').read_text())['inputs']
def gap(a,b):
 l,h=a['boundsMin'],a['boundsMax'];L,H=b['boundsMin'],b['boundsMax']
 return round(math.hypot(max(0,l[0]-H[0],L[0]-h[0]),max(0,l[1]-H[1],L[1]-h[1])),5)
gaps={}
for n,v in facts.items():
 if v['buildingIdentity']:
  for old,a in origman.items():
   if a['building']:
    g=gap(v,a);assert g>0;gaps[n+' vs '+old]=g
  for n2,a in facts.items():
   if n2!=n and a['buildingIdentity']:
    g=gap(v,a);assert g>0;gaps[n+' vs '+n2]=g
assert original_names<=set(o.name for o in s.objects)
state={'originalSHA256':oldhash,'originalObjects':len(original_names),'newObjects':len(s.objects)-len(original_names),'context':facts,'continuationTriangles':facts_geo,'addedTriangles':sum(x['triangles'] for x in facts.values())+facts_geo,'contextBuildings':4,'newUniqueBuildingCount':0,'buildingAABBSeparation':gaps,'foregroundMaterialsUnchanged':True,'note':'Only copied distant GLBs have subtle color mix and night emission; original materials and cameras unchanged.'}
(r/'extension.json').write_text(json.dumps(state,indent=2))
s.frame_set(1);bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(r/'Rainline-Row-v2.blend'),compress=True)
# Render exactly the old day-wet and dusk-wet cameras, view/dry state unchanged.
for frame,cam,name,samples in [(2,'Street approach','02-after-day-wet.jpg',44),(3,'After-rain shopfront','04-after-evening-wet.jpg',64)]:
 s.frame_set(frame);s.camera=bpy.data.objects[cam];s.render.resolution_x=1120;s.render.resolution_y=740;s.cycles.samples=samples;s.render.filepath=str(r/'renders'/name);bpy.ops.render.render(write_still=True)
