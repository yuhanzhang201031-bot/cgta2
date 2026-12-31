import bpy,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
for n in ['lixeira.glb','bicicletario.glb']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/n));o=next(o for o in bpy.context.scene.objects if o.type=='MESH');me=o.data;print(n)
 for k,m in enumerate(me.materials):
  p=[x for x in me.polygons if x.material_index==k];ids=set(i for f in p for i in f.vertices);pts=[o.matrix_world@me.vertices[i].co for i in ids]
  print(k,m.name,'faces',len(p),'bbox',[[round(min(x[j] for x in pts),4) for j in range(3)],[round(max(x[j] for x in pts),4) for j in range(3)]])
  # Connected components by shared vertices; each material primitive may contain several physical parts.
  gr={i:set() for i in ids}
  for f in p:
   for i in f.vertices:gr[i].update(f.vertices)
  groups=[]
  while gr:
   i=next(iter(gr));todo=[i];g=set()
   while todo:
    z=todo.pop()
    if z in g:continue
    g.add(z);todo.extend(gr.pop(z,set())-g)
   pts=[o.matrix_world@me.vertices[i].co for i in g];groups.append((len(pts),[[round(min(x[j] for x in pts),3) for j in range(3)],[round(max(x[j] for x in pts),3) for j in range(3)]]))
  print(' parts',sorted(groups,reverse=True)[:12])
