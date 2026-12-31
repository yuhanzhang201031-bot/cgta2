import bpy,json,struct,hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;r={}
def bounds(obs):
 v=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]
 return [[min(x[k] for x in v) for k in range(3)],[max(x[k] for x in v) for k in range(3)]]
def triangles(obs):
 t=0
 for ob in obs:ob.data.calc_loop_triangles();t+=len(ob.data.loop_triangles)
 return t
for l in [0,1]:
 p=P/('OrielCourt-LOD'+str(l)+'.glb');raw=p.read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]])
 ext=[(k,v['uri']) for k in ['images','buffers'] for v in d.get(k,[]) if v.get('uri')];assert not ext and len(d['images'])==4 and all('bufferView' in i for i in d['images'])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 r['LOD'+str(l)]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'reimported_mesh_instances':len(obs),'triangles':triangles(obs),'bounds':bounds(obs),'embedded_images':len(d['images']),'externalURIs':ext}
bpy.ops.wm.open_mainfile(filepath=str(P/'OrielCourt.blend'));sc=bpy.context.scene
for l in [0,1]:
 c=bpy.data.collections['LOD'+str(l)+' / Oriel Court'];obs=[o for o in c.objects if o.type=='MESH'];assert triangles(obs)==r['LOD'+str(l)]['triangles'];dif=max(abs(x-y) for aa,bb in zip(r['LOD'+str(l)]['bounds'],bounds(obs)) for x,y in zip(aa,bb));assert dif<.004
 r['LOD'+str(l)]['GLB_vs_blend_bounds_delta_max']=dif
delta=max(abs(x-y) for aa,bb in zip(r['LOD0']['bounds'],r['LOD1']['bounds']) for x,y in zip(aa,bb))
r['cross_LOD_absolute_bounds_delta_max']=delta;assert delta<.15
r['far_triangle_reduction_percent']=100*(1-r['LOD1']['triangles']/r['LOD0']['triangles']);assert r['far_triangle_reduction_percent']>38
imgs={i.name:{'packed':bool(i.packed_file),'size':list(i.size)} for i in bpy.data.images if i.users and i.source=='FILE'};assert len(imgs)==4 and all(v['packed'] for v in imgs.values())
r['editable_reopened']={'Blender':bpy.app.version_string,'packed_images':imgs,'west_occupied_residential_levels':18,'east_occupied_residential_levels':15,'shared_public_ground_levels':1}
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n')
# True geometric silhouettes: same fixed camera, no ground, uniform emission override, alpha threshold applied by image QA.
m=bpy.data.materials.new('Silhouette override - temporary');m.use_nodes=True;n=m.node_tree.nodes;n.clear();e=n.new('ShaderNodeEmission');out=n.new('ShaderNodeOutputMaterial');m.node_tree.links.new(e.outputs[0],out.inputs['Surface'])
bpy.context.view_layer.material_override=m;bpy.data.objects['Art studio backdrop only'].hide_render=True
for o in sc.objects:
 if o.type=='LIGHT':o.hide_render=True
sc.render.film_transparent=True;sc.render.resolution_x=500;sc.render.resolution_y=660;sc.render.resolution_percentage=100;sc.cycles.samples=6;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.threads_mode='FIXED';sc.render.threads=2
for l in [0,1]:
 for j in [0,1]:
  c=bpy.data.collections['LOD'+str(j)+' / Oriel Court'];c.hide_render=l!=j;c.hide_viewport=l!=j
 sc.render.filepath=str(P/('silhouette-LOD'+str(l)+'.png'));bpy.ops.render.render(write_still=True)
print(r)
