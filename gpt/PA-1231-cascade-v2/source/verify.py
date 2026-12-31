import bpy,hashlib,struct,json,math
from mathutils import Vector
from pathlib import Path
r=Path(__file__).resolve().parent.parent;checks={}
for f in sorted((r/'models').glob('*.glb')):
 b=f.read_bytes();assert b[:4]==b'glTF' and len(b)==struct.unpack_from('<I',b,8)[0]
 j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 uris=[i['uri'] for k in ['images','buffers'] for i in j.get(k,[]) if i.get('uri') and not i['uri'].startswith('data:')]
 assert not uris and 'KHR_draco_mesh_compression' not in j.get('extensionsUsed',[])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.data.objects if o.type=='MESH'];assert len(obs)==1
 pts=[o.matrix_world@Vector(p) for o in obs for p in o.bound_box]
 for o in obs:o.data.calc_loop_triangles()
 checks[f.name]={'triangles':sum(len(o.data.loop_triangles) for o in obs),'meshes':len(obs),'primitives':sum(len(m['primitives']) for m in j['meshes']),'materials':len(j.get('materials',[])),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'minXYZ':[round(min(p[i] for p in pts),3) for i in range(3)],'maxXYZ':[round(max(p[i] for p in pts),3) for i in range(3)],'external_uris':uris}
c=checks['LOD0.glb'];assert c['sha256']=='62e79fc387f8aecc29bb44f7d76c70a89cf7fc78aecd421a1ac5737437d59e28'
assert c['triangles']>checks['LOD1.glb']['triangles']>checks['LOD2.glb']['triangles']
for key in ['minXYZ','maxXYZ']:assert c[key]==checks['LOD1.glb'][key]==checks['LOD2.glb'][key]
for f in sorted((r/'editable').glob('*.blend')):
 bpy.ops.wm.open_mainfile(filepath=str(f));assert all(im.source!='FILE' or im.packed_file or not im.filepath for im in bpy.data.images)
 checks[f.name]={'meshObjects':len([o for o in bpy.data.objects if o.type=='MESH']),'externalImages':[],'reopened':True}
(r/'validation.json').write_text(json.dumps(checks,indent=2))
