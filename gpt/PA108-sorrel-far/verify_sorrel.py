import bpy,json,hashlib,struct,os,math
from pathlib import Path
import numpy as np
r=Path.cwd();p=r.parent;pack=r/'pack';work=r/'work';old=Path(os.environ.get('PA108_BASE_BLEND',str(p/'PA-1231-understory/pack/WoodlandEdge.blend')));new=work/'PA108-review-stage.blend';meta=json.loads((pack/'geometry-and-anchor-comparison.json').read_text())
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(old)==meta['old_source_blender_sha']
def geometry(o):
 m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);x=[v.tobytes(),lo.tobytes(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str([m.name for m in m.materials]).encode()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);x.append(a.tobytes())
 return hashlib.sha256(b''.join(x)).hexdigest()
def val(v):
 if isinstance(v,(int,float,str,bool)):return v
 try:return list(map(float,v))
 except:return str(v)
def matsnap(m):
 nd=[]
 for n in m.node_tree.nodes:
  x={'name':n.name,'type':n.type,'values':{a.name:val(a.default_value)for a in n.inputs if hasattr(a,'default_value')and not a.is_linked}}
  if n.type=='TEX_IMAGE'and n.image:
   assert n.image.packed_file;x.update({'image_name':n.image.name,'packed_sha':hashlib.sha256(n.image.packed_file.data).hexdigest(),'colorspace':n.image.colorspace_settings.name})
  nd.append(x)
 return {'nodes':sorted(nd,key=lambda q:q['name']),'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links)}
def snapshot(f,ids=None):
 bpy.ops.wm.open_mainfile(filepath=str(f));s=bpy.context.scene
 for c in bpy.data.collections:c.hide_viewport=False
 for o in bpy.data.objects:o.hide_viewport=False
 bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if o.type=='MESH'and(ids is None or o.name in ids)]
 mats={m for o in obs for m in o.data.materials if m and m.use_nodes}
 lamps={o.name:[val(o.location),val(o.rotation_euler),o.data.energy,val(o.data.color),o.data.type]for o in bpy.data.objects if o.type=='LIGHT'}
 w=s.world.node_tree.nodes['Background'];world=[val(w.inputs[0].default_value),w.inputs[1].default_value]
 return {'geometry':{o.name:geometry(o)for o in obs},'materials':{m.name:matsnap(m)for m in mats},'lights':lamps,'world':world}
a=snapshot(old);assert a['geometry']==meta['original_geometry_hashes'];b=snapshot(new,set(a['geometry']));assert a==b
g=bpy.data.collections['PA108 Sorrel distant candidate — optional LOD2'];obs=list(g.objects);assert len(obs)==315
def count(m):m.calc_loop_triangles();return len(m.loop_triangles)
newmap={o.name:geometry(o)for o in obs};stage_tri=sum(count(o.data)for o in obs);assert stage_tri==meta['new_far_selected_triangles']
stage_unique=len(set(o.data for o in obs));assert stage_unique==6
# Actual standalone collection append in fresh Blender. Neither stage nor source are overwritten.
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(pack/'PA108-SorrelDistant-only.blend'),link=False)as (a0,b0):
 name='PA108 Sorrel distant candidate — optional LOD2';assert name in a0.collections;b0.collections=[name]
c=b0.collections[0];bpy.context.scene.collection.children.link(c);c.hide_viewport=False
bpy.context.view_layer.update();assert len(c.objects)==315 and len(set(o.data for o in c.objects))==6 and sum(count(o.data)for o in c.objects)==stage_tri
assert {o.name:geometry(o)for o in c.objects}==newmap
# Actual self-contained GLB, prior compact old textures exact and mask cutoff preserved.
f=pack/'PA108-SorrelDistant-LOD2.glb';blob=f.read_bytes();jl=struct.unpack_from('<I',blob,12)[0];j=json.loads(blob[20:20+jl]);raw=blob[28+jl:]
def get(i):
 q=j['bufferViews'][i];st=q.get('byteOffset',0);return raw[st:st+q['byteLength']]
assert len(j['nodes'])==315 and len(j['meshes'])==6 and len(j['materials'])==1 and len(j['images'])==3
ma=j['materials'][0];assert ma['alphaMode']=='MASK'and ma['alphaCutoff']==.45 and ma['doubleSided']
allim={im['name']:hashlib.sha256(get(im['bufferView'])).hexdigest()for im in j['images']}
assert allim=={k:v['sha256']for k,v in meta['glb_embedded_exact_old_far_images'].items()}
# Real reimport and per instance triangles / bounds comparison vs staged candidate.
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if o.type=='MESH'];assert len(obs)==315 and len(set(o.data for o in obs))==6 and sum(count(o.data)for o in obs)==stage_tri
exp={q['new_name']:q for q in meta['root_and_placement']};errs=[];tr_diff=[]
for ob in obs:
 q=exp[ob.name];vv=[ob.matrix_world@v.co for v in ob.data.vertices];bounds=[float(min(v[i]for v in vv))for i in range(3)]+[float(max(v[i]for v in vv))for i in range(3)]
 e=max(abs(x-y)for x,y in zip(bounds,q['new_world_bounds']));assert e<.0001;errs.append(e)
 oldmat=meta['variant_metrics'][q['old_variant']];assert count(ob.data)==oldmat['new_tri']
res={'Blender_version':bpy.app.version_string,'actual_full_original_stage_reopen_geometry_uv_transforms_existing_source_materials_packed_images_lighting_world_unchanged':True,'original_mesh_instances_verified':len(b['geometry']),'original_material_graph_count':len(b['materials']),'new_standalone_library_actual_collection_append_geometry_match':True,'actual_GLTF_reimport_instances':len(obs),'actual_GLTF_reimport_shared_meshes':len(set(o.data for o in obs)),'actual_GLTF_reimport_expanded_triangles':stage_tri,'actual_GLTF_reimport_max_staged_world_bounds_error_m':max(errs),'all_three_material_images_byte_exact_old_PA49_compact_far':allim,'alpha':{'mode':'MASK','cutoff':.45,'double_sided':True},'old_base_hash_unchanged':sha(old),'review_stage_hash':sha(new),'no_runtime_game_FPS_or_physics':True}
(pack/'actual-reimport-and-source-verification.json').write_text(json.dumps(res,indent=2));print('Actual library/GLB 315 instances 6 shared meshes',stage_tri,'triangles; 919 original mesh objects unchanged.')
