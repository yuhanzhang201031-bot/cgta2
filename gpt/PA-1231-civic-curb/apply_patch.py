from pathlib import Path
import bpy,hashlib,json,struct,math,shutil
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
P=Path(__file__).resolve().parent
base=P.parent/'PA-107-Rill-detail/work/PA107-local-assembled.blend'
prior=P.parent/'PA-107-Rill-detail/output/02-after-same-camera.jpg';source=P/'Stone-edge-face-patch.blend'
expected={'PA107 source scene':'02d07097955ac284536a99f6587eff60c9a5b44a6bcb17812b5cf9198f80de87','PA107 rendered image':'fada137d594b22c96c4f753d9f13db7920e7d54056fe8fe0039e11119f045cc7'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(base)==expected['PA107 source scene'] and sha(prior)==expected['PA107 rendered image']
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;cam=s.camera
oldobjects=list(s.objects);oldmats=list(bpy.data.materials);oldimages=list(bpy.data.images)
def norm(v):
 if isinstance(v,(str,int,bool)):return v
 if isinstance(v,float):return round(v,7)
 try:return [norm(a) for a in v]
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
 return {'objects':{o.name:obj_sig(o) for o in oldobjects},'materials':{m.name:nodes(m.node_tree) for m in oldmats},'images':{i.name:hashlib.sha256(bytes(i.packed_file.data)).hexdigest() if i.packed_file else None for i in oldimages if i.source=='FILE'},'world':nodes(s.world.node_tree),'render':{'camera':cam.name,'renderer':s.render.engine,'x':s.render.resolution_x,'y':s.render.resolution_y,'samples':s.cycles.samples,'seed':s.cycles.seed,'view':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'percentage':s.render.resolution_percentage}}
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()
pre=snapshot();before=digest(pre)
assert pre['render']['x']==1360 and pre['render']['y']==820 and pre['render']['samples']==36 and pre['render']['seed']==91
with bpy.data.libraries.load(str(source),link=True) as (a,b):b.collections=['PA134 | original curb visible-face decor only']
patch=b.collections[0];assert patch.library
c=bpy.data.collections.new('PA134 | removable co-planar visual face');s.collection.children.link(c)
o=bpy.data.objects.new('PA134 face-art collection instance',None);c.objects.link(o);o.instance_type='COLLECTION';o.instance_collection=patch
bpy.context.view_layer.update();g=bpy.context.evaluated_depsgraph_get()
def bounds(p):return [[min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)]]
def pts(o,M=None):return [(o.matrix_world if M is None else M)@Vector(v) for v in o.bound_box]
bb=bounds([p for q in patch.all_objects if q.type=='MESH' for p in pts(q,o.matrix_world@q.matrix_world)])
assert bb[0][0]>-8 and bb[0][2]>-.08 and bb[1][2]<.008
def overlap(a,b):return all(a[0][i]<=b[1][i] and b[0][i]<=a[1][i] for i in range(3))
def tree(obj,M):
 obj.data.calc_loop_triangles();return BVHTree.FromPolygons([M@v.co for v in obj.data.vertices],[tuple(t.vertices) for t in obj.data.loop_triangles],all_triangles=True)
part=[(q,tree(q,o.matrix_world@q.matrix_world),bounds(pts(q,o.matrix_world@q.matrix_world))) for q in patch.all_objects if q.type=='MESH']
broad=[];cross=[]
for a in oldobjects:
 if a.type!='MESH':continue
 B=bounds(pts(a))
 if not overlap(B,bb):continue
 broad.append(a.name);T=tree(a,a.matrix_world)
 for q,t,Q in part:
  if overlap(B,Q):
   n=len(T.overlap(t))
   if n:cross.append((a.name,q.name,n))
# If exact art surfaces intersect, no patch adopted without inspection.
assert not cross
assert digest(snapshot())==before
w,h=1360,820
ranges=[[-66,-53],[-49,-42.20000076293945]]
P2=[]
for ymin,ymax in ranges:
 uv=[]
 for y,z in [(ymin,-.079),(ymax,-.079),(ymax,.007),(ymin,.007)]:
  q=world_to_camera_view(s,cam,Vector((-7.9955,y,z)));uv.append([q.x,1-q.y])
 P2.append(uv)
# Ray samples from prior exact geometry and same projection. Only select damaged spans.
orig=json.loads((P/'edge-ray-samples.json').read_text());new=[]
f=cam.data.view_frame(scene=s);l=min(x.x for x in f);r=max(x.x for x in f);bottom=min(x.y for x in f);top=max(x.y for x in f);z=f[0].z
for q in orig:
 if not any(a<=q['sample_y']<=b for a,b in ranges) or q['edge_z'] not in [-.04,-.012]:continue
 px,py=q['pixel'];u=(px+.5)/w;v=1-(py+.5)/h
 p=cam.matrix_world@Vector((l+(r-l)*u,bottom+(top-bottom)*v,z))
 hit,loc,n,i,obj,mat=s.ray_cast(g,cam.location,(p-cam.location).normalized())
 new.append({'old':q,'new_object':obj.name if hit else None,'new_art_instance':bool(hit and obj.library is not None and obj.name.startswith('Visual coping face')),'new_hit':list(loc) if hit else None})
result={'source_files':expected,'patch_blend_sha256':sha(source),'source_fingerprint_before_and_after':before,'old_object_count':len(oldobjects),'old_mesh_count':sum(o.type=='MESH' for o in oldobjects),'old_material_count':len(oldmats),'old_image_count':len(oldimages),'original_camera_matrix':pre['objects'][cam.name]['matrix'],'render':pre['render'],'patch_bounds':bb,'broad_overlap_candidates':broad,'actual_surface_crossings':cross,'original_projection_target_polygons':P2,'original_zfight_ray_samples_retested':new,'art_hit_count':sum(a['new_art_instance'] for a in new),'source_art_before_after_equal':True,'note':'Original shared plane is unchanged; added offset decorative outer surface only, not a physical curb or road geometry correction.'}
(P/'placement.json').write_text(json.dumps(result,indent=2));shutil.copyfile(prior,P/'01-before-exact.jpg')
# Do not save/copy the assembled base scene. Only new standalone patch is delivered.
s.render.filepath=str(P/'02-after-same-camera.jpg');s.render.threads_mode='FIXED';s.render.threads=4
bpy.ops.render.render(write_still=True)
assert digest(snapshot())==before
print('DONE')
