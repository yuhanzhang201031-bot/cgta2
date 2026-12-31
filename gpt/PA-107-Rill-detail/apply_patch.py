"""PA107: actual same-camera scene proof. Import independent near sidewall art on original PA99 display copy.
This is a static visual inspection of the surface overlay on the existing far model that has the same exterior extents.
Do not overwrite original near/far assets or treat as formal runtime/LOD integration.
"""
from pathlib import Path
import bpy,hashlib,zipfile,json,struct,argparse,sys
from mathutils import Matrix
P=Path(__file__).resolve().parent;W=P/'work';O=P/'output'
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=P.parent);ap.add_argument('--base',type=Path);ap.add_argument('--preview',action='store_true');ap.add_argument('--no-render',action='store_true')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--'in sys.argv else []);root=args.root.resolve()
base_ref=json.loads((P/'base-reference.json').read_text())
def fs(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
sha=lambda x:hashlib.sha256(x).hexdigest()
base=args.base.resolve() if args.base else (root/base_ref['local_assembled_path']).resolve()
base_zip=root/base_ref['archive'];assert fs(base_zip)==base_ref['archive_sha256']
with zipfile.ZipFile(base_zip)as z:
 assert z.testzip()is None
 b=z.read(base_ref['original_before_member']);assert sha(b)==base_ref['original_before_sha256'];(O/'01-before-PA99-original.jpg').write_bytes(b)
# Existing older scene reference ZIPs and main Rill source are all unchanged, not duplicated.
for q in base_ref['PA99_older_source_dependency_records']+base_ref['PA91_source_dependency_records']:
 assert fs(root/q['archive_path'])==q['archive_sha256']
for r in json.loads((P/'dependencies.json').read_text()):
 assert fs(root/r['archive'])==r['archive_sha256']
patch=O/'Rill-Sidewall-Near-Decor.glb';pgeom=json.loads((O/'patch-geometry-proof.json').read_text());assert fs(patch)==pgeom['glb_sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
near=bpy.data.objects['PA91 pedestrian street view'];s.camera=near
oldobjects=list(s.objects);oldmats=list(bpy.data.materials);oldim=list(bpy.data.images)
def norm(v):
 if isinstance(v,(str,int,bool)):return v
 if isinstance(v,float):return round(v,7)
 try:return [norm(x)for x in v]
 except TypeError:return str(v)
def meshhash(m):
 h=hashlib.sha256()
 for v in m.vertices:h.update(struct.pack('3f',*v.co))
 for p in m.polygons:
  h.update(struct.pack('I',len(p.vertices)));h.update(struct.pack('I'*len(p.vertices),*p.vertices));h.update(struct.pack('I',p.material_index))
 for u in m.uv_layers:
  h.update(u.name.encode()+b'\0')
  for v in u.data:h.update(struct.pack('2f',*v.uv))
 return h.hexdigest()
def nodes(nt):
 if nt is None:return None
 rows=[]
 for n in nt.nodes:
  rec={'name':n.name,'type':n.bl_idname,'inputs':{}}
  for sk in n.inputs:
   if hasattr(sk,'default_value'):rec['inputs'][sk.identifier]=norm(sk.default_value)
  if hasattr(n,'image') and n.image:rec['image']=n.image.name
  for k in ['operation','blend_type','interpolation','extension','distribution','sky_type','sun_elevation','sun_rotation','sun_disc','altitude','air_density','dust_density','ozone_density','vector_type','uv_map']:
   if hasattr(n,k):rec[k]=norm(getattr(n,k))
  if hasattr(n,'color_ramp'):rec['ramp']=[(e.position,list(e.color))for e in n.color_ramp.elements]
  rows.append(rec)
 return {'nodes':rows,'links':sorted([l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier]for l in nt.links)}
def obj_sig(o):
 r={'type':o.type,'matrix':norm(o.matrix_world),'parent':o.parent.name if o.parent else None,'hide_render':o.hide_render}
 if o.type=='MESH':r.update(mesh_sha=meshhash(o.data),mats=[m.name if m else ''for m in o.data.materials])
 if o.type=='CAMERA':r['param']={k:norm(getattr(o.data,k))for k in ['type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y','ortho_scale']}
 if o.type=='LIGHT':r['param']={k:norm(getattr(o.data,k))for k in ['type','energy','color','angle']}
 if o.instance_collection:r['instance_collection']=o.instance_collection.name
 return r
def snapshot():
 return {'objects':{o.name:obj_sig(o)for o in oldobjects},
   'materials':{m.name:nodes(m.node_tree)for m in oldmats},'images':{i.name:sha(bytes(i.packed_file.data))if i.packed_file else None for i in oldim if i.source=='FILE'},
   'world':nodes(s.world.node_tree),'render':{'camera':near.name,'renderer':s.render.engine,'x':s.render.resolution_x,'y':s.render.resolution_y,'samples':s.cycles.samples,'seed':s.cycles.seed,'view':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'percentage':s.render.resolution_percentage}}
def digest(r):return sha(json.dumps(r,sort_keys=True,ensure_ascii=False).encode())
pre=snapshot();finger=digest(pre);refpath=P/'base-visual-fingerprint.json'
if refpath.exists():assert json.loads(refpath.read_text())['sha256']==finger,'Source scene differs from verified PA99'
else:
 assert fs(base)==base_ref['local_assembled_sha256']
 refpath.write_text(json.dumps({'sha256':finger,'source_local_sha256':fs(base),'original_objects':len(oldobjects),'original_mesh_count':sum(o.type=='MESH'for o in oldobjects),'camera':pre['objects'][near.name],'render':pre['render']},indent=2))
assert pre['render']['x']==1360 and pre['render']['y']==820 and pre['render']['samples']==36
# Patch is linked to the exact existing local root in the PA99 evidence scene, not changing old object geometry.
rill=bpy.data.objects['PA91 placement | shop-rill'];T=rill.matrix_world.copy()
def descendants(o):return [x for c in o.children for x in [c]+descendants(c)]
oldrill=[o for o in descendants(rill) if o.type=='MESH'];assert len(oldrill)==66
rill_sig={o.name:obj_sig(o)for o in oldrill}
def bounds(obs):
 lo=[float('inf')]*3;hi=[-float('inf')]*3
 for o in obs:
  if o.type!='MESH':continue
  for v in o.data.vertices:
   q=o.matrix_world@v.co
   for j in range(3):lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])
 return [lo,hi]
def tris(obs):
 z=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();z+=len(o.data.loop_triangles)
 return z
assert tris(oldrill)==5306
before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(patch));obs=list(set(s.objects)-before);bpy.context.view_layer.update()
oldb=bounds(obs);oldtri=tris(obs);assert oldtri==pgeom['triangles']
mi={o:o.matrix_world.copy()for o in obs};mh={o:meshhash(o.data)for o in obs if o.type=='MESH'}
q=bpy.data.objects.new('PA107 side-wall decorative overlay',None);s.collection.objects.link(q);q.parent=rill;q.matrix_world=T;q['near_only_art_candidate']=True;q['source_patch_sha']=pgeom['glb_sha256']
for o in obs:
 if o.parent is None:o.parent=q;o.matrix_world=T@mi[o]
bpy.context.view_layer.update()
err=max(abs(o.matrix_world[i][j]-(T@mi[o])[i][j])for o in obs for i in range(4)for j in range(4));assert err<1e-4 and tris(obs)==oldtri and all(meshhash(o.data)==v for o,v in mh.items())
assert all(obj_sig(o)==rill_sig[o.name]for o in oldrill)
post=digest(snapshot());assert post==finger,'Original visible scene changed'
bpy.ops.file.pack_all();afterpack=digest(snapshot());assert afterpack==finger
bpy.ops.wm.save_as_mainfile(filepath=str(W/'PA107-local-assembled.blend'),compress=True)
(O/'same-scene-proof.json').write_text(json.dumps({'original_base_sha256':fs(base),'old_object_count':len(oldobjects),'old_mesh_count':sum(o.type=='MESH'for o in oldobjects),'old_material_count':len(oldmats),'old_image_count':len(oldim),
 'old_state_before':finger,'old_state_after':post,'old_state_after_pack':afterpack,'render':pre['render'],'camera':pre['objects'][near.name],'existing_rill_far_original_triangles':tris(oldrill),'existing_rill_original_mesh_count':len(oldrill),'original_rill_mesh_fingerprints_equal':True,'patch_local_bounds':oldb,'patch_world_bounds':bounds(obs),'patch_triangles':oldtri,'rigid_error_max':err,'patch_mesh_count':len(mh),'note':'Evidence uses unchanged PA99 far Rill base because previous comparison did; original near source is separate and patch fits identical side-wall bounds; no runtime auto replacement.'},indent=2))
if args.no_render:sys.exit(0)
if args.preview:s.render.resolution_x=860;s.render.resolution_y=520;s.cycles.samples=8;s.render.filepath=str(W/'preview.jpg')
else:s.render.filepath=str(O/'02-after-same-camera.jpg')
bpy.ops.render.render(write_still=True)
