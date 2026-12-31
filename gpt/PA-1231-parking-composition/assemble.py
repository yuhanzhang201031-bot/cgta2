"""Static fictional civilian artwork composition. Existing background linked relatively, four existing licensed art parts placed independently. No physical/traffic/nav/game functionality."""
from pathlib import Path
import bpy,json,numpy as np,math,hashlib,os,collections
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent;ROOT=R.parent
BASE=ROOT/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend';base_hash='4c4ababb099a246b35b1c9a283118c0b8713f9eac1cab7bffba72f4d361f4be9'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();assert sha(BASE)==base_hash
inputs=json.loads((R/'input-asset-inspection.json').read_text());info=json.loads((R/'base-collections.json').read_text())
# Artistic parking positions only; no driving paths, traffic behavior or real-world geography.
plan={'bus':{'xy':[-15.2,4.08],'yaw':-90,'label':'Harbor Teal bus / PA136 far'},'cargo':{'xy':[-25.7,4.09],'yaw':-90,'label':'Slate Parcel panel van / PA116 near'},'micro':{'xy':[-25.1,-4.75],'yaw':90,'label':'Sage Cream microvan / PA144 light near'},'bike':{'xy':[-29.0,7.02],'yaw':0,'label':'PA80 cycle and stand / one complete asset'}}
for key in plan:
 a=inputs[key];p=ROOT/a['relative_path'];assert sha(p)==a['sha256']
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
f=R/'PA154-parked-street-art.blend'
# Establish this document's URL, so the base collection is genuinely linked with a relative path.
bpy.ops.wm.save_as_mainfile(filepath=str(f),compress=True)
with bpy.data.libraries.load(str(BASE),link=True,relative=True) as (data_from,data_to):
 data_to.collections=[x['name'] for x in info['collections']];data_to.worlds=[info['world']]
 for n in data_to.collections:assert n in data_from.collections
for c in data_to.collections:S.collection.children.link(c)
S.world=data_to.worlds[0];S.frame_set(1);bpy.context.view_layer.update()
old_mesh=[o for o in S.objects if o.type=='MESH'];assert len(old_mesh)==501
assert all(o.library and o.library.filepath for o in old_mesh)
# Source signature only for independent proof, not a duplicate of model bytes.
def own_fp(o):
 a=np.array(o.matrix_world,dtype='<f4').tobytes();return hashlib.sha256(a+o.data.name.encode()+str(len(o.data.vertices)).encode()+str(len(o.data.polygons)).encode()).hexdigest()
before={o.name:own_fp(o) for o in old_mesh}
def vertices(o):
 a=np.empty(len(o.data.vertices)*3,dtype=np.float64);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);M=np.array(o.matrix_world);return a@M[:3,:3].T+M[:3,3]
def box(pts):return [pts.min(0).tolist(),pts.max(0).tolist()]
def mat_for_pose(xy,yaw,z=0):return Matrix.Translation(Vector((*xy,z)))@Matrix.Rotation(math.radians(yaw),4,'Z')
def transform_bbox(b,T):
 a=np.array([tuple(T@Vector((x,y,z))) for x in [b[0][0],b[1][0]] for y in [b[0][1],b[1][1]] for z in [b[0][2],b[1][2]]]);return np.array([a.min(0),a.max(0)])
def base_surface(x,y):
 dep=bpy.context.evaluated_depsgraph_get();hit,p,n,idx,o,M=S.ray_cast(dep,Vector((float(x),float(y),5.0)),Vector((0,0,-1)),distance=7)
 assert hit,('art support missing',x,y)
 # Base only: every pose footprint scanned before all four local collections exist.
 assert o in old_mesh,(x,y,o.name)
 return {'x':float(x),'y':float(y),'height':float(p.z),'source_mesh':o.name}
records={}
# Plan and verify supports against only the background, before any new mesh can hide it.
for key,pose in plan.items():
 T=mat_for_pose(pose['xy'],pose['yaw']);bb=transform_bbox(inputs[key]['bounds'],T)
 grid=[];nx=11 if key=='bus' else 7
 for x in np.linspace(bb[0,0]+.03,bb[1,0]-.03,nx):
  for y in np.linspace(bb[0,1]+.03,bb[1,1]-.03,7):grid.append(base_surface(x,y))
 base_center=base_surface(*pose['xy']);g=base_center['height']
 heights=np.array([x['height'] for x in grid]);assert heights.max()-heights.min()<.045,(key,base_center,heights.min(),heights.max())
 assert g<.25 and heights.max()<.25,(key,'scenery occupied art footprint')
 if key=='bike':assert g>.08
 else:assert abs(g)<.03
 wheels=[]
 for z in inputs[key]['objects']:
  n=z['name'].lower()
  if ((key in ['bus','micro'] and 'wheel_' in n) or (key=='cargo' and n.endswith('_tyre'))):
   a=np.array(z['bounds']);center=np.mean(a,axis=0);center[2]=a[0,2];q=T@Vector(center.tolist());support=base_surface(q.x,q.y)
   wheels.append({'source_object':z['name'],'local_base_z':float(center[2]),'art_contact_center_xy':[q.x,q.y],'background_support_z':support['height'],'support':support['source_mesh']})
 if key!='bike':assert len(wheels)==4
 # tiny renderer-depth separation only for whole model base from the source ground.
 render_z=g+.003 if key!='bike' else g+.003
 assert all(abs(w['local_base_z']+render_z-w['background_support_z'])<.025 for w in wheels),(key,wheels)
 for w in wheels:w['contact_gap_art_units']=w['local_base_z']+render_z-w['background_support_z']
 B=bb.copy();B[:,2]+=render_z
 records[key]={'source':inputs[key]['relative_path'],'sha256':inputs[key]['sha256'],'art_translation':[pose['xy'][0],pose['xy'][1],render_z],'yaw_z_degrees':pose['yaw'],'scale':[1,1,1],'predicted_bbox':B.tolist(),'base_support_center':base_center,'base_support_grid':grid,'support_height_minmax':[float(heights.min()),float(heights.max())],'wheel_ground_samples':wheels}
# Conservative bounding boxes ensure separate art clusters don't intersect. No runtime collision system.
gaps=[]
for i,a in enumerate(plan):
 for b in list(plan)[i+1:]:
  A=np.array(records[a]['predicted_bbox']);B=np.array(records[b]['predicted_bbox']);gap=np.maximum(np.maximum(A[0]-B[1],B[0]-A[1]),0.)
  assert np.any(gap[:2]>.25),(a,b,gap)
  gaps.append({'pair':[a,b],'horizontal_AABB_separation_art_units':gap[:2].tolist()})
def make_collection(name):
 c=bpy.data.collections.new(name);S.collection.children.link(c);return c
for key,pose in plan.items():
 path=ROOT/inputs[key]['relative_path'];prev=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(path));bpy.context.view_layer.update();new=[o for o in S.objects if o not in prev];obs=[o for o in new if o.type=='MESH']
 assert len(obs)==len(inputs[key]['objects']),(key,len(obs))
 c=make_collection('PA154 / '+pose['label']);root=bpy.data.objects.new('PA154 root / '+key,None);c.objects.link(root);root.empty_display_type='PLAIN_AXES'
 mats={o.name:o.matrix_world.copy() for o in obs};points0=np.concatenate([vertices(o) for o in obs]);T=mat_for_pose(pose['xy'],pose['yaw'],records[key]['art_translation'][2]);root.matrix_world=T
 for o in obs:
  W=mats[o.name];o.parent=root;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_basis=W
  old_name=o.name
  for q in list(o.users_collection):q.objects.unlink(o)
  c.objects.link(o);o.name='PA154 '+key+' | '+old_name
 for o in new:
  if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
 bpy.context.view_layer.update();a=np.concatenate([vertices(o) for o in obs]);pred=points0@np.array(T)[:3,:3].T+np.array(T)[:3,3]
 err=float(np.max(np.abs(pred-a)));assert err<1e-5,(key,err)
 for o in obs:o.data.calc_loop_triangles()
 records[key].update({'actual_transformed_bbox':box(a),'actual_mesh_objects':len(obs),'triangles':sum(len(o.data.loop_triangles) for o in obs),'max_world_transform_delta_art_units':err,'collection':c.name,'editable_parent':root.name,'source_local_geometry_not_edited':True})
 for child in obs:
  if child.data.materials:assert all(m is not None for m in child.data.materials)
bpy.context.view_layer.update();assert {o.name:own_fp(o) for o in old_mesh}==before
photo=make_collection('PA154 / two new photographic viewpoints')
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(name,p,t,l):
 d=bpy.data.cameras.new(name);d.lens=l;d.clip_start=.05;d.clip_end=300;o=bpy.data.objects.new(name,d);photo.objects.link(o);o.location=p;aim(o,t);return o
cams=[
 camera('PA154 01 broad exterior',(-6.0,-12.3,6.5),(-19.2,4.7,1.75),25),
 camera('PA154 02 door and shop perspective',(-32.0,1.25,2.65),(-25.7,6.25,1.2),27),
 camera('PA154 03 opposing curb microvan detail',(-20.0,-1.8,2.55),(-25.0,-4.75,.98),30)]
S.camera=cams[0]
# New photograph light, no vehicle light animation. Preserve existing linked stage daylight.
ld=bpy.data.lights.new('PA154 gentle overhead sky fill','AREA');ld.energy=320;ld.color=(.92,.95,1);ld.shape='RECTANGLE';ld.size=16;ld.size_y=8;light=bpy.data.objects.new(ld.name,ld);photo.objects.link(light);light.location=(-20,-2,10);aim(light,(-18,4.2,1.5))
S.render.engine='CYCLES';S.cycles.samples=52;S.cycles.use_denoising=False;S.cycles.seed=154;S.cycles.max_bounces=7;S.cycles.sample_clamp_indirect=2.0;S.render.threads_mode='FIXED';S.render.threads=3;S.render.resolution_x=1480;S.render.resolution_y=920;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
# Local GLB textures imported into local mesh data remain packed. Linked base stays external.
bpy.ops.file.pack_all();bpy.ops.file.make_paths_relative()
bpy.ops.wm.save_as_mainfile(filepath=str(f),compress=True)
linked=[x.filepath for x in bpy.data.libraries];assert len(linked)==1 and linked[0].startswith('//'),linked
records2={'background_relative_path':str(BASE.relative_to(ROOT)),'background_sha256':base_hash,'background_link_in_blend':linked[0],'background_mesh_count_unchanged':len(before),'local_collections':records,'pair_clearance_checks':gaps,'current_model_count_added':0,'asset_instances':4,'art_review_revision':'Moved bus away from painted crosswalk, placed small van nearer opposing curb; initial camera and visual cropping rejected. Compared existing backdrop without geometry or material changes.','static_art_only':True,'cameras':[{'name':o.name,'position':list(o.location),'rotation_euler':list(o.rotation_euler),'lens':o.data.lens} for o in cams]}
(R/'placement-and-relative-link.json').write_text(json.dumps(records2,indent=2,ensure_ascii=False))
print('ASSEMBLY_PASS',linked,[(k,v['actual_mesh_objects'],v['support_height_minmax']) for k,v in records.items()],flush=True)
