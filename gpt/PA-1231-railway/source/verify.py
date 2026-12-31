import bpy,hashlib,json,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent.parent;r=P.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def tri(o):o.data.calc_loop_triangles();return len(o.data.loop_triangles)
j=json.loads((P/'composition.json').read_text())
for k,h in j['input_asset_sha256'].items():assert sha(P/'source/assets'/k)==h
for f,g in [('Alpine-Lane-far.glb','PA-1231-alpine-houses/Alpine-Lane-far.glb'),('banco_praca.glb','PA-1231-transit/sources/banco_praca.glb'),('CreekGarden_LOD2.glb','PA-1231-greenery/pack/CreekGarden_LOD2.glb')]:assert sha(P/'source/assets'/f)==sha(r/g)
assert sha(r/'PA-1231-quayworks-lod/Blue-Kiln-Quayside-MidFar.blend')==j['prior_hill_sha']
bpy.ops.wm.open_mainfile(filepath=str(P/'Juniper-Vale.blend'));s=bpy.context.scene
scenec={'objects':len(s.objects),'meshes':sum(o.type=='MESH' for o in s.objects),'triangles':sum(tri(o) for o in s.objects if o.type=='MESH'),'images':{i.name:{'packed':bool(i.packed_file),'size':list(i.size),'sha256':hashlib.sha256(i.packed_file.data).hexdigest() if i.packed_file else None} for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'},'external_libraries':len(bpy.data.libraries)}
assert scenec['meshes']==j['scene_meshes'];assert scenec['triangles']==j['scene_triangles'];assert all(v['packed'] for v in scenec['images'].values()) and not scenec['external_libraries']
source_col=bpy.data.collections['Licensed Kenney shells and wheels (restyled)']
expected=sum(p['triangles'] for n,d in j['CC0_Kenney_source_parts'].items() for p in d['parts'])
assert sum(tri(o) for o in source_col.objects if o.type=='MESH')==expected
def geomhash(o):
 d=o.data;h=hashlib.sha256()
 for v in d.vertices:h.update(struct.pack('<3f',*(o.matrix_world@v.co)))
 for f in d.polygons:h.update(struct.pack('<I',len(f.vertices)));h.update(struct.pack('<%dI'%len(f.vertices),*f.vertices))
 return h.hexdigest()
def ext(p):
 d=p.read_bytes();n=struct.unpack_from('<I',d,12)[0];j=json.loads(d[20:20+n]);return [x.get('uri') for x in j.get('buffers',[])+j.get('images',[]) if 'uri' in x],j.get('extensionsUsed',[])
checks={};core={}
for fn in ['Juniper-Train-near.glb','Juniper-Train-far.glb']:
 p=P/fn;assert sha(p)==j['art_exports_train_only'][fn]['sha256'];uris,exts=ext(p);assert not uris and 'KHR_draco_mesh_compression' not in exts
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p))
 mobs=[o for o in bpy.context.scene.objects if o.type=='MESH'];verts=[o.matrix_world@Vector(v) for o in mobs for v in o.bound_box]
 bounds=[[f(v[k] for v in verts) for k in range(3)] for f in [min,max]]
 actual=sum(tri(o) for o in mobs);assert actual==j['art_exports_train_only'][fn]['triangles']
 core[fn]={o.name:{'mesh_sha':geomhash(o),'triangles':tri(o)} for o in mobs if o.name.startswith(('Juniper locomotive |','Panoramic coach B |','Panoramic coach A |'))}
 assert sum(v['triangles'] for v in core[fn].values())==expected
 checks[fn]={'reimport':True,'mesh_instances':len(mobs),'triangles':actual,'bounds':bounds,'external_uris':uris,'extensions':exts,'core_source_triangles':expected,'bytes':p.stat().st_size,'sha256':sha(p)}
assert core['Juniper-Train-near.glb']==core['Juniper-Train-far.glb']
delta=max(abs(checks['Juniper-Train-near.glb']['bounds'][i][k]-checks['Juniper-Train-far.glb']['bounds'][i][k]) for i in range(2) for k in range(3))
# Source shape retained; tiny decorative details removal can change outline only minimally.
res={'Blender':bpy.app.version_string,'editable_scene':scenec,'GLBs':checks,'identical_imported_core_source_meshes_near_far':len(core['Juniper-Train-near.glb']),'core_hashes':core['Juniper-Train-near.glb'],'bounds_max_abs_delta':delta,'triangles_saved_percent':100*(1-checks['Juniper-Train-far.glb']['triangles']/checks['Juniper-Train-near.glb']['triangles']),'old_existing_source_copy_exact':True,'new_buildings_count':0,'actual_game_tested':False,'static_art_only':True}
(P/'verification.json').write_text(json.dumps(res,indent=2,ensure_ascii=False)+'\n')
print('PASS',scenec['meshes'],scenec['triangles'],len(scenec['images']),checks,delta)
