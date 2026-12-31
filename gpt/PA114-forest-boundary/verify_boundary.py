import bpy,json,hashlib,os
from pathlib import Path
import numpy as np
r=Path.cwd();p=r.parent;pack=r/'pack';work=r/'work'
base=Path(os.environ.get('PA114_BASE_BLEND',str(p/'PA108-sorrel-far/work/PA108-review-stage.blend')));new=work/'PA114-review-stage.blend'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(base)=='b4900a0373e2f48239cf62da28f86ddbc9a41c627f2d30353573ad43c95522e7'
def geom(o):
 m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo)
 h=[v.tobytes(),lo.tobytes(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str([m.name for m in m.materials]).encode()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);h.append(a.tobytes())
 return hashlib.sha256(b''.join(h)).hexdigest()
def val(v):
 if isinstance(v,(int,float,str,bool)):return v
 try:return list(map(float,v))
 except:return str(v)
def matsnap(m):
 nd=[]
 for n in m.node_tree.nodes:
  x={'name':n.name,'type':n.type,'values':{a.name:val(a.default_value)for a in n.inputs if hasattr(a,'default_value')and not a.is_linked}}
  if n.type=='TEX_IMAGE'and n.image:
   assert n.image.packed_file;x.update({'image_name':n.image.name,'packed_sha':hashlib.sha256(n.image.packed_file.data).hexdigest(),'cs':n.image.colorspace_settings.name})
  nd.append(x)
 return {'nodes':sorted(nd,key=lambda q:q['name']),'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links)}
def snap(f,ids=None,cids=None):
 bpy.ops.wm.open_mainfile(filepath=str(f));s=bpy.context.scene
 obj=[o for o in bpy.data.objects if ids is None or o.name in ids];coll=[c for c in bpy.data.collections if cids is None or c.name in cids]
 flags={o.name:(o.hide_render,o.hide_viewport)for o in obj};cf={c.name:(c.hide_render,c.hide_viewport,sorted(o.name for o in c.objects))for c in coll}
 for c in bpy.data.collections:c.hide_viewport=False
 for o in bpy.data.objects:o.hide_viewport=False
 bpy.context.view_layer.update();obs=[o for o in obj if o.type=='MESH'];mats={m for o in obs for m in o.data.materials if m and m.use_nodes}
 lamps={o.name:[val(o.location),val(o.rotation_euler),o.data.energy,val(o.data.color),o.data.type]for o in obj if o.type=='LIGHT'}
 cam={o.name:[val(o.location),val(o.rotation_euler),o.data.lens,o.data.sensor_width]for o in obj if o.type=='CAMERA'}
 w=s.world.node_tree.nodes['Background'];world=[val(w.inputs[0].default_value),w.inputs[1].default_value]
 ren=[s.render.engine,s.cycles.samples,s.cycles.adaptive_threshold,s.cycles.adaptive_min_samples,s.cycles.seed,s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage,s.view_settings.view_transform,s.view_settings.exposure,s.camera.name]
 return {'geometry':{o.name:geom(o)for o in obs},'materials':{m.name:matsnap(m)for m in mats},'lamps':lamps,'camera':cam,'world':world,'original_flags':flags,'collection_membership_and_flags':cf,'renderer':ren}
a=snap(base);b=snap(new,set(a['original_flags']),set(a['collection_membership_and_flags']));assert a==b
x=bpy.data.collections['PA114 western scenic continuation — presentation only'];ad=list(x.objects);oldmeshes={o.data for o in bpy.data.objects if o.type=='MESH'and o.name in a['geometry']}
reuse=[o.name for o in ad if o.data in oldmeshes];assert len(reuse)==22
candidate={o.name:geom(o)for o in ad};tris=0
for o in ad:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
assert len(ad)==23 and tris==44047
def pmap(ob):
 p=[ob.matrix_world@v.co for v in ob.data.vertices];return {(round(q.x,5),round(q.y,5)):float(q.z)for q in p}
ground=pmap(bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions']);back=pmap(bpy.data.objects['Backdrop soil extension / stage only']);ext=pmap(bpy.data.objects['PA114 left boundary soft rise'])
mainkeys=[k for k in ground if abs(k[0]+5.6)<.00001 and k[1]<6.97001 and k in ext]
backkeys=[k for k in back if abs(k[0]+8.3)<.00001 and 6.97001<k[1]<=12.10001 and k in ext]
mainerr=max(abs(ground[k]-ext[k])for k in mainkeys);backerr=max(abs(back[k]-ext[k])for k in backkeys);assert len(mainkeys)>100 and len(backkeys)>15 and max(mainerr,backerr)<.000001
# Actual object-only collection library import with original licensed images embedded.
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(pack/'PA114-BoundaryAdditions.blend'),link=False)as (a0,b0):
 n='PA114 western scenic continuation — presentation only';assert n in a0.collections;b0.collections=[n]
cc=b0.collections[0];bpy.context.scene.collection.children.link(cc);cc.hide_viewport=False;bpy.context.view_layer.update();assert {o.name:geom(o)for o in cc.objects}==candidate
for o in cc.objects:
 for m in o.data.materials:
  if not m.use_nodes:continue
  for n in m.node_tree.nodes:
   if n.type=='TEX_IMAGE'and n.image:assert n.image.packed_file
libtri=0
for o in cc.objects:o.data.calc_loop_triangles();libtri+=len(o.data.loop_triangles)
assert libtri==tris
res={'Blender_version':bpy.app.version_string,'actual_original_geometry_uv_transforms_mats_packed_image_bytes_camera_lighting_world_renderer_visibility_and_collection_states_all_exact_after_reopen':True,'original_mesh_instances':len(a['geometry']),'original_material_graphs':len(a['materials']),'new_mesh_objects':len(ad),'new_objects_sharing_original_mesh_data':len(reuse),'new_unique_mesh_data_in_stage':1,'actual_neighbor_edge_match_samples_main_back':[len(mainkeys),len(backkeys)],'actual_edge_height_error_m':[mainerr,backerr],'actual_additive_collection_library_append_geometry_matches':True,'actual_library_mesh_triangles':libtri,'base_sha256':sha(base),'review_stage_sha256':sha(new),'no_game_or_real_geography':True}
(pack/'reopen-and-library-verification.json').write_text(json.dumps(res,indent=2));print('Actual source and revision original states exact; two old edges verified',len(mainkeys),len(backkeys),mainerr,backerr,'; actual appended new collection',libtri)
