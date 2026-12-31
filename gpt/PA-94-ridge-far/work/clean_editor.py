import bpy,hashlib,json
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;p=out/'Slate-Needle-ridge-sculpture-medium.blend'
qa=json.loads((w/'QA-raw.json').read_text());assert hashlib.sha256(p.read_bytes()).hexdigest()==qa['editable_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
for world in list(bpy.data.worlds):
 if world!=s.world:bpy.data.worlds.remove(world,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
print('CURRENT_IMAGES',[(im.name,im.users,bool(im.packed_file)) for im in bpy.data.images],flush=True)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
qa['editable_blend_sha256']=hashlib.sha256(p.read_bytes()).hexdigest();qa['editable_blend_bytes']=p.stat().st_size
(w/'QA-raw.json').write_text(json.dumps(qa,indent=2));print('CLEAN',p.stat().st_size,flush=True)
