"""PA99 independent fictional civilian backdrop visual correction.
No game, real geography or simulation. Exact archive references; all original PA91 objects untouched.
Use Blender --background --threads 4 --disable-autoexec -P revise_backdrop.py -- --root <existing archive parent> [--base <PA91 local scene>] [--preview|--no-render].
"""
from pathlib import Path
import bpy,hashlib,json,zipfile,struct,math,argparse,sys,itertools
from mathutils import Matrix,Vector
from bpy_extras.object_utils import world_to_camera_view
P=Path(__file__).resolve().parent;W=P/'work';O=P/'output';W.mkdir(exist_ok=True);O.mkdir(exist_ok=True)
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=P.parent);ap.add_argument('--base',type=Path);ap.add_argument('--preview',action='store_true');ap.add_argument('--no-render',action='store_true')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:]if '--'in sys.argv else [])
root=args.root.resolve();base_ref=json.loads((P/'base-reference.json').read_text())
base=args.base.resolve()if args.base else (root/base_ref['base_local_assembled_path']).resolve()
deps=json.loads((P/'dependencies.json').read_text());ins=json.loads((P/'source-inspection.json').read_text());layout=json.loads((P/'layout.json').read_text())
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
def sha(x):return hashlib.sha256(x).hexdigest()
srcbase=(root/base_ref['archive_path']).resolve();assert srcbase.is_relative_to(root) and fsha(srcbase)==base_ref['archive_sha256']
with zipfile.ZipFile(srcbase)as z:
 assert z.testzip() is None
 old=z.read(base_ref['before_member']);assert sha(old)==base_ref['before_sha256']
 (O/'01-before-PA91-original.jpg').write_bytes(old)
for row in deps:
 zpath=(root/row['archive_path']).resolve();assert zpath.is_relative_to(root)and fsha(zpath)==row['archive_sha256']
 with zipfile.ZipFile(zpath)as z:
  assert z.testzip()is None; b=z.read(row['member'])
 assert len(b)==row['glb_bytes']and sha(b)==row['glb_sha256']
 q=W/row['member'];q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(b)
# Verify PA91 prior dependency records are unchanged, not just the source of our new imports.
for r in base_ref['base_prior_dependency_records']:
 q=(root/r['archive_path']).resolve();assert q.is_relative_to(root)and fsha(q)==r['archive_sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;near=bpy.data.objects['PA91 pedestrian street view'];s.camera=near
bpy.context.preferences.filepaths.save_version=0
old_objects=list(s.objects);old_materials=list(bpy.data.materials);old_images=list(bpy.data.images)
old_names=set(o.name for o in old_objects)
def norm(v):
 if isinstance(v,(str,int,bool)): return v
 if isinstance(v,float):return round(v,7)
 try:return [norm(x)for x in v]
 except TypeError:return str(v)
def mh(mesh):
 h=hashlib.sha256()
 for v in mesh.vertices:h.update(struct.pack('3f',*v.co))
 for poly in mesh.polygons:
  h.update(struct.pack('I',len(poly.vertices)));h.update(struct.pack('I'*len(poly.vertices),*poly.vertices))
  h.update(struct.pack('I',poly.material_index))
 for uv in mesh.uv_layers:
  h.update(uv.name.encode()+b'\0')
  for v in uv.data:h.update(struct.pack('2f',*v.uv))
 return h.hexdigest()
def scene_nodes(nt):
 if nt is None:return None
 records=[]
 for n in nt.nodes:
  rec={'name':n.name,'type':n.bl_idname,'inputs':{}}
  for sk in n.inputs:
   if hasattr(sk,'default_value'):rec['inputs'][sk.identifier]=norm(sk.default_value)
  if hasattr(n,'image') and n.image is not None:rec['image']=n.image.name
  for k in ['operation','blend_type','interpolation','extension','distribution','sky_type','sun_elevation','sun_rotation','sun_disc','altitude','air_density','dust_density','ozone_density','vector_type','uv_map']:
   if hasattr(n,k):rec[k]=norm(getattr(n,k))
  if hasattr(n,'color_ramp'):rec['ramp']=[(e.position,list(e.color))for e in n.color_ramp.elements]
  records.append(rec)
 return {'nodes':records,'links':sorted([l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier]for l in nt.links)}
def ob_sig(o):
 d={'type':o.type,'matrix':norm(o.matrix_world),'parent':o.parent.name if o.parent else None,'hide_render':o.hide_render}
 if o.type=='MESH':
  d['mesh_sha']=mh(o.data);d['material_slots']=[m.name if m else '' for m in o.data.materials]
 if o.type=='CAMERA':
  d['data']={k:norm(getattr(o.data,k))for k in ['type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y','ortho_scale']}
 if o.type=='LIGHT':
  d['data']={k:norm(getattr(o.data,k))for k in ['type','energy','color','angle']}
 if o.instance_collection:d['instance_collection']=o.instance_collection.name
 return d
def state():
 return {'objects':{o.name:ob_sig(o)for o in old_objects},'materials':{m.name:scene_nodes(m.node_tree)for m in old_materials},'images':{i.name:sha(bytes(i.packed_file.data))if i.packed_file else None for i in old_images if i.source=='FILE'},'world':scene_nodes(s.world.node_tree),'settings':{'camera':near.name,'render_engine':s.render.engine,'x':s.render.resolution_x,'y':s.render.resolution_y,'percentage':s.render.resolution_percentage,'samples':s.cycles.samples,'seed':s.cycles.seed,'view':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'bounces':s.cycles.max_bounces,'transparent_bounces':s.cycles.transparent_max_bounces}}
pre=state();pre_hash=sha(json.dumps(pre,sort_keys=True,ensure_ascii=False).encode())
# Stored base fingerprint supports an equivalent re-built local PA91 visual scene, not arbitrary other .blend.
fingerprint_path=P/'base-visual-fingerprint.json'
if fingerprint_path.exists():
 ref=json.loads(fingerprint_path.read_text());assert ref['sha256']==pre_hash,'PA91 source scene differs'
else:
 assert fsha(base)==base_ref['base_local_assembled_sha256'],'Cannot establish new fingerprint of unapproved source'
 fingerprint_path.write_text(json.dumps({'sha256':pre_hash,'base_input_sha256':fsha(base),'original_object_count':len(old_objects),'original_mesh_count':sum(o.type=='MESH'for o in old_objects),'old_material_count':len(old_materials),'old_image_count':len(old_images),'camera':pre['objects'][near.name],'settings':pre['settings'],'note':'Complete original scene member fingerprints computed in script; compare before/after and require original fingerprint on rebuild.'},indent=2))
assert pre['settings']['x']==1360 and pre['settings']['y']==820 and pre['settings']['samples']==36
# Background support strips added outside PA91 display boundary. Existing stage is never cut or re-colored.
def box(name,bounds,mat,top,bottom):
 (x0,x1,y0,y1)=bounds
 v=[(x0,y0,bottom),(x1,y0,bottom),(x1,y1,bottom),(x0,y1,bottom),(x0,y0,top),(x1,y0,top),(x1,y1,top),(x0,y1,top)]
 f=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);s.collection.objects.link(o);o.data.materials.append(mat);o['display_only']=True;return o
stone=bpy.data.materials['PA91 soft limestone shared pavement'];support=bpy.data.materials['PA91 hidden underlay'];garden=bpy.data.materials['PA91 muted olive verge'];mulch=bpy.data.materials['PA91 bark-toned garden inset']
def bounds(obs):
 lo=[float('inf')]*3;hi=[-float('inf')]*3
 for o in obs:
  if o.type!='MESH':continue
  for v in o.data.vertices:
   q=o.matrix_world@v.co
   for i in range(3):lo[i]=min(lo[i],q[i]);hi[i]=max(hi[i],q[i])
 return [lo,hi]
def tri(obs):
 z=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();z+=len(o.data.loop_triangles)
 return z
def overlap(a,b):
 return min(a[1][0],b[1][0])-max(a[0][0],b[0][0])>1e-5 and min(a[1][1],b[1][1])-max(a[0][1],b[0][1])>1e-5
stage=[[-56,-72,-.69],[58,82,60]]
proof=[]
for row in deps:
 k=row['key'];d=layout[k];T=Matrix.Translation(d['translation'])@Matrix.Rotation(math.radians(d['yaw']),4,'Z')
 before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(W/row['member']));obs=list(set(s.objects)-before);bpy.context.view_layer.update()
 oldb=bounds(obs);oldtri=tri(obs);assert oldtri==ins[k]['triangles'];oldmat={o:mh(o.data)for o in obs if o.type=='MESH'}
 matrices={o:o.matrix_world.copy()for o in obs}
 rootob=bpy.data.objects.new('PA99 backdrop placement | '+k,None);s.collection.objects.link(rootob);rootob.matrix_world=T;rootob['source_sha']=row['glb_sha256'];rootob['display_only']=True
 for o in obs:
  if o.parent is None:o.parent=rootob;o.matrix_world=T@matrices[o]
 bpy.context.view_layer.update();bb=bounds(obs)
 residual=max(abs((T@matrices[o])[i][j]-o.matrix_world[i][j])for o in obs for i in range(4)for j in range(4));assert residual<1e-4 and tri(obs)==oldtri and all(mh(o.data)==v for o,v in oldmat.items())
 assert not overlap(bb,stage),(k,bb)
 for r in proof:assert not overlap(bb,r['placed_bounds']),(k,r['key'])
 # A short underlay and two sides of an apron, exact no-overlap at exterior footprint;
 # stage backdrop top is -.69; these pads are only for distant art contact.
 x0,y0,z0=bb[0];x1,y1,z1=bb[1]
 box('PA99 distant concealed base | '+k,(x0,x1,y0,y1),support,min(z0,-.001),-.69)
 # narrow border around original plinth, non-overlapping source geometry
 for q in [(x0-2.1,x0,y0-2.1,y1+2.1),(x1,x1+2.1,y0-2.1,y1+2.1),(x0,x1,y0-2.1,y0),(x0,x1,y1,y1+2.1)]:
  box('PA99 distant muted apron | '+k,q,stone,0,-.69)
 proof.append({'key':k,'placed_bounds':bb,'source_bounds':oldb,'triangles':oldtri,'mesh_count':len(oldmat),'geometry_hash_equal':True,'rigid_matrix_residual_max':residual,'outer_pad_only_outside_original_footprint':True,'source_sha':row['glb_sha256']})
# Only sparse re-use of original PA91 tree single linked collection, no new tree designs.
tree_spec=[(-80,-46,.64,17),(-67,-20,.64,72),(-66,46,.68,211)]
trees=[]
coll=bpy.data.collections['PA91 Maple original single linked geometry']
for idx,(x,y,scale,yaw)in enumerate(tree_spec):
 aabb=[[x-1.8,y-1.8,-.69],[x+1.8,y+1.8,.02]];assert not overlap(aabb,stage)
 for r in proof:assert not overlap(aabb,r['placed_bounds'])
 box('PA99 distant planting patch '+str(idx+1),(x-1.8,x+1.8,y-1.8,y+1.8),mulch,0,-.69)
 e=bpy.data.objects.new('PA99 linked distant maple '+str(idx+1),None);s.collection.objects.link(e);e.instance_type='COLLECTION';e.instance_collection=coll;e.location=(x,y,0);e.scale=(scale,)*3;e.rotation_euler.z=math.radians(yaw);trees.append({'name':e.name,'position':list(e.location),'display_scale':scale,'yaw':yaw})
bpy.context.view_layer.update()
post=state();post_hash=sha(json.dumps(post,sort_keys=True,ensure_ascii=False).encode());assert pre_hash==post_hash,'Original PA91 object, UV, material, image, camera or scene settings changed'
bpy.ops.file.pack_all()
post_after_pack=sha(json.dumps(state(),sort_keys=True,ensure_ascii=False).encode());assert pre_hash==post_after_pack
bpy.ops.wm.save_as_mainfile(filepath=str(W/'PA99-local-assembled.blend'),compress=True)
report={'base_sha256':fsha(base),'base_visual_fingerprint':pre_hash,'after_original_state_sha256':post_hash,'after_pack_old_state_sha256':post_after_pack,'original_objects_unchanged':len(old_objects),'original_mesh_count':sum(o.type=='MESH'for o in old_objects),'old_materials_unchanged':len(old_materials),'old_images_unchanged':len(old_images),'camera':pre['objects'][near.name],'settings':pre['settings'],'original_scene_bound_preserved':True,'new_distant_assets':proof,'distant_existing_designs':len(proof),'new_building_designs':0,'existing_tree_linked_instances_added':trees,'distant_asset_triangles':sum(x['triangles']for x in proof),'new_tree_expanded_triangles':tri(coll.objects)*len(trees),'new_pad_object_count':sum(o.name.startswith(('PA99 distant concealed base','PA99 distant muted apron','PA99 distant planting patch'))for o in s.objects),'notes':'Source PA91 art remains byte-identical; added independent existing distant assets outside original occupied stage bounds. No game or physical map semantics.'}
(O/'scene-proof.json').write_text(json.dumps(report,indent=2))
if args.no_render:sys.exit(0)
if args.preview:
 s.render.resolution_x=860;s.render.resolution_y=520;s.cycles.samples=8;s.render.filepath=str(W/'preview.jpg')
else:s.render.filepath=str(O/'02-after-same-camera.jpg')
bpy.ops.render.render(write_still=True)
