from pathlib import Path
from mathutils import Vector
import bpy,bmesh,json
r=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(r/'Morrow-Folio-Arcstep.blend'))
s=bpy.context.scene
def bounds(c):
 pts=[o.matrix_world@Vector(v) for o in c.objects if o.type=='MESH' for v in o.bound_box]
 return [[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
groups={c.name[:2]+('b' if c.name.startswith('05b') else ''):bounds(c) for c in s.collection.children if any(o.type=='MESH' for o in c.objects)}
print(groups)
checks={}
for a in ['02','03','04','05','05b']:
 for b in ['02','03','04','05','05b']:
  if a>=b:continue
  aa,bb=groups[a],groups[b];gap=max(aa[0][i]-bb[1][i] for i in (0,1));gap=max(gap,max(bb[0][i]-aa[1][i] for i in (0,1)));checks[a+' x '+b]=gap
conflicts={a:[] for a in ['02','03','04','05','05b']}
for o in s.objects:
 if not o.name.startswith('ROAD | ') or ('Street architecture /' not in o.name and 'Distant streetscape /' not in o.name):continue
 if any(n in o.name for n in ('bitumen','Sidewalk','Painted steel','Off-white ceramic')) and 'Street architecture /' not in o.name:continue
 b=bmesh.new();b.from_mesh(o.data);seen=set()
 for v in b.verts:
  if v in seen:continue
  todo=[v];seen.add(v);pts=[]
  while todo:
   a=todo.pop();pts.append(o.matrix_world@a.co)
   for e in a.link_edges:
    near=e.other_vert(a)
    if near not in seen:seen.add(near);todo.append(near)
  lo=[min(p[i] for p in pts) for i in range(3)];hi=[max(p[i] for p in pts) for i in range(3)]
  if hi[2]<.25:continue
  for name,bb in groups.items():
   if name=='01':continue
   ol=[min(hi[i],bb[1][i])-max(lo[i],bb[0][i]) for i in range(3)]
   if min(ol)>.010:conflicts[name].append([o.name,[round(x,2) for x in lo],[round(x,2) for x in hi],[round(x,3) for x in ol]])
 b.free()
out={'coarse_pair_planar_gaps_m':checks,'standalone_collection_bounds':groups,'original_road_vs_new_kit_box_overlaps':conflicts,'method':'Connected source mesh island AABBs against kit aggregate bounds. An overlap is conservative and not proof of visible penetration. Excludes ground/road.'}
(r/'assembly-audit.json').write_text(json.dumps(out,indent=2,ensure_ascii=False));print('overlaps by kit', {k:len(v) for k,v in conflicts.items()})
