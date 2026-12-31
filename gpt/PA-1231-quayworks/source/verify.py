"""Independent reopen verification; does not run the existing asset scripts."""
import bpy, hashlib,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def tri(o):o.data.calc_loop_triangles();return len(o.data.loop_triangles)
bpy.ops.wm.open_mainfile(filepath=str(P/'Blue-Kiln-Quayside.blend'))
s=bpy.context.scene;data=json.loads((P/'composition.json').read_text())
meshes=[o for o in s.objects if o.type=='MESH'];images=[i for i in bpy.data.images if i.source=='FILE' and i.type=='IMAGE'];img={i.name:{'packed':bool(i.packed_file),'size':list(i.size),'sha256':hashlib.sha256(i.packed_file.data).hexdigest() if i.packed_file else None} for i in images}
assert all(v['packed'] for v in img.values()),img
mats=set(o.data.materials[j].name for o in meshes for j in range(len(o.data.materials)) if o.data.materials[j])
assert len(meshes)==data['scene_meshes']
assert sum(tri(o) for o in meshes)==data['scene_mesh_triangles']
placements={}
for n,d in data['asset_placements'].items():
 coll=bpy.data.collections[n];m=[o for o in coll.objects if o.type=='MESH'];points=[o.matrix_world@Vector(p) for o in m for p in o.bound_box];bounds=[[round(f(p[i] for p in points),5) for i in range(3)] for f in [min,max]];actual=sum(tri(o) for o in m)
 assert actual==d['retained_triangles'];assert len(m)==d['retained_meshes'];assert all(abs(bounds[a][b]-d['bounds'][a][b])<.0001 for a in range(2) for b in range(3));placements[n]={'bounds':bounds,'triangles':actual,'meshes':len(m)}
states={}
for f in [1,2,3]:
 s.frame_set(f)
 states[str(f)]={'camera_location':list(s.camera.location),'camera_rotation':list(s.camera.rotation_euler),'focal_length':s.camera.data.lens,'sun_energy':bpy.data.lights['Sun'].energy,'world_strength':s.world.node_tree.nodes['Background'].inputs[1].default_value}
assert states['1']['camera_location']==states['2']['camera_location'] and states['1']['camera_rotation']==states['2']['camera_rotation'];assert states['1']['sun_energy']>states['2']['sun_energy'];assert states['1']['world_strength']>states['2']['world_strength']
report={'Blender':bpy.app.version_string,'reopened':True,'scene_file_sha256':sha(P/'Blue-Kiln-Quayside.blend'),'mesh_instances':len(meshes),'triangles_instance_total':sum(tri(o) for o in meshes),'material_names_count':len(mats),'packed_file_images':img,'all_ordinary_images_packed':all(v['packed'] for v in img.values()),'image_reuse_sha_bytes':{k:v for k,v in data['source_asset_files'].items() if k.endswith('.jpg')},'old_model_retained_crop_comparison':placements,'frames':states,'no_external_libraries':len(bpy.data.libraries)==0,'no_driver_eval':True,'actual_game_test':False,'new_building_identities':0}
(P/'verification.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print('PASS REOPEN',len(meshes),report['triangles_instance_total'],'images',len(images),'materials',len(mats))
