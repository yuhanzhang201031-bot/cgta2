import bpy,struct,json,hashlib,math
from mathutils import Vector
from pathlib import Path
r=Path(__file__).resolve().parent.parent
files={}
for path in sorted((r/'models').glob('*.glb')):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path))
 mesh=[o for o in bpy.data.objects if o.type=='MESH'];pts=[o.matrix_world@Vector(p) for o in mesh for p in o.bound_box]
 for o in mesh:o.data.calc_loop_triangles()
 b=path.read_bytes()
 assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
 j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]]);uris=[t['uri'] for k in ['images','buffers'] for t in j.get(k,[]) if t.get('uri') and not t['uri'].startswith('data:')]
 assert not uris and all(math.isfinite(v) for p in pts for v in p) and not j.get('skins')
 files[path.name]={'triangles':sum(len(o.data.loop_triangles) for o in mesh),'meshes':len(mesh),'primitives':sum(len(x['primitives']) for x in j['meshes']),'materials':len(j.get('materials',[])),'minXYZ':[round(min(p[i] for p in pts),3) for i in range(3)],'maxXYZ':[round(max(p[i] for p in pts),3) for i in range(3)],'external_uris':uris,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
assert files['LOD0.glb']['triangles']>files['LOD1.glb']['triangles'] and files['LOD0.glb']['minXYZ']==files['LOD1.glb']['minXYZ'] and files['LOD0.glb']['maxXYZ']==files['LOD1.glb']['maxXYZ']
if 'LOD2.glb' in files:
 assert files['LOD2.glb']['triangles'] < files['LOD1.glb']['triangles'] and files['LOD2.glb']['minXYZ']==files['LOD0.glb']['minXYZ'] and files['LOD2.glb']['maxXYZ']==files['LOD0.glb']['maxXYZ']
bpy.ops.wm.open_mainfile(filepath=str(r/'Cascade-Garden.blend'))
files['blend_reopen']={'file':bpy.data.filepath.split('/')[-1],'meshObjects':len([o for o in bpy.data.objects if o.type=='MESH']),'externalImages':[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]}
assert not files['blend_reopen']['externalImages']
(r/'validation.json').write_text(json.dumps(files,ensure_ascii=False,indent=2))
