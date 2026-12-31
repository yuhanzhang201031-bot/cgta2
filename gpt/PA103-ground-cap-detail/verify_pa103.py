import bpy,json,hashlib,os
from pathlib import Path
import numpy as np
r=Path.cwd();p=r.parent;pack=r/'pack';work=r/'work';src=Path(os.environ.get('PA103_BASE_BLEND',str(p/'PA96-treepit-detail/pack/PA96-TreePit-editable.blend')));rev=work/'PA103-treepit-review-copy.blend'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src)=='4e76975c31daecf4c8341db2c67b92d8f6affd855130ce75ba2fdce49d23502a'
target='Tree pit rim grate | Matte cast iron';newname='PA103 six low rounded decorative caps'
def val(v):
 if isinstance(v,(float,int,bool,str)):return v
 try:return list(map(float,v))
 except:return str(v)
def hashobj(o):
 vals=[o.type.encode(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str(o.parent.name if o.parent else '').encode()]
 if o.type=='MESH':
  m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);vals.extend([v.tobytes(),lo.tobytes()])
  for u in m.uv_layers:
   a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);vals.append(a.tobytes())
  vals.append(str([x.material.name if x.material else ''for x in o.material_slots]).encode())
 return hashlib.sha256(b''.join(vals)).hexdigest()
def matsnap(m):
 nd=[]
 for n in m.node_tree.nodes:
  x={'name':n.name,'type':n.type,'values':{a.name:val(a.default_value)for a in n.inputs if hasattr(a,'default_value')and not a.is_linked},'outputs':{a.name:val(a.default_value)for a in n.outputs if hasattr(a,'default_value')and not a.is_linked and n.type in ('VALUE','RGB')}}
  if n.type=='TEX_IMAGE'and n.image:
   x.update({'image':n.image.name,'packed_sha':hashlib.sha256(n.image.packed_file.data).hexdigest()if n.image.packed_file else None,'colorspace':n.image.colorspace_settings.name})
  nd.append(x)
 return {'nodes':sorted(nd,key=lambda a:a['name']),'links':sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links)}
def components(m):
 adj={v.index:set()for v in m.vertices}
 for e in m.edges:a,b=e.vertices;adj[a].add(b);adj[b].add(a)
 vc=set(adj);res=[]
 while vc:
  k=min(vc);stack=[k];seen={k};vc.remove(k)
  while stack:
   a=stack.pop()
   for b in adj[a]&vc:vc.remove(b);stack.append(b);seen.add(b)
  pts=[tuple(float(x)for x in m.vertices[i].co)for i in seen]
  ff=[{'coords':tuple(tuple(float(x)for x in m.vertices[k].co)for k in p.vertices),'mat':p.material_index,'smooth':p.use_smooth}for p in m.polygons if set(p.vertices)<=seen]
  digest=hashlib.sha256(repr((sorted(pts),sorted(ff,key=lambda a:repr(a)))).encode()).hexdigest()
  res.append({'center':tuple((min(v[i]for v in pts)+max(v[i]for v in pts))*.5 for i in range(3)),'hash':digest,'vertex_count':len(seen),'face_count':len(ff)})
 return sorted(res,key=lambda a:a['center'][0])
def snap(f,ids=None):
 bpy.ops.wm.open_mainfile(filepath=str(f));s=bpy.context.scene;res={}
 for fr in [1,2,3]:
  s.frame_set(fr);bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if (ids is None or o.name in ids)]
  mats={m for o in obs if o.type=='MESH'for m in o.data.materials if m and m.use_nodes}
  obj={o.name:[hashobj(o),o.hide_render,o.hide_viewport]for o in obs if o.name!=target}
  camera={o.name:[val(o.location),val(o.rotation_euler),o.data.lens,o.data.sensor_width]for o in obs if o.type=='CAMERA'}
  lights={o.name:[val(o.location),val(o.rotation_euler),o.data.energy,val(o.data.color),o.data.type]for o in obs if o.type=='LIGHT'}
  w=s.world.node_tree.nodes['Background'];world=[val(w.inputs[0].default_value),w.inputs[1].default_value]
  res[str(fr)]={'objects':obj,'materials':{m.name:matsnap(m)for m in mats},'cameras':camera,'lights':lights,'world':world,'source_render_settings':[s.camera.name,s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage,s.cycles.samples,s.cycles.seed,s.view_settings.view_transform,s.view_settings.exposure]}
 return res
a=snap(src);names=list(a['2']['objects']);orig=components(bpy.data.objects[target].data);ids=names+[target];oldmaterial=bpy.data.objects[target].data.materials[0].name
b=snap(rev,ids);assert a==b
keep=components(bpy.data.objects[target].data);assert len(keep)==12 and [x['hash']for x in keep]==[x['hash']for x in orig if x['center'][0]>0];assert bpy.data.objects[target].data.materials[0].name==oldmaterial
n=bpy.data.objects[newname];assert n.data.materials[0].name==oldmaterial;assert len(components(n.data))==6
n.data.calc_loop_triangles();tri=len(n.data.loop_triangles)
expected=[min(v.co[i]for v in n.data.vertices)for i in range(3)]+[max(v.co[i]for v in n.data.vertices)for i in range(3)]
ch=components(n.data)
# Real append from object-only Blender library and independent GLB reimport.
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(str(pack/'PA103-CosmeticCapsOnly.blend'),link=False)as (a0,b0):
 assert newname in a0.objects;b0.objects=[newname]
lib=b0.objects[0];bpy.context.scene.collection.objects.link(lib);bpy.context.view_layer.update();assert components(lib.data)==ch;assert max(abs(x)for x in lib.location)<1e-7
lib.data.calc_loop_triangles();assert len(lib.data.loop_triangles)==tri
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(pack/'PA103-CosmeticCapsOnly.glb'));bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if o.type=='MESH'];assert len(obs)==1
g=obs[0];g.data.calc_loop_triangles();assert len(g.data.loop_triangles)==tri
points=[g.matrix_world@v.co for v in g.data.vertices];actual=[min(v[i]for v in points)for i in range(3)]+[max(v[i]for v in points)for i in range(3)]
err=max(abs(x-y)for x,y in zip(expected,actual));assert err<.00001
res={'Blender_version':bpy.app.version_string,'original_other_objects_per_frame':{k:len(v['objects'])for k,v in a.items()},'original_material_count':len(a['2']['materials']),'all_old_object_hashes_except_original_target_mesh_and_old_material_graphs_cameras_lights_world_original_frame_and_render_settings_matched':True,'original_six_removed_only':True,'other_twelve_original_component_coordinate_face_material_smooth_hashes_exact':[x['hash']for x in keep],'original_material_name':oldmaterial,'new_caps_count':6,'standalone_object_only_blend_actual_append_geometry_match':True,'standalone_glb_actual_reimport_triangle_count':tri,'standalone_glb_same_local_bounds_error_m':err,'standalone_glb_one_mesh':True,'standalone_glb_no_textures_required':True,'local_revised_review_scene_sha256':sha(rev),'source_scene_sha256':sha(src),'scope':'Static non-functional decorative art; no map/game/functional structure.'}
(pack/'reopen-and-reimport-verification.json').write_text(json.dumps(res,indent=2));print('Verified all original scene states except six local caps, existing 12 component geometry, Blender library append & GLB reimport:',tri,'triangles.')
