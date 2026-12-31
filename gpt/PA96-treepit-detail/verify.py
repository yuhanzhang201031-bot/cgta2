"""Verify saved stage and independent GLB by actual Blender reopen/import; exact existing-asset checks."""
import bpy,json,hashlib,struct,os
from pathlib import Path
import numpy as np
from mathutils import Vector
r=Path.cwd();p=r.parent;out=r/'pack';meta=json.loads((out/'inputs.json').read_text());base=Path(os.environ.get('PA96_BASE_BLEND',str(p/'PA-1231-wetstreet-v2/Rainline-Row-v2.blend')))
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(base)==meta['previous_sources']['PA-1231-wetstreet-v2/Rainline-Row-v2.blend']['sha256']
def val(x):
 if isinstance(x,(str,int,float,bool)):return x
 try:return list(map(float,x))
 except:return str(x)
def objfp(o):
 arr=[str(tuple(tuple(x)for x in o.matrix_world)).encode(),o.type.encode(),str(o.parent.name if o.parent else '').encode()]
 if o.type=='MESH':
  m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);arr.extend([v.tobytes(),lo.tobytes()])
  for u in m.uv_layers:
   a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);arr.append(a.tobytes())
  arr.append(str([a.material.name if a.material else ''for a in o.material_slots]).encode())
 return hashlib.sha256(b''.join(arr)).hexdigest()
def matsnap(m):
 nd=[]
 for n in m.node_tree.nodes:
  a={'name':n.name,'type':n.type,'values':{x.name:val(x.default_value)for x in n.inputs if hasattr(x,'default_value')and not x.is_linked},'out_values':{x.name:val(x.default_value)for x in n.outputs if hasattr(x,'default_value')and not x.is_linked and n.type in ['VALUE','RGB']}}
  if n.type=='TEX_IMAGE'and n.image:
   a['file_sha']=hashlib.sha256(n.image.packed_file.data).hexdigest()if n.image.packed_file else None
   a['image_name']=n.image.name;a['cs']=n.image.colorspace_settings.name
  nd.append(a)
 return {'nodes':sorted(nd,key=lambda z:z['name']),'links':sorted((x.from_node.name,x.from_socket.name,x.to_node.name,x.to_socket.name)for x in m.node_tree.links)}
def snap(f,filters=None):
 bpy.ops.wm.open_mainfile(filepath=str(f));s=bpy.context.scene;res={}
 for frame in [1,2,3]:
  s.frame_set(frame);bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if filters is None or o.name in filters]
  mats={m for o in obs if o.type=='MESH'for m in o.data.materials if m and m.use_nodes}
  obj={o.name:{'fingerprint':objfp(o),'hide_render':o.hide_render,'hide_viewport':o.hide_viewport}for o in obs}
  cam={o.name:[val(o.location),val(o.rotation_euler),o.data.lens,o.data.sensor_width]for o in obs if o.type=='CAMERA'}
  lamps={o.name:[val(o.location),val(o.rotation_euler),o.data.energy,val(o.data.color),o.data.type]for o in obs if o.type=='LIGHT'}
  w=s.world.node_tree.nodes['Background'];world=[val(w.inputs[0].default_value),w.inputs[1].default_value]
  res[str(frame)]={'objects':obj,'materials':{m.name:matsnap(m)for m in mats},'cameras':cam,'lamps':lamps,'world':world}
 return res
a=snap(base);names=list(a['2']['objects']);b=snap(out/'PA96-TreePit-editable.blend',names);assert a==b
bpy.context.scene.frame_set(2);bpy.context.view_layer.update()
additions=list(bpy.data.collections['PA96 · one existing pit optional visual additions'].objects);assert len(additions)==3
world={o.name:[tuple(min((o.matrix_world@v.co)[i]for v in o.data.vertices)for i in range(3)),tuple(max((o.matrix_world@v.co)[i]for v in o.data.vertices)for i in range(3))]for o in additions}
expected={o.name:len([j for q in o.data.polygons for j in range(len(q.vertices)-2)])for o in additions}
packimgs={}
for m in {a for o in additions for a in o.data.materials if a and a.use_nodes}:
 for n in m.node_tree.nodes:
  if n.type=='TEX_IMAGE'and n.image:
   assert n.image.packed_file;packimgs[n.image.name]={'size':list(n.image.size),'sha256':hashlib.sha256(n.image.packed_file.data).hexdigest()}
expectedinputs={x['sha256']for a in meta['materials'].values()for x in a.get('adapted_files',a.get('files',{})).values()}
assert all(x['sha256'] in expectedinputs for x in packimgs.values())
# Parse the actual emitted GLB's embedded image records and alpha flags, then import.
g=out/'PA96-TreePit-VisualOnly.glb';blob=g.read_bytes();jl,jt=struct.unpack_from('<II',blob,12);j=json.loads(blob[20:20+jl]);bl,bt=struct.unpack_from('<II',blob,20+jl);binary=blob[28+jl:28+jl+bl];ims=[]
for i in j.get('images',[]):
 v=j['bufferViews'][i['bufferView']];bs=binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
 ims.append({'name':i.get('name'),'mime':i['mimeType'],'sha256':hashlib.sha256(bs).hexdigest(),'bytes':len(bs),'source_exact':hashlib.sha256(bs).hexdigest()in expectedinputs})
alphas=[{'name':m.get('name'),'mode':m.get('alphaMode','OPAQUE'),'cutoff':m.get('alphaCutoff'),'doubleSided':m.get('doubleSided',False)}for m in j.get('materials',[])]
assert sum(a['mode']=='MASK'and abs(a['cutoff']-.45)<1e-6 and a['doubleSided']for a in alphas)==2,alphas
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(g));bpy.context.view_layer.update()
actual=[];count=0
for o in bpy.data.objects:
 if o.type!='MESH':continue
 o.data.calc_loop_triangles();n=len(o.data.loop_triangles);count+=n
 bd=[o.matrix_world@v.co for v in o.data.vertices];mn=[min(v[i]for v in bd)for i in range(3)];mx=[max(v[i]for v in bd)for i in range(3)]
 # Match object by original name, and compare local bounds after removing original PA47 placement.
 assert o.name in world,(o.name,list(world));lo,hi=world[o.name];lo=[lo[0]+16,lo[1]+19.2,lo[2]];hi=[hi[0]+16,hi[1]+19.2,hi[2]]
 err=max(abs(a-b)for a,b in zip(mn+mx,lo+hi));assert err<.0001
 assert n==expected[o.name]
 actual.append({'name':o.name,'triangles':n,'bounds_min':mn,'bounds_max':mx,'local_bound_error_m':err})
assert len(actual)==3 and count==sum(expected.values())
res={'Blender_version':bpy.app.version_string,'actual_stage_reopen_and_3_frame_original_object_material_light_camera_world_state_match':True,'all_original_objects':len(names),'original_mesh_or_object_hashes_per_frame':{k:len(v['objects'])for k,v in a.items()},'original_material_count':len(a['2']['materials']),'only_new_visual_geometry_count':3,'actual_reimport':actual,'total_new_triangles':count,'GLB_materials':alphas,'GLB_embedded_images':ims,'stage_packed_derivative_or_original_images':packimgs,'no_runtime_integration':True}
(out/'reimport-and-original-state.json').write_text(json.dumps(res,indent=2));print('Verified old stage three frames, three-mesh actual import, triangles',count)
