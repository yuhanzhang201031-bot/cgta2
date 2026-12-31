import bpy,json,hashlib,struct,math
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-37-headland'/'Northglass-Cape-deliver.blend';dest=out/'Northglass-Cape-water-v2.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
oldqa=json.loads((src.parent/'QA.json').read_text())
assert sha(src)==oldqa['blend']['sha256']
for x,y in [('day.jpg','day-before.jpg'),('overcast.jpg','overcast-before.jpg')]:
 assert sha(src.parent/x)==sha(out/y)==oldqa['rendered_image_artifacts'][x]['sha256']
def snapshot(p):
 bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;objs={};nonsea={};worlds={};cameras={}
 for o in s.objects:
  if o.type=='CAMERA':
   cameras[o.name]={'matrix':[[float(z) for z in row] for row in o.matrix_world],'lens':o.data.lens,'clip':(o.data.clip_start,o.data.clip_end)}
  if o.type!='MESH':continue
  m=o.data;m.calc_loop_triangles()
  vert=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',vert);loop=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loop)
  obj={'tri_count':len(m.loop_triangles),'geometry_sha256':hashlib.sha256(vert.tobytes()+loop.tobytes()).hexdigest(),'matrix':[[float(z) for z in row] for row in o.matrix_world]}
  objs[o.name]=obj
  if o.name.startswith('Sea |'):continue
  images={}
  for mt in m.materials:
   for n in mt.node_tree.nodes:
    if n.type=='TEX_IMAGE' and n.image:
     assert n.image.packed_file
     images[n.image.name]={'pixels':tuple(n.image.size),'packed_sha256':hashlib.sha256(n.image.packed_file.data).hexdigest()}
  uv=array('f',[0])*len(m.uv_layers.active.data)*2;m.uv_layers.active.data.foreach_get('uv',uv)
  nonsea[o.name]={'uv_sha256':hashlib.sha256(uv.tobytes()).hexdigest(),'image_hashes':images}
 for tag in ('01-Daybreaks','02-Overcast'):
  wt=bpy.data.worlds[tag];nt=wt.node_tree;n=next(n for n in nt.nodes if n.type=='TEX_ENVIRONMENT');mapped=next(n for n in nt.nodes if n.type=='MAPPING')
  worlds[tag]={'image_sha256':hashlib.sha256(n.image.packed_file.data).hexdigest(),'rotation':tuple(mapped.inputs['Rotation'].default_value),'power':nt.nodes.get('Background').inputs['Strength'].default_value}
 return {'meshes':objs,'dry_mesh_uv_and_material_texture_hashes':nonsea,'cameras':cameras,'active_camera':s.camera.name,'worlds':worlds}
before=snapshot(src);after=snapshot(dest);assert before==after
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];images=[im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'];assert all(im.packed_file and min(im.size)>0 for im in images)
sea=next(o for o in obs if o.name.startswith('Sea |'));sea_tex={n.image.name:{'size':tuple(n.image.size),'packed_sha256':hashlib.sha256(n.image.packed_file.data).hexdigest()} for n in sea.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'}
assert len(sea_tex)==2
report={'baseline_sha256':sha(src),'candidate_blend_sha256':sha(dest),'source_unchanged':True,'same_all_mesh_geometry_and_transforms':True,'same_cameras_and_HDR_light':True,'same_nonsea_UV_and_texels':True,'dry_geometry_proof':after,'new_art_sea_images':sea_tex,'packed_blend_images':len(images),'rendered_before_frames_inherited_exact_sha':{x:sha(out/x) for x in ('day-before.jpg','overcast-before.jpg')},'original_scope':'static fictional civilian appearance study'}
# GLB was exported separately from the exact final file; clear scene to reimport.
g=out/'Northglass-Cape-water-v2.glb';bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(g))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==4
for o in obs:o.data.calc_loop_triangles()
assert sum(len(o.data.loop_triangles) for o in obs)==sum(v['tri_count'] for v in after['meshes'].values())
ims=[im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'];assert all(im.packed_file and min(im.size)>0 for im in ims)
with g.open('rb') as f:
 f.seek(12);n,t=struct.unpack('<II',f.read(8));j=json.loads(f.read(n))
 assert all('bufferView' in i and 'uri' not in i for i in j['images']) and all('uri' not in a for a in j['buffers'])
 sea=next(m for m in j['meshes'] if m['name'].startswith('Sea |'));assert 'COLOR_0' in sea['primitives'][0]['attributes']
 assert 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[])
 report['glb']={'sha256':sha(g),'triangles_equal':True,'triangles_total':sum(len(o.data.loop_triangles) for o in obs),'packed_images':len(ims),'no_external_buffers':True,'water_vertex_tint':True,'texture_sampler_clamp':any(s.get('wrapS')==33071 and s.get('wrapT')==33071 for s in j['samplers'])}
(out/'QA.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print('PASS 4 geometry exact; 3 dry textures & UV equal; 2 cameras + sky equal;',report['glb'])
