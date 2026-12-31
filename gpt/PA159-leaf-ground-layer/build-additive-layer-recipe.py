"""Optional woodland visual litter/understory layer over PA152 stage. Existing scene/camera/terrain unchanged.
Only old licensed materials and previously authored leaves/plant mesh references, no environment mechanics.
"""
import bpy,math,random,json,hashlib,collections
import numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;o=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
base=p/'PA152-woodland-layers/pack/PA152-WoodlandLayers-editable.blend';oldpack=p/'PA152-woodland-layers/PA152-WoodlandLayers.zip'
leafbed=p/'PA96-treepit-detail/pack/PA96-TreePit-editable.blend';litter=p/'PA-1231-forestfloor-v2/pack/UnderBeech.blend'
deps={base:'15fbfaf65d345f2f7409bc0da80a8014174293688c202173f173008911e98a83',oldpack:'353451889acbe7e223742ef9b00e6196ba030e9db6d0e530ff4a5583b3760310',leafbed:'4e76975c31daecf4c8341db2c67b92d8f6affd855130ce75ba2fdce49d23502a',litter:'64951ef5e3fd902ba8f5cf8af914e61a18c8081ab6967f43f238a2382e6f7af6'}
for f,h in deps.items():assert sha(f)==h
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;bpy.context.view_layer.update()
def geom(m):
 v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);L=[v.tobytes(),lo.tobytes()]
 for u in m.uv_layers:
  x=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',x);L.append(x.tobytes())
 return hashlib.sha256(b''.join(L)).hexdigest()
def obj(o):
 return (o.type,tuple(tuple(x)for x in o.matrix_world),o.hide_render,o.data.name if o.data else None,tuple(x.material.name for x in o.material_slots))
def mat(m):
 n=m.node_tree.nodes;l=m.node_tree.links
 def stable(v):
  if isinstance(v,(float,int,str,bool)):return repr(v)
  try:return repr(tuple(v))
  except:return type(v).__name__
 return hashlib.sha256(repr((m.name,[(q.name,q.type,q.image.name if q.type=='TEX_IMAGE'and q.image else None,[(x.name,stable(x.default_value)if hasattr(x,'default_value')else None)for x in q.inputs])for q in n],sorted((q.from_node.name,q.from_socket.name,q.to_node.name,q.to_socket.name)for q in l))).encode()).hexdigest()
old_obj={q.name:obj(q)for q in bpy.data.objects};old_geom={q.name:geom(q.data)for q in bpy.data.objects if q.type=='MESH'}
old_mat={m.name:mat(m)for m in bpy.data.materials if m.use_nodes};old_images={q.name:hashlib.sha256(q.packed_file.data).hexdigest()for q in bpy.data.images if q.packed_file}
g=bpy.data.objects['Generic ordinary woodland art swatch'];bv=BVHTree.FromPolygons([g.matrix_world@v.co for v in g.data.vertices],[list(f.vertices)for f in g.data.polygons],all_triangles=False)
def gz(x,y):
 q,*_=bv.ray_cast(Vector((x,y,10)),Vector((0,0,-1)),20);assert q is not None;return float(q.z)
c=bpy.data.collections.new('PA159 optional leaf litter, humus and sparse foreground accent');s.collection.children.link(c)
# Append specific prior authored leaf-bed material only. Exact source image bytes.
oldbedmat='PA96 CC0 leaf litter tree-pit surface'
with bpy.data.libraries.load(str(leafbed),link=False)as (fd,td):assert oldbedmat in fd.materials;td.materials=[oldbedmat]
base_mat=td.materials[0];m=base_mat.copy();m.name='PA159 soft-edged original CC0 woodland leaf litter'
sr=json.loads((p/'PA96-treepit-detail/pack/inputs.json').read_text())['materials']['forest_leaves_02'];desired={a['sha256']for n,a in sr['files'].items()if n.split('/')[-1]in ['treepit-diffuse-wet.jpg','nor_gl.jpg','Rough.jpg']}
got={hashlib.sha256(q.image.packed_file.data).hexdigest()for q in m.node_tree.nodes if q.type=='TEX_IMAGE'and q.image.packed_file};assert got==desired
N=m.node_tree.nodes;L=m.node_tree.links;bs=N.get('Principled BSDF');out=N.get('Material Output')
for q in N:
 if q.type=='TEX_IMAGE':q.extension='REPEAT'
# Thin optional blended material edge. No change to original old terrain material/shader.
a=N.new('ShaderNodeAttribute');a.attribute_name='PA159_soft_patch_opacity';a.label='Art only: smoothly fading patch edge'
tr=N.new('ShaderNodeBsdfTransparent');mix=N.new('ShaderNodeMixShader');L.new(a.outputs['Fac'],mix.inputs[0]);L.new(tr.outputs[0],mix.inputs[1]);L.new(bs.outputs[0],mix.inputs[2]);L.new(mix.outputs[0],out.inputs['Surface'])
# Irregular locally connected patches, not a checkerboard or an entire replacement of the old soil.
patches=[(-1.63,-1.55,1.50,1.01,.37,.88),(1.90,-2.12,1.39,1.10,-.58,.80),(3.94,-1.46,1.46,1.20,.42,.84),(-2.65,.90,1.19,1.38,-.83,.78),(2.43,2.16,1.22,1.32,.96,.83),(-.22,3.0,1.08,1.05,-.31,.70),(-.13,-3.0,.88,.64,.2,.72)]
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def influence(x,y):
 w=0.
 for j,(a,b,rx,ry,t,str_)in enumerate(patches):
  X=(x-a)*math.cos(t)+(y-b)*math.sin(t);Y=-(x-a)*math.sin(t)+(y-b)*math.cos(t);D=math.sqrt((X/rx)**2+(Y/ry)**2)
  perturb=.075*math.sin(4.0*x+2.5*y+j*.67)+.05*math.cos(3*y-2.1*x+j*.53)+.035*math.sin(7*x-3.3*y+j*.9)
  f=smooth((1.09-D+perturb)/.48)*str_;w=max(w,f)
 return w
# Reuse exact terrain triangles for the additive visual surface, 8mm above original, both boundary and normals stay continuous.
# Do not alter old geometry or UV. Every selected quad uses old vertices and independent alpha field.
weights=[influence(q.co.x,q.co.y)for q in g.data.vertices]
faces0=[list(f.vertices)for f in g.data.polygons if any(weights[k]>.001 for k in f.vertices)]
ids=sorted(set(k for f in faces0 for k in f));look={k:i for i,k in enumerate(ids)}
verts=[tuple(g.data.vertices[k].co+Vector((0,0,.008)))for k in ids];faces=[[look[k]for k in ff]for ff in faces0]
me=bpy.data.meshes.new('PA159 reversible leaf litter skin copied slope subset only');me.from_pydata(verts,[],faces);me.materials.append(m);me.update()
attr=me.color_attributes.new(name='PA159_soft_patch_opacity',type='FLOAT_COLOR',domain='POINT')
for i,k in enumerate(ids):
 q=weights[k];attr.data[i].color=(q,q,q,1)
# Continuous differently oriented, small local phase shift; texture detail actual existing scan, no new synthetic pattern.
uv=me.uv_layers.new(name='PA159 continuous leaf scan phase')
rot=.48
for l in me.loops:
 q=me.vertices[l.vertex_index].co;x,y=q.x,q.y
 u=(math.cos(rot)*x+math.sin(rot)*y)/1.65+.32+.08*math.sin(.81*x+.51*y)
 v=(-math.sin(rot)*x+math.cos(rot)*y)/1.65+.54+.07*math.sin(.56*x-.82*y)
 uv.data[l.index].uv=(u,v)
for f in me.polygons:f.use_smooth=True
skin=bpy.data.objects.new('PA159 existing-slope thin local leaf material layer',me);c.objects.link(skin)
# Prior authored tiny real folded leaf geometry; select components from existing combined source, not create another tree/leaf identity.
with bpy.data.libraries.load(str(litter),link=False)as (fd,td):
 cand=[n for n in fd.meshes if 'Curled beech and willow litter'in n]
 assert cand,cand
 # Prefer near detailed original: exact mesh name may contain both LOD variants. Choose largest one after append.
 td.meshes=cand
lm=max((q for q in td.meshes if q),key=lambda x:len(x.polygons));assert lm.materials
vtx=lm.vertices;P0=list(lm.polygons);adj=collections.defaultdict(list)
for i,poly in enumerate(P0):
 for v in poly.vertices:adj[int(v)].append(i)
seen=set();cc=[]
for start in range(len(P0)):
 if start in seen:continue
 stack=[start];seen.add(start);faces=[]
 while stack:
  i=stack.pop();faces.append(i)
  for v in P0[i].vertices:
   for j in adj[int(v)]:
    if j not in seen:seen.add(j);stack.append(j)
 if len(faces)>18:
  idx=sorted(set(int(v)for i in faces for v in P0[i].vertices));A=np.array([tuple(vtx[k].co)for k in idx],dtype=np.float32)
  ext=A.max(0)-A.min(0)
  if .035<max(ext[:2])<.15 and .006<min(ext[:2])<.1:cc.append((faces,idx,A,ext))
assert len(cc)>=8,len(cc)
# deterministic varied selection by source component spatial positions and shapes, preserving existing faces/UVs.
cc=sorted(cc,key=lambda a:float(a[3][0]*a[3][1]))
selected=[cc[int(t*(len(cc)-1))]for t in [.12,.24,.35,.46,.57,.68,.80,.91]]
leafmeshes=[];leafproof=[]
for i,(faceids,idx,A,ext)in enumerate(selected):
 center=(float(A[:,0].mean()),float(A[:,1].mean()),float(A[:,2].min()))
 loc={v:k for k,v in enumerate(idx)};V=[tuple(vtx[k].co-Vector(center))for k in idx];F=[[loc[int(j)]for j in P0[k].vertices]for k in faceids]
 mesh=bpy.data.meshes.new(f'PA159 prior authored leaf component {i+1:02}');mesh.from_pydata(V,[],F);mesh.materials.append(lm.materials[0]);mesh.update();u=mesh.uv_layers.new()
 uv0=lm.uv_layers[0].data
 for j,k in enumerate(faceids):
  for b,l in zip(mesh.polygons[j].loop_indices,P0[k].loop_indices):u.data[b].uv=uv0[l].uv
 for b in mesh.polygons:b.use_smooth=True
 mesh.calc_loop_triangles();leafmeshes.append(mesh);leafproof.append({'source_mesh':lm.name,'source_component_face_count':len(faceids),'source_component_indices_sha256':hashlib.sha256(np.array(faceids,dtype=np.int32).tobytes()).hexdigest(),'world_translation_removed':center,'source_component_vertices_sha':hashlib.sha256(A.tobytes()).hexdigest(),'new_local_mesh_hash':geom(mesh),'source_uv_faces_exact':True,'triangles':len(mesh.loop_triangles),'original_shape_extent':ext.tolist(),'operation':'extract existing disconnected original leaf component; recenter only, same faces/UVs and original image atlas, not a new authored model'})
# Select the same existing source plant local mesh data from PA152, no extra leaf asset downloads.
old_under=bpy.data.collections['Natural sparse understory and small leaf-cover groups'];avail={q.data.name:q.data for q in old_under.objects}
def find(token):
 return next(v for k,v in avail.items()if token in k)
grass=[find(n)for n in ['grass_medium_01_small_a_PA83_near','grass_medium_01_small_b_PA83_near','grass_medium_01_mid_b_PA83_near']]
fern=[find(n)for n in ['fern_02_a_PA83_near','fern_02_d_PA83_near']]
sorrel=[find('shrub_sorrel_01_'+x+'_PA108_LOD2')for x in ['a','b','c','d','e','f']]
rng=random.Random(1591700);placed=[]
def plant(mesh,x,y,scale,angle,kind):
 R=Matrix.Translation((x,y,gz(x,y)+.006))@Matrix.Rotation(angle,4,'Z')@Matrix.Scale(scale,4);vs=[R@q.co for q in mesh.vertices];lo=min(q.z for q in vs);hi=max(q.z for q in vs);sup=[]
 for q in vs:
  if q.z<=lo+max(.007,(hi-lo)*.11):sup.append(gz(q.x,q.y)+.006-q.z)
 dz=float(np.median(sup))-.004;R=Matrix.Translation((0,0,dz))@R
 ob=bpy.data.objects.new('PA159 '+kind+f' {len(placed):03}',mesh);c.objects.link(ob);ob.matrix_world=R;placed.append({'object':ob.name,'kind':kind,'xy':[x,y],'scale':scale,'source_mesh':mesh.name,'nearest_visual_root_support_abs_m':float(min(abs(k-dz)for k in sup)),'same_source_mesh_hash':geom(mesh)})
# Low sparse clusters concentrated in the dark leaf beds, not broad green carpet.
for j,(cx,cy,rx,ry,theta,k)in enumerate(patches):
 for i in range(6):
  a=rng.uniform(0,2*math.pi);rr=rng.uniform(.32,.82);x=cx+rx*rr*math.cos(a);y=cy+ry*rr*math.sin(a)
  if influence(x,y)<.24:continue
  plant(grass[(i+j)%3],x,y,rng.uniform(1.05,1.8),rng.uniform(-math.pi,math.pi),'small original grass')
 for i in range(4):
  a=rng.uniform(0,2*math.pi);rr=rng.uniform(.30,.85);x=cx+rx*rr*math.cos(a);y=cy+ry*rr*math.sin(a)
  plant(sorrel[(i+j)%6],x,y,rng.uniform(2.4,4.3),rng.uniform(-math.pi,math.pi),'small existing groundcover')
# Four distinct compact fern fans only where actual visible ground had large gaps, avoid replacing existing layer.
for i,(x,y,sc) in enumerate([(-.75,-2.55,1.35),(3.4,-2.8,1.20),(-2.6,1.62,1.45),(1.1,2.6,1.32)]):
 plant(fern[i%2],x,y,sc,rng.uniform(-math.pi,math.pi),'one old fern fan')
# A few small real curled source leaves scattered in localized clusters. Leaf shapes original, upright placement never exaggerated.
leaves=[]
for j,(cx,cy,rx,ry,t,k)in enumerate(patches):
 for i in range(20):
  a=rng.uniform(0,2*math.pi);rr=math.sqrt(rng.random())*.88;x=cx+rx*rr*math.cos(a);y=cy+ry*rr*math.sin(a)
  if influence(x,y)<.18:continue
  mesh=leafmeshes[(i+j*3)%len(leafmeshes)];scale=rng.uniform(.85,1.25);z=gz(x,y)+.010+rng.uniform(0,.006)
  T=Matrix.Translation((x,y,z))@Matrix.Rotation(rng.uniform(-math.pi,math.pi),4,'Z')@Matrix.Scale(scale,4)
  # Surface tangent orientation only, no falling/physics. Estimate visual local tilt from adjacent base mesh samples.
  dx=(gz(x+.065,y)-gz(x-.065,y))/.13;dy=(gz(x,y+.065)-gz(x,y-.065))/.13;norm=Vector((-dx,-dy,1)).normalized()
  T=Matrix.Translation((x,y,z))@norm.rotation_difference(Vector((0,0,1))).inverted().to_matrix().to_4x4()@Matrix.Rotation(rng.uniform(-math.pi,math.pi),4,'Z')@Matrix.Scale(scale,4)
  ob=bpy.data.objects.new(f'PA159 old curled litter {len(leaves):03}',mesh);c.objects.link(ob);ob.matrix_world=T;leaves.append({'object':ob.name,'source_component':mesh.name,'scale':scale,'xy':[x,y]})
bpy.context.view_layer.update()
# All original assets and camera/dataset remain unchanged.
assert all(obj(bpy.data.objects[k])==v for k,v in old_obj.items())
assert all(geom(bpy.data.objects[k].data)==v for k,v in old_geom.items())
assert all(mat(bpy.data.materials[k])==v for k,v in old_mat.items())
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in old_images.items())
# All used new images packed and recorded with exact source lineage.
bpy.ops.file.pack_all()
used_mats={m for ob in c.objects if ob.type=='MESH'for m in ob.data.materials}
imgs={}
for mt in used_mats:
 for n in mt.node_tree.nodes:
  if n.type=='TEX_IMAGE'and n.image:
   im=n.image;assert im.packed_file;imgs[im.name]={'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'bytes':len(im.packed_file.data)}
# Original PA19 authored atlas source identity from existing source metadata.
litsrc=json.loads((p/'PA-1231-forestfloor-v2/pack/sources.json').read_text());leafatlas=litsrc['local_transform_v2']['fallenLeaf-v2.jpg'];assert leafatlas in {f['sha256']for f in imgs.values()}
me.calc_loop_triangles()
for ob in c.objects:
 if ob.type=='MESH':ob.data.calc_loop_triangles()
stats={'base_source_sha256':sha(base),'old_source_files':{str(f.relative_to(p)):h for f,h in deps.items()},'old_original_objects_exact':len(old_obj),'old_original_mesh_geometryUV_exact':len(old_geom),'old_original_material_node_graph_exact':len(old_mat),'old_original_packed_image_sha_exact':len(old_images),'source_original_camera_lighting_unchanged':True,'base_ground_mesh_uv_unchanged':True,'new_layer_additive_collection':c.name,'overlay_vertices':len(me.vertices),'overlay_triangles':len(me.loop_triangles),'overlay_offset_m':.008,'source_material_SHA_verified':sorted(got),'old_authored_leaf_atlas_sha':leafatlas,'leaf_component_source':leafproof,'leaf_placements_existing_components':len(leaves),'plant_placements_existing_mesh_data':len(placed),'new_asset_identities':0,'object_addition_count':len(c.objects),'expanded_addition_mesh_triangles':sum(len(ob.data.loop_triangles)for ob in c.objects if ob.type=='MESH'),'used_image_hashes':imgs,'plant_records':placed,'leaf_records':leaves,'scope':'thin reversible local static decorative material and existing plant/leaf layer; original unchanged, no real geography, map or physical logic','patch_specs':patches}
(o/'layer-and-source-proof.json').write_text(json.dumps(stats,indent=2))
bpy.data.libraries.write(filepath=str(o/'PA159-LeafLayerAdditions.blend'),datablocks={c},fake_user=True,compress=True)
# Actual first draft at same existing C1 camera orientation and light; lower sample/size only for visual check.
assert s.camera.name=='C1 lower fern and mixed grove'
s.render.resolution_x=735;s.render.resolution_y=532;s.cycles.samples=16;s.cycles.adaptive_min_samples=8;s.render.filepath=str(r/'draft.jpg');bpy.ops.render.render(write_still=True)
