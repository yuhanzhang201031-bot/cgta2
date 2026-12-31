import bpy,json
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P.parent/'PA-1231-marigoldclose/MarigoldClose.blend'))
c=bpy.data.collections['LOD0 / Marigold Close']
for o in c.objects:
 if any(s in o.name.lower() for s in ['keystone','voussoir','jamb','handrail','picket','scroll','wall above curved','masonry spring','solid corner']):
  pts=[o.matrix_world@v.co for v in o.data.vertices]
  print(o.name,len(pts),len(o.data.polygons),[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]],[m.name for m in o.data.materials])
  if 'keystone' in o.name:
   print('verts',[(tuple(v.co)) for v in o.data.vertices])
