from pathlib import Path
import bpy,json,hashlib
from collections import defaultdict
P=Path(__file__).resolve().parent;f=P.parent/'PA-180-office-source-search/private-source/procedural_buildings.blend'
bpy.ops.wm.open_mainfile(filepath=str(f),load_ui=False,use_scripts=False);o=bpy.data.objects['skyscraper'];ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=ev.to_mesh();v=[ev.matrix_world@p.co for p in m.vertices]
rows=[];groups=defaultdict(list)
for p in m.polygons:
 if p.material_index<len(m.materials) and m.materials[p.material_index] is not None:continue
 xyz=[v[i]for i in p.vertices];bb=[[min(q[i]for q in xyz)for i in range(3)],[max(q[i]for q in xyz)for i in range(3)]];n=ev.matrix_world.to_3x3()@p.normal
 row={'i':p.index,'coords':[[float(k)for k in q]for q in xyz],'bounds':bb,'normal':[round(q,5)for q in n],'area':p.area};rows.append(row)
 d=max(range(3),key=lambda i:abs(n[i]));groups[(d,round(bb[0][d],3),round(n[d],1))].append(row)
print('Missing',len(rows))
for k,rr in sorted(groups.items()):
 xyz=[q for p in rr for q in p['coords']];b=[[round(min(q[i]for q in xyz),3)for i in range(3)],[round(max(q[i]for q in xyz),3)for i in range(3)]]
 print(k,len(rr),b,'area',round(sum(r['area']for r in rr),1))
(P/'missing-faces.json').write_text(json.dumps(rows,indent=2)+'\n')
