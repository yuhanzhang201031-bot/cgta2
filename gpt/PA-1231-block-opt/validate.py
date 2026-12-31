import bpy,hashlib,json,math,struct,collections
from pathlib import Path
from mathutils import Vector
R=Path(__file__).resolve().parent;BASE=R.parent;A=json.loads((R/'batch-audit.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(BASE/k)==v for k,v in A['inputs'].items())
def stats(S):
 obs=[o for o in S.objects if o.type=='MESH'];m={q for o in obs for q in o.data.materials if q};pts=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box];tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 return {'mesh_objects':len(obs),'unique_mesh_datablocks':len({o.data for o in obs}),'assigned_materials':len(m),'triangles':tri,'bbox':[[min(p[i] for p in pts) for i in range(3)],[max(p[i] for p in pts) for i in range(3)]]}
def setting(S):
 S.frame_set(2);c=bpy.data.objects['02 • Blue hour at cross-street']
 return {'camera_transform':[[round(x,7) for x in r] for r in c.matrix_world],'lens':c.data.lens,'camera_clip':[c.data.clip_start,c.data.clip_end],'sun_energy':bpy.data.lights['Low afternoon key'].energy,'seed':S.cycles.seed,'light_energies':{o.name:round(o.data.energy,6) for o in S.objects if o.type=='LIGHT'}}
def geom(o):
 # Independent, coarser GLB position and UV hash for each batched mesh. World
 # normal transform from Blender to glTF and back may round at float32.
 h=collections.Counter();me=o.data;me.calc_loop_triangles()
 for t in me.loop_triangles:
  p=[]
  for l in t.loops:
   xyz=o.matrix_world@me.vertices[me.loops[l].vertex_index].co;uv=tuple(round(q,5) for ly in me.uv_layers for q in ly.data[l].uv)
   p.append((tuple(round(x,4) for x in xyz),uv))
  h[(me.materials[t.material_index].name,min(tuple(p[i:]+p[:i]) for i in range(3)))]+=1
 return h
bpy.ops.wm.open_mainfile(filepath=str(R/'unbatched-reference-local.blend'));S=bpy.context.scene;u=stats(S);u_c=setting(S)
bpy.ops.wm.open_mainfile(filepath=str(R/'Morrow-Folio-Arcstep-batched.blend'));S=bpy.context.scene;b=stats(S);b_c=setting(S);assert u_c==b_c
assert b['triangles']==u['triangles'] and b['assigned_materials']==u['assigned_materials']
assert u['mesh_objects']==604 and b['mesh_objects']==501
assert len([x for x in S.objects if x.name.startswith('BATCH |')])==39
packed=[x for x in bpy.data.images if x.users and x.source=='FILE'];assert all(x.packed_file for x in packed)
before={o.name:geom(o) for o in S.objects if o.name.startswith('BATCH |') and o.type=='MESH'}
p=R/'PA15-static-batched.glb';data=p.read_bytes();g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data)
assert all('uri' not in q for q in g['buffers']+g.get('images',[])) and not g.get('animations') and not g.get('cameras')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));S=bpy.context.scene;r=stats(S)
assert b['triangles']==r['triangles'] and b['mesh_objects']==r['mesh_objects'] and b['assigned_materials']==r['assigned_materials']
assert b['unique_mesh_datablocks']==r['unique_mesh_datablocks']
assert max(abs(x-y) for u,v in zip(b['bbox'],r['bbox']) for x,y in zip(u,v))<.025
# Coarser reimport check can differ near numerical quantization boundary; report
# every matched/reimported group, never silently claim exact success.
glb_check={}
for n,d in before.items():
 obj=bpy.data.objects.get(n)
 glb_check[n]=bool(obj and obj.type=='MESH' and geom(obj)==d)
prims={i:len(x['primitives']) for i,x in enumerate(g['meshes'])}
out={'blender':bpy.app.version_string,'unbatched_source_stats':u,'batched_source_stats':b,'glb_reimport':r,'camera_and_lighting_equal':{'pass':True,'matched':b_c},'glb_input_geometry_position_uv_check_per_batch':glb_check,'position_uv_batch_reimport_exact_with_quantization':sum(glb_check.values()),'position_uv_batch_reimport_count':len(glb_check),'unique_glb_mesh_primitives':sum(prims.values()),'node_mesh_primitive_references':sum(prims[n['mesh']] for n in g['nodes'] if 'mesh' in n),'embedded_glb_images':len(g.get('images',[])),'external_uris':0,'glb_bytes':len(data),'glb_sha256':sha(p),'packed_images_in_blend':len(packed),'fps_measured':False}
(R/'validation.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print({k:v for k,v in out.items() if k not in ('glb_input_geometry_position_uv_check_per_batch','camera_and_lighting_equal')})
