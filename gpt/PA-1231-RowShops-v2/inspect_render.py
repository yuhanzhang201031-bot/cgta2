import bpy,math,json,struct,hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
NAMES=['Rill','Loom','Aster','Harbor']
def glb(name,lod):return P/('near/'+name+'.glb' if lod=='near' else 'models/'+name+'-Far.glb')
def metrics(path,obs):
 oo=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@Vector(v) for o in oo for v in o.bound_box]
 lo=[min(p[k] for p in pts) for k in range(3)];hi=[max(p[k] for p in pts) for k in range(3)]
 b=path.read_bytes();j=json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]]);uri=[x['uri'] for x in j.get('images',[])+j.get('buffers',[]) if 'uri' in x]
 return dict(sha256=hashlib.sha256(b).hexdigest(),bytes=len(b),triangles=sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in oo),meshes=len(oo),bounds=[lo,hi],externalURI=uri)
def imported(name,lod,offset=0):
 before=set(bpy.data.objects);f=glb(name,lod);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.data.objects if o not in before]
 for o in obs:
  if o.parent is None:o.location.x+=offset
  o.name=name+' / '+o.name
 bpy.context.view_layer.update()
 return obs,metrics(f,obs)
def stage():
 S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=12;S.cycles.use_denoising=False;S.render.film_transparent=True
 S.render.image_settings.color_mode='RGBA';S.render.image_settings.file_format='PNG';S.view_settings.view_transform='AgX'
 S.world=bpy.data.worlds.new('Controlled light');S.world.use_nodes=True;b=S.world.node_tree.nodes['Background']
 sun=bpy.data.lights.new('Controlled light sun','SUN');u=bpy.data.objects.new(sun.name,sun);S.collection.objects.link(u);u.rotation_euler=Vector((-.65,.8,-1.55)).to_track_quat('-Z','Y').to_euler();sun.angle=math.radians(12)
 bpy.ops.object.camera_add();c=bpy.context.object;S.camera=c;c.data.type='ORTHO';c.data.clip_end=1500
 S.view_layers[0].use_pass_emit=True;S.use_nodes=True;nt=S.node_tree;nt.nodes.clear();rl=nt.nodes.new('CompositorNodeRLayers');comp=nt.nodes.new('CompositorNodeComposite');nt.links.new(rl.outputs['Image'],comp.inputs[0]);e=nt.nodes.new('CompositorNodeOutputFile');e.name='Emit';e.base_path=str(P/'emission');e.format.file_format='PNG';e.format.color_mode='RGBA';nt.links.new(rl.outputs['Emit'],e.inputs[0])
 return (S,c,b,sun)
def render(st,target,dir,scale,size,name,lod,dusk):
 S,c,b,sun=st;t=Vector(target);c.location=t+Vector(dir).normalized()*100;c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=scale
 b.inputs[0].default_value=(.15,.24,.40,1) if dusk else (.55,.64,.73,1);b.inputs[1].default_value=.42 if dusk else .86
 sun.energy=.23 if dusk else 2.38;sun.color=(.64,.78,1) if dusk else (1,.91,.79)
 S.render.resolution_x,S.render.resolution_y=size;S.render.resolution_percentage=100
 v='dusk' if dusk else 'day';S.render.filepath=str(P/v/(name+'-'+lod+'.png'))
 e=S.node_tree.nodes.get('Emit');e.mute=not dusk;e.file_slots[0].path=name+'-'+lod+'-emit-'
 bpy.ops.render.render(write_still=True)
meta={}
for name in NAMES:
 meta[name]={}
 for lod in ['near','far']:
  bpy.ops.wm.read_factory_settings(use_empty=True);obs,m=imported(name,lod);meta[name][lod]=m
  if lod=='near':
   lo,hi=map(Vector,m['bounds']);target=(lo+hi)/2;target.y=-.35;target.z=4.7
  st=stage()
  # full single module at matched angle; includes roof & sign, both daylight and dusk
  render(st,target,(.35,-1,.27),13.05,(560,620),name,lod,False)
  render(st,target,(.35,-1,.27),13.05,(560,620),name,lod,True)
(P/'geometry.json').write_text(json.dumps(meta,indent=2))
# Matched wide row proving actual independent LOD geometry, not moving camera.
for lod in ['near','far']:
 bpy.ops.wm.read_factory_settings(use_empty=True);data=[]
 for i,name in enumerate(NAMES):
  obs,m=imported(name,lod,(i-1.5)*6.8);data.append(m)
 st=stage()
 render(st,(0,-.4,4.18),(.37,-1,.38),33.6,(1060,640),'Row',lod,False)
 render(st,(0,-.4,4.18),(.37,-1,.38),33.6,(1060,640),'Row',lod,True)
 (P/('row-'+lod+'.json')).write_text(json.dumps(data,indent=2))
