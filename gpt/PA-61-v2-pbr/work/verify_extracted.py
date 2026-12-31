import bpy,json,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent;p=w/'roundtrip';m=json.loads((p/'texture-manifest.json').read_text());sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(p/'Slate-Needle-PBR-editable.blend'));s=bpy.context.scene
obs=[o for o in s.objects if o.type=='MESH']
for mesh in {o.data for o in obs}:mesh.calc_loop_triangles()
assert len(obs)==65 and sum(len(o.data.loop_triangles) for o in obs)==528589
for row in m['images']:
 im=bpy.data.images[row['image']];q=Path(bpy.path.abspath(im.filepath));assert q==p/row['relative_path'] and sha(q)==row['sha256'] and list(im.size)==row['size_px'] and im.colorspace_settings.name==row['color_space']
assert len([i for i in bpy.data.images if i.type=='IMAGE'])==29
print('EXTRACTED_EDITABLE_REOPEN_PASS',len(obs),528589,29,'relative path and bytes exact',flush=True)
