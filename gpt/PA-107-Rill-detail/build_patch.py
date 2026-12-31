"""Independent creative facade surface-relief patch for existing fictional shop Rill.
Blender 4.3.2. Original near/far sources remain unchanged. No through-wall openings or real-world engineering claims.
"""
from pathlib import Path
import bpy, json, hashlib, math, random, zipfile
from mathutils import Vector
P=Path(__file__).resolve().parent;W=P/'work';O=P/'output';W.mkdir(exist_ok=True);O.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
deps=json.loads((P/'dependencies.json').read_text())
for r in deps:
 src=P.parent/r['archive']
 with src.open('rb')as f:assert hashlib.file_digest(f,'sha256').hexdigest()==r['archive_sha256']
 with zipfile.ZipFile(src)as z:
  assert z.testzip()is None
  for q in r['files']:
   assert sha(z.read(q['member']))==q['sha256']
ins=json.loads((P/'source-inspection.json').read_text())
def get_bounds(id,frag):return next(q['bounds']for q in ins[id]['objects']if q['name'].startswith(frag))
for n in ['Lateral solid masonry','Side wall brick courses','String course','Upper eaves sill']:
 assert get_bounds('near_editable',n)==get_bounds('near_glb',n)==get_bounds('far_glb',n),n
# Use original editable as source color and geometry reference; no writes to it.
bpy.ops.wm.open_mainfile(filepath=str(P/deps[0]['files'][0]['file']))
palette={k:list(bpy.data.materials[k].node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value[:3])for k in ['Rust brick','Limestone','Roof flashing','Dark recess']}
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
def material(name,color,rough,metal=0):
 m=bpy.data.materials.new('PA107 · '+name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal;m.diffuse_color=(*color,1);return m
mats={}
base=palette['Rust brick'];stone=palette['Limestone']
# Restrained color bands, not painted random checkerboard. Actual staggered raised brick faces + physical mortar gaps.
tone=[.84,.91,.96,1.0,1.035,1.075,1.11]
for i,mul in enumerate(tone):mats[f'brick{i}']=material(f'original-clay shade {i+1}',tuple(min(.95,c*mul)for c in base),.84)
mats['mortar']=material('muted aged warm mortar',(.285,.222,.174),.92)
mats['stone']=material('side return warm stone',tuple(c*.91 for c in stone),.82)
mats['stoneedge']=material('side return worn edge',tuple(c*.79 for c in stone),.83)
mats['blind']=material('opaque weathered deep green inset',(.085,.135,.112),.78)
mats['slat']=material('slender opaque closed panel strips',(.112,.172,.142),.78)
mats['frame']=material('aged painted dark frame',(.065,.103,.088),.76)
mats['shadow']=material('closed shallow blind recess shadow',(.047,.055,.052),.92)
mats['metal']=material('dull rain trim',(.15,.19,.18),.65,.38)
batches={k:{'v':[],'f':[],'count':0}for k in mats}
# All patch geometry is on the existing local negative-X side. No cuts in original slab, wall, shop windows, front or roof.
def box(key,x0,x1,y0,y1,z0,z1):
 if min(x1-x0,y1-y0,z1-z0)<1e-5:return
 d=batches[key];i=len(d['v']);d['v'] += [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
 d['f'] += [tuple(i+j for j in q)for q in [(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]];d['count']+=1
def ring_frame(key,x0,x1,y0,y1,z0,z1,t):
 # One shared closed rectangular ring rather than four intersecting bars, so its corner edges are truly manifold.
 d=batches[key];i=len(d['v'])
 for xx in (x0,x1):
  for ya,yb,za,zb in [(y0,y1,z0,z1),(y0+t,y1-t,z0+t,z1-t)]:
   d['v'] += [(xx,ya,za),(xx,yb,za),(xx,yb,zb),(xx,ya,zb)]
 for j in range(4):
  k=(j+1)%4
  for face in [(j,k,4+k,4+j),(8+j,12+j,12+k,8+k),(j,8+j,8+k,k),(4+j,4+k,12+k,12+j)]:
   d['f'].append(tuple(i+v for v in face))
 d['count']+=1
def brick(key,xfront,xback,y0,y1,z0,z1,b=.006):
 # Three closed oriented rings: back full rectangle; shoulder full; face inset.
 # Ring orientation in YZ is CCW viewed along +X (normal +X from back); reorient via mesh normals later.
 b=min(b,(y1-y0)*.17,(z1-z0)*.17,(xback-xfront)*.5)
 d=batches[key];i=len(d['v'])
 for x,yy0,yy1,zz0,zz1 in [(xback,y0,y1,z0,z1),(xfront+b,y0,y1,z0,z1),(xfront,y0+b,y1-b,z0+b,z1-b)]:
  d['v'] += [(x,yy0,zz0),(x,yy1,zz0),(x,yy1,zz1),(x,yy0,zz1)]
 d['f'].append(tuple(i+k for k in [0,1,2,3]));d['f'].append(tuple(i+k for k in [8,11,10,9]))
 for r in [0,4]:
  for k in range(4):
   q=(k+1)%4;d['f'].append((i+r+k,i+r+4+k,i+r+4+q,i+r+q))
 d['count']+=1
# Underlying original side course max outward x=-3.34; new mortar and relief remain outside, lightly overlap attached surface only.
ylo,yhi=-2.905,4.425
zlo,zhi=.455,7.275
# Opaque original wall remains behind both decorative niches. Divide actual backing into physical bands with recess gaps.
panel_centres=[-.78,2.22]
panels=[(c-.62,c+.62,4.88,6.72)for c in panel_centres]
# A thin exterior mortar field behind raised brick fronts. The surface is not a texture imitation.
box('mortar',-3.352,-3.333,ylo,yhi,zlo,zhi)
# Brick relief physically separated staggered pieces. Lower a little darker, broad variation + small deterministic jitter.
rng=random.Random(107)
count=0
regions=[(.47,4.30),(4.56,7.265)]
pitch_y=.39;pitch_z=.135;joint=.012
for level,(a,b)in enumerate(regions):
 n=math.ceil((b-a)/pitch_z)
 for row in range(n):
  z0=a+row*pitch_z+joint*.5;z1=min(b,a+(row+1)*pitch_z)-joint*.5
  if z1-z0<.041:continue
  origin=ylo-(pitch_y*.5 if row%2 else 0)
  for col in range(math.ceil((yhi-origin)/pitch_y)):
   a0=max(ylo,origin+col*pitch_y+joint*.5);a1=min(yhi,origin+(col+1)*pitch_y-joint*.5)
   seg=[(a0,a1)]
   # Real shallow bays are created by omitting overlay bricks; original wall (with opaque closed infill) remains.
   for yl,yh,zl,zh in panels:
    if z1>zl and z0<zh:
     ss=[]
     for x,y in seg:
      if yh<=x or yl>=y:ss.append((x,y))
      else:
       if yl>x:ss.append((x,min(yl,y)))
       if yh<y:ss.append((max(yh,x),y))
     seg=ss
   for p,q in seg:
    if q-p<.045:continue
    t=.96+.04*math.sin((p+1.8)*.64+(z0)*.42)+.022*math.cos(z0*.83)+rng.uniform(-.045,.045)
    if z0<1.0:t-=.055
    key=f'brick{min(range(len(tone)),key=lambda i:abs(tone[i]-t))}'
    xfront=-3.387-rng.uniform(-.002,.003);brick(key,xfront,-3.347,p,q,z0,z1,b=.0055);count+=1
# Continuation of existing front string-course and eaves along the visible side; no front extension past original wall corner.
box('stoneedge',-3.413,-3.309,-2.925,4.445,.205,.455)
box('stone',-3.441,-3.32,-2.925,4.445,.386,.468)
box('stoneedge',-3.433,-3.321,-2.918,4.44,4.298,4.348)
box('stone',-3.485,-3.325,-2.918,4.44,4.342,4.488)
box('stone',-3.508,-3.324,-2.918,4.44,4.48,4.525)
box('stoneedge',-3.455,-3.321,-2.918,4.44,7.258,7.316)
box('stone',-3.492,-3.31,-2.918,4.44,7.30,7.438)
box('stoneedge',-3.51,-3.309,-2.918,4.44,7.43,7.49)
# Modest raised masonry corner strips with varied physical brick reveals; not oversized imitation columns.
corner_positions=[(-2.917,-2.704),(4.207,4.445)]
for yi,(a,b)in enumerate(corner_positions):
 for zbase,zend in[(.47,4.292),(4.53,7.26)]:
  for i in range(math.ceil((zend-zbase)/.27)):
   q0=zbase+i*.27+.008;q1=min(zend,zbase+(i+1)*.27)-.008
   if q1-q0<.045:continue
   extra=.063 if i%2==0 else .025
   ya,yb=(a,b+extra)if yi==0 else (a-extra,b)
   brick('brick1'if i%4==0 else 'brick3',-3.417,-3.373,ya,yb,q0,q1,.008)
# Two simple blind upper window recesses in the *new surface relief* only. Closed opaque exterior panels; no hole or interior.
for c in panel_centres:
 y0,y1=c-.62,c+.62;z0,z1=4.88,6.72
 # opaque deep inset behind reveal; original full solid wall remains behind.
 box('shadow',-3.372,-3.349,y0+.07,y1-.07,z0+.07,z1-.07)
 # Reveal walls extend toward outer frame; side frames real solids, no fake image-window.
 box('stoneedge',-3.478,-3.352,y0,y0+.115,z0+.08,z1-.08)
 box('stoneedge',-3.478,-3.352,y1-.115,y1,z0+.08,z1-.08)
 box('stone',-3.51,-3.37,y0-.022,y0+.095,z0,z1)
 box('stone',-3.51,-3.37,y1-.095,y1+.022,z0,z1)
 box('stone',-3.524,-3.37,y0-.045,y1+.045,z1-.14,z1+.025)
 box('stoneedge',-3.464,-3.36,y0-.03,y1+.03,z1-.17,z1-.115)
 # Projecting sill two thicknesses.
 box('stoneedge',-3.49,-3.352,y0-.04,y1+.04,z0-.08,z0+.03)
 box('stone',-3.573,-3.35,y0-.086,y1+.086,z0+.02,z0+.075)
 # Actual fixed-frame opaque insert recessed behind limestone edge.
 iy0,iy1=y0+.14,y1-.14; iz0,iz1=z0+.17,z1-.17
 box('blind',-3.401,-3.369,iy0,iy1,iz0,iz1)
 ring_frame('frame',-3.443,-3.397,iy0,iy1,iz0,iz1,.055)
 box('frame',-3.451,-3.397,c-.035,c+.035,iz0,iz1)
 for i in range(12):
  k=iz0+.09+i*(iz1-iz0-.17)/12
  # Shallow solid strips, not transparent or functional.
  box('slat',-3.432,-3.4,iy0+.055,c-.037,k,k+.033)
  box('slat',-3.432,-3.4,c+.037,iy1-.055,k,k+.033)
# A quiet rain trim silhouette near rear corner (pure external decorative geometry, no fluid system).
def cylinder_between(name,xyz0,xyz1,r,segments):
 a,b=Vector(xyz0),Vector(xyz1);mid=(a+b)/2;d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=segments,radius=r,depth=d.length,location=mid)
 o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(mats['metal'])
 for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
 return o
# Small grayscale side strip, aligned to old rear corner rather than blocking front awning.
pipe_x=-3.478;pipe_y=3.98
cylinder_between('PA107 · decorative vertical rain trim',(pipe_x,pipe_y,.65),(pipe_x,pipe_y,7.12),.039,12)
cylinder_between('PA107 · decorative top elbow',(pipe_x,pipe_y,7.12),(-3.36,pipe_y,7.30),.039,12)
for z in [.82,2.30,3.93,5.41,6.86]:
 box('metal',-3.485,-3.34,pipe_y-.047,pipe_y+.047,z-.032,z+.032)
# Final batched mesh objects; no texture dependence. Recalculate normals of closed individual components.
import bmesh
batchproof=[]
for key,d in batches.items():
 if not d['v']:continue
 me=bpy.data.meshes.new('PA107 geometry '+key);me.from_pydata(d['v'],[],d['f']);me.update()
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.update()
 o=bpy.data.objects.new('PA107 · '+key,me);s.collection.objects.link(o);o.data.materials.append(mats[key]);o['decorative_only']=True;me.calc_loop_triangles()
 batchproof.append({'name':o.name,'closed_components':d['count'],'triangles':len(me.loop_triangles)})
s['description']='Independent near exterior side-wall surface relief for fictional Rill; no wall piercing, no structural design.'
def bounds(obs):
 lo=[float('inf')]*3;hi=[-float('inf')]*3
 for o in obs:
  if o.type!='MESH':continue
  for v in o.data.vertices:
   p=o.matrix_world@v.co
   for i in range(3):lo[i]=min(lo[i],p[i]);hi[i]=max(hi[i],p[i])
 return [lo,hi]
def tris(obs):
 n=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return n
bpy.context.view_layer.update();obs=[o for o in s.objects if o.type=='MESH'];bb=bounds(obs);tt=tris(obs)
assert bb[1][0]<-3.29 and bb[0][1]>=-2.94 and bb[1][1]<=4.46
bpy.ops.wm.save_as_mainfile(filepath=str(O/'Rill-Sidewall-Near-Decor.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(O/'Rill-Sidewall-Near-Decor.glb'),export_format='GLB',export_apply=True,export_animations=False,export_cameras=False,export_lights=False)
orig={'patch_bounds_blender':bb,'triangles':tt,'mesh_count':len(obs),'individual_staggered_brick_relief_count':count,'blind_recesses':len(panels),'batch_geometry':batchproof,'source_near_material_values':palette,'actual_side_bounds_near_far_equal':True,'note':'Independent physical surface overlay on one exterior side; original wall remains, no through opening. Source unchanged; intended near-only, demo on far with same side extents.'}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(O/'Rill-Sidewall-Near-Decor.glb'));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];t2=tris(obs);b2=bounds(obs);assert t2==tt and max(abs(a-b)for x,y in zip(bb,b2)for a,b in zip(x,y))<1e-5
nonman=0
for o in obs:
 bm=bmesh.new();bm.from_mesh(o.data)
 # glTF splits normals and object islands; weld exact coincident positions before edge count.
 bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6);nonman+=sum(not e.is_manifold for e in bm.edges);bm.free()
orig.update({'reimport_mesh_count':len(obs),'reimport_triangles':t2,'reimport_bounds':b2,'welded_nonmanifold_edge_count_across_mesh_objects':nonman,'glb_sha256':sha((O/'Rill-Sidewall-Near-Decor.glb').read_bytes()),'external_textures':0})
(O/'patch-geometry-proof.json').write_text(json.dumps(orig,indent=2))
print('Patch actual geometry',tt,'triangles',count,'brick relief',bb,'reimport',t2,'nonmanifold',nonman,flush=True)
