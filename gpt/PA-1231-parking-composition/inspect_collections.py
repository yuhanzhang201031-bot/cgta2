from pathlib import Path
import bpy,json
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend'
bpy.ops.wm.open_mainfile(filepath=str(P));S=bpy.context.scene
def ctree(c):return {'name':c.name,'direct_objects':len(c.objects),'all_objects':len(c.all_objects),'children':[ctree(x) for x in c.children]}
rec={'scene':S.name,'root_direct_objects':[(o.name,o.type) for o in S.collection.objects],'collections':[ctree(c) for c in S.collection.children],'world':S.world.name,'frame':S.frame_current,'frame_start':S.frame_start,'objects_by_type':{}}
from collections import Counter
rec['objects_by_type']=dict(Counter(o.type for o in S.objects))
(R/'base-collections.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print(json.dumps(rec,indent=2))
