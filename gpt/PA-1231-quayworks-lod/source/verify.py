"""Independent exact non-target geometry/material/lighting audit for PA63."""
import bpy,json,hashlib,numpy as np,sys
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent.parent;old=r.parent/'PA-1231-quayworks-v2/Blue-Kiln-Quayside-v2.blend';new=r/'Blue-Kiln-Quayside-MidFar.blend'
if '--' in sys.argv:old=Path(sys.argv[sys.argv.index('--')+1]).resolve()
old_sha=hashlib.sha256(old.read_bytes()).hexdigest();assert old_sha=='7b851d1c57f0b914eae0b1e00c4f1a48de76ce117382ed04a754d3723c30f053'
change=json.loads((r/'reduction.json').read_text());targets=set(change['targets'])
def serialize(x):
 if isinstance(x,(str,bool,int,float)):return x
 try:return [serialize(i) for i in x]
 except:return str(x)
def jhash(v):return hashlib.sha256(json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def meshhash(m):
 m.calc_loop_triangles();h=hashlib.sha256()
 for seq,key,n,typ in [(m.vertices,'co',3,np.float32),(m.loops,'vertex_index',1,np.int32),(m.polygons,'loop_start',1,np.int32),(m.polygons,'loop_total',1,np.int32),(m.polygons,'material_index',1,np.int32),(m.loop_triangles,'vertices',3,np.int32),(m.corner_normals,'vector',3,np.float32)]:
  a=np.empty(len(seq)*n,typ);seq.foreach_get(key,a);h.update(key.encode());h.update(a.tobytes())
 for layer in m.uv_layers:
  a=np.empty(len(layer.data)*2,np.float32);layer.data.foreach_get('uv',a);h.update(layer.name.encode());h.update(a.tobytes())
 h.update('\0'.join(x.name if x else '' for x in m.materials).encode())
 return h.hexdigest(),len(m.loop_triangles),len(m.polygons)
def materialstate(m):
 d={'nd':[],'links':[],'flag':{k:serialize(getattr(m,k)) for k in ['diffuse_color','surface_render_method','use_backface_culling','alpha_threshold'] if hasattr(m,k)}}
 if m.use_nodes:
  for n in m.node_tree.nodes:
   q={'name':n.name,'type':n.bl_idname,'inputs':{str(i)+':'+x.name:serialize(x.default_value) for i,x in enumerate(n.inputs) if hasattr(x,'default_value')}}
   for k in ['operation','blend_type','noise_dimensions','interpolation','extension','projection','distribution','space','vector_type']:
    if hasattr(n,k):q[k]=serialize(getattr(n,k))
   if hasattr(n,'image') and n.image:q['image']=n.image.name
   if hasattr(n,'color_ramp'):q['ramp']={'elements':[(e.position,list(e.color)) for e in n.color_ramp.elements],'interpolation':n.color_ramp.interpolation}
   d['nd'].append(q)
  d['nd'].sort(key=lambda q:q['name'])
  d['links']=sorted([(l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier) for l in m.node_tree.links])
 return jhash(d)
def snapshot(path,required=None,matset=None,imageset=None):
 bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;s.frame_set(1)
 obs={o.name:o for o in s.objects if o.name not in targets and (required is None or o.name in required)}
 mesh={n:meshhash(o.data) for n,o in obs.items() if o.type=='MESH'}
 mats=sorted({m.name for o in s.objects if o.type=='MESH' for m in o.data.materials if m}) if matset is None else matset
 images={im.name:{'sha256':hashlib.sha256(bytes(im.packed_file.data)).hexdigest(),'size':list(im.size),'colorspace':im.colorspace_settings.name} for im in bpy.data.images if im.packed_file and (imageset is None or im.name in imageset)}
 state={}
 for fr in [1,2,3]:
  s.frame_set(fr);cam={};lights={}
  transforms={n:{'world':serialize(o.matrix_world),'hide_render':o.hide_render,'hide_viewport':o.hide_viewport,'shadow':o.visible_shadow} for n,o in {o.name:o for o in s.objects}.items()}
  for n,o in obs.items():
   if o.type=='CAMERA':cam[n]={'lens':o.data.lens,'sensor_width':o.data.sensor_width,'type':o.data.type,'ortho_scale':o.data.ortho_scale}
   if o.type=='LIGHT':lights[n]={'energy':o.data.energy,'color':list(o.data.color),'shadowSize':getattr(o.data,'shadow_soft_size',None),'angle':getattr(o.data,'angle',None),'size':getattr(o.data,'size',None)}
  bg=s.world.node_tree.nodes['Background'];state[fr]={'objectTransforms':jhash(transforms),'materials':{n:materialstate(bpy.data.materials[n]) for n in mats},'cameras':cam,'lights':lights,'worldColor':serialize(bg.inputs['Color'].default_value),'worldStrength':bg.inputs['Strength'].default_value,'worldGraph':materialstate(s.world),'render':{'engine':s.render.engine,'samples':s.cycles.samples,'seed':s.cycles.seed,'size':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],'view_transform':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'gamma':s.view_settings.gamma}}
 ext=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
 return {'objects':list(obs),'meshes':mesh,'images':images,'materials':mats,'frames':state,'externalImages':ext,'allMeshCount':sum(o.type=='MESH' for o in s.objects),'allObjectCount':len(s.objects)}

A=snapshot(old);B=snapshot(new,set(A['objects']),A['materials'],set(A['images']))
assert set(A['objects'])==set(B['objects'])
assert A['meshes']==B['meshes'];assert A['frames']==B['frames'];assert A['images']==B['images']
s=bpy.context.scene;s.frame_set(1)
assert A['allMeshCount']==B['allMeshCount']
assert A['allObjectCount']==B['allObjectCount']
target_facts={}
for name,d in change['targets'].items():
 o=s.objects[name];m=o.data;m.calc_loop_triangles()
 assert len(m.vertices)==d['after']['vertices'];assert len(m.loop_triangles)==d['after']['triangles']
 assert [l.name for l in m.uv_layers]==d['before']['uv_layers'];assert [a.name for a in m.color_attributes]==d['before']['color_attributes']
 assert [m.name for m in m.materials]==d['before']['material_names']
 target_facts[name]={'vertices':len(m.vertices),'triangles':len(m.loop_triangles),'uv_layers':[l.name for l in m.uv_layers],'color_attributes':[x.name for x in m.color_attributes],'projected_flips':d['projected_negative_faces'],'projected_degenerate':d['degenerate_projected_faces'],'sample_misses':d['sample_misses']}
 assert d['projected_negative_faces']==0 and d['degenerate_projected_faces']==0 and d['sample_misses']==0
 assert d['outer_boundary_max_abs_delta']<.0001
water=change['targets']['One continuous visual water surface'];assert abs(water['far_edge_z_range'][0]+.71)<.0001 and abs(water['far_edge_z_range'][1]+.71)<.0001
archive=r.parent/'PA-1231-quayworks-v2/PA-54-v2-蓝窑远丘水面修订.zip'
archive_sha=hashlib.sha256(archive.read_bytes()).hexdigest();assert archive_sha=='f86588bbc2b6634795b4fdcdfa89bef3d608da54b043b4daa8fa6b6c8a64fe59'
beforetri=sum(v[1] for v in A['meshes'].values())+sum(d['before']['triangles'] for d in change['targets'].values())
aftertri=sum(v[1] for v in B['meshes'].values())+sum(d['triangles'] for d in target_facts.values())
alltri=sum(meshhash(o.data)[1] for o in s.objects if o.type=='MESH');assert aftertri==alltri
assert not B['externalImages']
res={'preserved_non_target_objects':len(A['objects']),'preserved_non_target_mesh_hashes':len(A['meshes']),'all_original_used_materials_preserved_all3frames':len(A['materials']),'all_original_packed_images_exact':len(A['images']),'all_objects_transforms_visibility_camera_lighting_world_render_settings_exact':True,'old_zip_sha256':archive_sha,'old_scene_sha256':old_sha,'new_scene_sha256':hashlib.sha256(new.read_bytes()).hexdigest(),'mesh_instances_before_after':[A['allMeshCount'],B['allMeshCount']],'all_triangles_before_after':[beforetri,aftertri],'reduction_pct_whole_scene':100*(1-aftertri/beforetri),'reopened_target_meshes':target_facts,'original_non_target_mesh_hashes':A['meshes'],'original_all_material_states':A['frames'],'original_image_hashes':A['images'],'new_external_images':B['externalImages'],'game_fps_tested':False}
(r/'verification.json').write_text(json.dumps(res,indent=2,ensure_ascii=False))
print('PASS',len(A['objects']),len(A['meshes']),len(A['materials']),len(A['images']),beforetri,aftertri)
