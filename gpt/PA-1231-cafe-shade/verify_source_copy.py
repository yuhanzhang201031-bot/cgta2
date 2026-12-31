import bpy,pathlib,hashlib,struct,json
P=pathlib.Path(__file__).resolve().parent;src=P/'metadata'/'PH-outdoor-table-chair-source.glb'
def sha(b):return hashlib.sha256(b).hexdigest()
def ref(obj):
 m=obj.data
 # Exact local mesh arrays + unchanged artwork placement transform.
 vertices=b''.join(struct.pack('<3f',*v.co) for v in m.vertices)
 polys=b''.join(struct.pack('<II',f.material_index,len(f.vertices))+b''.join(struct.pack('<I',i) for i in f.vertices) for f in m.polygons)
 uv={l.name:sha(b''.join(struct.pack('<2f',*v.uv) for v in l.data)) for l in m.uv_layers}
 return {'vertices':len(m.vertices),'vertex_array_sha256':sha(vertices),'polygon_and_material_indices_sha256':sha(polys),'uv_sha256':uv,'material_names':[a.name for a in m.materials],'transform_sha256':sha(b''.join(struct.pack('<4f',*row) for row in obj.matrix_world))}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update()
before={o.name:ref(o) for o in bpy.context.scene.objects if o.type=='MESH'}
bpy.ops.wm.open_mainfile(filepath=str(P/'Sage-Cafe-Shade.blend'));bpy.context.view_layer.update()
after={n:ref(bpy.data.objects['Near | '+n]) for n in before}
assert before==after
(P/'source-preservation-check.json').write_text(json.dumps({'source_model_sha256':sha(src.read_bytes()),'source_furniture_near_editable_exact':True,'checked_mesh_names':list(before),'geometry_uv_material_transform_proof':before},indent=2))
print('SOURCE PRESERVATION PASS',list(before))
