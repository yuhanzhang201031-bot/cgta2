import bpy,hashlib,json,struct
from pathlib import Path
R=Path.cwd();P=R/'PA191-celandine-bay/pack';W=R/'PA191-celandine-bay/work'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
res=[]
for tier in ('Near','Far'):
 src=P/f'CelandineBay-{tier}.blend';proof=json.loads((W/f'{tier}-build-proof.json').read_text());bpy.ops.wm.open_mainfile(filepath=str(src))
 s=bpy.context.scene;bpy.context.view_layer.update();objs=[o for o in s.objects if o.type=='MESH'];q=[o.matrix_world@v.co for o in objs for v in o.data.vertices]
 for o in objs:o.data.calc_loop_triangles()
 tri=sum(len(o.data.loop_triangles)for o in objs);assert tri==proof['actual_source_triangles'] and len(objs)==proof['objects']
 bounds=[[min(p[i]for p in q)for i in range(3)],[max(p[i]for p in q)for i in range(3)]]
 imgs={i.name:{'sha256':hashlib.sha256(i.packed_file.data).hexdigest(),'size':list(i.size)}for i in bpy.data.images if i.type=='IMAGE'and i.packed_file}
 assert len(imgs)==4,imgs
 assert all(i.packed_file for i in bpy.data.images if i.type=='IMAGE')
 assert all(any(x['sha256']==sha(f) for x in imgs.values())for f in (W/'images').glob('*.jpg'))
 res.append({'tier':tier,'actual_source_sha':sha(src),'bytes':src.stat().st_size,'actual_source_triangles':tri,'actual_source_mesh_objects':len(objs),'actual_bounds':bounds,'images':imgs,'outside_image_dependencies':[],'body_source_is_original_art':True})
(P/'editable-reopen.json').write_text(json.dumps(res,indent=2));print(json.dumps(res,indent=2))
