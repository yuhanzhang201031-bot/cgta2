import bpy,json,hashlib,math
from pathlib import Path
import numpy as np
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-61-winter-ridge'
native=base/'Slate-Needle-final.blend';old=root/'PA-61-v2-pbr'/'Slate-Needle-PBR-art.glb';qa=json.loads((base/'QA.json').read_text());patch=json.loads((old.parent/'patch-validation.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(native)==qa['native_sha256'] and sha(old)==patch['new_glb_sha256']
bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene
src=bpy.data.objects['Snow-dusted loose rock 02'];m0=src.data;pose=[list(r) for r in src.matrix_world]
m0.calc_loop_triangles()
assert len(m0.loop_triangles)==1599
assetdir=w/'bake';assetdir.mkdir(exist_ok=True)
m=m0.copy();m.name='Original scan geometry | compact near UV';obj=bpy.data.objects.new('PA71 | snow-dusted rock 02',m);s.collection.objects.link(obj);obj.matrix_world=src.matrix_world.copy()
u0=m.uv_layers.active;u0.name='Original source scan UV'
orig=np.array([v.uv[:] for v in u0.data],dtype=np.float32);mn=orig.min(0);mx=orig.max(0);span=mx-mn;sc=.94/float(span.max())
compact=(orig-(mn+mx)/2)*sc+.5
u=m.uv_layers.new(name='Compact scenic bake UV')
u.data.foreach_set('uv',compact.ravel());m.uv_layers.active_index=len(m.uv_layers)-1;u.active_render=True
# Area proof: affine uniform scale preserves island orientation and local aspect.
def uvarea(a):
 q=np.array([list(t.loops) for t in m.loop_triangles]);p=a[q];d=p[:,1]-p[:,0];e=p[:,2]-p[:,0];return float(np.sum(abs(d[:,0]*e[:,1]-d[:,1]*e[:,0]))*.5)
area0=uvarea(orig);area=uvarea(compact)
assert area>area0*7 and compact.min()>.02 and compact.max()<.98
s.render.engine='CYCLES';s.cycles.samples=1;s.cycles.use_denoising=False;s.render.bake.margin=10;s.render.bake.use_selected_to_active=False
s.render.bake.normal_space='TANGENT';s.render.bake.normal_r='POS_X';s.render.bake.normal_g='POS_Y';s.render.bake.normal_b='POS_Z'
oldmat=m0.materials[0];records={}
for role,res in [('color',512),('normal',512),('rough',384)]:
 art=oldmat.copy();m.materials.clear();m.materials.append(art);ns=art.node_tree.nodes;lk=art.node_tree.links;bs=ns.get('Principled BSDF')
 if role!='normal':
  inp=bs.inputs['Base Color' if role=='color' else 'Roughness'];em=ns.new('ShaderNodeEmission')
  if inp.is_linked:lk.new(inp.links[0].from_socket,em.inputs[0])
  else:
   f=inp.default_value;em.inputs[0].default_value=f if role=='color' else (f,f,f,1)
  em.inputs[1].default_value=1;lk.new(em.outputs[0],next(n for n in ns if n.type=='OUTPUT_MATERIAL').inputs[0])
 im=bpy.data.images.new('Compact '+role,width=res,height=res,alpha=False,float_buffer=False);im.colorspace_settings.name='sRGB' if role=='color' else 'Non-Color'
 n=ns.new('ShaderNodeTexImage');n.image=im
 for nd in ns:nd.select=False
 n.select=True;ns.active=n
 bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
 bpy.ops.object.bake(type='NORMAL' if role=='normal' else 'EMIT')
 p=assetdir/(role+'-raw.png');im.filepath_raw=str(p);im.file_format='PNG';im.save()
 records[role]={'res':res,'raw_sha256':sha(p),'raw_bytes':p.stat().st_size,'colorspace':im.colorspace_settings.name}
 m.materials.clear();bpy.data.materials.remove(art);bpy.data.images.remove(im)
 print('BAKED',role,p.stat().st_size,flush=True)
record={'source_native_sha256':sha(native),'old_PBR_proxy_sha256':sha(old),'target_object':src.name,'old_representative_mesh':m0.name,'pose':pose,'source_scan_vertices':len(m0.vertices),'triangles':len(m0.loop_triangles),'source_uv_bounds':[mn.tolist(),mx.tolist()],'compact_uv_bounds':[compact.min(0).tolist(),compact.max(0).tolist()],'old_uv_triangle_area_sum':area0,'compact_uv_triangle_area_sum':area,'area_factor':area/area0,'linear_texel_density_factor_at_same_map_resolution':sc,'source_geometry_unchanged':True,'new_uv_layer_keeps_original_in_editable_source':True,'raw_bakes':records}
(o/'bake-proof.json').write_text(json.dumps(record,indent=2))
# Keep only editable object, no whole landscape duplicate. Native source preserved on original file.
for ob in list(s.objects):
 if ob!=obj:bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
# Retain mesh UV and source pose in this temporary local object; apply compact PBR materials after image packing with separate script.
mat=bpy.data.materials.new('Temporary placeholder before PBR packing');mat.use_nodes=True;m.materials.append(mat)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(w/'compact-rock-temp.blend'),compress=True)
print('DONE',area0,area,sc,flush=True)
