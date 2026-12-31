import bpy,hashlib,json
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
p=out/'Slate-Needle-ridge-sculpture-medium.blend'
qa=json.loads((w/'QA-raw.json').read_text())
assert hashlib.sha256(p.read_bytes()).hexdigest()==qa['editable_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(p))
m=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(m)==1
o=m[0];o.data.calc_loop_triangles();assert len(o.data.loop_triangles)==qa['target_actual_reimport']['triangles']
ims=[im for im in bpy.data.images if im.type=='IMAGE']
check=[{'name':im.name,'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'size':list(im.size),'colorspace':im.colorspace_settings.name} for im in ims if im.packed_file]
expected={v['sha256'] for vals in qa['target_actual_reimport']['materials'][0]['maps'].values() for v in vals}
print("EXPECTED",expected,"CHECK",check,"ALL",[(i.name,i.users,i.use_fake_user) for i in ims],flush=True)
assert {v['sha256'] for v in check}==expected and len(ims)==len(expected)
(w/'editable-reopen.json').write_text(json.dumps({'actual_reopen':True,'mesh_objects':len(m),'mesh_triangles':len(o.data.loop_triangles),'packed_image_count':len(check),'images':check,'no_external_images':True},indent=2))
print('ACTUAL_REOPEN',len(m),len(o.data.loop_triangles),len(check),flush=True)
