import bpy,json,hashlib
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;old=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend';new=o/'Northglass-Cape-sea-polish.blend';ref=json.loads((old.parent/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==ref['candidate_blend_sha256']
def digest(a):return hashlib.sha256(a.tobytes()).hexdigest()
def snapshot(path):
 bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;meshes={};dry={};cameras={};worlds={};sea={}
 for ob in s.objects:
  if ob.type=='CAMERA':cameras[ob.name]={'matrix':[list(row) for row in ob.matrix_world],'lens':ob.data.lens,'clip':(ob.data.clip_start,ob.data.clip_end)}
  if ob.type!='MESH':continue
  m=ob.data;m.calc_loop_triangles()
  v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);loops=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loops)
  uv=array('f',[0])*2*len(m.uv_layers.active.data);m.uv_layers.active.data.foreach_get('uv',uv)
  meshes[ob.name]={'geometry':hashlib.sha256(v.tobytes()+loops.tobytes()).hexdigest(),'uv':digest(uv),'triangles':len(m.loop_triangles),'matrix':[list(row) for row in ob.matrix_world]}
  im={};graphs={}
  for mat in m.materials:
   nt=mat.node_tree
   for n in nt.nodes:
    if n.type in ['TEX_IMAGE','TEX_ENVIRONMENT'] and n.image:
     assert n.image.packed_file
     im[n.image.name]={'sha256':hashlib.sha256(n.image.packed_file.data).hexdigest(),'px':list(n.image.size)}
   graphs[mat.name]=[(link.from_node.name,link.from_socket.name,link.to_node.name,link.to_socket.name) for link in nt.links]
  if ob.name.startswith('Sea |'):
   a=array('f',[0])*4*len(m.color_attributes['Tint'].data);m.color_attributes['Tint'].data.foreach_get('color',a);sea={'tint_sha':digest(a),'images':im,'links':graphs}
  else:dry[ob.name]={'images':im,'links':graphs}
 for name in ('01-Daybreaks','02-Overcast'):
  ww=bpy.data.worlds[name];nt=ww.node_tree;img=next(n.image for n in nt.nodes if n.type=='TEX_ENVIRONMENT');mp=next(n for n in nt.nodes if n.type=='MAPPING');bg=nt.nodes.get('Background')
  worlds[name]={'image_sha':hashlib.sha256(img.packed_file.data).hexdigest(),'rotation':list(mp.inputs['Rotation'].default_value),'strength':bg.inputs['Strength'].default_value}
 dims={'resolution':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],'cycles_samples':s.cycles.samples,'seed':s.cycles.seed,'adaptive_threshold':s.cycles.adaptive_threshold,'color_management':[s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure]}
 packed={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
 assert len(packed)==len([i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result'])
 return {'meshes':meshes,'dry':dry,'cameras':cameras,'worlds':worlds,'render_settings':dims,'sea':sea,'packed':packed}
a=snapshot(old);b=snapshot(new);assert a['meshes']==b['meshes'] and a['dry']==b['dry'] and a['cameras']==b['cameras'] and a['worlds']==b['worlds'] and a['render_settings']==b['render_settings']
assert a['sea']['tint_sha']!=b['sea']['tint_sha']
wproof=json.loads((o/'water-texture-proof.json').read_text())
assert {'Sea-polished-normal.jpg','Sea-polished-rough.jpg'}<=set(b['sea']['images'])
assert b['sea']['images']['Sea-polished-normal.jpg']['sha256']==wproof['normal_sha'] and b['sea']['images']['Sea-polished-rough.jpg']['sha256']==wproof['rough_sha']
assert {v['image_sha'] for v in a['worlds'].values()}<={v['sha256'] for v in b['sea']['images'].values()}
assert len(b['packed'])==len(a['packed'])
se=next(ob for ob in bpy.context.scene.objects if ob.name.startswith('Sea |'));nt=se.data.materials[0].node_tree;assert any(l.from_socket.name=='Is Camera Ray' and l.to_node.type=='MATH' for l in nt.links)
report={'old_source_sha256':sha(old),'new_candidate_sha256':sha(new),'source_unchanged':True,'new_reopened':True,'all_four_mesh_geometry_world_matrices_and_all_UV_byte_exact':True,'three_nonwater_material_texture_hashes_and_links_equal':True,'original_HDR_world_camera_and_render_settings_equal':True,'counts':{'mesh_objects':len(b['meshes']),'triangles':sum(v['triangles'] for v in b['meshes'].values()),'packed_images':len(b['packed'])},'mesh_proof':b['meshes'],'world_color_and_camera':{'worlds':b['worlds'],'cameras':b['cameras'],'render_settings':b['render_settings']},'old_tint_sha':a['sea']['tint_sha'],'new_tint_sha':b['sea']['tint_sha'],'new_sea_images':b['sea']['images'],'same_existing_HDRs_reused_in_sea_art_horizon_mask':True,'horizon_wash_camera_only_gate':True,'new_art_texture_proof':wproof,'scope':'isolated fictional civilian static art surface only; no real map or hydrodynamic/weather/navigation/physical/military/game simulation'}
(o/'QA.json').write_text(json.dumps(report,indent=2))
print('PASS',report['counts'],sha(new),flush=True)
