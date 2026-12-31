import bpy,hashlib,json,csv
from collections import Counter
from array import array
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
original=root/'PA-51-autumn-slope'/'Amber-Path-final.blend';candidate=out/'Amber-Path-LOD.blend'
oldqa=json.loads((original.parent/'QA.json').read_text())
bands=json.loads((w/'bands.json').read_text());records=bands['instances']
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def mesh_info(m):
 m.calc_loop_triangles()
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);l=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',l)
 u=array('f');attrs=[]
 for a in m.uv_layers:
  q=array('f',[0])*2*len(a.data);a.data.foreach_get('uv',q);u.extend(q)
 for a in m.color_attributes:
  q=array('f',[0])*4*len(a.data);a.data.foreach_get('color',q);attrs.append([a.name,hashlib.sha256(q.tobytes()).hexdigest()])
 mat=array('i',[0])*len(m.polygons);m.polygons.foreach_get('material_index',mat)
 return {'digest':hashlib.sha256(v.tobytes()+l.tobytes()+u.tobytes()+mat.tobytes()).hexdigest(),'triangles':len(m.loop_triangles),'vertices':len(m.vertices),'UV_layers':[a.name for a in m.uv_layers],'color_attrs':attrs,'material_names':[a.name for a in m.materials]}
def collect(p):
 bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
 meshes={o.data for o in s.objects if o.type=='MESH'}; allm={m.name:mesh_info(m) for m in meshes}
 # dict comprehension checks repeated meshes, ~2M vertices, expensive; bounded.
 obs={o.name:{'mesh':o.data.name,'matrix':[list(row) for row in o.matrix_world],'collections':sorted(c.name for c in o.users_collection),'material_slots':[m.name for m in o.data.materials]} for o in s.objects if o.type=='MESH'}
 imgs={i.name:[*i.size,hashlib.sha256(i.packed_file.data).hexdigest()] for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
 assert len(imgs)==len([i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result'])
 camera={'name':s.camera.name,'matrix':[list(r) for r in s.camera.matrix_world],'lens':s.camera.data.lens}
 settings={'engine':s.render.engine,'samples':s.cycles.samples,'seed':s.cycles.seed,'resolution':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],'view':[s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure]}
 return {'meshes':allm,'objects':obs,'images':imgs,'camera':camera,'settings':settings}
assert sha(original)==oldqa['candidate_sha256']
a=collect(original);b=collect(candidate)
assert a['camera']==b['camera'] and a['settings']==b['settings']
assert a['images']==b['images']
assert set(a['objects'])==set(b['objects'])
tot0=tot1=0;changed=0;protected=0
groups=Counter()
for n,o in a['objects'].items():
 q=b['objects'][n];om=a['meshes'][o['mesh']];nm=b['meshes'][q['mesh']]
 assert o['matrix']==q['matrix'] and o['material_slots']==q['material_slots'] and o['collections']==q['collections']
 assert om['UV_layers']==nm['UV_layers']
 tot0+=om['triangles'];tot1+=nm['triangles']
 if n in records:
  level,dist,origm,newm,origtri,newtri=records[n]
  assert origm==o['mesh'] and newm==q['mesh'] and origtri==om['triangles'] and newtri==nm['triangles']
  if level=='near':
   assert om==nm;protected+=1
  else:
   assert nm['triangles']<om['triangles'] and om['material_names']==nm['material_names'];changed+=1
  groups[level]+=1
 else:assert om==nm
assert tot0==oldqa['instanced_triangles_sum_not_unique_assets']
assert 0.45<=1-tot1/tot0
reduction=round((1-tot1/tot0)*100,4)
report={'source_sha256':sha(original),'candidate_sha256':sha(candidate),'blender':bpy.app.version_string,'both_native_files_reopened':True,'camera_render_settings_identical':True,'camera':b['camera'],'texture_payloads_all_preserved':True,'packed_image_count':len(b['images']),'placement_transforms_collection_memberships_object_names_all_identical':True,'every_unchanged_near_and_static_mesh_byte_equal':True,'unchanged_static_backdrop_and_terrain':True,'mesh_objects':len(b['objects']),'near_protected_objects':protected,'middle_far_substituted_objects':changed,'baseline_distinct_mesh_datablocks':len(a['meshes']),'candidate_distinct_mesh_datablocks':len(b['meshes']),'baseline_distinct_triangles':sum(m['triangles'] for m in a['meshes'].values()),'candidate_distinct_triangles':sum(m['triangles'] for m in b['meshes'].values()),'baseline_expanded_triangles':tot0,'candidate_expanded_triangles':tot1,'percent_reduction_expanded':reduction,'band_counts':dict(groups),'per_category_band_counts_and_triangles':bands['groups'],'fixed_camera_detail_bands':bands['fixed_camera_bands'],'method':'Local Blender shared static duplicate mesh reduction, exactly preserving placement, UV layers and original texture bytes; LOD bands defined for this artistic camera only, no realtime switching','scope':'fictional civilian art candidate only, not actual map, navigation, physical or military/game simulation; no fps/runtime evaluation'}
(out/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
with open(out/'instance-audit.csv','w',encoding='utf-8',newline='') as f:
 c=csv.writer(f);c.writerow(['Original object name','Art detail band','Distance from scenic camera (art units)','Original mesh','Candidate mesh','Original triangles','Candidate triangles'])
 for n,vals in sorted(records.items()):c.writerow([n,*vals])
print('PASS',tot0,tot1,reduction,dict(groups),protected,changed,flush=True)
