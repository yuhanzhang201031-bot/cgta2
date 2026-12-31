import bpy,json
from pathlib import Path
P=Path(__file__).resolve().parent;bpy.ops.wm.open_mainfile(filepath=str(P/'Terrace-Courtyard-PA155.blend'))
o=next(o for o in bpy.context.scene.objects if 'Source Bridge near art | A' in o.name)
vs=[o.matrix_world@v.co for v in o.data.vertices];key=lambda a:tuple(round(float(v),4)for v in a)
nodes={key(a) for a in vs};adj={k:set()for k in nodes}
for e in o.data.edges:
 a,b=[key(vs[i])for i in e.vertices];adj[a].add(b);adj[b].add(a)
seen=set();out=[]
for a in adj:
 if a in seen:continue
 todo=[a];seen.add(a);p=[]
 while todo:
  q=todo.pop();p.append(q)
  for b in adj[q]:
   if b not in seen:seen.add(b);todo.append(b)
 lo=[min(v[i]for v in p)for i in range(3)];hi=[max(v[i]for v in p)for i in range(3)]
 out.append({'n':len(p),'min':lo,'max':hi})
(P/'welded-visual-contact.json').write_text(json.dumps(out,indent=2));print(out)
