import bpy,hashlib,json,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;R=P.parent;A=json.loads((P/'assembly.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(R/r['path'])==r['sha256'] for r in A['sources'].values())
def tri(obs):
 t=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
def bounds(obs):
 pp=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box]
 return [[min(v[i] for v in pp) for i in range(3)],[max(v[i] for v in pp) for i in range(3)]]
bpy.ops.wm.open_mainfile(filepath=str(P/'Marigold-Courtyard-linked.blend'))
sc=bpy.context.scene
libs={l.name:{'path':l.filepath,'resolved':str(Path(bpy.path.abspath(l.filepath)).resolve())} for l in bpy.data.libraries}
expected={str((R/A['sources'][k]['path']).resolve()) for k in ['house','trees']}
assert {v['resolved'] for v in libs.values()}==expected
assert all(v['path'].startswith('//') for v in libs.values())
hc=bpy.data.collections['PA101 unchanged linked houses placed on common pavement'];tc=bpy.data.collections['Existing linked CreekGarden decorative trees'];pc=bpy.data.collections['PA106 original irregular courtyard stonework'];fc=bpy.data.collections['Existing small ordinary civilian furniture'];oc=bpy.data.collections['PA106 original planting beds and scattered accents']
assert len(hc.objects)==A['linked_house_mesh_instances'] and len(tc.objects)==A['linked_tree_mesh_instances']
assert all(o.data.library is not None for o in list(hc.objects)+list(tc.objects))
assert all(o.data.library is None for o in list(pc.objects)+list(fc.objects)+list(oc.objects))
correct_overrides=set()
for o in hc.objects:
 for sl in o.material_slots:
  if sl.link=='OBJECT' and sl.material and sl.material.name.startswith('PA106 scene-only emission preview / '):
   correct_overrides.add(sl.material.name.split(' / ',1)[1])
assert correct_overrides==set(A['scene_preview_emission_override_original_names'])
ptri=tri(pc.objects);pbd=bounds(pc.objects)
assert ptri==A['paving_triangles'] and tri(hc.objects)==A['retained_house_triangles'] and tri(tc.objects)==A['linked_tree_triangles'] and tri(fc.objects)==A['small_reused_furniture_triangles']
# Matched source meshes and unchanged transforms on the building body.
with bpy.data.libraries.load(str(R/A['sources']['house']['path']),link=True) as (src,dst):dst.collections=['LOD0 / Marigold Close']
source=dst.collections[0];S={o.name:o for o in source.objects if o.type=='MESH'}
errs=[]
for o in hc.objects:
 s=S[o['linked_origin_obj']];errs.append(max(abs(a-b) for x,y in zip(o.matrix_world,s.matrix_world) for a,b in zip(x,y)))
 assert o.data==s.data
assert max(errs)<1e-6
# Ground contact of the original linked tree root meshes, against newly constructed soil.
contacts=[]
for o in tc.objects:
 if '__limbs' not in o.name:continue
 pz=min((o.matrix_world@v.co).z for v in o.data.vertices);contacts.append({'object':o.name,'root_min_z':pz,'soil_top_z':.132,'delta':abs(pz-.132)})
 assert abs(pz-.132)<1e-5
local_imgs={i.name:{'packed':bool(i.packed_file),'resolution':list(i.size)} for i in bpy.data.images if i.library is None and i.source=='FILE' and i.users}
assert all(v['packed'] for v in local_imgs.values()) and len([k for k in local_imgs if k.startswith(('old-flagstone','flagstone-normal'))])==6
r={'blender':bpy.app.version_string,'linked_libraries_relative':libs,'linked_house_instances':len(hc.objects),'linked_original_house_mesh_pointers_matched':len(errs),'house_world_matrix_delta_max':max(errs),'linked_tree_instances':len(tc.objects),'tree_contact':contacts,'original_paving_triangles':ptri,'original_paving_bounds':pbd,'local_packed_images':local_imgs,'local_emission_preview_override_names':sorted(correct_overrides),'scene_triangle_counts':{'house':tri(hc.objects),'trees':tri(tc.objects),'furniture':tri(fc.objects),'new_paving':ptri,'new_local_details':tri(oc.objects)}}
raw=(P/'FlagstoneCourtyard-ArtOnly.glb').read_bytes();d=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]])
assert len(d['images'])==6 and all(i.get('bufferView') is not None for i in d['images']) and not [(t,v['uri']) for t in ['buffers','images'] for v in d.get(t,[]) if v.get('uri')]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'FlagstoneCourtyard-ArtOnly.glb'));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];bt=bounds(obs);t=tri(obs);dif=max(abs(a-b) for x,y in zip(pbd,bt) for a,b in zip(x,y))
assert dif<1e-5 and t==ptri
r['independent_new_paving_GLTF']={'sha256':sha(P/'FlagstoneCourtyard-ArtOnly.glb'),'triangle_count':t,'mesh_instances':len(obs),'embedded_texture_images':len(d['images']),'external_URIs':0,'reimport_bounds_delta_max':dif}
(P/'verify.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n');print(r)
