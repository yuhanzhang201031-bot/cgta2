import bpy,hashlib,struct,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;BASE=P.parent/'PA-1231-soracourt'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(obs):
 pts=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]
 return [[min(x[k] for x in pts) for k in range(3)],[max(x[k] for x in pts) for k in range(3)]]
def tris(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
def nearfp(path):
 bpy.ops.wm.open_mainfile(filepath=str(path));c=bpy.data.collections['LOD0 / Sora Court'];h=hashlib.sha256();mats=set()
 for o in sorted((o for o in c.objects if o.type=='MESH'),key=lambda o:o.name):
  h.update(o.name.encode());h.update(struct.pack('<16d',*(v for a in o.matrix_world for v in a)))
  me=o.data
  for v in me.vertices:h.update(struct.pack('<3f',*v.co))
  for p in me.polygons:h.update(struct.pack('<2I',len(p.vertices),p.material_index));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
  for u in me.uv_layers:
   h.update(u.name.encode())
   for p in u.data:h.update(struct.pack('<2f',*p.uv))
  for m in me.materials:
   h.update(m.name.encode());mats.add(m)
 for m in sorted(mats,key=lambda m:m.name):
  h.update(m.name.encode());h.update(struct.pack('<4f',*m.diffuse_color))
  if m.use_nodes:
   for n in sorted(m.node_tree.nodes,key=lambda n:n.name):
    h.update(n.name.encode());h.update(n.type.encode())
    for s in n.inputs:
     v=getattr(s,'default_value',None)
     if isinstance(v,(float,int)):h.update(repr(v).encode())
     elif v is not None:
      try:h.update(repr(tuple(v)).encode())
      except TypeError:pass
    if n.type=='TEX_IMAGE' and n.image:
     i=n.image;h.update(i.name.encode());h.update(hashlib.sha256(i.packed_file.data).digest() if i.packed_file else str(i.filepath).encode())
   for li in sorted(m.node_tree.links,key=lambda v:(v.from_node.name,v.from_socket.name,v.to_node.name,v.to_socket.name)):
    h.update(repr((li.from_node.name,li.from_socket.name,li.to_node.name,li.to_socket.name)).encode())
 return {'sha256_mesh_uv_material_nodes':h.hexdigest(),'mesh_instances':len([o for o in c.objects if o.type=='MESH']),'triangles':tris([o for o in c.objects if o.type=='MESH'])}
r={}
r['original_near_fingerprint']=nearfp(BASE/'SoraCourt.blend')
r['revised_blend_near_fingerprint']=nearfp(P/'SoraCourt-v2.blend')
assert r['original_near_fingerprint']==r['revised_blend_near_fingerprint']
r['baseline_files_sha256']={n:sha(BASE/n) for n in ['SoraCourt-LOD0.glb','SoraCourt-LOD1.glb','SoraCourt.blend','PA-59-SoraCourt.zip']}
r['near_glb_copy_sha256']=sha(P/'SoraCourt-LOD0-unchanged.glb');assert r['near_glb_copy_sha256']==r['baseline_files_sha256']['SoraCourt-LOD0.glb']
for k,n,expected_images in [('LOD0','SoraCourt-LOD0-unchanged.glb',5),('LOD1','SoraCourt-LOD1-v2.glb',5),('OptionalCorner','SoraCourt-Optional-Corner-Closure.glb',1)]:
 p=P/n;raw=p.read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]])
 ext=[(x,v['uri']) for x in ['images','buffers'] for v in d.get(x,[]) if v.get('uri')];assert not ext and len(d['images'])==expected_images and all('bufferView' in i for i in d['images'])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 r[k]={'bytes':len(raw),'sha256':sha(p),'triangles':tris(obs),'mesh_instances':len(obs),'bounds':bounds(obs),'embedded_images':len(d['images']),'externalURIs':ext}
bpy.ops.wm.open_mainfile(filepath=str(P/'SoraCourt-v2.blend'));sc=bpy.context.scene
for k,cname in [('LOD0','LOD0 / Sora Court'),('LOD1','LOD1 / Sora Court'),('OptionalCorner','Optional decorative corner closure - OFF by default')]:
 c=bpy.data.collections[cname];obs=[o for o in c.objects if o.type=='MESH'];assert tris(obs)==r[k]['triangles'];delta=max(abs(x-y) for aa,bb in zip(r[k]['bounds'],bounds(obs)) for x,y in zip(aa,bb));assert delta<.001
 r[k]['GLB_vs_blend_bounds_delta_max']=delta
assert c.hide_render and c.hide_viewport
r['optional_patch_default_hidden']=True
r['cross_LOD_bounds_delta']=max(abs(x-y) for aa,bb in zip(r['LOD0']['bounds'],r['LOD1']['bounds']) for x,y in zip(aa,bb));assert r['cross_LOD_bounds_delta']<.001
r['far_triangle_reduction_percent']=100*(1-r['LOD1']['triangles']/r['LOD0']['triangles']);r['far_triangle_increase_vs_old_percent']=100*(r['LOD1']['triangles']/55588-1)
imgs={i.name:{'packed':bool(i.packed_file),'size':list(i.size),'sha256':hashlib.sha256(i.packed_file.data).hexdigest() if i.packed_file else None} for i in bpy.data.images if i.users and i.source=='FILE'}
assert len(imgs)==5 and all(v['packed'] for v in imgs.values())
r['editable_packed_images']=imgs
r['Blender']=bpy.app.version_string
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n')
# Geometric silhouette from both collections and same camera. Optional patch hidden.
m=bpy.data.materials.new('Temporary silhouette override');m.use_nodes=True;n=m.node_tree.nodes;n.clear();e=n.new('ShaderNodeEmission');out=n.new('ShaderNodeOutputMaterial');m.node_tree.links.new(e.outputs[0],out.inputs['Surface'])
bpy.context.view_layer.material_override=m;bpy.data.objects['Art studio backdrop only'].hide_render=True
for o in sc.objects:
 if o.type=='LIGHT':o.hide_render=True
sc.render.film_transparent=True;sc.render.resolution_x=515;sc.render.resolution_y=660;sc.render.resolution_percentage=100;sc.cycles.samples=6;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.threads_mode='FIXED';sc.render.threads=2
for l in [0,1]:
 for j in [0,1]:
  c=bpy.data.collections['LOD'+str(j)+' / Sora Court'];c.hide_render=l!=j;c.hide_viewport=l!=j
 sc.render.filepath=str(P/('silhouette-LOD'+str(l)+'.png'));bpy.ops.render.render(write_still=True)
print(r)
