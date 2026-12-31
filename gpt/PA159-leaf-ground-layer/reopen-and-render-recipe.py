"""Actual matched review from freshly reloaded original PA152 and independent optional additions."""
import bpy,hashlib,json,struct
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;o=r/'pack';sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
proof=json.loads((o/'layer-and-source-proof.json').read_text());base=p/'PA152-woodland-layers/pack/PA152-WoodlandLayers-editable.blend';layer=o/'PA159-LeafLayerAdditions.blend'
assert sha(base)==proof['base_source_sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;bpy.context.view_layer.update()
def geom(m):
 v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);L=[v.tobytes(),lo.tobytes()]
 for u in m.uv_layers:
  x=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',x);L.append(x.tobytes())
 return hashlib.sha256(b''.join(L)).hexdigest()
def obj(o):return (o.type,tuple(tuple(x)for x in o.matrix_world),o.hide_render,o.data.name if o.data else None,tuple(x.material.name for x in o.material_slots))
def mat(m):
 n=m.node_tree.nodes;l=m.node_tree.links
 def stable(v):
  if isinstance(v,(float,int,str,bool)):return repr(v)
  try:return repr(tuple(v))
  except:return type(v).__name__
 return hashlib.sha256(repr((m.name,[(q.name,q.type,q.image.name if q.type=='TEX_IMAGE'and q.image else None,[(x.name,stable(x.default_value)if hasattr(x,'default_value')else None)for x in q.inputs])for q in n],sorted((q.from_node.name,q.from_socket.name,q.to_node.name,q.to_socket.name)for q in l))).encode()).hexdigest()
old_obj={q.name:obj(q)for q in bpy.data.objects};old_geom={q.name:geom(q.data)for q in bpy.data.objects if q.type=='MESH'};old_mat={m.name:mat(m)for m in bpy.data.materials if m.use_nodes};old_img={q.name:hashlib.sha256(q.packed_file.data).hexdigest()for q in bpy.data.images if q.packed_file}
with bpy.data.libraries.load(str(layer),link=False)as (f,t):
 assert proof['new_layer_additive_collection'] in f.collections;t.collections=[proof['new_layer_additive_collection']]
col=t.collections[0];s.collection.children.link(col);bpy.context.view_layer.update()
assert len(col.objects)==proof['object_addition_count'];assert all(obj(bpy.data.objects[k])==v for k,v in old_obj.items());assert all(geom(bpy.data.objects[k].data)==v for k,v in old_geom.items());assert all(mat(bpy.data.materials[k])==v for k,v in old_mat.items());assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in old_img.items())
# New leaf/plant geometry identity persisted in independent saved layer.
leaf_hashes={a['new_local_mesh_hash']for a in proof['leaf_component_source']}
for a in proof['plant_records']:assert geom(bpy.data.objects[a['object']].data)==a['same_source_mesh_hash']
for a in proof['leaf_records']:assert geom(bpy.data.objects[a['object']].data) in leaf_hashes
images={hashlib.sha256(n.image.packed_file.data).hexdigest()for ob in col.objects if ob.type=='MESH'for m in ob.data.materials for n in m.node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
assert images=={a['sha256']for a in proof['used_image_hashes'].values()}
for ob in col.objects:ob.data.calc_loop_triangles()
assert sum(len(o.data.loop_triangles)for o in col.objects)==proof['expanded_addition_mesh_triangles']
g=bpy.data.objects['Generic ordinary woodland art swatch'];b=BVHTree.FromPolygons([g.matrix_world@v.co for v in g.data.vertices],[list(q.vertices)for q in g.data.polygons])
def gz(x,y):q,*_=b.ray_cast(Vector((x,y,10)),Vector((0,0,-1)),25);assert q is not None;return float(q.z)
skin=bpy.data.objects['PA159 existing-slope thin local leaf material layer'];zg=[(skin.matrix_world@v.co).z-gz((skin.matrix_world@v.co).x,(skin.matrix_world@v.co).y) for v in skin.data.vertices]
assert max(abs(z-.008)for z in zg)<.001
lg=[]
for a in proof['leaf_records']:
 ob=bpy.data.objects[a['object']];dif=[(ob.matrix_world@v.co).z-gz((ob.matrix_world@v.co).x,(ob.matrix_world@v.co).y) for v in ob.data.vertices];lg.append({'name':ob.name,'nearest_original_ground_visual_abs_gap_m':min(abs(v)for v in dif),'minimum_signed_clearance_m':min(dif)})
rj={'source_stage_sha256':sha(base),'additive_library_sha256':sha(layer),'all_original_objects_exact':len(old_obj),'all_original_meshUV_exact':len(old_geom),'all_original_material_graphs_exact':len(old_mat),'all_original_packed_image_sha_exact':len(old_img),'new_collection_objects':len(col.objects),'new_expanded_mesh_triangles':proof['expanded_addition_mesh_triangles'],'new_layer_used_original_image_hashes_exact':sorted(images),'prior_leaf_and_plant_mesh_hashes_verified':True,'new_skin_old_ground_eight_mm_max_dev_m':max(abs(z-.008)for z in zg),'new_leaf_nearest_original_ground_max_abs_gap_m':max(a['nearest_original_ground_visual_abs_gap_m']for a in lg),'new_leaf_check':lg,'no_original_scene_save':True,'same_cameras_lights_preserved':True}
(o/'independent-reopen-proof.json').write_text(json.dumps(rj,indent=2))
# Actual matched render settings from previous PA152 day pictures.
assert s.camera.name=='C1 lower fern and mixed grove';s.render.resolution_x=960;s.render.resolution_y=690;s.render.image_settings.quality=89;s.cycles.samples=48;s.cycles.adaptive_min_samples=14;s.cycles.adaptive_threshold=.04;s.cycles.use_denoising=False
sun=bpy.data.objects['Filtered warm daylight'];fill=bpy.data.objects['Soft blue sky fill'];rim=bpy.data.objects['Soft background fill'];bg=s.world.node_tree.nodes['Background'];assert abs(sun.data.energy-1.85)<.001 and abs(bg.inputs[1].default_value-.52)<.001 and fill.data.energy==800 and rim.data.energy==1100
for name,cam in [('02-after-camera-1.jpg','C1 lower fern and mixed grove'),('04-after-camera-2.jpg','C2 shaded branch and fir view')]:
 s.camera=bpy.data.objects[cam];s.render.filepath=str(o/name);bpy.ops.render.render(write_still=True)
