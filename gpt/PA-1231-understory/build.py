import bpy,bmesh,pathlib,math,random,json,hashlib
from mathutils import Vector,Matrix
from math import sin,cos,pi,exp,sqrt
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';S=P/'src';A=P/'adapted'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def coll(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
common=coll('Damp earth • shared ground and litter');lc=[coll('LOD0 woodland edge vegetation'),coll('LOD1 woodland edge vegetation')];stage=coll('Reused background trees / presentation only');lighting=coll('Cameras and natural light')
species=['fern_02','shrub_04','grass_medium_01','shrub_sorrel_01'];variants={}
def comps(m):
 adj=[[] for v in m.vertices]
 for e in m.edges:a,b=e.vertices;adj[a].append(b);adj[b].append(a)
 res=[];visited=set()
 for i in range(len(adj)):
  if i in visited:continue
  stack=[i];seen={i}
  while stack:
   v=stack.pop()
   for q in adj[v]:
    if q not in seen:seen.add(q);stack.append(q)
  visited.update(seen);res.append(seen)
 return res
def tri(m):m.calc_loop_triangles();return len(m.loop_triangles)
def reduced(m,k,code):
 n=m.copy();group=comps(n);points=[v.co.copy() for v in n.vertices];lo=[min(q[i] for q in points) for i in range(3)];hi=[max(q[i] for q in points) for i in range(3)];dims=[hi[i]-lo[i] for i in range(3)]
 r=random.Random(sum(ord(c) for c in code)+4920);keep=set();bins={}
 for ids in group:
  cen=sum((points[v] for v in ids),Vector())/len(ids);q=[(cen[i]-lo[i])/max(.0001,dims[i]) for i in range(3)]
  edge=max(abs(q[0]-.5)*2,abs(q[1]-.5)*2,q[2]**2);cell=tuple(min(4,max(0,int(t*5)))for t in q);bins.setdefault(cell,[]).append((ids,edge))
  base=.55 if k=='shrub_04' else .56 if k=='grass_medium_01' else .64
  # Preserve twig bases, marginal silhouette and groups with few fronds.
  if len(group)<11 or edge>.90 or q[2]<.09 or r.random()<base+.18*edge:keep.update(ids)
 for cell,grp in bins.items():
  if not any(ids&keep for ids,edge in grp):keep.update(max(grp,key=lambda v:v[1])[0])
 # Whole UV card components removed; no triangle corners are arbitrarily chopped.
 b=bmesh.new();b.from_mesh(n);b.verts.ensure_lookup_table();drop=[v for v in b.verts if v.index not in keep]
 if drop:bmesh.ops.delete(b,geom=drop,context='VERTS')
 b.to_mesh(n);b.free();n.update()
 # Further simplify densely tessellated individual blades at a distance, not near.
 tmp=bpy.data.objects.new('temporary LOD simplify',n);sc.collection.objects.link(tmp)
 for z in bpy.context.selected_objects:z.select_set(False)
 tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
 dec=tmp.modifiers.new('Far geometry only','DECIMATE');dec.ratio={'fern_02':.80,'shrub_04':.61,'grass_medium_01':.63,'shrub_sorrel_01':.65}[k];dec.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=dec.name);n=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
 return n
for k in species:
 p=A/k/(k+'_1k.gltf');old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.data.objects if o not in old and o.type=='MESH'];bpy.context.view_layer.update()
 for o in obs:
  code=o.name.replace(k+'_','');m=o.data
  m.transform(o.matrix_world);m.update()
  if k=='grass_medium_01' and code not in ('large_b_LOD0','mid_a_LOD0','mid_b_LOD0','mid_c_LOD0','small_a_LOD0','small_b_LOD0'):
   bpy.data.objects.remove(o,do_unlink=True);continue
  if k=='shrub_04':
   # The source asset is four foliage branches laid out side by side in one mesh;
   # separate complete connected pieces by centroid along its layout, never cutting a leaflet.
   pts=[q.co.copy() for q in m.vertices];xlo=min(p.x for p in pts);xhi=max(p.x for p in pts);groups=[set() for i in range(4)]
   for ids in comps(m):
    x=sum(pts[i].x for i in ids)/len(ids);j=min(3,max(0,int((x-xlo)/max(.001,xhi-xlo)*4)));groups[j].update(ids)
   candidates=[]
   for j,ids in enumerate(groups):
    q=m.copy();b=bmesh.new();b.from_mesh(q);b.verts.ensure_lookup_table();drop=[v for v in b.verts if v.index not in ids]
    if drop:bmesh.ops.delete(b,geom=drop,context='VERTS')
    b.to_mesh(q);b.free();q.update()
    if len(q.polygons):candidates.append((str(j),q))
  else:candidates=[(code,m)]
  for code,m in candidates:
   pts=[q.co.copy() for q in m.vertices];zmin=min(v.z for v in pts);zmax=max(v.z for v in pts);h=max(.001,zmax-zmin);root=[q for q in pts if q.z<zmin+h*.10];cen=Vector((sum(q.x for q in root)/len(root),sum(q.y for q in root)/len(root),zmin));m.transform(Matrix.Translation(-cen));m.update();m.name=k+'_'+code+'_near';low=reduced(m,k,code);low.name=k+'_'+code+'_far';variants[k,code]=(m,low,h)
  bpy.data.objects.remove(o,do_unlink=True)
# shared surface with moist humus and irregular moss-to-litter gradient.
def material(n,prefix):
 m=bpy.data.materials.new(n);m.use_nodes=True;nd=m.node_tree.nodes;lk=m.node_tree.links;pr=nd.get('Principled BSDF')
 for nm,prop in [('color','Base Color'),('normal','Normal'),('rough','Roughness')]:
  im=nd.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(S/'ground'/(prefix+'-'+nm+'.jpg')));im.image.colorspace_settings.name='sRGB' if prop=='Base Color' else 'Non-Color'
  if prop=='Normal':
   node=nd.new('ShaderNodeNormalMap');node.inputs['Strength'].default_value=.80;lk.new(im.outputs[0],node.inputs['Color']);lk.new(node.outputs['Normal'],pr.inputs[prop])
  else:lk.new(im.outputs['Color'],pr.inputs[prop])
 return m
gmat=material('Wet humus • forest scan and moss composite','understory')
def ground_z(x,y):
 z=.045*sin(x*1.22+y*.71)+.032*sin(y*2.33-x*.71)+.014*sin(x*5.5+y*3.2)
 z+=.11*exp(-((x+1.8)/1.22)**2-((y+.7)/.75)**2)+.135*exp(-((x-2.3)/.85)**2-((y-2.05)/.68)**2)+.14*exp(-((x+2.5)/1.15)**2-((y-2.45)/.78)**2)
 z-=.092*exp(-((x+.35)/.86)**2-((y+.95)/1.22)**2)
 z+=.21*exp(-((x+1)/3.0)**2-((y-5.8)/1.6)**2)
 return z
class Mesh:
 def __init__(self,name,matset):self.n=name;self.mats=matset;self.v=[];self.f=[];self.mi=[];self.uv=[]
 def p(self,co,uv=(0,0)):self.v.append(tuple(co));self.uv.append(tuple(uv));return len(self.v)-1
 def poly(self,f,mi=0):self.f.append(tuple(f));self.mi.append(mi)
 def build(self,smooth=False):
  m=bpy.data.meshes.new(self.n);m.from_pydata(self.v,[],self.f);m.update();o=bpy.data.objects.new(self.n,m);common.objects.link(o)
  for mat in self.mats:m.materials.append(mat)
  for f,i in zip(m.polygons,self.mi):f.material_index=i;f.use_smooth=smooth
  u=m.uv_layers.new();u.data.foreach_set('uv',[a for l in m.loops for a in self.uv[l.vertex_index]])
  return o
ground=Mesh('Root-zone hummocks and shallow leaf-filled depressions',[gmat]);nx,ny=108,120
for i in range(nx+1):
 for j in range(ny+1):
  x=-5.6+11.2*i/nx;y=-5.1+12.4*j/ny;ground.p((x,y,ground_z(x,y)),((x+5.6)/11.2,(y+5.1)/12.4))
for i in range(nx):
 for j in range(ny):
  v=i*(ny+1)+j;ground.poly((v,v+ny+1,v+ny+2,v+1))
ground.build(True)
# Plant arrangement, source variants with nonuniform rotations and controlled organic sizes, no grid.
r=random.Random(492226);placements=[]
def put(k,code,x,y,scale,rot=None,label=''):
 if (k,code) not in variants:return
 z=ground_z(x,y)-.008 if k!='shrub_04' else ground_z(x,y)-.023
 placements.append((k,code,x,y,z,scale,r.uniform(-pi,pi) if rot is None else rot,label))
# Glossy broadleaf shrub clusters made from individual author branches; staggered angles and heights.
for idx,(cx,cy,s0) in enumerate([(-1.75,.2,2.3),(1.95,.42,2.5),(-2.8,1.75,2.62),(0.15,2.15,2.85),(2.9,2.65,2.6),(-1.25,3.65,2.9),(1.6,3.95,2.6),(-3.7,4.65,2.6),(3.85,4.7,2.8),(0.2,5.0,2.7)]):
 for j in range(r.randint(3,4)):
  a=(idx*1.8+j*2*pi/3.7)+r.uniform(-.3,.3);rr=r.uniform(.03,.22);put('shrub_04',str((idx+j)%4),cx+rr*cos(a),cy+rr*sin(a),s0*r.uniform(.8,1.2),a,label='open branching broadleaf clumps')
# Interlocking radial fern crowns, fore/midground depth and arching silhouette.
for code,x,y,s in [('b',-.75,-1.95,1.46),('c',1.12,-1.75,1.48),('b',-1.55,-1.16,1.37),('c',.1,-.94,1.35),('b',1.7,-.64,1.36),('b',-2.35,-.23,1.26),('c',-.64,.43,1.31),('b',1.1,.84,1.4),('c',2.6,1.0,1.2),('a',-.18,-2.30,1.35),('a',2.45,-1.3,1.42),('d',-.9,-.7,1.35),('a',-2.06,-1.7,1.24),('c',-3.0,1.65,1.1),('b',-1.65,2.35,1.25),('a',.68,1.63,1.42),('c',3.2,1.90,1.22),('b',2.4,3.5,1.17),('a',-3.1,-1.3,1.27),('d',1.7,-1.9,1.23)]:
 put('fern_02',code,x,y,s,label='interlocking fern fronds')
# Rich curving meadow/woodland grass clumps, choose broad dense medium variants (no tall individual spikes).
centres=[(-1.94,-2.1),(-.5,-2.25),(1.2,-2.55),(2.4,-1.9),(-2.1,-.7),(-.3,-.35),(1.05,-.22),(2.5,.18),(-2.68,1.1),(.3,1.52),(1.7,1.7),(3.3,1.7),(-2.82,2.6),(1.9,3.35),(0,4.1),(-3.2,-.75)]
codes=['mid_a_LOD0','mid_b_LOD0','mid_c_LOD0','small_a_LOD0','small_b_LOD0','large_b_LOD0']
for idx,(cx,cy) in enumerate(centres):
 for j in range(r.randint(3,5)):
  x=cx+r.gauss(0,.17);y=cy+r.gauss(0,.16);s=r.uniform(1.0,1.66);put('grass_medium_01',r.choice(codes),x,y,s,label='arching dense grass')
# Close low ground foliage near the damp moss stain, varying density and no checkerboard pattern.
centres=[(-1.8,-2.2,.28,.16),(-.45,-1.85,.26,.2),(.52,-2.04,.26,.23),(2.18,-1.52,.33,.18),(-1.75,-.38,.31,.21),(-.6,.0,.22,.21),(1.45,.30,.31,.26),(2.8,.32,.32,.22),(-2.4,1.4,.27,.27),(.1,1.2,.32,.23),(1.72,2.3,.27,.25),(-.4,3.05,.38,.26),(-3.0,2.5,.29,.21),(3.2,2.8,.31,.25)]
for cx,cy,sx,sy in centres:
 for j in range(r.randint(17,29)):
  x=cx+r.gauss(0,sx);y=cy+r.gauss(0,sy);put('shrub_sorrel_01',r.choice('abdebcf'),x,y,r.uniform(1.8,3.1),label='broad groundcover')
# Use source geometry as instances. Shared mesh-data references preserve small asset payload.
for idx,(k,code,x,y,z,s,a,label) in enumerate(placements):
 near,far,h0=variants[k,code]
 for L,m in enumerate((near,far)):
  # Height is independent, but modest proportions vary naturally. Uniform base remains planted.
  stretch=1+.07*sin(idx*3.711);T=Matrix.Translation((x,y,z))@Matrix.Rotation(a,4,'Z')@Matrix.Diagonal((s,s*(1+.05*sin(idx*1.17)),s*stretch,1))
  ob=bpy.data.objects.new(f'{k}/{code} {idx:03} LOD{L}',m);lc[L].objects.link(ob);ob.matrix_world=T
# A modest amount of visible curled fallen leaves and bark splinters in the gaps between real source plants.
def mat(n,c):
 m=bpy.data.materials.new(n);m.use_nodes=True;pr=m.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(*c,1);pr.inputs['Roughness'].default_value=.84;return m
colors=[mat('Leaf tint '+str(i),c) for i,c in enumerate([(.11,.051,.018),(.20,.092,.025),(.29,.15,.05),(.32,.195,.055),(.08,.045,.024)])]
l=Mesh('Loose irregular paired leaf debris',[*colors]);sticks=Mesh('Small fallen twigs',[colors[0],colors[4]])
for i in range(560):
 x=r.uniform(-4.4,4.4);y=r.uniform(-3.9,6.2)
 if r.random()>.64 and abs(x)>.4:continue
 a=r.uniform(-pi,pi);D=Vector((cos(a),sin(a),0));S0=Vector((-sin(a),cos(a),0));size=r.uniform(.035,.095);w=size*r.uniform(.21,.42);z=ground_z(x,y)+.004;B=Vector((x,y,z));points=[B-D*size*.5,B-D*size*.22+S0*w*.65,B+D*size*.07+S0*w,B+D*size*.50,B+D*size*.14-S0*w*.83,B-D*size*.2-S0*w*.75];ci=l.p(B+Vector((0,0,r.uniform(.002,.010))));ix=[l.p(q) for q in points]
 for j in range(6):l.poly((ix[j],ix[(j+1)%6],ci),i%len(colors))
for i in range(70):
 x=r.uniform(-4.6,4.6);y=r.uniform(-4.3,6.0);a=r.uniform(0,2*pi);D=Vector((cos(a),sin(a),0));S0=Vector((-sin(a),cos(a),0));L=r.uniform(.07,.21);R=r.uniform(.008,.014);P0=Vector((x,y,ground_z(x,y)+R*.43));P1=P0+D*L*.52+S0*r.uniform(-.02,.02)+Vector((0,0,R*.4));P2=P0+D*L+Vector((0,0,R*.2));rows=[]
 for j,p in enumerate([P0,P1,P2]):
  ix=[];radius=R*(1-.27*j)
  for n in range(5):
   u=n*2*pi/5;q=p+S0*radius*cos(u)+Vector((0,0,radius*sin(u)));ix.append(sticks.p(q))
  rows.append(ix)
 for j in range(2):
  for n in range(5):sticks.poly((rows[j][n],rows[j][(n+1)%5],rows[j+1][(n+1)%5],rows[j+1][n]),i%2)
l.build(False);sticks.build(False)
# Two previous CC BY maple trunks/canopies used only as context; no extra tree asset count.
old=set(bpy.data.objects)
tree=P.parent/'PA-1231-treecanopy-v2'/'pack'/'Maple-LOD2-v2.glb'
bpy.ops.import_scene.gltf(filepath=str(tree));obs=[o for o in bpy.data.objects if o not in old and o.type=='MESH'];bpy.context.view_layer.update()
T=Matrix.Translation((-3.7,5.4,ground_z(-3.7,5.4)-.01))@Matrix.Rotation(.6,4,'Z')@Matrix.Scale(.76,4)
for o in obs:
 M=o.matrix_world.copy()
 for c in list(o.users_collection):c.objects.unlink(o)
 stage.objects.link(o);o.matrix_world=T@M
# Stage only auxiliary tree instanced to create an asymmetric shadow near the rear, not in vegetation exports.
T2=Matrix.Translation((4.4,6.4,ground_z(4.4,6.4)-.01))@Matrix.Rotation(-1.2,4,'Z')@Matrix.Scale(.64,4)
for o in obs:
 q=o.copy();stage.objects.link(q);q.matrix_world=T2@T.inverted()@o.matrix_world
def select_only(objs):
 for o in bpy.context.selected_objects:o.select_set(False)
 for o in objs:o.select_set(True)
counts={}
for i,c in enumerate(lc):
 objs=[*common.objects,*c.objects];select_only(objs);bpy.ops.export_scene.gltf(filepath=str(O/f'WoodlandEdge-LOD{i}.glb'),use_selection=True,export_yup=True,export_texcoords=True,export_normals=True)
 md=set(o.data for o in objs);counts[f'LOD{i}']={'objects':len(objs),'unique_mesh_data':len(md),'world_instance_triangles':sum(tri(o.data) for o in objs),'species':{k:sum(tri(o.data) for o in c.objects if o.name.startswith(k+'/')) for k in species}}
(O/'placement-and-mesh.json').write_text(json.dumps({'placements':len(placements),'plant_source_types':species,'stage_background_trees_not_counted':2,'statistics':counts,'normalized_source_variants':{str(k):{'near':tri(v[0]),'far':tri(v[1]),'source_height':v[2]} for k,v in variants.items()}},indent=2))
world=bpy.data.worlds.new('Humid woodland sky');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.60,.74,.90,1);bg.inputs[1].default_value=.68
sunD=bpy.data.lights.new('Late filtered sun','SUN');sun=bpy.data.objects.new('Late filtered sun',sunD);lighting.objects.link(sun);sunD.energy=1.25;sunD.color=(1,.91,.77);sunD.angle=.23;sun.rotation_euler=Vector((.4,.63,-.75)).to_track_quat('-Z','Y').to_euler()
areaD=bpy.data.lights.new('Soft broad dapple lift','AREA');areaD.shape='DISK';areaD.energy=450;areaD.size=6;areaD.color=(.77,.88,1);area=bpy.data.objects.new('Soft broad dapple lift',areaD);lighting.objects.link(area);area.location=(0,-3,5);area.rotation_euler=(Vector((0,1,0))-area.location).to_track_quat('-Z','Y').to_euler()
camd=bpy.data.cameras.new('Wet woodland ground view');cam=bpy.data.objects.new('Wet woodland ground view',camd);lighting.objects.link(cam);sc.camera=cam
def pose(loc,target,mm):cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=mm
def show(L):
 for i,c in enumerate(lc):c.hide_render=(i!=L);c.hide_viewport=(i!=L)
 bpy.context.view_layer.update()
sc.render.engine='CYCLES';sc.cycles.samples=48;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_min_samples=16;sc.cycles.adaptive_threshold=.040;sc.cycles.transparent_max_bounces=6;sc.cycles.max_bounces=5;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.resolution_x=1000;sc.render.resolution_y=650;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=93;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=.10
show(0);pose((.62,-3.15,.69),(.22,.85,.49),32)
# Preserve editable full source with shared placement meshes, plus background tree presentation.
for _ in range(2):bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'WoodlandEdge.blend'),compress=True)
for label,L,loc,aim,mm in [('01-understory-close',0,(.62,-3.15,.69),(.22,.85,.49),32),('02-understory-oblique',0,(3.02,-3.55,1.92),(.15,1.02,.42),31),('03-LOD1-same-angle',1,(3.02,-3.55,1.92),(.15,1.02,.42),31)]:
 show(L);pose(loc,aim,mm);sc.render.filepath=str(O/(label+'.jpg'));bpy.ops.render.render(write_still=True)
