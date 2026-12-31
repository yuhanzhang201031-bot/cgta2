import bpy, bmesh, math, json, random, hashlib
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin,cos,pi
P=Path.cwd();O=P/'pack';I=P/'input';original=P.parent/'PA-1231-understory/adapted/grass_medium_01/grass_medium_01_1k.gltf'
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
def col(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
shared=col('Shared landscape surface');lods=[col('LOD0 grass geometries'),col('LOD1 grass geometries')];optional=[col('LOD0 optional meadow flowers'),col('LOD1 optional meadow flowers')];library=col('Reusable normalized author grass meshes · not exported');lights=col('Presentation cameras / lighting')
def shape_z(x,y):
 v=.018*sin(x*2.1+y*.88)+.012*cos(y*2.5+x*.80)+.008*sin(x*5.8-y*3.4)
 v+=.018*math.exp(-((x-.55)/.81)**2-((y-1.3)/1.4)**2)
 return v+.025/(1+math.exp(-6*(x-edge(y))))
def edge(y):return -1.30+.34*sin(1.32*y+.80)+.12*sin(3*y-.45)
def md(name,c,rough=.82):
 m=bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=rough;return m
def texmat():
 m=md('Composite of CC0 summer grass and natural gravel',(.3,.4,.1));n=m.node_tree.nodes;lk=m.node_tree.links;bs=n.get('Principled BSDF')
 for name,port in [('color','Base Color'),('rough','Roughness'),('normal','Normal')]:
  t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(I/f'summer-surface-{name}.jpg'))
  if name!='color':t.image.colorspace_settings.name='Non-Color'
  if name=='normal':
   nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.8;lk.new(t.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs['Normal'],bs.inputs[port])
  else:lk.new(t.outputs['Color'],bs.inputs[port])
 return m
class Mesh:
 def __init__(self,n,mats):self.n=n;self.mats=mats;self.v=[];self.f=[];self.mi=[];self.uv=[]
 def add(self,v):self.v.append(tuple(v));return len(self.v)-1
 def face(self,f,mi=0,uv=None):self.f.append(tuple(f));self.mi.append(mi);self.uv.append(uv or [(0,0)]*len(f))
 def from_source(self,m,loc,scale,angle):
  off=len(self.v);mat=Matrix.Rotation(angle,3,'Z')
  for v in m.vertices:self.add(mat@Vector((v.co.x*scale[0],v.co.y*scale[1],v.co.z*scale[2]))+loc)
  for f in m.polygons:
   u=[tuple(m.uv_layers.active.data[i].uv) for i in f.loop_indices] if m.uv_layers.active else None
   self.face(tuple(off+i for i in f.vertices),uv=u)
 def build(self,c,smooth=False):
  if not self.f:return None
  m=bpy.data.meshes.new(self.n);m.from_pydata(self.v,[],self.f);m.update()
  for a in self.mats:m.materials.append(a)
  m.polygons.foreach_set('material_index',self.mi)
  if smooth:
   for a in m.polygons:a.use_smooth=True
  u=m.uv_layers.new(name='UVMap');u.data.foreach_set('uv',[v for f in self.uv for x in f for v in x])
  o=bpy.data.objects.new(self.n,m);c.objects.link(o);return o
gm=texmat()
surf=Mesh('6m x 4m gently irregular lawn and gravel shoulder',[gm]);nx,ny=72,48
for i in range(nx+1):
 for j in range(ny+1):
  x=-3+6*i/nx;y=-2+4*j/ny;surf.add((x,y,shape_z(x,y)))
for i in range(nx):
 for j in range(ny):
  a=i*(ny+1)+j;surf.face((a,a+ny+1,a+ny+2,a+1),uv=[(i/nx,j/ny),((i+1)/nx,j/ny),((i+1)/nx,(j+1)/ny),(i/nx,(j+1)/ny)])
surf.build(shared,True)
# Normalize and reuse the actual original artist's tiny and small grass forms.
bpy.ops.import_scene.gltf(filepath=str(original));obs=[o for o in bpy.context.selected_objects if o.type=='MESH']
if not obs:obs=[o for o in bpy.data.objects if o.type=='MESH' and o.name.startswith('grass_medium_01')]
names=['tiny_a','tiny_b','tiny_c','tiny_d','tiny_e','tiny_f','small_a','small_b','tall_a']
variants={};source_data={};bpy.context.view_layer.update()
for o in obs:
 key=o.name.replace('grass_medium_01_','').replace('_LOD0','')
 if key not in names:bpy.data.objects.remove(o,do_unlink=True);continue
 m=o.data.copy();m.transform(o.matrix_world)
 pts=[v.co.copy()for v in m.vertices];zmin=min(v.z for v in pts);zmax=max(v.z for v in pts);h=zmax-zmin;base=[v for v in pts if v.z<=zmin+.1*h]
 cen=Vector((sum(v.x for v in base)/len(base),sum(v.y for v in base)/len(base),zmin));m.transform(Matrix.Translation(-cen));m.name='Normalized '+key+' source'
 # Source full small forms are kept in hidden asset library; display geometry uses a selective moderate simplification only for very dense clumps.
 hi=m.copy();low=m.copy()
 for n,mesh,ratio in [('near',hi,1 if key.startswith('tiny') else .43 if key.startswith('small') else .8),('far',low,.65 if key.startswith('tiny') else .20 if key.startswith('small') else .42)]:
  if ratio<.99:
   tmp=bpy.data.objects.new('Simplify '+key,mesh);s.collection.objects.link(tmp);bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
   dec=tmp.modifiers.new('Preserve low-poly scanned blade silhouette','DECIMATE');dec.ratio=ratio;dec.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=dec.name);mesh=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
  zz=min(v.co.z for v in mesh.vertices);mesh.transform(Matrix.Translation((0,0,-zz)));mesh.name=f'{key}_{n}'
  if n=='near':hi=mesh
  else:low=mesh
 asset=bpy.data.objects.new('Author source · '+key,m);library.objects.link(asset)
 variants[key]=(hi,low);source_data[key]={'height_m':h,'triangles_source':len(m.polygons),'triangles_near':None,'triangles_far':None}
 for x,k in [(hi,'triangles_near'),(low,'triangles_far'),(m,'triangles_source')]:x.calc_loop_triangles();source_data[key][k]=len(x.loop_triangles)
 bpy.data.objects.remove(o,do_unlink=True)
assert len(variants)==len(names),(list(variants),names)
leafmat=next(iter(variants.values()))[0].materials[0]
# Repopulate source groups in irregular, less-than-grid arrangements; their positions are deterministic.
r=random.Random(582058);places=[]
def put(k,x,y,scale,zs=None,edgeplant=False):
 if not (-2.95<x<2.95 and -1.95<y<1.95):return
 zz=shape_z(x,y)-.006;sc=(scale*r.uniform(.90,1.09),scale*r.uniform(.91,1.13),zs or scale)
 ang=r.uniform(-pi,pi);sel=(r.random()<.42 if not edgeplant else r.random()<.80)
 places.append({'id':len(places),'variant':k,'x':x,'y':y,'z':zz,'scale':sc,'angle':ang,'far':sel,'edge':edgeplant})
tiny=['tiny_a','tiny_b','tiny_c','tiny_d','tiny_e','tiny_f']
for iy in range(33):
 for ix in range(47):
  x=-2.95+ix*.128+r.uniform(-.055,.055);y=-1.95+iy*.122+r.uniform(-.054,.054)
  d=x-edge(y)
  drift=.18*sin(x*1.7+y*.4)+.17*cos(y*2.3-x*.6)
  if d<-.12 or r.random() < (.24+.10*drift if d>.32 else .22-.65*max(0,d)):
   continue
  if d<.03 and r.random()<.65:continue
  k=r.choice(tiny);sc=r.uniform(.9,1.6)
  # Trimmed grass versus taller natural verge.
  zfac=r.uniform(.49,.80) if d>.42 else r.uniform(.85,1.10)
  put(k,x,y,sc,zfac,edgeplant=(d<.50))
# Natural edge clumps in staggered, unequal spacing; no uniform wall of spikes.
y=-1.83
while y<1.90:
 for j in range(r.randint(1,3)):
  yy=y+r.uniform(-.09,.09);xx=edge(yy)+r.uniform(.06,.43);k=r.choice(['small_a','small_b','small_b','tiny_e'])
  put(k,xx,yy,r.uniform(.84,1.37),r.uniform(.68,.99),True)
 y+=r.uniform(.11,.24)
# Scattered slightly longer broad clumps in isolated green patches inside turf.
for x0,y0 in [(1.1,-1.20),(2.0,.25),(.5,.90),(2.5,1.65),(-.34,1.36)]:
 for j in range(12):
  a=r.uniform(0,2*pi);rr=r.uniform(.05,.28);xx=x0+rr*cos(a);yy=y0+rr*sin(a)
  put(r.choice(['small_b','small_a','tiny_d','tiny_e']),xx,yy,r.uniform(.74,1.12),r.uniform(.48,.73),False)
# Batch plants into 8 small spatial tiles to keep instances and material count compact; no per-blade object overhead.
batches=[]
for lod in range(2):
 dd={}
 for p in places:
  if lod and not p['far']:continue
  ix=max(0,min(3,int((p['x']+3)/1.5)));iy=max(0,min(1,int((p['y']+2)/2)));key=ix,iy
  if key not in dd:dd[key]=Mesh(f'GrassTile_{ix}_{iy}_LOD{lod}',[leafmat])
  v=variants[p['variant']][lod]
  dd[key].from_source(v,Vector((p['x'],p['y'],p['z'])),p['scale'],p['angle'])
 for mesh in dd.values():mesh.build(lods[lod],True)
 batches.append(len(dd))
# Small original pebble clusters and discrete blossoms, not separate from the actual root-z.
rocks=[md('Pebbles varied gray-brown '+str(i),c)for i,c in enumerate([(.22,.23,.20),(.32,.30,.245),(.37,.35,.30),(.18,.19,.17),(.43,.41,.35)])]
rs=Mesh('Scattered fine raised gravel fragments',rocks)
for i in range(200):
 yy=r.uniform(-1.95,1.95);xx=edge(yy)+r.uniform(-.65,.14);z=shape_z(xx,yy)-.003;rad=r.uniform(.008,.030);aa=r.uniform(0,2*pi);a=[]
 for j in range(5):
  ang=aa+2*pi*j/5;rr=rad*r.uniform(.7,1.15);a.append(rs.add((xx+rr*cos(ang),yy+rr*sin(ang),z)))
 t=rs.add((xx,yy,z+rad*r.uniform(.25,.5)))
 c=r.randrange(len(rocks))
 for j in range(5):rs.face((a[j],a[(j+1)%5],t),c)
rs.build(shared,True)
flower_m=[md('Leaf and stem',(.10,.19,.034)),md('Small cream-white petals',(.84,.83,.68),.62),md('Warm flower center',(.68,.37,.044),.68)]
flowers=[]
for k in range(29):
 yy=r.uniform(-1.90,1.90);xx=edge(yy)+r.uniform(.26,.75)
 if k%4==0:xx+=r.uniform(.2,.7)
 z=shape_z(xx,yy)-.004;h=r.uniform(.055,.125);ang=r.uniform(0,2*pi)
 flowers.append((xx,yy,z,h,ang))
for lod in range(2):
 m=Mesh('Optional tiny flowers LOD'+str(lod),flower_m)
 for i,(x,y,z,h,a) in enumerate(flowers):
  if lod and i%3:continue
  p=Vector((x,y,z));tip=p+Vector((.018*cos(a),.018*sin(a),h));mid=p.lerp(tip,.55);rd=.003
  for q in [0,pi/2]:
   w=Vector((rd*cos(q),rd*sin(q),0));a0=m.add(p-w);a1=m.add(p+w);a2=m.add(mid+w*.6);a3=m.add(tip+w*.35);a4=m.add(tip-w*.35);a5=m.add(mid-w*.6)
   m.face((a0,a1,a2,a5));m.face((a5,a2,a3,a4))
  for j in range(5):
   q=a+j*2*pi/5;d=Vector((cos(q),sin(q),r.uniform(.06,.18)));w=Vector((-sin(q),cos(q),0))*.005
   inner=tip+d*.003;outer=tip+d*.017;mid=tip+d*.010+Vector((0,0,.002))
   ids=[m.add(inner),m.add(mid+w),m.add(outer),m.add(mid-w)];m.face(ids,1)
  center=m.add(tip+Vector((0,0,.004)));ring=[m.add(tip+Vector((.0046*cos(j*pi/3),.0046*sin(j*pi/3),.001)))for j in range(6)]
  for j in range(6):m.face((center,ring[j],ring[(j+1)%6]),2)
 m.build(optional[lod],True)
# Preserve source variant objects in separate hidden collection; shared meshes baked into portable tile batches.
library.hide_render=True;library.hide_viewport=True
counts={}
for i in range(2):
 for j in range(2):lods[j].hide_render=j!=i;lods[j].hide_viewport=j!=i;optional[j].hide_render=j!=i;optional[j].hide_viewport=j!=i
 bpy.ops.object.select_all(action='DESELECT')
 group=list(shared.objects)+list(lods[i].objects)+list(optional[i].objects)
 for o in group:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(O/f'SummerVerge_LOD{i}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
 stat={}
 for o in group:o.data.calc_loop_triangles();stat[o.name]=len(o.data.loop_triangles)
 counts[str(i)]={'triangles':sum(stat.values()),'mesh_objects':len(group),'plant_placements':sum(not i or p['far']for p in places),'objects':stat}
# Actual root contact check uses authoring surface triangles, not only function sampling.
from mathutils.bvhtree import BVHTree
surfobj=shared.objects.get('6m x 4m gently irregular lawn and gravel shoulder');bv=BVHTree.FromObject(surfobj,bpy.context.evaluated_depsgraph_get());ct={}
for lod in range(2):
 out=[]
 for p in places:
  if lod and not p['far']:continue
  m=variants[p['variant']][lod];mm=Matrix.Rotation(p['angle'],3,'Z')
  vz=[v.co for v in m.vertices];z0=min(v.z for v in vz);h=max(v.z for v in vz)-z0;clear=[]
  for q in vz:
   if q.z>z0+.12*h:continue
   point=mm@Vector((q.x*p['scale'][0],q.y*p['scale'][1],q.z*p['scale'][2]))+Vector((p['x'],p['y'],p['z']))
   rc,_,_,_=bv.ray_cast(Vector((point.x,point.y,point.z+.2)),Vector((0,0,-1)),.4)
   if rc:clear.append(point.z-rc.z)
  if clear:out.append((p['id'],min(clear)))
 ct[str(lod)]={'plant_instances':counts[str(lod)]['plant_placements'],'sampled':len(out),'minimum_clearance_max_m':max(v for _,v in out),'minimum_clearance_min_m':min(v for _,v in out),'within_2cm':sum(v<=.02 for _,v in out),'floating_ids':[k for k,v in out if v>.02]}
(O/'geometry-and-contact.json').write_text(json.dumps({'stats':counts,'contacts':ct,'source_variants':source_data,'selected_placements':places},indent=2))
# Natural overcast/sun combination, close camera entirely within the patch (no false extras).
s.world=bpy.data.worlds.new('Warm summer sky');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.68,.78,.90,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.64
def lamp(name,typ,loc,target,energy,color,size):
 d=bpy.data.lights.new(name,typ);d.energy=energy;d.color=color
 if typ=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);lights.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
lamp('Summer sunlight','SUN',(-4,-3,5),(0,0,0),2.4,(1,.91,.73),.11)
lamp('Broad sky bounce','AREA',(1,1.5,5),(0,0,0),300,(.80,.90,1),6)
camd=bpy.data.cameras.new('Edge-detail matched camera');cam=bpy.data.objects.new('Edge-detail matched camera',camd);lights.objects.link(cam);s.camera=cam
def camera(loc,target,lens):
 cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=lens
camera((.72,-1.50,.57),(-1.05,.35,.02),43)
s.render.engine='CYCLES';s.cycles.samples=36;s.cycles.use_denoising=False;s.cycles.transparent_max_bounces=12
s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=900;s.render.resolution_y=600;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91
for k in range(2):lods[k].hide_render=k!=0;lods[k].hide_viewport=k!=0;optional[k].hide_render=k!=0;optional[k].hide_viewport=k!=0
bpy.ops.file.pack_all()
# Do not store redundant source converted variants that aren't used by the visible scene except normalized author variants library.
bpy.ops.wm.save_as_mainfile(filepath=str(O/'SummerVerge-editable.blend'),compress=True)
for i in range(2):
 for j in range(2):lods[j].hide_render=j!=i;lods[j].hide_viewport=j!=i;optional[j].hide_render=j!=i;optional[j].hide_viewport=j!=i
 s.render.filepath=str(O/f'0{i+1}-edge-LOD{i}.jpg');bpy.ops.render.render(write_still=True)
camera((.78,-1.1,1.55),(-.88,.10,.02),40)
for k in range(2):lods[k].hide_render=k!=0;lods[k].hide_viewport=k!=0;optional[k].hide_render=k!=0;optional[k].hide_viewport=k!=0
s.render.filepath=str(O/'03-turf-oblique.jpg');bpy.ops.render.render(write_still=True)
