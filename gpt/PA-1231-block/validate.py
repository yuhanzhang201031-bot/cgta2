import bpy,json,hashlib,struct,sys
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent;manifest=json.loads((r/'composition.json').read_text())
P=r/'Morrow-Folio-Arcstep.glb';d=P.read_bytes();g=json.loads(d[20:20+struct.unpack_from('<I',d,12)[0]])
assert struct.unpack_from('<I',d,8)[0]==len(d) and d[:4]==b'glTF'
assert all('uri' not in v for v in g['buffers']+g.get('images',[]))
assert not g.get('cameras') and not g.get('animations')
assert all('mesh' in x for x in g['nodes'] if 'children' not in x)
def groups(o):
 return o.name.split(' | ')[0]
def meshes():
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];stats={}
 p=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box];b=[[min(x[i] for x in p) for i in range(3)],[max(x[i] for x in p) for i in range(3)]]
 for o in obs:
  o.data.calc_loop_triangles();stats.setdefault(groups(o),{'meshes':0,'triangles':0});stats[groups(o)]['meshes']+=1;stats[groups(o)]['triangles']+=len(o.data.loop_triangles)
 return stats,b
bpy.ops.wm.open_mainfile(filepath=str(r/'Morrow-Folio-Arcstep.blend'))
A,a=meshes();frame=bpy.context.scene.frame_current
imgs=[I for I in bpy.data.images if I.users and I.source=='FILE']
assert imgs and all(I.packed_file for I in imgs)
cams=[o.name for o in bpy.context.scene.objects if o.type=='CAMERA'];assert len(cams)==3
markers=[x.name for x in bpy.context.scene.timeline_markers];assert len(markers)==2
bpy.context.scene.frame_set(1);s1=bpy.data.lights['Low afternoon key'].energy;bpy.context.scene.frame_set(2);s2=bpy.data.lights['Low afternoon key'].energy;assert s1>s2
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P));B,b=meshes()
diff=max(abs(u-v) for l,k in zip(a,b) for u,v in zip(l,k));assert diff<.01 and set(A)==set(B)
assert sum(v['triangles'] for v in A.values())==sum(v['triangles'] for v in B.values())
assert len(g.get('images',[]))>=5
assert any(x.startswith('SHOP') for x in B) and any(x.startswith('OFFICE') for x in B)
out={'blender':bpy.app.version_string,'stats_source_blend':A,'stats_reimport_GLTF':B,'max_absolute_bbox_error_m':diff,'scene_bounds_m':b,'glb_bytes':len(d),'glb_sha256':hashlib.sha256(d).hexdigest(),'external_uris':0,'glb_materials':len(g['materials']),'glb_embedded_images':len(g.get('images',[])),'blend_packed_images':len(imgs),'camera_names':cams,'lighting_markers':markers,'sun_day_dusk':[s1,s2],'no_scene_animations_in_glb':True,'formal_game_checks':False}
(r/'validation.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));print(json.dumps(out,ensure_ascii=False))
