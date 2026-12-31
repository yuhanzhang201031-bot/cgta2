import bpy,hashlib,json,time
from array import array
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
orig=root/'PA-157-low-mist-art/Farwater-Low-Mist.blend';p=o/'Farwater-Pattern-Art-Mist.blend'
proof=json.loads((o/'patch-proof-mist.json').read_text());assert sha(p)==proof['candidate_blend_SHA'] and sha(orig)==proof['source_original_SHA']
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
assert s.world.name=='02-Overcast' and s.use_nodes and s.node_tree.nodes['PA157 artistic haze overlay'].inputs[2].links[0].from_node.name=='Original art haze overlay'
assert s.cycles.samples==84 and s.cycles.seed==151 and (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1260,760,100)
assert [[float(x) for x in rr] for rr in s.camera.matrix_world]==proof['same_camera_matrix'] and s.camera.data.lens==proof['same_camera_lens']
assert len([ob for ob in s.objects if ob.type=='MESH'])==len(proof['mesh_proof'])==12
for name,item in proof['mesh_proof'].items():
 ob=bpy.data.objects[name];m=ob.data;m.calc_loop_triangles();h=hashlib.sha256()
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);h.update(v.tobytes())
 ll=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',ll);h.update(ll.tobytes())
 for uv in m.uv_layers:
  a=array('f',[0])*2*len(uv.data);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 assert h.hexdigest()==item['geometry_UV_SHA']
 for c in m.color_attributes:
  a=array('f',[0])*4*len(c.data);c.data.foreach_get('color',a);assert hashlib.sha256(a.tobytes()).hexdigest()==item['color_attribute_SHA'][c.name]
 assert [[float(x) for x in rr] for rr in ob.matrix_world]==item['matrix'] and len(m.loop_triangles)==item['triangles']
imgs={im.name:hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
assert imgs==proof['new_image_sha'] and len(imgs)==16
assert all(imgs[k]==v for k,v in proof['old_image_sha'].items())
sea=next(ob for ob in s.objects if ob.name.startswith('Open water |'));ns=sea.data.materials[0].node_tree.nodes
assert ns['Principled BSDF'].inputs['Normal'].links[0].from_node.name=='PA160 normalize artistic shading'
assert ns['Principled BSDF'].inputs['Roughness'].links[0].from_node.name=='PA160 retain old far roughness'
assert ns['Image Texture'].image.name=='Sea-polished-normal.jpg' and ns['Image Texture.001'].image.name=='Sea-polished-rough.jpg'
s.render.filepath=str(o/'water-art-mist-actual.jpg');t=time.monotonic();bpy.ops.render.render(write_still=True)
assert sha(orig)==proof['source_original_SHA'] and sha(p)==proof['candidate_blend_SHA']
q={'new_candidate_reopened_actual_render':True,'all_original_geometry_and_packed_images_verified':True,'candidate_source_SHA_unchanged':sha(p),'original_source_SHA_unchanged':sha(orig),'actual_same_camera_84_samples':{'file':'water-art-mist-actual.jpg','sha256':sha(o/'water-art-mist-actual.jpg'),'seconds':time.monotonic()-t}}
(o/'actual-mist-proof.json').write_text(json.dumps(q,ensure_ascii=False,indent=2));print('MIST_FINAL',q,flush=True)
