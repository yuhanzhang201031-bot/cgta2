"""Compare retained local mesh coordinate, triangle, polygon, UV and slot-index hashes with fresh original GLB imports."""
import bpy,struct,json,hashlib
from pathlib import Path
from collections import Counter
P=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Blue-Kiln-Quayside.blend'))
def h(o):
 d=o.data
 # direct arrays in the same Blender version. Name and material names excluded because duplicate imports get suffixes.
 sig=hashlib.sha256()
 for v in d.vertices:sig.update(struct.pack('<3f',*v.co))
 for f in d.polygons:
  sig.update(struct.pack('<II',len(f.vertices),f.material_index))
  sig.update(struct.pack('<%dI'%len(f.vertices),*f.vertices))
 for layer in d.uv_layers:
  for uv in layer.data:sig.update(struct.pack('<2f',*uv.uv))
 return sig.hexdigest()
manifest=json.loads((P/'composition.json').read_text())
checks={}
for k,info in manifest['asset_placements'].items():
 c=bpy.data.collections[k];target=Counter(h(o) for o in c.objects if o.type=='MESH')
 old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(P/'source/assets'/info['file']));raw=set(bpy.data.objects)-old
 original=Counter(h(o) for o in raw if o.type=='MESH');missing=target-original
 assert not missing,(k,missing)
 checks[k]={'source_meshes':sum(original.values()),'retained_geometry_uv_slot_exact':sum(target.values()),'cropped_display_meshes':sum((original-target).values()),'unmatched_retained':sum(missing.values())}
 for o in raw:bpy.data.objects.remove(o,do_unlink=True)
(P/'geometry-retention.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2)+'\n')
print('PASS six preserved sources',checks)
