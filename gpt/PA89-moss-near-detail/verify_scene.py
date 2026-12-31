import bpy,hashlib,json
from pathlib import Path
import numpy as np
r=Path.cwd();d=r/'pack';p=r.parent/'PA83-path-vegetation/pack/CreeksidePathEdge-PA83-editable.blend';q=d/'PA89-local-detail-editable.blend'
def val(v):
 if isinstance(v,(bool,str,int,float)):return v
 try:return list(map(float,v))
 except:return str(v)
def meshhash(o):
 me=o.data;v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);loops=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',loops);uvs=[]
 for ll in me.uv_layers:
  x=np.empty(len(ll.data)*2,np.float32);ll.data.foreach_get('uv',x);uvs.append(x.tobytes())
 return hashlib.sha256(v.tobytes()+loops.tobytes()+b''.join(uvs)+str(tuple(tuple(row)for row in o.matrix_world)).encode()).hexdigest()
def mg(m):
 nd=[]
 for n in m.node_tree.nodes:
  row={'name':n.name,'type':n.type,'values':{i.name:val(i.default_value)for i in n.inputs if hasattr(i,'default_value')and not i.is_linked}}
  if n.type=='TEX_IMAGE':assert n.image.packed_file;row['packed_sha256']=hashlib.sha256(n.image.packed_file.data).hexdigest();row['color_space']=n.image.colorspace_settings.name;row['extension']=n.extension
  nd.append(row)
 return {'nodes':sorted(nd,key=lambda a:a['name']),'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links)}
def snapshot(f):
 bpy.ops.wm.open_mainfile(filepath=str(f));bpy.context.view_layer.update();s=bpy.context.scene
 ob={o.name:{'geometry':meshhash(o),'materials':[x.material.name if x.material else ''for x in o.material_slots]}for o in bpy.data.objects if o.type=='MESH'}
 meshes={o.name:{'triangles':sum(len(p.vertices)-2 for p in o.data.polygons),'vertices':len(o.data.vertices)}for o in bpy.data.objects if o.type=='MESH'}
 mats={m.name:mg(m)for m in {ma for o in bpy.data.objects if o.type=='MESH'for ma in o.data.materials if ma and ma.use_nodes}}
 # original unused but retained material is included in revised file.
 old=next(m for m in bpy.data.materials if m.name.startswith('Creek-edge art surface'));mats[old.name]=mg(old)
 camera={o.name:[val(o.location),val(o.rotation_euler),o.data.lens,o.data.type]for o in bpy.data.objects if o.type=='CAMERA'}
 lamp={o.name:[val(o.location),val(o.rotation_euler),o.data.energy,val(o.data.color),o.data.type]for o in bpy.data.objects if o.type=='LIGHT'}
 w=s.world.node_tree.nodes['Background'];world=[val(w.inputs[0].default_value),w.inputs[1].default_value]
 settings=[s.render.engine,s.cycles.samples,s.cycles.seed,s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage,s.view_settings.view_transform,s.view_settings.exposure,s.view_settings.gamma,s.render.image_settings.file_format,s.camera.name]
 collections={c.name:[c.hide_render,c.hide_viewport,sorted(o.name for o in c.objects)]for c in bpy.data.collections}
 return {'objects':ob,'mesh_counts':meshes,'materials':mats,'cameras':camera,'lamps':lamp,'world':world,'settings':settings,'collections':collections}
a=snapshot(p);b=snapshot(q);g=next(k for k in a['objects'] if k.startswith('Wet creekside shoulder'))
# All object geometry and all preexisting material graphs / bytes / lighting exactly unchanged.
aa={k:v['geometry']for k,v in a['objects'].items()};bb={k:v['geometry']for k,v in b['objects'].items()};assert aa==bb
assert a['mesh_counts']==b['mesh_counts']
assert {k:v for k,v in a['objects'].items()if k!=g}=={k:v for k,v in b['objects'].items()if k!=g}
assert all(v==b['materials'][k]for k,v in a['materials'].items())
assert all(a[k]==b[k]for k in ('cameras','lamps','world','settings','collections'))
assert len(b['materials'])==len(a['materials'])+1
new_name=b['objects'][g]['materials'][0];assert new_name.startswith('PA89')
new=bpy.data.materials[new_name];der=json.loads((d/'source-and-raster-validation.json').read_text())['outputs'];im={}
for n in new.node_tree.nodes:
 if n.type=='TEX_IMAGE'and n.image.name.startswith('PA89-local-'):
  assert n.image.packed_file
  h=hashlib.sha256(n.image.packed_file.data).hexdigest();assert h==der[n.image.name]['sha256'];im[n.image.name]={'size':list(n.image.size),'sha256':h}
assert len(im)==4
print('Exact original base geometry, all original materials incl original ground graph and packed bytes, all plant/stone transforms, lights, cameras/renderer, original foliage settings retained.')
res={'actual_blender_reopen':bpy.app.version_string,'original_all_geometry_uv_transforms_unchanged':True,'all_preexisting_materials_including_original_ground_graph_and_packed_texture_bytes_unchanged':True,'all_non_ground_slots_unchanged':True,'all_cameras_lights_world_and_settings_unchanged':True,'all_collections_and_lod_flags_unchanged':True,'only_changed_material_slot':g,'ground_original_material':a['objects'][g]['materials'][0],'ground_candidate_material':new_name,'mesh_objects':len(a['objects']),'mesh_triangle_counts':a['mesh_counts'],'new_packed_exact_derivative_images':im,'note':'Only the near swatch receives this optional Blender material layer. Original medium/far material remains untouched and is explicitly selected in the medium evidence shot; no runtime LOD integration.'}
(d/'blender-reopen-validation.json').write_text(json.dumps(res,indent=2))
