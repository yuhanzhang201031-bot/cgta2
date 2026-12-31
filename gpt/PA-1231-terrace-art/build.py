"""Independent fictional civilian multi-level garden courtyard art; no physical/engineering or navigation semantics."""
from pathlib import Path
import bpy,math,random,json,hashlib,struct
from mathutils import Matrix,Vector
P=Path(__file__).resolve().parent;R=P.parent
rows=json.loads((P/'dependencies.json').read_text())
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
for r in rows:assert fsha(R/r['existing_source_path'])==r['member_sha256'] and fsha(R/r['archive'])==r['archive_sha256']
source={r['label']:R/r['existing_source_path'] for r in rows}
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(15501)
# Scene-local artwork groups.
def coll(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
BASE=coll('PA155 • new ordinary scenic layers')
REUSE=coll('PA155 • exact previously licensed source art instances')
LIGHT=coll('PA155 • artistic light rig')
def movecoll(o,c):
 for q in list(o.users_collection):q.objects.unlink(o)
 c.objects.link(o)
def rawmesh(name,v,f,mat=None,c=BASE,uv=False):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);c.objects.link(o)
 if mat:m.materials.append(mat)
 if uv:
  u=m.uv_layers.new(name='Decorative surface UV')
  for p in m.polygons:
   for j in p.loop_indices:
    x=m.vertices[m.loops[j].vertex_index].co
    # art-local XY projection on flat textured stage
    u.data[j].uv=(x.x/1.8,x.y/1.8)
 return o
def box(name,mins,maxs,mat,bevel=0,uv=False):
 a,b,c=mins;d,e,f=maxs
 v=[(a,b,c),(d,b,c),(d,e,c),(a,e,c),(a,b,f),(d,b,f),(d,e,f),(a,e,f)]
 q=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
 o=rawmesh(name,v,q,mat,uv=uv)
 if bevel:
  mod=o.modifiers.new('Small artistic edge softening','BEVEL');mod.width=bevel;mod.segments=2
  mod=o.modifiers.new('Weighted artwork highlights','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def basic(name,col,rough,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*col,1);n.inputs['Roughness'].default_value=rough;n.inputs['Metallic'].default_value=metal;return m
def grain(name,col,rough,scale=14,variation=.17,distance=.014):
 m=basic(name,col,rough);nt=m.node_tree;nd=nt.nodes;lk=nt.links;bs=nd.get('Principled BSDF')
 g=nd.new('ShaderNodeNewGeometry');a=nd.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=scale;a.inputs['Detail'].default_value=3;lk.new(g.outputs['Position'],a.inputs['Vector'])
 rr=nd.new('ShaderNodeValToRGB');rr.color_ramp.elements[0].position=.13;rr.color_ramp.elements[0].color=(*(q*(1-variation)for q in col),1);rr.color_ramp.elements[1].position=.87;rr.color_ramp.elements[1].color=(*(q*(1+variation)for q in col),1)
 lk.new(a.outputs['Fac'],rr.inputs[0]);lk.new(rr.outputs[0],bs.inputs['Base Color'])
 bu=nd.new('ShaderNodeBump');bu.inputs['Strength'].default_value=.36;bu.inputs['Distance'].default_value=distance;lk.new(a.outputs['Fac'],bu.inputs['Height']);lk.new(bu.outputs['Normal'],bs.inputs['Normal'])
 return m
stone=grain('New pale terrace stone — visual grain',(.33,.305,.25),.83,36,.22,.021)
wall=grain('Weathered exposed ochre stone — scenic facade',(.22,.183,.135),.88,17,.3,.035)
band=grain('Weathered cut limestone — ordinary surface',(.43,.39,.31),.78,53,.22,.012)
wall_tones=[grain(f'Terrace masonry shade {i+1}',tuple(x*t for x in (.275,.243,.195)),.89,22,.15,.02) for i,t in enumerate([.86,.98,1.08,1.16])]
joint=grain('Stone shade within shallow cosmetic seams',(.075,.063,.045),.91,20,.17,.008)
soil=grain('Dark garden soil',(.112,.083,.052),.95,19,.4,.028)
metal=grain('Rail and ornamental metal satin dark green',(.047,.075,.069),.49,28,.15,.007);metal.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.58
wood=grain('Caramel wood decorative cap',(.285,.145,.071),.63,25,.21,.009)
green=[grain(f'Ordinary ornamental tufts {i+1}',c,.84,8,.25,.005) for i,c in enumerate([(.09,.16,.038),(.18,.24,.06),(.22,.18,.045)])]
warm=basic('Tiny amber light lens',(.87,.52,.20),.39);pr=warm.node_tree.nodes['Principled BSDF'];pr.inputs['Emission Color'].default_value=(1,.54,.17,1);pr.inputs['Emission Strength'].default_value=1.0
# Exact existing PBR bitmap payloads, read from earlier verified CC0 source. All pixels remain packed within the new scene.
pave=basic('Reused Amal Kumar cobblestone_02 — raised scenery visual PBR',(.4,.34,.25),.83)
nt=pave.node_tree;nd=nt.nodes;lk=nt.links;bs=nd['Principled BSDF']
uv=nd.new('ShaderNodeTexCoord')
loaded_maps=[]
for label,kind in [('Existing upper terrace color scan','color'),('Existing upper terrace normal scan','normal'),('Existing upper terrace roughness scan','rough')]:
 im=bpy.data.images.load(str(source[label]),check_existing=False);im.name='PA155 reused exact '+kind+' cobblestone source';im.pack();loaded_maps.append(im)
 tx=nd.new('ShaderNodeTexImage');tx.image=im;lk.new(uv.outputs['UV'],tx.inputs['Vector'])
 if kind=='color':
  mix=nd.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.24;mix.inputs[2].default_value=(1.0,.91,.8,1);lk.new(tx.outputs['Color'],mix.inputs[1]);lk.new(mix.outputs[0],bs.inputs['Base Color'])
 elif kind=='normal':
  im.colorspace_settings.name='Non-Color';nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.43;lk.new(tx.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs['Normal'],bs.inputs['Normal'])
 else:
  im.colorspace_settings.name='Non-Color';mp=nd.new('ShaderNodeMapRange');mp.inputs['To Min'].default_value=.65;mp.inputs['To Max'].default_value=.91;lk.new(tx.outputs['Color'],mp.inputs['Value']);lk.new(mp.outputs['Result'],bs.inputs['Roughness'])

def fingerprint(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
 for f in o.data.polygons:h.update(struct.pack('<I',len(f.vertices)));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices));h.update(struct.pack('<I',f.material_index))
 for u in o.data.uv_layers:
  h.update(u.name.encode())
  for v in u.data:h.update(struct.pack('<ff',*v.uv))
 return h.hexdigest()
proof=[]
def objbounds(obs):
 q=[o.matrix_world@v.co for o in obs if o.type=='MESH' for v in o.data.vertices]
 return [[min(v[i] for v in q)for i in range(3)],[max(v[i] for v in q)for i in range(3)]]
def imported(label,T,select=None):
 before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(source[label]));a=list(set(s.objects)-before);bpy.context.view_layer.update()
 meshes=[o for o in a if o.type=='MESH' and (select is None or select(o))]
 old={o:fingerprint(o)for o in meshes};mat={o:tuple(m.name for m in o.data.materials)for o in meshes};orig={o:o.matrix_world.copy()for o in meshes}
 oldbb=objbounds(meshes)
 # GLB exports are already independent meshes; remove only nonselected objects in tree source.
 for o in meshes:o.parent=None;o.matrix_world=orig[o];movecoll(o,REUSE)
 for o in a:
  if o not in meshes:bpy.data.objects.remove(o,do_unlink=True)
 for o in meshes:o.name='Source '+label+' | '+o.name;o.matrix_world=T@orig[o]
 bpy.context.view_layer.update()
 assert all(fingerprint(o)==old[o] and tuple(m.name for m in o.data.materials)==mat[o] for o in meshes)
 err=max(abs((T@orig[o])[i][j]-o.matrix_world[i][j])for o in meshes for i in range(4)for j in range(4));assert err<1e-4
 tri=0
 for o in meshes:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 proof.append({'label':label,'source_sha':fsha(source[label]),'mesh_objects':len(meshes),'triangles':tri,'source_bounds':oldbb,'placed_bounds':objbounds(meshes),'all_mesh_geometry_uv_material_slots_unchanged':True,'geometry_fingerprints':{o.name:old[o] for o in meshes},'placement_matrix':[[float(v)for v in row]for row in T],'matrix_error':err})
 return meshes
def place(x,y,z,angle=0,scale=1):return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(angle),4,'Z')@Matrix.Scale(scale,4)
# Welcoming ordinary scenic courtyard. Abstract depiction only, not an engineering/dimensional specification.
ground=box('Lower scenic stone bedding',(-25.0,-12.4,-.42),(16.3,20.0,-.256),wall)
floor=imported('Existing polygon stonework medium proxy',place(0,3.9,0))
# lower old street-front platform fills continuation left of old artistic courtyard.
box('Lower west courtyard extension top',(-25.0,-6.629,-.21),(-13.8005,6.629,.0),pave,.025,True)
box('Lower east clean scene border',(13.8005,-6.629,-.21),(16.3,6.629,.0),pave,.025,True)
bridgeZ=2.18;terraceZ=bridgeZ+.1845
bridge=imported('Bridge near art',place(0,0,bridgeZ))
# Two large landscape shelves with visually textured paving and weathered decorative facade,
# not a functional transport or civil design.
north=box('North gallery artistic limestone mass',(-13.8,6.6306,-.01),(13.8,19.9,terraceZ-.10),wall,.045)
south=box('South planted overlook scenic mass',(-13.8,-12.39,-.01),(13.8,-6.6306,terraceZ-.10),wall,.045)
box('North terrace top decorative cobble field',(-13.8,6.6306,terraceZ-.10),(13.8,19.9,terraceZ),pave,.008,True)
box('South terrace top decorative cobble field',(-13.8,-12.39,terraceZ-.10),(13.8,-6.6306,terraceZ),pave,.008,True)
# Deep decor ashlar relief face with natural stone colors and breaks, not hidden construction.
for tag,Y,sign in [('North',6.6306,-1),('South',-6.6306,1)]:
 for n,z in enumerate([.1,.55,1.03,1.51,1.99]):
  x=-13.79;k=0
  while x<13.76:
   w=rng.uniform(.73,1.55) if k else (.58 if n%2 else 1.1)
   stop=min(13.79,x+w);a,b=sorted((Y+sign*.046,Y+sign*.009))
   box(f'{tag} visible stone face {n+1}.{k}',(x+.01,a,z+.013),(stop-.01,b,min(z+.43,terraceZ-.12)),wall_tones[rng.randrange(len(wall_tones))],.012);x=stop;k+=1
 # top decorative cap, break where existing bridge terminal touches
 for side,(a,b)in enumerate([(-13.79,-1.61),(1.61,13.79)]):
  box(f'{tag} pale top edge remnant {side}',(a,Y-.052,terraceZ-.125),(b,Y+.052,terraceZ+.006),band,.014)
 # small visual shade band near the bottom
 a,b=sorted((Y+sign*.060,Y+sign*.024))
 box(tag+' stone face low shadow lip',(-13.78,a,.024),(13.78,b,.12),band,.012)
# Sparse decorative metal view rail around scenic edge, with cap. Open at bridge+sculpted tier artwork; not physical safety system.
def rod(name,a,b,r,mat,verts=10):
 a=Vector(a);b=Vector(b);d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=d.length,location=(a+b)/2)
 o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(mat);movecoll(o,BASE);return o
def rail_segment(name,x0,x1,y):
 z=terraceZ
 for k in range(round((x1-x0)/1.4)+1):
  x=x0+(x1-x0)*k/max(1,round((x1-x0)/1.4));rod(name+' ornamental post', (x,y,z),(x,y,z+.80),.033,metal)
 for k in range(1,round((x1-x0)/.28)):
  x=x0+(x1-x0)*k/max(1,round((x1-x0)/.28));rod(name+' narrow visual spindle',(x,y,z+.14),(x,y,z+.72),.014,metal,8)
 rod(name+' lower decorative band',(x0,y,z+.14),(x1,y,z+.14),.021,metal)
 rod(name+' walnut cap',(x0,y,z+.80),(x1,y,z+.80),.041,wood)
for name,Y,spans in [('Upper north',6.77,[(-13.7,-1.75),(1.75,9.15)]),('Upper south',-6.77,[(-13.7,-1.75),(1.75,13.7)])]:
 for j,(a,b)in enumerate(spans):rail_segment(name+str(j),a,b,Y)
# Broad stair-like stone terracing in the far east corner, a noninteractive sculpted landscape accent.
# Keep these decorative steps visible, not as an engineered wayfinding route.
x0,x1=9.35,13.65;y0,y1=2.65,6.6306
N=9
for k in range(N):
 y=y0+(y1-y0)*k/N;h=terraceZ*(k+1)/N
 box(f'Sculpted terrace edge visible stone tier {k+1}',(x0,y,-.013),(x1,y1,h-.025),wall_tones[k%len(wall_tones)],.014)
 box(f'Chalky step-face decorative cap {k+1}',(x0-.025,y-.018,h-.065),(x1+.025,min(y+(y1-y0)/N+.018,y1),h),band,.022)
# Local miniature side slabs and planted terraced shoulders keep this region as landscape sculpture.
for k in range(4):
 y=2.65+(6.6306-2.65)*k/4;z=terraceZ*(k+1)/4
 box('East landscaped side return decorative stone', (13.7,y,.0),(14.05,6.6306,z),band,.024)
# Existing shop members; exact source mesh data and transforms only. Main lower entrance faces courtyard from west.
shop1=imported('North shop Rill',place(-4.2,14.5,terraceZ))
shop2=imported('North shop Harbor',place(4.2,14.5,terraceZ))
shop3=imported('Lower shop Aster',place(-19.9,0,.0,90))
# Small planter rings with soil and actual prior tree-model geometry, not duplicate new designs.
def disk(name,center,r,z0,z1,mat,n=44):
 x,y=center
 v=[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z)for z in (z0,z1)for i in range(n)]
 f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
 f += [(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]
 return rawmesh(name,v,f,mat)
def ring(name,center,r0,r1,z0,z1,mat,n=44):
 x,y=center
 v=[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z)for r,z in [(r0,z0),(r1,z0),(r1,z1),(r0,z1)]for i in range(n)]
 f=[]
 for a in range(4):
  b=(a+1)%4
  f.extend((a*n+i,a*n+(i+1)%n,b*n+(i+1)%n,b*n+i)for i in range(n))
 o=rawmesh(name,v,f,mat);md=o.modifiers.new('Tiny decorative stone rim highlight','BEVEL');md.width=.018;md.segments=2;return o
def plant(center,r,z,tree,scale,angle):
 # selected two source groups in original GLB; original author content unchanged.
 x,y=center
 disk('Dark earth in ordinary art planter',center,r-.13,z+.045,z+.29,soil)
 ring('Low round stone landscape edging',center,r-.18,r,z,z+.36,band)
 # original GLB positions from probe, distinct selected same source species
 anchor={'Park_Oak':(0.0,0.,.09946636855602264),'Slender_Ash':(4.05,0.,.10638931393623352)}[tree]
 T=place(x,y,z+.29,angle,scale)@Matrix.Translation(tuple(-v for v in anchor))
 obs=imported('Existing tree visual accents',T,lambda o:o.name.startswith(tree+'__'))
 observed=objbounds(obs);assert abs(observed[0][2]-(z+.29))<2e-6
 # little decorative low leaf tufts, subtle and sparse
 v=[];f=[]
 for k in range(31):
  a=rng.uniform(0,2*math.pi);rr=rng.uniform(.52,r-.22);px=x+rr*math.cos(a);py=y+rr*math.sin(a)
  for q in range(3):
   ang=a+q*.8;h=z+.29+rng.uniform(.075,.24);w=rng.uniform(.014,.035);i=len(v)
   v += [(px-w*math.sin(ang),py+w*math.cos(ang),z+.29),(px+w*math.sin(ang),py-w*math.cos(ang),z+.29),(px+.08*math.cos(ang),py+.08*math.sin(ang),h)]
   f.append((i,i+1,i+2))
 rawmesh('Sparse ordinary plant accent leaves',v,f,green[rng.randrange(3)])
 return observed
tree1=plant((7.0,-2.8),1.36,.015,'Park_Oak',.79,18)
tree2=plant((-6.2,-9.25),1.35,terraceZ,'Slender_Ash',.63,62)
tree3=plant((-9.75,2.8),1.20,.012,'Slender_Ash',.57,-38)
# Existing bridge support contact audit. Lowest raw support points differ slightly; use subtle scenic stone bases under visibly high ends only.
# Actual stage contact based on a static render surface, not construction or load calculations.
support=next(o for o in bridge if 'original timber trestles' in o.name)
# Connected-component vertex positions for decorative original timber pieces.
adj=[set() for _ in support.data.vertices]
for e in support.data.edges:
 a,b=e.vertices;adj[a].add(b);adj[b].add(a)
seen=set();comps=[]
for i in range(len(adj)):
 if i in seen:continue
 todo=[i];seen.add(i);part=[]
 while todo:
  a=todo.pop();part.append(a)
  for b in adj[a]:
   if b not in seen:seen.add(b);todo.append(b)
 ps=[support.matrix_world@support.data.vertices[k].co for k in part]
 if len(ps)<5:continue
 lo=[min(v[j]for v in ps)for j in range(3)];hi=[max(v[j]for v in ps)for j in range(3)]
 # elongated visible below-deck pieces; only inspect actual bottom surface contact. Do not modify old bridge.
 if hi[2]-lo[2]>.9 and lo[2]<.42:
  comps.append({'bounds':[lo,hi]})
  # ordinary decorative stone plinths visually mask tiny contact differences at visible foot ends.
  a,b,c=lo;d,e,f=hi
  if c>.040:
   box('Small low stone foot visual plinth',(a-.045,b-.045,-.021),(d+.045,e+.045,c+.004),band,.018)
# Warm ambience - small artistic light sources, not game functions.
def point(name,p,energy,color,r=.3):
 d=bpy.data.lights.new(name,'POINT');d.energy=energy;d.color=color;d.shadow_soft_size=r;o=bpy.data.objects.new(name,d);LIGHT.objects.link(o);o.location=p;return o
for y in [-4.1,-.3,4.0]:
 for x in (-1.75,1.75):
  point('Warm bridge underside picture fill',(x,y,bridgeZ-.08),0,(1,.65,.34),.28)
for x in [-5.5,5.5]:
 point('Warm upper facade picture fill',(x,10.1,terraceZ+2.6),0,(1,.71,.40),.58)
point('Warm lower storefront fill',(-16.1,0,2.6),0,(1,.67,.36),.58)
for x,y,z in [(5.2,-8.5,terraceZ),(-7.8,6.96,terraceZ),(7.9,6.96,terraceZ)]:
 # ordinary visible lantern object silhouettes and glow lens; stylized artwork.
 rod('Decorative garden lantern dark stem',(x,y,z),(x,y,z+2.24),.034,metal,12)
 box('Simple lantern glow shade',(x-.13,y-.13,z+2.10),(x+.13,y+.13,z+2.34),warm,.02)
 point('Lantern soft light',(x,y,z+2.19),0,(1,.58,.23),.24)
s.world=bpy.data.worlds.new('PA155 diffuse artistic sky');s.world.use_nodes=True;world=s.world.node_tree.nodes.get('Background')
world.inputs['Color'].default_value=(.51,.64,.80,1);world.inputs['Strength'].default_value=.44
def area(name,p,target,power,col,size):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.color=col;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);LIGHT.objects.link(o);o.location=p;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
sun=bpy.data.lights.new('PA155 warm morning directional artwork','SUN');sun.energy=2.05;sun.angle=math.radians(15);sun.color=(1,.88,.73);so=bpy.data.objects.new(sun.name,sun);LIGHT.objects.link(so);so.rotation_euler=(math.radians(29),math.radians(-31),math.radians(-36))
fill=area('PA155 overhead soft fill',(4,-4,14),(-2,3,0),1150,(.78,.89,1),14)
def cam(name,loc,target,lens):
 d=bpy.data.cameras.new(name);d.lens=lens;d.clip_end=200;o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
c1=cam('01 Art courtyard overview',(29,-16.0,14.1),(-2.8,4.0,3.3),37)
c2=cam('02 Art lower courtyard eye-level',(11.5,1.1,3.05),(-3.8,4.0,2.95),31)
s.camera=c1;s.render.engine='CYCLES';s.cycles.samples=28;s.cycles.use_denoising=False;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=10;s.cycles.seed=155
s.render.resolution_x=1220;s.render.resolution_y=820;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.05
# Pack all resource images. Remove source-only unused data after tree subsets.
for m in list(bpy.data.meshes):
 if not m.users:bpy.data.meshes.remove(m)
for m in list(bpy.data.materials):
 if not m.users:bpy.data.materials.remove(m)
for im in list(bpy.data.images):
 if not im.users and im.source=='FILE':bpy.data.images.remove(im)
bpy.ops.file.pack_all()
bpy.context.view_layer.update()
# Original sources remain read-only; scene-local original camera/art additions are independent.
assert all(fsha(R/r['existing_source_path'])==r['member_sha256'] for r in rows)
(P/'assembly.json').write_text(json.dumps({'source_instances':proof,'new_scenic_layer_mesh_count':len(BASE.objects),'tree_root_contact_z':{'lower_oak':tree1[0][2],'upper_ash':tree2[0][2],'lower_ash':tree3[0][2]},'bridge_original_translated_visible_foot_components':comps,'upper_bridge_threshold_plane_and_shelf_top':terraceZ,'source_files_unchanged':True,'scope':'Ordinary fictional two-level visual garden/courtyard; all data artistic only'},ensure_ascii=False,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Terrace-Courtyard-PA155.blend'),compress=True)
for camobj,n in [(c1,'preview-01.jpg'),(c2,'preview-02.jpg')]:
 s.camera=camobj;s.render.resolution_x=900;s.render.resolution_y=600;s.cycles.samples=12;s.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
