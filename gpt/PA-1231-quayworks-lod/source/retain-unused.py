"""Preserve the two unused source bitmaps Blender pruned when saving; no rendered object/material changes."""
from pathlib import Path
import bpy,hashlib,json
P=Path(__file__).resolve().parent.parent;old=P.parent/'PA-1231-quayworks-v2/Blue-Kiln-Quayside-v2.blend';new=P/'Blue-Kiln-Quayside-MidFar.blend'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)=='7b851d1c57f0b914eae0b1e00c4f1a48de76ce117382ed04a754d3723c30f053'
bpy.ops.wm.open_mainfile(filepath=str(new));bpy.context.preferences.filepaths.save_version=0
missing=['oak','washed-asphalt'];assert all(n not in bpy.data.images for n in missing)
with bpy.data.libraries.load(str(old),link=False) as (src,dst):dst.images=list(missing)
proof={}
for n in missing:
 im=bpy.data.images[n];assert im.users==0 and im.packed_file
 proof[n]={'active_users_before_fake_user':im.users,'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'size':list(im.size)}
 im.use_fake_user=True
bpy.ops.wm.save_as_mainfile(filepath=str(new),compress=True)
log=json.loads((P/'reduction.json').read_text());log['saved_unused_image_preservation_after_render']={'restored':proof,'geometry_lights_materials_unchanged':True,'reason':'Blender discarded two unused orphan packed image blocks on first save; restored exact original data for archival completeness; these bitmaps have no users and were not sampled by either render.'}
log['new_scene_SHA256']=sha(new);log['new_scene_bytes']=new.stat().st_size
(P/'reduction.json').write_text(json.dumps(log,indent=2,ensure_ascii=False)+'\n')
print('restored',proof,'new bytes',new.stat().st_size)
