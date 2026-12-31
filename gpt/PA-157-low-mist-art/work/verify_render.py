import bpy,hashlib,json,time
from array import array
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent
orig=root/'PA-151-openwater-isle/Farwater-Island.blend';src=o/'Farwater-Low-Mist.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((o/'patch-proof.json').read_text());assert sha(orig)==proof['original_source_sha256'] and sha(src)==proof['candidate_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
assert s.use_nodes and s.world.name=='02-Overcast'
assert s.cycles.samples==84 and s.cycles.seed==151 and (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1260,760,100)
assert [[float(x) for x in rr] for rr in s.camera.matrix_world]==proof['camera_matrix'] and s.camera.data.lens==proof['camera_lens']
assert len([x for x in s.objects if x.type=='MESH'])==12
for name,p in proof['geometry'].items():
 ob=bpy.data.objects[name];m=ob.data;m.calc_loop_triangles();h=hashlib.sha256()
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);h.update(v.tobytes())
 loop=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loop);h.update(loop.tobytes())
 for uv in m.uv_layers:
  a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 assert h.hexdigest()==p['geometry_and_UV_SHA'] and len(m.loop_triangles)==p['triangles']
 for c in m.color_attributes:
  a=array('f',[0])*4*len(c.data);c.data.foreach_get('color',a);assert hashlib.sha256(a.tobytes()).hexdigest()==p['colors'][c.name]
 assert [[float(x) for x in rr] for rr in ob.matrix_world]==p['matrix']
images={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
assert images==proof['candidate_packed_images']
assert all(images[k]==v for k,v in proof['old_13_packed_images_same'].items())
assert len(images)==14
comp=s.node_tree.nodes['PA157 artistic haze overlay'];assert comp.inputs[2].links[0].from_node.name=='Original art haze overlay';assert comp.inputs[1].links[0].from_node.type=='R_LAYERS';assert comp.outputs[0].links[0].to_node.type=='COMPOSITE'
for im in bpy.data.images:
 if im.type=='IMAGE' and im.name!='Render Result':assert im.packed_file
s.render.filepath=str(o/'low-mist-actual.jpg');t=time.monotonic();bpy.ops.render.render(write_still=True)
assert sha(orig)==proof['original_source_sha256'] and sha(src)==proof['candidate_blend_sha256']
ref=root/'PA-151-openwater-isle/farwater-overcast.jpg';assert sha(ref)=='c6d252d30815aa83e28325d5f095a572c135a3f2978fd9ee467aa1c1f15c41bb'
report={'source_proof':proof,'independent_candidate_reopened':True,'reopened_mesh_SHA_UV_color_matrix_exact':True,'reopened_packed_14_images_exact':True,'candidate_and_original_source_SHA_unchanged':True,'source_actual_before_SHA':sha(ref),'new_actual_after_SHA':sha(o/'low-mist-actual.jpg'),'same_actual_camera_resolution_seed_samples_and_original_overcast_photo':True,'actual_after_render_settings':{'res':[1260,760],'samples_max':84,'seed':151,'adaptive_threshold':s.cycles.adaptive_threshold,'seconds':time.monotonic()-t},'scope':'New static visual fog-like artwork only, not meteorology, physical atmosphere/visibility, actual water or real-world map/navigation/military/game.'}
(o/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print('FINAL_ACTUAL',report['new_actual_after_SHA'],flush=True)
