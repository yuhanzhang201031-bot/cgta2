"""PA103 cosmetic decorative cap edge only, independent copy of verified PA96 fictional stage."""
from pathlib import Path
import bpy,bmesh,math,json,hashlib,os,struct
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
r=Path.cwd();pack=r/'pack';work=r/'work';pack.mkdir(exist_ok=True);work.mkdir(exist_ok=True);p=r.parent
base=Path(os.environ.get('PA103_BASE_BLEND',str(p/'PA96-treepit-detail/pack/PA96-TreePit-editable.blend')))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(base)=='4e76975c31daecf4c8341db2c67b92d8f6affd855130ce75ba2fdce49d23502a'
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;s.frame_set(2);bpy.context.view_layer.update()
target=next(o for o in bpy.data.objects if o.name=='Tree pit rim grate | Matte cast iron');oldmesh=target.data;assert len(oldmesh.vertices)==144 and len(oldmesh.polygons)==108 and len(oldmesh.materials)==1
soil=bpy.data.objects['PA96 local non-tiled leaf bed']
def objhash(o):
 arr=[o.type.encode(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str(o.parent.name if o.parent else '').encode()]
 if o.type=='MESH':
  m=o.data;vv=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',vv);loops=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',loops);arr.extend([vv.tobytes(),loops.tobytes()])
  for u in m.uv_layers:
   a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);arr.append(a.tobytes())
  arr.append(str([x.material.name if x.material else ''for x in o.material_slots]).encode())
 return hashlib.sha256(b''.join(arr)).hexdigest()
original={o.name:objhash(o)for o in bpy.data.objects}
orig_source_data_sha=objhash(target)
def comps(m):
 # Independent connected components. Canonical vertex and facet coordinates/material flags avoid index churn.
 adj={v.index:set()for v in m.vertices}
 for e in m.edges:a,b=e.vertices;adj[a].add(b);adj[b].add(a)
 vc=set(adj);res=[]
 while vc:
  u=min(vc);stack=[u];seen={u};vc.remove(u)
  while stack:
   a=stack.pop()
   for b in adj[a]&vc:vc.remove(b);seen.add(b);stack.append(b)
  fs=[p for p in m.polygons if set(p.vertices)<=seen]
  pts=[tuple(float(x)for x in m.vertices[i].co)for i in seen]
  mid=tuple((min(v[i]for v in pts)+max(v[i]for v in pts))*.5 for i in range(3))
  ff=[{'coords':tuple(tuple(float(x)for x in m.vertices[k].co)for k in p.vertices),'mat':p.material_index,'smooth':p.use_smooth}for p in fs]
  digest=hashlib.sha256(repr((sorted(pts),sorted(ff,key=lambda q:repr(q)))).encode()).hexdigest()
  res.append({'verts':seen,'center':mid,'bounds_min':tuple(min(v[i]for v in pts)for i in range(3)),'bounds_max':tuple(max(v[i]for v in pts)for i in range(3)),'canonical_sha256':digest,'faces':len(fs)})
 return sorted(res,key=lambda a:a['center'][0])
orig=comps(oldmesh);assert len(orig)==18 and all(len(x['verts'])==8 and x['faces']==6 for x in orig)
west=[x for x in orig if -17.1<x['center'][0]<-14.9];others=[x for x in orig if x not in west];assert len(west)==6 and len(others)==12
ground=BVHTree.FromPolygons([soil.matrix_world@v.co for v in soil.data.vertices],[list(p.vertices)for p in soil.data.polygons])
def groundz(x,y):
 q,_,_,_=ground.ray_cast(Vector((x,y,.5)),Vector((0,0,-1)),1.0)
 assert q is not None
 return float(q.z)
# Retain original 12 other decorative boxes byte-coordinate/face order/material/smoothing equivalent.
keep_idx=sorted(set(range(len(oldmesh.vertices)))-set.union(*(set(x['verts'])for x in west)))
mapidx={i:j for j,i in enumerate(keep_idx)};keepfaces=[f for f in oldmesh.polygons if set(f.vertices)<=set(keep_idx)]
kept=bpy.data.meshes.new(oldmesh.name+' · retained12 copies');kept.from_pydata([tuple(oldmesh.vertices[i].co)for i in keep_idx],[],[tuple(mapidx[k]for k in f.vertices)for f in keepfaces]);kept.materials.append(oldmesh.materials[0]);kept.update()
for a,b in zip(kept.polygons,keepfaces):a.use_smooth=b.use_smooth;a.material_index=b.material_index
new_others=comps(kept);assert [x['canonical_sha256']for x in new_others]==[x['canonical_sha256']for x in others]
target.data=kept
# Original mesh kept in source; only copied stage gets new target.
oldmesh.use_fake_user=True
cx,cy=-16.,-19.2;vertices=[];faces=[];smooth_flags=[];rec=[]
def rounded_rect(w,d,rad,n=6):
 ans=[]
 for sx,sy,a0 in [(1,-1,-90),(1,1,0),(-1,1,90),(-1,-1,180)]:
  # Points include each corner arc endpoints; intervening straight edges remain original footprint.
  for k in range(n):
   a=math.radians(a0+90*k/(n-1));ans.append((sx*(w/2-rad)+rad*math.cos(a),sy*(d/2-rad)+rad*math.sin(a)))
 return ans
for a in west:
 x,y,_=a['center'];mn=a['bounds_min'];mx=a['bounds_max'];w=mx[0]-mn[0];d=mx[1]-mn[1]
 assert abs(w-.20)<.00001 and abs(d-.22)<.00001
 pts=[groundz(x+dx,y+dy)for dx in np.linspace(-w*.5,w*.5,9)for dy in np.linspace(-d*.5,d*.5,9)]
 gmin,gmax=min(pts),max(pts);gmed=float(np.median(pts))
 top=gmax+.0028;bottom=gmin-.006
 # A cosmetic chamfer only; no actual grate holes/components or facility function.
 ring_specs=[(w-.0016,d-.0016,.0094,bottom),(w,d,.0102,top-.0020),(w-.0012,d-.0012,.0096,top-.0007),(w-.0036,d-.0036,.0084,top)]
 start=len(vertices);N=24
 for ww,dd,rad,z in ring_specs:
  pp=rounded_rect(ww,dd,rad);assert len(pp)==N
  vertices.extend((x-cx+dx,y-cy+dy,z)for dx,dy in pp)
 faces.append(tuple(start+i for i in range(N-1,-1,-1)));smooth_flags.append(False)
 for k in range(3):
  for i in range(N):
   j=(i+1)%N;faces.append((start+k*N+i,start+k*N+j,start+(k+1)*N+j,start+(k+1)*N+i));smooth_flags.append(True)
 faces.append(tuple(start+3*N+i for i in range(N)));smooth_flags.append(False)
 rec.append({'center_scene_xy':[x,y],'original_bounds':[list(mn),list(mx)],'original_center_soil_height':groundz(x,y),'original_bottom_minus_center_bed_m':mn[2]-groundz(x,y),'original_visible_top_minus_bed_min_median_max_m':[mx[2]-gmax,mx[2]-gmed,mx[2]-gmin],'ground_samples':len(pts),'soil_footprint_min_median_max_m':[gmin,gmed,gmax],'new_top_z_m':top,'new_bottom_z_m':bottom,'new_visible_top_minus_bed_min_median_max_m':[top-gmax,top-gmed,top-gmin],'new_bottom_below_all_ground_sample_min_m':gmin-bottom,'outer_xy_footprint_unchanged':True,'rounded_outer_radius_m':.0102,'chamfer_height_m':.0020})
m=bpy.data.meshes.new('PA103 six cosmetic flush edge pads mesh');m.from_pydata(vertices,[],faces);m.materials.append(oldmesh.materials[0]);m.update()
for poly,f in zip(m.polygons,smooth_flags):poly.use_smooth=f
coll=bpy.data.collections.new('PA103 · six local cosmetic edge pads');s.collection.children.link(coll);o=bpy.data.objects.new('PA103 six low rounded decorative caps',m);coll.objects.link(o);o.location=(cx,cy,0);bpy.context.view_layer.update()
m.calc_loop_triangles();assert all(objhash(bpy.data.objects[n])==v for n,v in original.items()if n!=target.name)
# Standalone local model and Blender object-only library. Full revised scene is for local verification, not included in delivery.
o.location=(0,0,0);bpy.context.view_layer.update();bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(pack/'PA103-CosmeticCapsOnly.glb'),export_format='GLB',use_selection=True,export_materials='EXPORT',export_yup=True,export_texcoords=True)
bpy.data.libraries.write(filepath=str(pack/'PA103-CosmeticCapsOnly.blend'),datablocks={o},fake_user=True,compress=True)
o.location=(cx,cy,0);bpy.context.view_layer.update();assert all(objhash(bpy.data.objects[n])==v for n,v in original.items()if n!=target.name)
res={'identification':{'original_source_script':'PA47 source/build.py originally constructs six decorative boxes per tree pit (not functional structure)','name':target.name,'original_count':18,'modified_count':6,'retained_count':12,'note':'Original bottoms already below new PA96 bed, so this is perceived float from exposed sharp black sides, not actual geometric levitation.'},'source_scene_sha256':sha(base),'source_target_original_object_hash':orig_source_data_sha,'all_other_original_object_hashes':{k:v for k,v in original.items()if k!=target.name},'old_and_retained_non_west_components_identical_sha':[x['canonical_sha256']for x in others],'new_caps_triangles':len(m.loop_triangles),'new_caps_vertices':len(m.vertices),'changed_cap_contact':rec,'new_and_old_same_original_material':oldmesh.materials[0].name,'no_original_tree_soil_curb_or_other_material_changes':True}
(pack/'local-contact-and-retained-components.json').write_text(json.dumps(res,indent=2))
s.render.use_border=False;s.render.use_crop_to_border=False
bpy.ops.wm.save_as_mainfile(filepath=str(work/'PA103-treepit-review-copy.blend'),compress=True)
# Real local render: original PA96 camera, resolution, frame 2, lighting and 48 samples.
# Render border corresponds to full-image crop x [0,440), y [280,630).
s.render.use_border=True;s.render.use_crop_to_border=True;s.render.border_min_x=0.;s.render.border_max_x=.440001;s.render.border_min_y=.100001;s.render.border_max_y=.600001;s.render.filepath=str(pack/'02-after-local-render.jpg')
bpy.ops.render.render(write_still=True)
