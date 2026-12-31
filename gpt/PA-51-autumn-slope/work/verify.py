import bpy,hashlib,json,math
from pathlib import Path
from array import array
from collections import Counter
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend';p=out/'Amber-Path-final.blend'
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert sha(src)==json.loads((src.parent/'QA.json').read_text())['candidate_blend_sha256']
def digest(o):
 m=o.data;v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);li=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',li)
 u=array('f',[0])*2*len(m.uv_layers.active.data);m.uv_layers.active.data.foreach_get('uv',u)
 t=[]
 for mat in m.materials:
  for n in mat.node_tree.nodes:
   if n.type=='TEX_IMAGE' and n.image:t.append(hashlib.sha256(n.image.packed_file.data).hexdigest())
 return {'mesh_bytes_sha':hashlib.sha256(v.tobytes()+li.tobytes()).hexdigest(),'uv_sha':hashlib.sha256(u.tobytes()).hexdigest(),'texture_shas':sorted(t)}
bpy.ops.wm.open_mainfile(filepath=str(src));orig={o.name:digest(o) for o in bpy.context.scene.objects if o.name.startswith('West Reed |') or o.name.startswith('Sea |')};assert len(orig)==2
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
new={o.name:digest(o) for o in s.objects if o.name.startswith('West Reed |') or o.name.startswith('Sea |')};assert new==orig
objs=[o for o in s.objects if o.type=='MESH'];meshes={o.data for o in objs}
for m in meshes:m.calc_loop_triangles();assert len(m.loop_triangles)>0
cats={}
for n in ('01 | medium grass kit instances','02 | static shrubs','03 | gravel stones','04 | original dry stems'):
 a=[o for o in bpy.data.collections[n].objects if o.type=='MESH'];ms={o.data for o in a};cats[n]={'placed_mesh_instances':len(a),'shared_mesh_datablocks':len(ms),'distinct_geometry_triangles':sum(len(m.loop_triangles) for m in ms),'drawn_triangles_before_any_runtime_culling':sum(len(o.data.loop_triangles) for o in a)}
assert cats['01 | medium grass kit instances']['placed_mesh_instances']>2000
imgs=[im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'];assert all(im.packed_file and min(im.size)>0 for im in imgs)
source_manifest=json.loads((out/'sources.json').read_text())
for r in source_manifest:
 q=w/'assets'/r['asset']/r['file']
 assert q.exists() and sha(q)==r['sha256']
land=bpy.data.objects['Sculpted trail | varied autumn slope'];assert {'Trail transition','Soil tone','Patchy autumn turf'}<=set(c.name for c in land.data.color_attributes)
alpha_mats=[]
for m in bpy.data.materials:
 if not m.use_nodes:continue
 bs=m.node_tree.nodes.get('Principled BSDF')
 if not bs or not bs.inputs['Alpha'].is_linked:continue
 alpha_mats.append(m.name)
assert any('Grass |' in n for n in alpha_mats) and any('rooibos' in n for n in alpha_mats)
skyproof=json.loads((out/'sky-sources.json').read_text());dayder=json.loads((out/'sky-local-derivative.json').read_text())
sky={}
for tag in ['01-Daybreaks','02-Overcast']:
 node=next(n for n in bpy.data.worlds[tag].node_tree.nodes if n.type=='TEX_ENVIRONMENT');im=node.image;h=hashlib.sha256(im.packed_file.data).hexdigest()
 row=next(a for a in skyproof if a['world']==tag);assert h==(dayder['derivative_sha256'] if tag=='01-Daybreaks' else row['derived_hdr_sha256'])
 sky[tag]={'sha256':h,'size':list(im.size)}
report={'blender':bpy.app.version_string,'candidate_sha256':sha(p),'reused_original_background_source_sha256':sha(src),'background_original_mesh_UV_texture_hashes_equal':True,'background_transforms_repositioned_for_scene':True,'reopened':True,'placed_mesh_objects':len(objs),'distinct_linked_mesh_datablocks':len(meshes),'distinct_mesh_triangles':sum(len(m.loop_triangles) for m in meshes),'instanced_triangles_sum_not_unique_assets':sum(len(o.data.loop_triangles) for o in objs),'groups':cats,'all_images_packed':True,'packed_image_count':len(imgs),'packed_image_metadata':{i.name:[*i.size,hashlib.sha256(i.packed_file.data).hexdigest()] for i in imgs},'verified_original_asset_download_files':len(source_manifest),'vegetation_alpha_materials':alpha_mats,'source_model_kits':'Grass Medium 02, Shrub 02, Wild Rooibos Bush, Rock Moss Set 01 (variants/instances do not count as independent assets), plus original static seed stems','ground_mesh_vertices':len(land.data.vertices),'ground_mesh_triangles':len(land.data.loop_triangles),'ground_height_difference':max(v.co.z for v in land.data.vertices)-min(v.co.z for v in land.data.vertices),'ground_painted_transition_masks':[c.name for c in land.data.color_attributes],'camera':s.camera.name,'camera_matrix':[[x for x in row] for row in s.camera.matrix_world],'lens':s.camera.data.lens,'sky':sky,'scope':'independent fictional civilian scenery, no actual geodata/species/wind/weather simulation, no game/deploy'}
(out/'QA.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print('PASS',report['placed_mesh_objects'],report['distinct_linked_mesh_datablocks'],report['groups'],report['packed_image_count'])
