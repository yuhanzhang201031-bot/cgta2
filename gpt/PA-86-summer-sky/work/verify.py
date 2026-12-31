import bpy,json,hashlib
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;old=root/'PA-79-sea-polish'/'Northglass-Cape-sea-polish.blend';new=o/'Northglass-Cape-summer-sky.blend';proof=json.loads((o/'sky-art-proof.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==proof['old_PA79_sha256']
def normval(v):
 if isinstance(v,(str,bool,int,float)):return v
 try:return [normval(x) for x in v]
 except TypeError:return str(v)
def nt_snapshot(nt):
 ns={}
 for n in nt.nodes:
  d={'type':n.type,'inputs':[(x.name,normval(x.default_value)) for x in n.inputs if hasattr(x,'default_value')],'outputs_defaults':[(x.name,normval(x.default_value)) for x in n.outputs if hasattr(x,'default_value')]}
  for a in ('operation','blend_type','interpolation','extension','projection','vector_type','space','layer_name','rotation_type','clamp','interpolation_type','component','data_type','use_clamp'):
   if hasattr(n,a):d[a]=normval(getattr(n,a))
  if hasattr(n,'image') and n.image:
   im=n.image;assert im.packed_file
   d['image']={'name':im.name,'sha':hashlib.sha256(im.packed_file.data).hexdigest(),'size':list(im.size),'colorspace':im.colorspace_settings.name}
  ns[n.name]=d
 return {'nodes':ns,'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name) for l in nt.links)}
def snap(path):
 bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;geo={};mats={};cams={}
 for ob in s.objects:
  if ob.type=='CAMERA':cams[ob.name]={'matrix':[list(row) for row in ob.matrix_world],'lens':ob.data.lens,'clip':[ob.data.clip_start,ob.data.clip_end]}
  if ob.type!='MESH':continue
  m=ob.data;m.calc_loop_triangles();verts=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',verts);loops=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loops)
  uvs={}
  for uv in m.uv_layers:
   a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);uvs[uv.name]=hashlib.sha256(a.tobytes()).hexdigest()
  colors={}
  for c in m.color_attributes:
   a=array('f',[0])*4*len(c.data);c.data.foreach_get('color',a);colors[c.name]=hashlib.sha256(a.tobytes()).hexdigest()
  geo[ob.name]={'geometry_sha':hashlib.sha256(verts.tobytes()+loops.tobytes()).hexdigest(),'UVs':uvs,'color_attributes':colors,'triangles':len(m.loop_triangles),'matrix':[list(row) for row in ob.matrix_world]}
  mats[ob.name]={mat.name:nt_snapshot(mat.node_tree) for mat in m.materials}
 worlds={n:nt_snapshot(bpy.data.worlds[n].node_tree) for n in ('01-Daybreaks','02-Overcast')}
 packed={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
 assert len(packed)==len([i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result'])
 settings={'res':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],'cycles_samples':s.cycles.samples,'seed':s.cycles.seed,'exposure':s.view_settings.exposure,'look':s.view_settings.look,'view':s.view_settings.view_transform,'adaptive':s.cycles.adaptive_threshold}
 return {'geometry':geo,'all_material_graphs':mats,'cameras':cams,'existing_worlds':worlds,'packed_images':packed,'settings':settings}
a=snap(old);b=snap(new)
assert a==b
s=bpy.context.scene;wnew=s.world;nt=wnew.node_tree
assert wnew.name=='PA86 | summer cloud opening - camera only'
mix=nt.nodes['PA86 camera-only artwork gate']
assert mix.inputs[0].links[0].from_socket.name=='Is Camera Ray'
assert mix.inputs[1].links[0].from_node.name=='Background' and mix.inputs[2].links[0].from_node.name=='PA86 visible summer art'
assert len([n for n in nt.nodes if n.type=='TEX_ENVIRONMENT'])==2
sha_set={hashlib.sha256(n.image.packed_file.data).hexdigest() for n in nt.nodes if n.type=='TEX_ENVIRONMENT'}
assert sha_set=={proof['source_HDR_sha256']}
assert len([ob for ob in s.objects if ob.type=='MESH'])==4
report={'before_sha256':sha(old),'candidate_sha256':sha(new),'old_source_unchanged':True,'reopened':True,'all_mesh_geometry_transforms_UVs_color_attributes_exact':True,'all_existing_sea_land_material_node_graphs_default_inputs_linked_images_and_texture_bytes_exact':True,'original_two_world_graphs_HDRs_camera_render_settings_exact':True,'camera_only_world_graph_gate_verified':True,'same_original_HDR_sampled_twice_single_exact_photo_no_new_images':True,'mesh_count':len(a['geometry']),'triangles':sum(r['triangles'] for r in a['geometry'].values()),'packed_image_count':len(a['packed_images']),'geometry_proof':a['geometry'],'material_graph_hashes':{n:hashlib.sha256(json.dumps(m,sort_keys=True).encode()).hexdigest() for n,m in a['all_material_graphs'].items()},'camera_render':{'cameras':b['cameras'],'settings':b['settings']},'source_sky_art':proof}
(o/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('PASS',report['mesh_count'],report['triangles'],report['packed_image_count'],sha(new),flush=True)
