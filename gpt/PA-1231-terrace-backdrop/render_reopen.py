# Independent read-only reopen + matched-camera real art renders; load final removable layer.
import bpy,hashlib,json,struct,sys,argparse
from pathlib import Path
P=Path(__file__).resolve().parent;R=P.parent
D=json.loads((P/'dependencies.json').read_text())
pr=json.loads((P/'initial-proof.json').read_text())
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
a=argparse.ArgumentParser();a.add_argument('--patch',type=Path,default=P/'PA162-Distant-Art-Layer.blend');a.add_argument('--no-render',action='store_true');a=a.parse_args(sys.argv[sys.argv.index('--')+1:]if '--'in sys.argv else [])
patch=a.patch.resolve();base=R/D['base_file'];assert fsha(base)==D['base_sha']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene
oldobjs=list(s.objects);oldmats=list(bpy.data.materials);oldimgs=list(bpy.data.images)
def norm(x):
 if isinstance(x,(int,bool,str)):return x
 if isinstance(x,float):return round(x,8)
 try:return [norm(v)for v in x]
 except TypeError:return str(x)
def geom(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
 for p in o.data.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices));h.update(struct.pack('<I',p.material_index))
 for u in o.data.uv_layers:
  h.update(u.name.encode())
  for q in u.data:h.update(struct.pack('<ff',*q.uv))
 return h.hexdigest()
def mat_sig(m):
 nt=m.node_tree
 if nt is None:return None
 ns=[]
 for n in nt.nodes:
  v={'name':n.name,'type':n.bl_idname,'inputs':{sk.identifier:norm(sk.default_value)for sk in n.inputs if hasattr(sk,'default_value')}}
  if hasattr(n,'image')and n.image:v['image']=n.image.name
  if hasattr(n,'color_ramp'):v['ramp']=[(e.position,list(e.color))for e in n.color_ramp.elements]
  for k in ['operation','blend_type','interpolation','distribution','sky_type','extension','vector_type','offset','offset_frequency','squash','squash_frequency']:
   if hasattr(n,k):v[k]=norm(getattr(n,k))
  ns.append(v)
 return {'nodes':ns,'links':sorted([a.from_node.name,a.from_socket.identifier,a.to_node.name,a.to_socket.identifier]for a in nt.links)}
def ob_sig(o):
 d={'matrix':norm(o.matrix_world),'type':o.type,'hide_render':o.hide_render,'parent':o.parent.name if o.parent else None}
 if o.type=='MESH':d['geom']=geom(o);d['material_slots']=[m.name if m else None for m in o.data.materials]
 if o.type=='CAMERA':d['lens']=o.data.lens;d['sensor_width']=o.data.sensor_width;d['shift_xy']=[o.data.shift_x,o.data.shift_y]
 if o.type=='LIGHT':d['light']=[o.data.type,o.data.energy,list(o.data.color)]
 return d
def snapshot():
 return {'objs':{o.name:ob_sig(o)for o in oldobjs},'mats':{m.name:mat_sig(m)for m in oldmats},'imgs':{i.name:hashlib.sha256(i.packed_file.data).hexdigest()if i.packed_file else None for i in oldimgs if i.source=='FILE'},
 'world':[(q.name,[(sk.identifier,norm(sk.default_value))for sk in q.inputs if hasattr(sk,'default_value')])for q in s.world.node_tree.nodes],
 'settings':{'camera':s.camera.name,'x':s.render.resolution_x,'y':s.render.resolution_y,'samples':s.cycles.samples,'seed':s.cycles.seed,'exposure':s.view_settings.exposure}}
# fix comprehensions before execution
def digest(q):return hashlib.sha256(json.dumps(q,ensure_ascii=False,sort_keys=True).encode()).hexdigest()

pre=digest(snapshot());assert pre==pr['source_before_after_exact']
with bpy.data.libraries.load(str(patch),link=False)as(f,t):
 assert 'PA162 | removable civilian distant art only' in f.collections
 t.collections=['PA162 | removable civilian distant art only']
c=t.collections[0];assert c
s.collection.children.link(c);bpy.context.view_layer.update()
assert digest(snapshot())==pre,'Preserved original art changed'
new=[o for o in c.all_objects if o.type=='MESH'];assert new and all(o.library is None and o.data.library is None for o in new)
assert all(o.type=='MESH'for o in c.all_objects)
def bounds(obs):
 from mathutils import Vector
 pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 return [[min(v[i]for v in pts)for i in range(3)],[max(v[i]for v in pts)for i in range(3)]]
images=set()
for o in new:
 for m in o.data.materials:
  assert m.library is None
  if m.node_tree:
   images.update(n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
assert images and all(i.library is None and i.packed_file and i.size[0]>0 and not i.is_missing for i in images)
checks=[]
for g in pr['new_art_source_groups']:
 obs=[o for o in new if o.name.startswith('PA162 far '+g['source']+' |')]
 assert len(obs)==g['mesh_count']
 n=0
 for o in obs:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 bb=bounds(obs);err=max(abs(a-b)for aa,bb2 in zip(bb,g['placed_bounds'])for a,b in zip(aa,bb2))
 assert n==g['triangles'] and err<1e-5
 checks.append({'source':g['source'],'mesh_objects':len(obs),'triangle_instances':n,'open_bounds_delta_max':err})
bb=bounds(new);assert bb[1][0]<-25.0
r={'base_sha_unchanged':fsha(base),'patch_sha':fsha(patch),'all_prior_scene_fingerprint_exact':pre,'all_original_object_count':len(oldobjs),'all_original_mesh_count':sum(o.type=='MESH'for o in oldobjs),'all_original_material_count':len(oldmats),'all_original_camera_light_render_settings_before_after':True,'new_collection_mesh_count':len(new),'new_source_reimport_checks':checks,'packed_used_local_images':[{'name':i.name,'size':list(i.size),'sha256':hashlib.sha256(i.packed_file.data).hexdigest()}for i in sorted(images,key=lambda q:q.name)],'new_layer_all_bounds':bb,'new_art_designs':0,'no_cameras_lights_or_scene_logic_in_added_collection':True,'blender':bpy.app.version_string}
(P/'independent-proof.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n')
print('REOPEN exact prior state',pre,'patch meshes',len(new),'packed images',len(images),flush=True)
if a.no_render:sys.exit(0)
# Prior PA155 fixed original lights setup, exact same two cameras and light state per mode.
sun=bpy.data.lights['PA155 warm morning directional artwork'];fill=bpy.data.lights['PA155 overhead soft fill'];world=s.world.node_tree.nodes['Background']
lantern=bpy.data.materials['Tiny amber light lens'].node_tree.nodes['Principled BSDF']
points=[o.data for o in s.objects if o.type=='LIGHT'and o.data.type=='POINT']
def light(mode):
 if mode=='day':
  sun.energy=2.05;sun.color=(1,.88,.73);fill.energy=1150;fill.color=(.78,.89,1)
  world.inputs['Color'].default_value=(.51,.64,.80,1);world.inputs['Strength'].default_value=.44
  for d in points:d.energy=0
  lantern.inputs['Emission Strength'].default_value=1.0;s.view_settings.exposure=.05
 else:
  sun.energy=.07;sun.color=(.45,.62,1);fill.energy=420;fill.color=(.42,.62,1)
  world.inputs['Color'].default_value=(.15,.24,.47,1);world.inputs['Strength'].default_value=.42
  for d in points:
   if 'underside' in d.name:d.energy=50
   elif 'facade' in d.name or 'storefront' in d.name:d.energy=210
   else:d.energy=45
  lantern.inputs['Emission Strength'].default_value=2.0;s.view_settings.exposure=.42
s.render.resolution_x=1220;s.render.resolution_y=820;s.render.resolution_percentage=100;s.cycles.use_denoising=False;s.cycles.seed=155;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
for mode in ('day','evening'):
 light(mode)
 for j,cam in enumerate(['01 Art courtyard overview','02 Art lower courtyard eye-level'],1):
  s.camera=bpy.data.objects[cam];s.cycles.samples=24 if mode=='day' else 30;s.render.filepath=str(P/f'{j:02d}-{mode}.jpg')
  bpy.ops.render.render(write_still=True)
assert fsha(base)==D['base_sha']
