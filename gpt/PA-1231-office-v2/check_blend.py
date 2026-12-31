import bpy,hashlib,json
from pathlib import Path
p=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(p/'Arcstep-Far-v2.blend'))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];bad=[i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
data={'blend_bytes':(p/'Arcstep-Far-v2.blend').stat().st_size,'glb_sha256':hashlib.sha256((p/'Arcstep-Far-v2.glb').read_bytes()).hexdigest(),'mesh_objects':len(meshes),'external_unpacked_images':bad,'triangles':sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in meshes)}
assert not bad and data['triangles']==13564
(p/'editable-check.json').write_text(json.dumps(data,indent=2))
