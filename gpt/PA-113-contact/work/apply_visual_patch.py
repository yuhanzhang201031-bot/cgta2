# Blender-only artwork transform patch: requires original exact PA105 .blend; never overwrites it.
import bpy,numpy as np,json,hashlib,sys
from pathlib import Path
w=Path(__file__).resolve().parent
# Default sibling/parent checkout paths for local validation; alternate explicit paths accepted.
if '--' in sys.argv:
 args=sys.argv[sys.argv.index('--')+1:]
else:args=[]
out=w.parent if len(args)<2 else Path(args[1]).resolve()
base=out.parent/'PA-105-arid-slope' if not args else Path(args[0]).resolve().parent
src=base/'Ochre-Hollow.blend' if not args else Path(args[0]).resolve()
patchpath=out/'patch-transforms.json'
p=json.loads(patchpath.read_text());sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert sha(src)==p['base_source_sha256'],'Original PA105 SHA mismatch'
dst=out/'Ochre-Hollow-contact-v2.blend';assert dst.resolve()!=src.resolve()
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.view_layer.update()
def state(ob):
 return {'location':list(ob.location),'rotation_euler':list(ob.rotation_euler),'scale':list(ob.scale),'rotation_mode':ob.rotation_mode,'matrix_world':[list(r)for r in ob.matrix_world]}
def geom(mesh):
 h=hashlib.sha256()
 for cls,attr,typ,n in [(mesh.vertices,'co',np.float32,3),(mesh.loops,'vertex_index',np.int32,1),(mesh.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(cls)*n,typ);cls.foreach_get(attr,a);h.update(a.tobytes())
 for uv in mesh.uv_layers:
  a=np.zeros(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
def stableval(v):
 if isinstance(v,(int,float,str,bool)) or v is None:return v
 try:return [float(x)for x in v]
 except Exception:return getattr(v,'name',type(v).__name__)
def fingerprint(nt):
 if nt is None:return None
 nodes=[]
 for n in sorted(nt.nodes,key=lambda n:n.name):
  d={'name':n.name,'type':n.type,'bl_idname':n.bl_idname,'inputs':[(i.identifier,i.name,stableval(i.default_value)if hasattr(i,'default_value')else None)for i in n.inputs],'properties':{}}
  for prop in ('operation','blend_type','projection','projection_blend','extension','interpolation','space','layer_name','noise_dimensions','clamp','distribution','subsurface_method'):
   if hasattr(n,prop):d['properties'][prop]=stableval(getattr(n,prop))
  if n.type=='TEX_IMAGE':d['image_sha256']=hashlib.sha256(n.image.packed_file.data).hexdigest()if n.image and n.image.packed_file else None
  nodes.append(d)
 links=sorted((l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier)for l in nt.links)
 return hashlib.sha256(json.dumps({'nodes':nodes,'links':links},sort_keys=True).encode()).hexdigest()
def sourceproof():
 mat={m.name:fingerprint(m.node_tree) for m in {m for o in s.objects if o.type=='MESH' for m in o.data.materials if m}}
 lights={o.name:{'transform':state(o),'type':o.data.type,'energy':float(o.data.energy),'angle':float(o.data.angle),'color':list(o.data.color)}for o in s.objects if o.type=='LIGHT'}
 cams={o.name:{'transform':state(o),'lens':float(o.data.lens),'sensor_width':float(o.data.sensor_width),'clip':[float(o.data.clip_start),float(o.data.clip_end)]}for o in s.objects if o.type=='CAMERA'}
 return {'all_mesh_geometry_UV_sha':{m.name:geom(m)for m in {o.data for o in s.objects if o.type=='MESH'}},'all_packed_images':{i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.type=='IMAGE' and i.packed_file},'all_material_node_graph_shas':mat,'world_graph_SHA':fingerprint(s.world.node_tree),'lights':lights,'cameras':cams,'color_management':[s.view_settings.view_transform,s.view_settings.look,float(s.view_settings.exposure),float(s.view_settings.gamma)],'cycles_seed':s.cycles.seed,'cycles_adaptive_threshold':float(s.cycles.adaptive_threshold)}
targets={r['name'] for r in p['changes']};proof0=sourceproof()
assert proof0['all_mesh_geometry_UV_sha']==p['all_mesh_geometry_and_UV_Sha_exact'] and proof0['all_packed_images']==p['all_packed_images_exact']
others={ob.name:state(ob)for ob in s.objects if ob.name not in targets}
# Apply ONLY the ten stored decorative transform edits, exact previous values are an explicit guard.
for row in p['changes']:
 ob=bpy.data.objects[row['name']];before=row['before_transform'];after=row['after_transform']
 assert geom(ob.data)==row['object_mesh_sha'] and state(ob)==before
 assert before['scale']==after['scale'] and before['location'][:2]==after['location'][:2]
 ob.location=after['location'];ob.rotation_mode=after['rotation_mode'];ob.rotation_euler=after['rotation_euler']
bpy.context.view_layer.update()
assert all(state(bpy.data.objects[x['name']])==x['after_transform']for x in p['changes'])
assert {ob.name:state(ob)for ob in s.objects if ob.name not in targets}==others
assert sourceproof()==proof0,'Unexpected non-transform art changes'
main=bpy.data.objects['Overview | small arid sculpture'];close=bpy.data.objects['Close | dry clay to grit and stones']
s.camera=main;s.render.resolution_x=1200;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=56;s.render.filepath='//overview.jpg';bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
# Preserve exact after transform/reference and verify actual reopen separately.
p['independent_candidate_blend_sha256']=sha(dst);p['independent_candidate_blend_bytes']=dst.stat().st_size
p['all_material_world_lighting_camera_and_color_management_byte_invariant']=True
p['original_non_target_state_sha256']=hashlib.sha256(json.dumps(others,sort_keys=True).encode()).hexdigest()
p['source_before_and_after_art_graph_fingerprint']=proof0
patchpath.write_text(json.dumps(p,indent=2))
if not args or '--render' in args:
 def rend(fn,cam,x,y,samples):
  s.camera=cam;s.render.resolution_x=x;s.render.resolution_y=y;s.cycles.samples=samples;s.render.resolution_percentage=100;s.render.filepath=str(out/fn);bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',fn,flush=True)
 rend('overview-after.jpg',main,1200,760,56);rend('close-after.jpg',close,1100,740,60)
 p['new_real_actual_render_shas']={'overview':sha(out/'overview-after.jpg'),'close':sha(out/'close-after.jpg')}
 patchpath.write_text(json.dumps(p,indent=2))
assert sha(src)==p['base_source_sha256']
print('INDEPENDENT COPY',dst.stat().st_size,sha(dst),flush=True)
