"""Read-only independent reopen and retained static geometry/source equality audit."""
from pathlib import Path
import bpy,numpy as np,json,hashlib,collections
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-parking-composition/PA154-parked-street-art.blend';F=R/'PA163-facade-background-local.blend';q=json.loads((R/'reversible-art-patch-proof.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(P)==q['PA154_sha256']
def fp(o):
 s=hashlib.sha256();s.update(np.array(o.matrix_world,dtype='<f4').tobytes())
 if o.type=='MESH':
  m=o.data;s.update(m.name.encode());a=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',a);s.update(a.tobytes());s.update(str([tuple(p.vertices) for p in m.polygons]).encode());s.update(str([p.material_index for p in m.polygons]).encode());s.update(str([a.name if a else '' for a in m.materials]).encode())
 elif o.type=='CAMERA':s.update(str((o.data.lens,o.data.clip_start,o.data.clip_end,o.data.type)).encode())
 elif o.type=='LIGHT':s.update(str((o.data.energy,list(o.data.color),o.data.type)).encode())
 return s.hexdigest()
def camera_settings(S):
 return {'camera':S.camera.name,'camera_transform':list(map(list,S.camera.matrix_world)),'camera_lens':S.camera.data.lens,'world':S.world.name,'cyc_seed':S.cycles.seed,'max_bounces':S.cycles.max_bounces,'sample_clamp_indirect':S.cycles.sample_clamp_indirect,'resolution':[S.render.resolution_x,S.render.resolution_y],'samples':S.cycles.samples,'view_transform':S.view_settings.view_transform,'look':S.view_settings.look,'exposure':S.view_settings.exposure,'gamma':S.view_settings.gamma}
def face_sig(m,p):
 uv=m.uv_layers.active;v=[]
 for li in p.loop_indices:
  vtx=m.vertices[m.loops[li].vertex_index].co;coords=tuple(int(round(float(j)*1e7)) for j in vtx)
  tex=tuple(int(round(float(j)*1e6)) for j in uv.data[li].uv) if uv else ();v.append((coords,tex))
 return (p.material_index,p.use_smooth,tuple(int(round(float(j)*1e5)) for j in p.normal),tuple(sorted(v)))
bpy.ops.wm.open_mainfile(filepath=str(P));S=bpy.context.scene;bpy.context.view_layer.update()
old={o.name:fp(o) for o in S.objects};cam= camera_settings(S);oldside={}
for x in q['retained_partial_old_meshes']:
 o=S.objects[x['old']];oldside[x['old']]=collections.Counter(face_sig(o.data,p) for p in o.data.polygons)
bpy.ops.wm.open_mainfile(filepath=str(F));T=bpy.context.scene;bpy.context.view_layer.update()
new={o.name:fp(o) for o in T.objects};removed=set(x['old'] for x in q['retained_partial_old_meshes'])|set(q['omitted_old_endwall_attached_art_objects'])
unchanged=set(old)-removed;assert len(unchanged)==q['unchanged_original_object_fingerprints']==594
assert all(new.get(n)==old[n] for n in unchanged);assert not(removed&set(new));assert camera_settings(T)==cam
assert len(bpy.data.libraries)==1 and bpy.data.libraries[0].filepath.startswith('//')
base=Path(bpy.path.abspath(bpy.data.libraries[0].filepath)).resolve();assert sha(base)==q['PA31_sha256']
for x in q['retained_partial_old_meshes']:
 o=T.objects[x['local_retained']];a=collections.Counter(face_sig(o.data,p) for p in o.data.polygons)
 assert sum(a.values())==x['retained_faces'];assert not(a-oldside[x['old']])
records=[]
for x in q['new_distinct_replacement_storefronts']:
 n=x['name'];obs=[o for o in T.objects if o.type=='MESH' and o.name.startswith('PA163 '+n+' | ')];assert len(obs)==x['source_mesh_count'];root=T.objects[x['parent']];assert all(o.parent==root for o in obs)
 assert sha(R.parent/x['source'])==x['source_sha256'];a=np.concatenate([np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]) for o in obs]);bb=np.array([a.min(0),a.max(0)])
 for o in obs:o.data.calc_loop_triangles()
 tri=sum(len(o.data.loop_triangles) for o in obs);assert tri==x['source_triangles'];err=float(np.max(np.abs(bb-np.array(x['actual_new_bbox']))));assert err<1e-5
 records.append({'name':n,'source_sha256':x['source_sha256'],'triangles':tri,'mesh_count':len(obs),'reopened_bounds_delta':err,'own_root':root.name})
# Linked base remained unchanged; local source textures are packed and no new external files added.
loc=[o for o in T.objects if o.type=='MESH' and not o.library];mats=set(m for o in loc for m in o.data.materials if m);ims=set(n.image for m in mats if m.use_nodes for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and not n.image.library)
assert all(im.packed_file is not None or bool(im.packed_files) or im.source=='GENERATED' for im in ims)
locside=[o for o in loc if o.name.startswith('PA163 Kiln side art / ')];assert len(locside)>0
rec={'before_SHA':sha(P),'after_SHA':sha(F),'linked_base_relative':bpy.data.libraries[0].filepath,'linked_base_SHA':sha(base),'original_unchanged_objects':len(unchanged),'original_cameras_lights_world_render_settings_exact':cam,'retained_original_partial_meshes':len(q['retained_partial_old_meshes']),'new_reused_buildings':records,'local_images_packed':len(ims),'side_decoration_meshes':len(locside),'source_and_original_files_preserved':True}
(R/'independent-reopen-check.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print('REOPEN_PASS',len(unchanged),len(ims),[(v['name'],v['reopened_bounds_delta']) for v in records])
