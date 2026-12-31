import bpy,hashlib,json,time,numpy as np
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent
p=o/'Farwater-Island.blend';base=root/'PA-79-sea-polish/Northglass-Cape-sea-polish.blend';summer=root/'PA-86-summer-sky/Northglass-Cape-summer-sky.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();q=json.loads((o/'build-proof.json').read_text())
assert sha(p)==q['new_blend_sha'] and sha(base)==q['source_PA79_SHA'] and sha(summer)==q['source_PA86_SHA']
def mesh_digest(m):
 coords=np.array([v.co[:] for v in m.vertices],dtype=np.float32);loops=np.array([l.vertex_index for l in m.loops],dtype=np.int32)
 uv=np.array([u.uv[:] for u in m.uv_layers.active.data],dtype=np.float32)
 return hashlib.sha256(coords.tobytes()+loops.tobytes()+uv.tobytes()).hexdigest()
# Read only proven old artworks to confirm exact mesh/UV and all reused packed image data.
bpy.ops.wm.open_mainfile(filepath=str(base))
srcmeshes={n:mesh_digest(bpy.data.objects[n].data) for n in q['old_scan_mesh_data_proof']}
assert all(srcmeshes[n]==v['mesh_sha'] for n,v in q['old_scan_mesh_data_proof'].items())
srcimages={hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
bpy.ops.wm.open_mainfile(filepath=str(summer));srcimages|={hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
assert (s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage)==(1260,760,100)
objs=[ob for ob in s.objects if ob.type=='MESH'];assert len(objs)==len(q['placed_meshes'])+2
for name,item in q['placed_meshes'].items():
 ob=bpy.data.objects[name];assert mesh_digest(ob.data)==item['mesh_sha']==srcmeshes[item['old_source']]
 assert [[float(x) for x in r] for r in ob.matrix_world]==item['matrix']
packed={im.name:{'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'size':list(im.size)} for im in bpy.data.images if im.type=='IMAGE' and im.packed_file}
assert len([im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'])==len(packed)
assert all(v['sha256'] in srcimages for v in packed.values())
assert not any(ob.type=='LIGHT' for ob in s.objects)
assert 'PA151 | summer photographic sky (day)' in bpy.data.worlds and '02-Overcast' in bpy.data.worlds
assert [[float(x) for x in r] for r in s.camera.matrix_world]==q['camera_matrix']
mesh_counts={}
for ob in objs:
 m=ob.data;m.calc_loop_triangles();mesh_counts[ob.name]={'triangles':len(m.loop_triangles),'mesh_vertices':len(m.vertices),'min_z':float(min((ob.matrix_world@v.co).z for v in m.vertices)),'max_z':float(max((ob.matrix_world@v.co).z for v in m.vertices))}
# Decorative rock edges must intersect the static painted water plane in this art composition, rather than hover above. No physical model.
assert all(mesh_counts[n]['min_z']<-.2 for n in q['placed_meshes'])
def select_world(v):
 s.world=bpy.data.worlds['PA151 | summer photographic sky (day)' if v==0 else '02-Overcast']
 for mat in bpy.data.materials:
  if mat.node_tree is None:continue
  n=mat.node_tree.nodes
  if 'PA151 light art selector' in n:n['PA151 light art selector'].outputs[0].default_value=v
  if 'PA79 sky artwork selection' in n:n['PA79 sky artwork selection'].outputs[0].default_value=v
select_world(0)
s.cycles.samples=84;s.cycles.adaptive_threshold=.057;s.render.filepath='//farwater-day.jpg'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
finalsha=sha(p)
frames={}
for v,tag in [(0,'farwater-day'),(1,'farwater-overcast')]:
 select_world(v);s.render.filepath=str(o/(tag+'.jpg'));t=time.monotonic();bpy.ops.render.render(write_still=True)
 fn=o/(tag+'.jpg')
 frames[tag]={'sha256':sha(fn),'bytes':fn.stat().st_size,'duration_sec':time.monotonic()-t,'world':s.world.name,'samples_max':s.cycles.samples,'adaptive_threshold':s.cycles.adaptive_threshold,'actual_resolution':[1260,760],'seed':s.cycles.seed}
 print('ACTUAL',tag,frames[tag],flush=True)
 assert sha(base)==q['source_PA79_SHA'] and sha(summer)==q['source_PA86_SHA']
 report={'scope':q['scope'],'base_source_SHA':q['source_PA79_SHA'],'summer_source_SHA':q['source_PA86_SHA'],'source_unchanged':True,'new_blend_sha256':finalsha,'same_old_rock_mesh_geometry_UV_exact':True,'same_old_packed_images_all_sha':True,'all_13_or_more_images_packed':packed,'old_source_meshes':srcmeshes,'actual_mesh_objects':len(objs),'actual_mesh_datablocks':len({ob.data.name for ob in objs}),'expanded_triangles':sum(r['triangles'] for r in mesh_counts.values()),'mesh_stats':mesh_counts,'camera_matrix':q['camera_matrix'],'camera_lens':s.camera.data.lens,'static_rock_lowest_art_vertex_below_sea_for_all_placed':True,'actual_frames':frames,'first_reopen_ok':True}
 (o/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
# Check that final saved source opens with default day and packed images intact, without overwriting it.
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
assert s.world.name=='PA151 | summer photographic sky (day)' and s.cycles.samples==84 and sha(p)==finalsha
assert len([x for x in s.objects if x.type=='MESH'])==len(objs)
report['final_saved_source_reopened_day_and_mesh_count']=True
(o/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
