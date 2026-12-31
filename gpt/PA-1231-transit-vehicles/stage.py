"""Photographic scale-reference context. Static scenery only; no game integration."""
import bpy,json,math,hashlib,sys,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend'
names=['Harbor-Teal-City-Bus','Sage-Cream-Microvan']
def makecol(n):
 c=bpy.data.collections.new(n);bpy.context.scene.collection.children.link(c);return c
def add(p,name,loc=(0,0,0),rot=0):
 S=bpy.context.scene;before=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(p));new=[o for o in S.objects if o not in before];obs=[o for o in new if o.type=='MESH'];M=Matrix.Translation(Vector(loc))@Matrix.Rotation(math.radians(rot),4,'Z')
 c=makecol(name)
 for o in obs:
  w=o.matrix_world.copy();o.parent=None;o.matrix_world=M@w
  for z in list(o.users_collection):z.objects.unlink(o)
  c.objects.link(o);o.name=name+' / '+o.name
 for o in new:
  if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
 return obs,c
def bounds(obs):
 n=np.array([tuple(o.matrix_world@Vector(v)) for o in obs for v in o.bound_box]);return [n.min(0).tolist(),n.max(0).tolist()]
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
poses=[(names[0],(-15.2,4.05),-90),(names[1],(-24.6,4.05),-90)]
for n,(x,y),rot in poses:
 z,o=ground(x,y);loc=(x,y,z+.003)
 a,c=add(R/'models'/f'{n}-LOD0.glb','PA60_NEAR / '+n,loc,rot);staged+=a
 rec[n]={'center':list(loc),'support':o,'bounds':bounds(a),'rotation':rot}
bpy.context.view_layer.update()
for o in before_obs:assert signed(o)==orig[o.name]
photo=makecol('PA60 / photography')
def camera(name,p,t,l):
 d=bpy.data.cameras.new(name);d.lens=l;d.clip_start=.05;d.clip_end=280;o=bpy.data.objects.new(name,d);photo.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
cams=[camera('01 • Street from front',(-31.3,-6.5,4.30),(-18.6,4.7,1.68),32),camera('02 • Opposite side',(-6.5,-5.2,3.7),(-17.7,4.6,1.55),31)]
S.camera=cams[0];S.render.engine='CYCLES';S.cycles.use_denoising=False;S.cycles.samples=48;S.cycles.max_bounces=6;S.cycles.sample_clamp_indirect=2.0;S.render.resolution_x=1120;S.render.resolution_y=700;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
l=bpy.data.lights.new('Soft broad photographic sky highlights','AREA');l.energy=520;l.color=(.90,.95,1);l.shape='RECTANGLE';l.size=12;l.size_y=5;o=bpy.data.objects.new(l.name,l);photo.objects.link(o);o.location=(-18,-2,8.5);o.rotation_euler=(Vector((-17,4.8,1.5))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(R/'Transit-PhotoContext.blend'),compress=True)
(R/'stage-placement.json').write_text(json.dumps({'previous_stage_sha256':hashlib.sha256(P.read_bytes()).hexdigest(),'previous_stage_objects_unchanged':len(orig),'placements':rec,'static_context_only':True},indent=2,ensure_ascii=False))
