import bpy,json,hashlib
from pathlib import Path
r=Path(__file__).resolve().parent.parent
report={}
for k,p in [('before',r.parent/'PA-1231-plaza-composition/Amber-Court.blend'),('after',r/'Amber-Court-optimized.blend')]:
 bpy.ops.wm.open_mainfile(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 # This is a count of static per-object material subsets, not renderer draw calls.
 report[k]={'staticMaterialSubsets':sum(len(set(x.material_index for x in o.data.polygons)) for o in obs),'allObjects':len(bpy.context.scene.objects),'meshObjects':len(obs),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
(r/'static-material-groups.json').write_text(json.dumps(report,indent=2))
