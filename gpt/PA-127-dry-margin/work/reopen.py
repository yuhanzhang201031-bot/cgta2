import bpy,json,hashlib,numpy as np
from mathutils import Vector
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
q=json.loads((out/'placement-recipe.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=root/'PA-113-contact/Ochre-Hollow-contact-v2.blend';dst=out/'Ochre-Hollow-dry-margin.blend'
assert sha(src)==q['base_PA113_SHA256'] and sha(dst)==q['editable_blend_SHA256']
def state(ob):return {'loc':list(ob.location),'rot':list(ob.rotation_euler),'scale':list(ob.scale),'matrix':[list(r)for r in ob.matrix_world]}
def geom(mesh):
 h=hashlib.sha256()
 for cls,attr,typ,n in [(mesh.vertices,'co',np.float32,3),(mesh.loops,'vertex_index',np.int32,1),(mesh.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(cls)*n,typ);cls.foreach_get(attr,a);h.update(a.tobytes())
 for uv in mesh.uv_layers:
  a=np.zeros(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
def nodehash(nt):
 if nt is None:return None
 def val(v):
  if isinstance(v,(int,float,str,bool)) or v is None:return v
  try:return [float(x)for x in v]
  except Exception:return getattr(v,'name',type(v).__name__)
 nodes=[]
 for n in sorted(nt.nodes,key=lambda n:n.name):
  d={'name':n.name,'type':n.type,'bl_idname':n.bl_idname,'inputs':[(i.identifier,i.name,val(i.default_value)if hasattr(i,'default_value')else None)for i in n.inputs],'props':{}}
  for prop in ('operation','blend_type','projection','projection_blend','extension','interpolation','space','layer_name','noise_dimensions','clamp','distribution'):
   if hasattr(n,prop):d['props'][prop]=val(getattr(n,prop))
  if n.type=='TEX_IMAGE':d['iv']=hashlib.sha256(n.image.packed_file.data).hexdigest()if n.image and n.image.packed_file else None
  nodes.append(d)
 links=sorted((l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier)for l in nt.links)
 return hashlib.sha256(json.dumps({'n':nodes,'l':links},sort_keys=True).encode()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.view_layer.update()
before={o.name:state(o)for o in s.objects};world0=nodehash(s.world.node_tree)
allmesh={m.name:geom(m)for m in {o.data for o in s.objects if o.type=='MESH'}}
mat0={m.name:nodehash(m.node_tree)for m in {m for ob in s.objects if ob.type=='MESH'for m in ob.data.materials if m}}
image0={im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.type=='IMAGE'and im.packed_file}
light0={o.name:{'energy':o.data.energy,'angle':o.data.angle,'color':list(o.data.color)}for o in s.objects if o.type=='LIGHT'}
camera0={o.name:{'lens':o.data.lens,'sensor_width':o.data.sensor_width}for o in s.objects if o.type=='CAMERA'}
cfg0={'color':[s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure,s.view_settings.gamma],'seed':s.cycles.seed,'adaptive':s.cycles.adaptive_threshold}
bpy.ops.wm.open_mainfile(filepath=str(dst));s=bpy.context.scene;bpy.context.view_layer.update()
assert all(state(bpy.data.objects[k])==v for k,v in before.items())
assert all(geom(bpy.data.meshes[k])==v for k,v in allmesh.items())
assert all(nodehash(bpy.data.materials[k].node_tree)==v for k,v in mat0.items()) and nodehash(s.world.node_tree)==world0
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in image0.items())
assert {o.name:{'energy':o.data.energy,'angle':o.data.angle,'color':list(o.data.color)}for o in s.objects if o.type=='LIGHT'}==light0
assert {o.name:{'lens':o.data.lens,'sensor_width':o.data.sensor_width}for o in s.objects if o.type=='CAMERA'}==camera0
assert {'color':[s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure,s.view_settings.gamma],'seed':s.cycles.seed,'adaptive':s.cycles.adaptive_threshold}==cfg0
added=[ob for ob in s.objects if ob.name not in before];assert len(added)==len(q['selected_placements'])==7
assert {ob.data.name for ob in added}=={ob.data.name for ob in added if ob.type=='MESH'}
deps=bpy.context.evaluated_depsgraph_get();ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];ge=ground.evaluated_get(deps)
rs=[];refs={r['key']:r for r in q['prior_selected_families']}
for v in q['selected_placements']:
 o=bpy.data.objects[v['name']];r=refs[v['source_key']];m=o.data;m.calc_loop_triangles();assert geom(m)==r['near_mesh_geometry_UV_SHA'] and len(m.loop_triangles)==r['near_triangles']
 assert list(o.location)==v['position'] and list(o.scale)==v['scale'] and list(o.rotation_euler)==v['rotation']
 zmi=min(v.co.z for v in m.vertices);zma=max(v.co.z for v in m.vertices);samples=[]
 for vv in m.vertices:
  if vv.co.z>zmi+.10*(zma-zmi):continue
  pp=o.matrix_world@vv.co;hit,gc,_,_=ge.ray_cast(Vector((pp.x,pp.y,20)),Vector((0,0,-1)))
  if hit:samples.append(float(pp.z-gc.z))
 assert samples and min(samples)<=.005
 rs.append({'object':o.name,'real_art_surface_root_sample_count':len(samples),'actual_root_min_gap':min(samples),'actual_root_q25_gap':float(np.quantile(samples,.25)),'source_geometry_and_UV_SHA':geom(m),'original_placement_exact':True})
imgs={im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.type=='IMAGE'and im.packed_file};assert imgs==q['packed_images_all'] and len(imgs)==len([im for im in bpy.data.images if im.type=='IMAGE'])
res={'actual_independent_blend_reopened':True,'every_original_object_matrix_unchanged':True,'every_original_mesh_geometry_UV_SHA_unchanged':True,'all_original_material_graph_and_light_and_camera_color_unchanged':True,'all_original_and_existing_plant_textures_packed_SHA_exact':True,'added_plants':rs,'added_vegetation_data_mesh_count':len({ob.data for ob in added}),'old_mesh_sha_count':len(allmesh),'old_object_count':len(before),'source_images_packed':len(imgs),'all_new_root_contacts_checked':True}
(w/'reopen-proof.json').write_text(json.dumps(res,indent=2));print('ACTUAL_REOPEN_MARGIN',len(added),res['added_vegetation_data_mesh_count'],len(imgs),len(before),flush=True)
