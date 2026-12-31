import bpy,json,hashlib
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
q=json.loads((w/'raw-QA.json').read_text())
p=out/'Slate-Needle-broken-ridge-art.blend';assert hashlib.sha256(p.read_bytes()).hexdigest()==q['blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(p))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==1
obs[0].data.calc_loop_triangles();assert len(obs[0].data.loop_triangles)==q['actual_reimported']['triangles']
ims=[im for im in bpy.data.images if im.type=='IMAGE']
rec=[{'name':im.name,'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'px':list(im.size),'colorspace':im.colorspace_settings.name}for im in ims if im.packed_file]
assert len(rec)==len(ims)==3
expected={v['sha256'] for vals in q['actual_reimported']['materials'][0]['maps'].values() for v in vals}
assert {v['sha256'] for v in rec}==expected
(w/'editable-reopen.json').write_text(json.dumps({'actual_reopen':True,'mesh_objects':len(obs),'triangles':len(obs[0].data.loop_triangles),'embedded_images':rec,'no_external_images':True},indent=2))
print('ACTUAL_REOPEN',len(obs),len(obs[0].data.loop_triangles),len(rec),flush=True)
