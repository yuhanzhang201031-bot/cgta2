"""Only photographic staging of independently exported static objects. No game integration."""
import bpy,json,math,hashlib,sys,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
R=Path(__file__).resolve().parent;B=R.parent;P=B/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend'
names=['Willow-Petrol-SUV','Mica-Silver-MPV','Redwood-Parked-Bicycle']
def makecol(n):
 c=bpy.data.collections.new(n);bpy.context.scene.collection.children.link(c);return c
def add(p,name,loc=(0,0,0),rot=0,col=None):
 S=bpy.context.scene;before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(p));new=[o for o in S.objects if o not in before];obs=[o for o in new if o.type=='MESH'];M=Matrix.Translation(Vector(loc))@Matrix.Rotation(math.radians(rot),4,'Z')
 c=col or makecol(name)
 for o in obs:
  w=o.matrix_world.copy();o.parent=None;o.matrix_world=M@w
  for z in list(o.users_collection):z.objects.unlink(o)
  c.objects.link(o);o.name=name+' / '+o.name
 for o in new:
  if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
 return obs,c
def bounds(obs):
 n=np.array([tuple(o.matrix_world@Vector(v)) for o in obs for v in o.bound_box]);return [n.min(0).tolist(),n.max(0).tolist()]
# Source PA31 is reused only for a scale-reference photograph. No source changes.
bpy.ops.wm.open_mainfile(filepath=str(P));bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
S.frame_set(1);bpy.context.view_layer.update()
before_obs=[o for o in S.objects if o.type=='MESH'];d=bpy.context.evaluated_depsgraph_get()
def ground(x,y):
 h,p,n,i,o,M=S.ray_cast(d,Vector((x,y,.65)),Vector((0,0,-1)),distance=1)
 if not h:raise RuntimeError(('no ground',x,y))
 return p.z,o.name
def signed(o):return hashlib.sha256(np.array(o.matrix_world,dtype='<f4').tobytes()+o.data.name.encode()+str(len(o.data.vertices)).encode()).hexdigest()
orig={o.name:signed(o) for o in before_obs}
rec={};staged=[]
# Positions kept along the curb of the pre-existing fictional civic storefront, with
# adequate visual gaps. Coordinate references are this artwork only.
poses=[(names[0],(-21.35,4.18),-90),(names[1],(-14.60,4.18),-90),(names[2],(-23.45,6.90),90)]
for n,(x,y),rot in poses:
 z,o=ground(x,y)
 a,c=add(R/'models'/f'{n}-LOD0.glb','PHOTO / '+n,(x,y,z+.003),rot);staged+=a;rec[n]={'center':[x,y,z+.003],'support':o,'bounds':bounds(a),'rotation':rot}
z,ob=ground(-25.35,6.90);a,c=add(R/'models/Decorative-Cycle-Stand.glb','PHOTO / Cycle stand',(-25.35,6.90,z+.003),0);staged+=a;rec['Cycle stand']={'center':[-25.35,6.90,z+.003],'support':ob,'bounds':bounds(a),'rotation':0}
# Source road geometry is never edited. A simple original small visual prop
# behind the bike represents a generic support stand for photographic readability.
bpy.context.view_layer.update()
for o in before_obs:assert signed(o)==orig[o.name]
photo=makecol('PA53 / photography')
def camera(name,p,t,l):
 d=bpy.data.cameras.new(name);d.lens=l;d.clip_start=.05;d.clip_end=280;o=bpy.data.objects.new(name,d);photo.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
cams=[camera('01 • Parked family vehicles and storefront',(-28.8,-5.7,4.35),(-18.3,5.2,1.70),30),camera('02 • Bicycle curb-level and paint detail',(-28.5,3.4,2.00),(-23.8,6.60,.82),37),camera('03 • Opposite rear-quarter street view',(-8.2,-5.3,3.5),(-18.3,4.7,1.22),30)]
S.camera=cams[0];S.render.engine='CYCLES';S.cycles.use_denoising=False;S.cycles.samples=48;S.cycles.max_bounces=7;S.cycles.sample_clamp_indirect=2.2;S.render.resolution_x=1240;S.render.resolution_y=775;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
# Add a broad, low-intensity sky reflection fill above the frontage for paint read,
# not headlights or any animation. Actual PA31 daylight and city geometry retained.
l=bpy.data.lights.new('Soft photographic upper-sky highlights','AREA');l.energy=450;l.color=(.85,.93,1);l.shape='RECTANGLE';l.size=8;l.size_y=5;o=bpy.data.objects.new(l.name,l);photo.objects.link(o);o.location=(-20,-2,8.5);o.rotation_euler=(Vector((-18,4.8,1.0))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(R/'Street-Vehicle-PhotoContext.blend'),compress=True)
(R/'stage-placement.json').write_text(json.dumps({'previous_stage_sha256':hashlib.sha256(P.read_bytes()).hexdigest(),'previous_stage_objects_unchanged':len(orig),'placements':rec,'static_context_only':True},indent=2,ensure_ascii=False))
