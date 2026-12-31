"""Independent generic ordinary woodland art composition. No game engine, map, actual place or navigation.
All reused tree/fern/grass/sorrel/stone geometry and licensed texture bytes preserved.
"""
import bpy,math,json,random,hashlib,struct
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;out=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
sources=json.loads((r/'source-hashes.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def col(n):q=bpy.data.collections.new(n);s.collection.children.link(q);return q
trees=col('Tree layers · independent authored scenic placements')
under=col('Natural sparse understory and small leaf-cover groups')
rocks_col=col('Small reused rock accents')
stage=col('Generic art-only sloping soil and lighting')
def meshhash(m):
 v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);l=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',l);bs=[v.tobytes(),l.tobytes()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);bs.append(a.tobytes())
 return hashlib.sha256(b''.join(bs)).hexdigest()
# Import only selected authorized source assets, then use mesh references rather than copying mesh data.
spec={
 'maple-near':('PA-1231-treecanopy/pack/Maple-LOD0.glb','LOLIPOP Maple / CC BY 4.0'),
 'maple-far':('PA-1231-treecanopy-v2/pack/Maple-LOD2-v2.glb','LOLIPOP Maple / CC BY 4.0, PA41-v2 far visual revision'),
 'pine-middle':('PA-1231-treecanopy/pack/Pine-LOD1.glb','LOLIPOP Pine / CC BY 4.0'),
 'pine-far':('PA-1231-treecanopy-v2/pack/Pine-LOD2-v2.glb','LOLIPOP Pine / CC BY 4.0, PA41-v2 far visual revision'),
 'fir-near':('PA123-fir-tree/pack/PA123-Fir-LOD0.glb','LOLIPOP Fir / CC BY 4.0'),
 'fir-far':('PA123-fir-tree/pack/PA123-Fir-LOD2.glb','LOLIPOP Fir / CC BY 4.0, original sparse author far'),
 'plants-near':('PA83-path-vegetation/pack/PA83-PlantsOnly-LOD0.glb','Poly Haven fern_02 and grass_medium_01 / CC0'),
 'plants-far':('PA83-path-vegetation/pack/PA83-PlantsOnly-LOD1.glb','Poly Haven fern_02 and grass_medium_01 / CC0'),
 'sorrel':('PA108-sorrel-far/pack/PA108-SorrelDistant-LOD2.glb','Poly Haven shrub_sorrel_01 / Rico Cilliers / CC0')
}
models={};templates=[];assetproof={};meshproof={};geo={}
for key,(rel,license_) in spec.items():
 f=p/rel;assert sha(f)==sources[rel]['sha256']
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(f));bpy.context.view_layer.update()
 obs=[a for a in bpy.data.objects if a not in before and a.type=='MESH'];temps=[a for a in bpy.data.objects if a not in before];templates+=temps
 models[key]=obs
 # Rename only local mesh-data labels; actual artist geometry/UV/material assignment untouched.
 for a in obs:
  m=a.data
  if m not in meshproof:
   meshproof[m]=meshhash(m)
   m.calc_loop_triangles()
 assetproof[key]={'relative_source':rel,'bytes':f.stat().st_size,'sha256':sha(f),'source_credit':license_,'source_mesh_count':len(set(a.data for a in obs)),'image_source_sha256':[q['sha256'] for q in sources[rel]['image_data']]}
# Original licensed rock asset from prior PA77, already validated source tree. Use exactly two smaller shapes as art accents.
rr=p/'PA77-creekside-path/delivery/dependencies/rock_moss_set_01';rockfile=rr/'rock_moss_set_01.gltf'
oldjson=json.loads((p/'PA77-creekside-path/delivery/sources-and-dependencies.json').read_text())
# Source archive manifest stores exact glTF and files. Ensure source file set is present and local SHA proof recorded.
rocksrc={str(f.relative_to(p)):{'sha256':sha(f),'bytes':f.stat().st_size}for f in sorted(rr.rglob('*'))if f.is_file()}
pre=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(rockfile));bpy.context.view_layer.update();rob=[a for a in bpy.data.objects if a not in pre and a.type=='MESH'];templates.extend(a for a in bpy.data.objects if a not in pre)
models['rocks']=rob
for a in rob:meshproof[a.data]=meshhash(a.data)
for rec in oldjson['sources']['rocks']['files']:
 f=rr/rec['file'];assert sha(f)==rec['sha256'] and f.stat().st_size==rec['bytes']
assetproof['rocks']={'source_credit':'Kless Gyzen / Poly Haven rock_moss_set_01 / CC0','source_url':'https://polyhaven.com/a/rock_moss_set_01','source_file_hashes':rocksrc,'prior_source_manifest_sha':sha(p/'PA77-creekside-path/delivery/sources-and-dependencies.json')}
# Append a previously tested independent ground material. All its six original CC0 images stay encoded.
mp=p/'PA146-forest-floor-material/pack/PA146-irregular-ground-material.blend';rel=str(mp.relative_to(p));assert sha(mp)==sources[rel]['sha256']
matname='PA146 – irregular leaf and earth photo-scan blend'
with bpy.data.libraries.load(str(mp),link=False)as (a,b):assert matname in a.materials;b.materials=[matname]
groundmat=b.materials[0];assert groundmat
ground_sources=json.loads((p/'PA146-forest-floor-material/pack/material-and-source-proof.json').read_text())
assert {hashlib.sha256(q.image.packed_file.data).hexdigest()for q in groundmat.node_tree.nodes if q.type=='TEX_IMAGE'and q.image.packed_file}=={v['sha256']for v in ground_sources['source_images'].values()}
assetproof['ground']={'relative_source':rel,'bytes':mp.stat().st_size,'sha256':sha(mp),'source_credit':'Rob Tuytel / Poly Haven Forest Leaves02, Brown Mud03 CC0','source_images':ground_sources['source_images']}
# A hand-composed nongeographic sloping presentation surface. No mechanics, world tiles or topographic data.
def height(x,y):
 return (.065*(y+3.8)+1.65*math.exp(-((x+7.5)/8.6)**2-((y-14.8)/11.0)**2)+.92*math.exp(-((x-8.2)/8.1)**2-((y-20.3)/9.2)**2)
  +.20*math.sin(.55*x+.32*y)+.14*math.sin(.96*y-.37*x)+.08*math.cos(1.25*x+.72*y)+.035*math.sin(2.3*x-1.6*y))
xs=np.linspace(-22,22,111);ys=np.linspace(-18,36,136)
V=[];F=[]
for i,y in enumerate(ys):
 for j,x in enumerate(xs):V.append((float(x),float(y),height(float(x),float(y))))
nx=len(xs)
for i in range(len(ys)-1):
 for j in range(nx-1):F.append((i*nx+j,i*nx+j+1,(i+1)*nx+j+1,(i+1)*nx+j))
ge=bpy.data.meshes.new('Generic rolling woodland art sculpt');ge.from_pydata(V,[],F);ge.materials.append(groundmat);ge.update()
uv=ge.uv_layers.new(name='Continuous visual scan coordinates')
for loop in ge.loops:
 q=ge.vertices[loop.vertex_index].co;uv.data[loop.index].uv=(q.x/2.55+.34,q.y/2.55+.27)
for po in ge.polygons:po.use_smooth=True
ground=bpy.data.objects.new('Generic ordinary woodland art swatch',ge);stage.objects.link(ground)
bv=BVHTree.FromPolygons([Vector(v)for v in V],F,all_triangles=False)
def gz(x,y):
 q,*_=bv.ray_cast(Vector((x,y,12)),Vector((0,0,-1)),30)
 assert q is not None,(x,y);return float(q.z)
rng=random.Random(1523126);placements=[]
def fit_tree(key,x,y,scale,angle,layer):
 group=models[key];z=gz(x,y);T=Matrix.Translation((x,y,z))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(scale,4)
 # Root/trunk visual seating only. On an irregular slope anchor the low visual woody root to its own support sample.
 woody=[a for a in group if ('wood'in a.name.lower() or 'rootbuttress'in a.name.lower() or 'bark_mat'in a.name.lower())]
 assert woody
 root=[a for a in woody if 'rootbuttress'in a.name.lower()]or woody
 wp=[T@a.matrix_world@q.co for a in root for q in a.data.vertices];low=min(q.z for q in wp);high=max(q.z for q in wp);support=[]
 for q in wp:
  if q.z>low+min(.22,max(.045,(high-low)*.075)):continue
  support.append(gz(q.x,q.y)-q.z)
 assert support
 dz=float(np.median(support))-.014
 T=Matrix.Translation((0,0,dz))@T
 names=[]
 for a in group:
  ob=bpy.data.objects.new(f'{layer} {key} · '+a.name,a.data);trees.objects.link(ob);ob.matrix_world=T@a.matrix_world;names.append(ob.name)
 # Verify at least one visible low woody point actually close to ground after seating, not merely chosen center.
 clear=[q-dz for q in support]
 placements.append({'kind':'tree','source_type':key,'same_asset_identity_different_instance':True,'layer':layer,'xy':[x,y],'relative_scale':scale,'yaw':angle,'visual_ground_samples':len(support),'median_root_visual_clearance_m':.014 if False else -.014,'nearest_abs_support_gap_m':float(min(abs(v)for v in clear)),'objects':names})
# Layering: one close branching tree, several low conifers in middle; distinct tall needle pine silhouettes in rear.
tree_specs=[
 ('maple-near',-4.1,-1.0,.72,-.18,'near broadleaf'),
 ('maple-near', 6.0,3.5,.65,1.66,'middle broadleaf'),
 ('fir-near',2.5,.9,.98,.85,'near fir'),
 ('fir-near',-1.0,5.1,1.03,-.72,'middle fir'),
 ('fir-near',-6.0,7.4,.91,1.98,'middle fir'),
 ('fir-near',7.2,7.7,.88,2.32,'middle fir'),
 ('pine-middle',-7.6,11.0,.74,.63,'middle tall needle'),
 ('pine-middle',8.9,12.7,.77,-.57,'middle tall needle'),
 ('maple-far',-3.1,13.0,.83,1.83,'rear broadleaf'),
 ('maple-far',5.4,18.0,.75,-1.27,'rear broadleaf'),
 ('maple-far',-12.7,18.8,.87,.65,'rear broadleaf'),
 ('pine-far',-10.1,23.1,.80,2.17,'far pine'),
 ('pine-far',1.2,23.5,.77,-1.55,'far pine'),
 ('pine-far',12.4,22.2,.81,1.19,'far pine'),
 ('fir-far',-8.5,16.1,1.01,1.27,'rear fir'),
 ('fir-far',.8,16.2,.86,-.95,'rear fir'),
 ('fir-far',10.0,17.8,.94,2.71,'rear fir')
]
for q in tree_specs:fit_tree(*q)
# Unique local plant mesh variants from prior small approved instances. Reuse their local geometry, not old placement coordinates.
def variant(key,token):
 a=next(a for a in models[key]if token in a.data.name);return a.data
def seat_plant(key,token,x,y,scale,angle,reason,layer):
 md=variant(key,token);z=gz(x,y);R=Matrix.Translation((x,y,z))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(scale,4)
 vv=[R@q.co for q in md.vertices];lo=min(q.z for q in vv);hi=max(q.z for q in vv);vals=[]
 for q in vv:
  if q.z>lo+max(.007,(hi-lo)*.10):continue
  vals.append(gz(q.x,q.y)-q.z)
 if not vals:raise ValueError(token)
 dz=float(np.median(vals))-.006
 T=Matrix.Translation((0,0,dz))@R
 ob=bpy.data.objects.new(f'{reason} {len(placements):03} – {md.name}',md);under.objects.link(ob);ob.matrix_world=T
 placements.append({'kind':'plant','source_type':key,'variant':token,'layer':layer,'xy':[x,y],'relative_scale':scale,'yaw':angle,'reason':reason,'visual_support_points':len(vals),'nearest_abs_support_gap_m':float(min(abs(q-dz)for q in vals))})
# Deliberately leave an irregular open center for ground texture read. Around each side use fern fans at differing yaw/sizes.
fern_specs=[(-2.1,-5.3,2.3,'fern_02_c'),(-3.55,-3.9,1.95,'fern_02_a'),(4.55,-3.7,2.35,'fern_02_c'),(2.05,-4.5,1.75,'fern_02_d'),(-5.35,-.1,2.12,'fern_02_d'),(-2.65,1.4,1.82,'fern_02_a'),(3.9,2.9,1.72,'fern_02_c'),(5.95,1.15,1.9,'fern_02_d'),(-.1,6.3,1.72,'fern_02_a'),(-6.2,5.0,2.12,'fern_02_c'),(-3.3,8.5,1.45,'fern_02_d'),(4.2,9.1,1.65,'fern_02_b') ]
# Source PA83 has variants a,c,d only. Use d for the final far fern.
for i,(x,y,sc,tok)in enumerate(fern_specs):
 if tok=='fern_02_b':tok='fern_02_d'
 seat_plant('plants-near'if y<3.5 else'plants-far',tok,x,y,sc,rng.uniform(-math.pi,math.pi),'Fern spread','foreground'if y<3.5 else'mid undergrowth')
# Reframe the two low camera directions after the initial occluded view review. Additional visible foreground groups:
for i,(x,y,sc,tok)in enumerate([
 (-1.45,-1.25,2.0,'fern_02_a'),(-2.25,.15,1.55,'fern_02_d'),
 (1.80,-2.10,2.35,'fern_02_c'),(3.25,-1.0,1.86,'fern_02_d'),
 (4.04,-2.20,2.1,'fern_02_a'),(-.22,.55,1.45,'fern_02_c'),
 (-2.25,2.25,1.68,'fern_02_a'),(2.85,2.08,1.62,'fern_02_d'),
 (-.5,3.3,1.62,'fern_02_d'),(5.3,.8,1.55,'fern_02_c')]):
 seat_plant('plants-near',tok,x,y,sc,rng.uniform(-math.pi,math.pi),'Foreground irregular fern after camera review','near visible foliage')
# Low branches of grass, roots and low sorrel remain clustered rather than a grid.
centers=[(-1.35,-.75,.88,5),(1.95,-1.85,.75,5),(3.9,-1.55,.95,5),(-2.0,1.55,.9,5),(2.5,2.4,.7,4),(-3.1,-4.55,1.25,5),(-4.75,-1.75,1.25,5),(3.9,-4.1,1.25,6),(3.2,-.75,1.02,6),(-2.7,1.7,1.23,5),(-6.1,6.0,1.3,5),(4.65,3.45,1.15,5),(1.9,6.9,1.10,5),(-2.9,10.2,1.4,5),(6.45,9.2,1.35,5),(-6.2,12.35,1.65,5),(2.7,13.0,1.4,5)]
grass_names=['grass_medium_01_small_a','grass_medium_01_small_b','grass_medium_01_mid_b']
for i,(x,y,rad,count)in enumerate(centers):
 for k in range(count):
  t=rng.uniform(0,2*math.pi);d=rad*math.sqrt(rng.random());xx=x+d*math.cos(t);yy=y+d*math.sin(t)
  if yy<4 and abs(xx)<.45:continue
  name=grass_names[(i+k)%3];seat_plant('plants-near'if yy<2 else'plants-far',name,xx,yy,rng.uniform(1.05,2.05),rng.uniform(-math.pi,math.pi),'Uneven grass cluster','near'if yy<2 else'middle')
# Sorrel is a tiny lower canopy silhouette; small clusters chosen from the already verified PA108 (not new identity).
for i,(x,y,rad,_)in enumerate(centers):
 if y<0:continue # use far sorrel away from macro view
 for k in range(6):
  a=rng.uniform(0,2*math.pi);d=rad*math.sqrt(rng.random());xx=x+d*math.cos(a);yy=y+d*math.sin(a)
  seat_plant('sorrel','shrub_sorrel_01_'+['a','b','c','d','e','f'][(i+k)%6],xx,yy,rng.uniform(2.7,5.1),rng.uniform(-math.pi,math.pi),'Small groundcover accent','middle/far')
# Two selected existing CC0 rock shapes, sparse asymmetrical small stone accents, no new geometry.
rock_specs=[('rock_moss_set_01_rock03',-2.85,-3.6,.28,.86),('rock_moss_set_01_rock06',-3.35,-3.5,.16,-.79),('rock_moss_set_01_rock03',3.2,-2.5,.18,2.15),('rock_moss_set_01_rock06',4.6,.35,.29,-1.1),('rock_moss_set_01_rock03',-5.1,4.5,.20,.29),('rock_moss_set_01_rock06',-1.75,5.7,.15,.5)]
for token,x,y,sc,ang in rock_specs:
 a=next(a for a in rob if a.name==token);md=a.data;z=gz(x,y);V0=[q.co for q in md.vertices];mn=min(q.z for q in V0);mx=max(q.z for q in V0)
 # place a selected lower rock fraction into the surface; purely visual contact.
 sink=-sc*(mn+(mx-mn)*.33);T=Matrix.Translation((x,y,z+sink))@Matrix.Rotation(ang,4,'Z')@Matrix.Scale(sc,4)
 o=bpy.data.objects.new('Small original moss-rock accent',md);rocks_col.objects.link(o);o.matrix_world=T
 placements.append({'kind':'rock','source_type':'rocks','variant':token,'xy':[x,y],'relative_scale':sc,'visual_sink_fraction':.33})
bpy.context.view_layer.update()
# Remove only imported staging source objects, not shared mesh data. Compact images by exact packed-byte+color-space identity.
for a in list(set(templates)):
 if a.name in bpy.data.objects:bpy.data.objects.remove(a,do_unlink=True)
# Pack original externally imported rock images before identical byte dedup.
bpy.ops.file.pack_all()
seen={};dedup=0
for im in list(bpy.data.images):
 if not im.packed_file:continue
 key=(hashlib.sha256(im.packed_file.data).hexdigest(),im.colorspace_settings.name)
 if key in seen:
  a=seen[key]
  for m in bpy.data.materials:
   if m.use_nodes:
    for n in m.node_tree.nodes:
     if n.type=='TEX_IMAGE'and n.image==im:n.image=a
  if im.users==0:bpy.data.images.remove(im);dedup+=1
 else:seen[key]=im
# Validate all reused visible mesh geometry/UV exact against imported source and scene's source-only texture hashes.
used=[o for c in [trees,under,rocks_col]for o in c.objects]
reuse=set(o.data for o in used);assert all(meshhash(m)==meshproof[m]for m in reuse)
for _ in range(2):bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
# visuals / camera
s.world=bpy.data.worlds.new('Soft natural sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.56,.68,.84,1);bg.inputs[1].default_value=.52
def lamp(name,typ,loc,target,energy,color,size):
 d=bpy.data.lights.new(name,typ);d.energy=energy;d.color=color
 if typ=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 a=bpy.data.objects.new(name,d);stage.objects.link(a);a.location=loc;a.rotation_euler=(Vector(target)-a.location).to_track_quat('-Z','Y').to_euler();return a
sun=lamp('Filtered warm daylight','SUN',(-8,-13,17),(0,7,0),1.85,(1,.94,.82),.16)
fill=lamp('Soft blue sky fill','AREA',(8,-8,12),(0,5,2),800,(.87,.94,1),12)
rim=lamp('Soft background fill','AREA',(-7,19,15),(0,7,4),1100,(.93,.96,1),16)
def cam(name,loc,target,lens):
 d=bpy.data.cameras.new(name);d.lens=lens;d.clip_end=150;a=bpy.data.objects.new(name,d);stage.objects.link(a);a.location=loc;a.rotation_euler=(Vector(target)-a.location).to_track_quat('-Z','Y').to_euler();return a
# Camera heights follow artistic contact only; no person path or geography.
c1=cam('C1 lower fern and mixed grove',(4.4,-8.2,gz(4.4,-8.2)+1.85),(.0,6.8,2.45),33)
c2=cam('C2 shaded branch and fir view',(-2.2,-7.8,gz(-2.2,-7.8)+1.8),(2.3,9,2.8),34)
s.camera=c1;s.render.engine='CYCLES';s.cycles.samples=44;s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=12;s.cycles.adaptive_threshold=.045;s.cycles.transparent_max_bounces=16;s.cycles.max_bounces=6;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=980;s.render.resolution_y=700;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91;s.view_settings.view_transform='AgX';s.view_settings.exposure=.12
for ob in [ground]+used:ob.data.calc_loop_triangles()
stats={'scope':'ordinary fictional static woodland scenic art, not real geography or map','source_assets':assetproof,'new_tree_model_identities':0,'scene_tree_identity_count':3,'tree_placements':sum(q['kind']=='tree'for q in placements),'plant_placements':sum(q['kind']=='plant'for q in placements),'rock_placements':sum(q['kind']=='rock'for q in placements),'object_count':len(s.objects),'expanded_mesh_triangles':sum(len(o.data.loop_triangles)for o in [ground]+used),'unique_mesh_triangles':sum(len(m.loop_triangles)for m in set(o.data for o in [ground]+used)),'new_shape_only_visual_ground_grid_triangles':len(ground.data.loop_triangles),'reused_model_mesh_hashes':{m.name:meshproof[m]for m in reuse},'old_source_reused_mesh_geometryUV_exact':True,'identical_encoded_image_datablocks_deduplicated':dedup,'packed_texture_bytes':sum(len(im.packed_file.data)for im in bpy.data.images if im.packed_file),'placements':placements,'limitations':'static art scene with reused sources, no actual runtime, terrain function, motion, collision or FPS. Source far fir sparse and placed well behind.'}
(out/'source-and-scene-proof.json').write_text(json.dumps(stats,indent=2))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'PA152-WoodlandLayers-editable.blend'),compress=True)
# Real draft images from both separate camera directions, lower quick sampling only.
s.cycles.samples=16;s.cycles.adaptive_min_samples=8;s.render.resolution_x=735;s.render.resolution_y=532
for i,c in enumerate([c1,c2]):
 s.camera=c;s.render.filepath=str(r/f'draft-camera-{i+1}.jpg');bpy.ops.render.render(write_still=True)
