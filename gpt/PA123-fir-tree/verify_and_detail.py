"""Read-only reimport comparisons and real view render from a saved standalone static art stage."""
import bpy, json, hashlib, struct, math
from pathlib import Path
from mathutils import Vector
from PIL import Image
r=Path.cwd();o=r/'pack';h=lambda b:hashlib.sha256(b).hexdigest()
src=json.loads((o/'source-files-and-exact-pack.json').read_text())
def datahash(a):
 a.data.calc_loop_triangles()
 # Ordering across stage and reimport is preserved, so compare strict local geometry/topology and exact world matrices.
 values=[q for v in a.data.vertices for q in v.co];verts=h(struct.pack('<%sf'%len(values),*values))
 tr=[n for t in a.data.loop_triangles for n in t.vertices];tri=h(struct.pack('<%sI'%len(tr),*tr))
 uv=[q for k in a.data.uv_layers[0].data for q in k.uv];uvh=h(struct.pack('<%sf'%len(uv),*uv))
 tf=[float(q)for row in a.matrix_world for q in row];trans=h(struct.pack('<16f',*tf))
 b=[a.matrix_world@v.co for v in a.data.vertices]
 return {'vertices':len(a.data.vertices),'triangles':len(a.data.loop_triangles),'vertex_sha256':verts,'triangles_sha256':tri,'uv_sha256':uvh,'world_matrix_sha256':trans,'bounds_min':[min(v[i]for v in b)for i in range(3)],'bounds_max':[max(v[i]for v in b)for i in range(3)]}
def colstats(obs):
 return {('bark'if 'Bark_Mat' in a.data.materials[0].name else'needles'):datahash(a)for a in obs if a.type=='MESH'}
result={}
for lod in [0,2]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 f=o/f'PA123-Fir-LOD{lod}.glb';assert h(f.read_bytes())==src['author_Lod_outputs'][str(lod)]['sha256']
 bpy.ops.import_scene.gltf(filepath=str(f));bpy.context.view_layer.update()
 result[str(lod)]={'fresh_reimport':colstats(bpy.context.scene.objects)}
 assert sum(k['triangles']for k in result[str(lod)]['fresh_reimport'].values())==[6813,2278][lod==2]
 for a in bpy.context.scene.objects:
  if a.type=='MESH':
   material=a.data.materials[0]
   u=[{'name':n.image.name,'packed_sha256': h(n.image.packed_file.data) if n.image.packed_file else None}for n in material.node_tree.nodes if n.type=='TEX_IMAGE']
   result[str(lod)].setdefault('packed_images',[]).extend(u)
bpy.ops.wm.open_mainfile(filepath=str(o/'PA123-Fir-author-review.blend'))
s=bpy.context.scene
cols=[bpy.data.collections[n]for n in ['Fir author LOD0 · near original','Fir author LOD2 · distant original']]
for lod,c in zip([0,2],cols):
 for q in cols:q.hide_viewport=q.hide_render=False
 bpy.context.view_layer.update()
 st=colstats(c.objects)
 a=result[str(lod)]
 assert st==a['fresh_reimport'],(lod,a,st)
 a['editable_stage_mesh_topology_uv_world_transform_strict_equal']=True
 # Every actual image in each source material is packed and corresponds to exact source PNG bytes.
 packed={h(n.image.packed_file.data) for ob in c.objects if ob.type=='MESH' for n in ob.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
 desired={q['sha256']for q in src['author_Lod_outputs'][str(lod)]['material_images_original_bytes_exact']}
 assert packed==desired,(packed,desired)
 a['editable_stage_original_image_sha256_verified']=sorted(packed)
(o/'actual-reimport.json').write_text(json.dumps(result,indent=2))
# Close shot: brief actual full CPU render, unchanged stage materials.
for c in cols:c.hide_viewport=c.hide_render=c==cols[1]
bpy.context.view_layer.update()
s.camera=bpy.data.objects['Fir needles and twig near inspection'];s.render.resolution_x=840;s.render.resolution_y=640;s.cycles.samples=32;s.cycles.adaptive_min_samples=10;s.cycles.adaptive_threshold=.05;s.cycles.use_denoising=False;s.render.threads=2;s.render.filepath=str(o/'03-LOD0-needle-detail.jpg')
bpy.ops.render.render(write_still=True)
# Same-camera binary-opacity projected silhouettes: exact original opacity threshold.
s.camera=bpy.data.objects['Fir whole silhouette matched camera'];s.render.resolution_x=528;s.render.resolution_y=600;s.cycles.samples=16;s.cycles.adaptive_threshold=.03;s.cycles.transparent_max_bounces=20;s.cycles.max_bounces=3;s.view_settings.view_transform='Standard';s.view_settings.exposure=0
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.film_transparent=False
s.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=0
for a in bpy.data.collections['Independent neutral presentation only'].objects:
 if a.type!='CAMERA':a.hide_render=True
mats={ob.data.materials[0]for ob in cols[0].objects if ob.type=='MESH'}
for m in mats:
 n=m.node_tree.nodes;l=m.node_tree.links;out=n.get('Material Output');bs=next(z for z in n if z.type=='BSDF_PRINCIPLED')
 e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(1,1,1,1);e.inputs[1].default_value=1.
 if 'Bark_Mat' in m.name:l.new(e.outputs[0],out.inputs['Surface'])
 else:
  a=bs.inputs['Alpha'].links[0].from_socket
  # Preserve upstream alpha mask node; Blender importer already applies source .376 cutoff where necessary.
  mix=n.new('ShaderNodeMixShader');tr=n.new('ShaderNodeBsdfTransparent')
  l.new(a,mix.inputs[0]);l.new(tr.outputs[0],mix.inputs[1]);l.new(e.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs['Surface'])
for lod,c in zip([0,2],cols):
 for q in cols:q.hide_render=q.hide_viewport=q!=c
 s.render.filepath=str(o/f'opacity-LOD{lod}.png');bpy.ops.render.render(write_still=True)
