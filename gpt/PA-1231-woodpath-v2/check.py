import bpy, pathlib, json,struct,hashlib
p=pathlib.Path(__file__).resolve().parent/'pack';manifest=json.loads((p/'delta.json').read_text());sc=bpy.context.scene;art=bpy.data.collections['Woodland walk – composition']
def fingerprint(o):
 d=o.data;buf=bytearray()
 for v in d.vertices:buf.extend(struct.pack('<3f',*v.co))
 for l in d.loops:buf.extend(struct.pack('<I',l.vertex_index))
 for t in o.matrix_world:buf.extend(struct.pack('<4f',*t))
 return hashlib.sha256(buf).hexdigest()
result={}
result['unchanged_main_geometry_transform']=all(fingerprint(bpy.data.objects[n])==h for n,h in manifest['near_fingerprints'].items())
result['checked_main_meshes']=len(manifest['near_fingerprints'])
obs=[o for o in art.objects if o.type=='MESH'];m=set(o.data for o in obs)
for a in m:a.calc_loop_triangles()
result['scene_mesh_objects']=len(obs);result['unique_mesh_data']=len(m);result['world_instance_triangles']=sum(len(o.data.loop_triangles) for o in obs)
result['same_camera_transform']=all(abs(a-b)<1e-7 for row1,row2 in zip(sc.camera.matrix_world,manifest['render']['camera_world_matrix']) for a,b in zip(row1,row2))
result['same_camera_mm']=sc.camera.data.lens==manifest['render']['camera_mm']
result['packed_pictures']={i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'}
result['render_settings']=manifest['render']
result['blend_sha256']=hashlib.sha256((p/'Woodpath-review2.blend').read_bytes()).hexdigest()
assert result['unchanged_main_geometry_transform'] and result['same_camera_transform'] and result['same_camera_mm'];assert all(result['packed_pictures'].values())
(p/'reopened.json').write_text(json.dumps(result,indent=2));print(result)
