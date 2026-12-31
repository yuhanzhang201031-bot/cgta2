import bpy,hashlib,json,math
from pathlib import Path
from array import array
import numpy as np
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-61-winter-ridge'
native=base/'Slate-Needle-final.blend';old=root/'PA-61-v2-pbr'/'Slate-Needle-PBR-art.glb';glb=o/'Snow-dusted-rock-02-close.glb';blend=o/'Snow-dusted-rock-02-close.blend';bake=json.loads((o/'bake-proof.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(native)==bake['source_native_sha256'] and sha(old)==bake['old_PBR_proxy_sha256']
def raw_geometry(m):
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);l=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',l);return hashlib.sha256(v.tobytes()+l.tobytes()).hexdigest()
def uvhash(uv):
 a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);return hashlib.sha256(a.tobytes()).hexdigest()
def measure(o):
 m=o.data;m.calc_loop_triangles();coord=np.array([(o.matrix_world@v.co)[:] for v in m.vertices],dtype=np.float64);tri=np.array([coord[list(t.vertices)] for t in m.loop_triangles])
 return {'tri':tri,'bounds':np.stack([coord.min(0),coord.max(0)]),'tri_count':len(tri),'pose':[list(r) for r in o.matrix_world]}
bpy.ops.wm.open_mainfile(filepath=str(native));src=bpy.data.objects[bake['target_object']];g=raw_geometry(src.data);uv=uvhash(src.data.uv_layers.active);orig=measure(src)
bpy.ops.wm.open_mainfile(filepath=str(blend));s=bpy.context.scene;ed=bpy.data.objects['PA71 | snow-dusted rock 02'];assert raw_geometry(ed.data)==g and uvhash(ed.data.uv_layers['Original source scan UV'])==uv
assert ed.data.uv_layers.active.name=='Compact scenic bake UV'
pose_delta=float(np.max(abs(np.array(measure(ed)['pose'])-np.array(orig['pose']))));print('pose delta',pose_delta,flush=True);assert pose_delta<.0001
# Standalone source only needs one mesh and its three baked maps; remove inherited sky to keep small.
neutral=bpy.data.worlds.new('Neutral asset workspace');neutral.use_nodes=True;neutral.node_tree.nodes.get('Background').inputs['Color'].default_value=(.22,.22,.22,1);s.world=neutral
for ww in list(bpy.data.worlds):
 if ww!=neutral:bpy.data.worlds.remove(ww,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
imgs={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file};assert len(imgs)==3
assert set(imgs.values())=={x['sha256'] for x in bake['portable_maps'].values()}
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(blend));ed=bpy.data.objects['PA71 | snow-dusted rock 02'];assert raw_geometry(ed.data)==g and uvhash(ed.data.uv_layers['Original source scan UV'])==uv
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb));bpy.context.view_layer.update()
new=bpy.data.objects['PA71 | snow-dusted rock 02'];got=measure(new)
assert got['tri_count']==orig['tri_count']==1599
bd=float(np.max(abs(got['bounds']-orig['bounds'])));assert bd<.0001
# Compare world-space triangle coordinate rows with face/vertex ordering immaterial. Quantization tolerance is stated.
def sortedtri(a):
 a=np.rint(a*10000).astype(np.int64)
 return sorted(tuple(sorted(tuple(q) for q in row)) for row in a)
tmatch=sortedtri(orig['tri'])==sortedtri(got['tri'])
if not tmatch:
 # nearest-point and face signature tolerance using same triangle centroid order to avoid a rounding-boundary false mismatch.
 def canonical(a):
  tri=np.array([sorted(tuple(p) for p in row) for row in a]);cent=tri.mean(1);idx=np.lexsort((cent[:,2],cent[:,1],cent[:,0]));return tri[idx]
 aa,bb=canonical(orig['tri']),canonical(got['tri']);maxdelta=float(np.max(abs(aa-bb)));assert maxdelta<.0001
else:maxdelta=None
assert len([o for o in bpy.context.scene.objects if o.type=='MESH'])==1
mat=new.data.materials[0];nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF')
def imgs_for(input):
 seen=[]
 def walk(nd):
  if nd.type=='TEX_IMAGE':seen.append(nd.image)
  for q in nd.inputs:
   for l in q.links:walk(l.from_node)
 for l in input.links:walk(l.from_node)
 return list({a for a in seen})
proof={}
for role in ['Base Color','Normal','Roughness']:
 a=imgs_for(bs.inputs[role]);assert len(a)==1 and a[0].packed_file
 proof[role]={'name':a[0].name,'colorspace':a[0].colorspace_settings.name,'size_px':list(a[0].size),'sha256':hashlib.sha256(a[0].packed_file.data).hexdigest()}
assert proof['Base Color']['colorspace']=='sRGB' and proof['Normal']['colorspace']=='Non-Color' and proof['Roughness']['colorspace']=='Non-Color'
rep={'editable_blend_sha256':sha(blend),'editable_bytes':blend.stat().st_size,'editable_reopened':True,'editable_original_geometry_and_UV_byte_exact':True,'editable_world_pose_max_delta':pose_delta,'geometry_digest':g,'original_uv_digest':uv,'editable_has_only_three_packed_maps':True,'new_glb_sha256':sha(glb),'new_glb_bytes':glb.stat().st_size,'glb_reimported_one_mesh':True,'triangle_count':got['tri_count'],'world_bounds_max_delta':bd,'world_triangle_coordinate_comparison_quantized_1e-4_art_units':bool(tmatch),'exact_comparison_maxdelta_if_quantization_border':maxdelta,'actual_imported_pbr':proof}
(o/'geometry-proof.json').write_text(json.dumps(rep,indent=2));print('PASS',got['tri_count'],bd,tmatch,maxdelta,blend.stat().st_size,glb.stat().st_size,flush=True)
