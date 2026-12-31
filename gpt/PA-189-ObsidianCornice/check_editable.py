from pathlib import Path
import bpy,json,hashlib
P=Path(__file__).resolve().parent;proof=json.loads((P/'asset-proof.json').read_text());checks=[]
for v in proof['variants']:
 path=P/(v['name']+'.blend');bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];n=0
 for o in obs:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 assert n==v['triangles'] and len(obs)==v['editableAreas']
 im=[{'name':x.name,'packed':bool(x.packed_file)}for x in bpy.data.images if x.source!='VIEWER'];assert im and all(x['packed']for x in im)
 checks.append({'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'meshObjects':len(obs),'triangles':n,'packedImages':im})
(P/'editable-reopen.json').write_text(json.dumps(checks,indent=2)+'\n');print(checks)
