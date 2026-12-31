import bpy,hashlib,json,numpy as np
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;q=json.loads((w/'raw-QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def hashgeom(m):
 h=hashlib.sha256()
 for st,attr,t,n in [(m.vertices,'co',np.float32,3),(m.loops,'vertex_index',np.int32,1),(m.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(st)*n,t);st.foreach_get(attr,a);h.update(a.tobytes())
 for u in m.uv_layers:
  a=np.zeros(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
old=root/'PA-51-autumn-slope/Amber-Path-final.blend';lod=root/'PA-51-v2-lod/Amber-Path-LOD.blend';dst=out/'Dry-Plant-Selection.blend'
assert sha(old)==q['source_near_PA51_sha256'] and sha(lod)==q['source_prior_PA51v2_light_sha256'] and sha(dst)==q['editable_blend_sha256']
for file,key,field in [(old,'near','near_mesh_geometry_UV_SHA'),(lod,'far','far_mesh_geometry_UV_SHA')]:
 bpy.ops.wm.open_mainfile(filepath=str(file))
 for row in q['specimens']:
  m=bpy.data.meshes[row[key]];m.calc_loop_triangles()
  assert hashgeom(m)==row[field] and len(m.loop_triangles)==row[key+'_triangles']
bpy.ops.wm.open_mainfile(filepath=str(dst));s=bpy.context.scene;bpy.context.view_layer.update()
N=bpy.data.collections['01 | near reference specimens - existing geometry'];F=bpy.data.collections['02 | far static light specimens - existing LODs']
assert len(N.objects)==len(F.objects)==len(q['specimens'])==3
res=[]
for r in q['specimens']:
 n=next(o for o in N.objects if o.name.startswith(r['key']+' |'));f=next(o for o in F.objects if o.name.startswith(r['key']+' |'))
 assert hashgeom(n.data)==r['near_mesh_geometry_UV_SHA'] and hashgeom(f.data)==r['far_mesh_geometry_UV_SHA']
 n.data.calc_loop_triangles();f.data.calc_loop_triangles();assert len(n.data.loop_triangles)==r['near_triangles']and len(f.data.loop_triangles)==r['far_triangles']
 assert list(n.location)==list(f.location) and list(n.scale)==list(f.scale) and list(n.rotation_euler)==list(f.rotation_euler)
 # selected source near/far texture slots are the same actual material and image bytes.
 assert all(a==b for a,b in zip(n.data.materials,f.data.materials))
 res.append({'key':r['key'],'near_exact_original_mesh':True,'far_exact_existing_mesh':True,'same_placement':True,'same_material_slots':True,'shared_same_mesh_when_not_simplified':n.data==f.data})
rec={im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
assert rec=={i['name']:i['sha256']for i in q['packed_image_dependencies']};assert len(rec)==len([i for i in bpy.data.images if i.type=='IMAGE'])
ncam=bpy.data.objects['Near art reference framing'];fcam=bpy.data.objects['Far matching original versus old compact meshes']
assert [list(x)for x in ncam.matrix_world]==q['camera_matrix_near'] and [list(x)for x in fcam.matrix_world]==q['camera_matrix_far']
v={'actual_independent_blend_reopen':True,'all_selected_near_and_light_geometry_UV_SHA_independently_matched_to_original_archives':True,'all_actual_placements_and_material_slots_match':True,'all_packed_images_match_prior_verified_bytes':True,'source_specimen_count':len(res),'selected_mesh_check':res,'default_visibility_near_reference_only':not N.hide_render and F.hide_render,'near_far_camera_positions':q['camera_matrix_near'],'near_far_camera_matrix_exact':True}
(w/'reopen-proof.json').write_text(json.dumps(v,indent=2));print('REOPEN ACTUAL',len(res),len(rec),flush=True)
