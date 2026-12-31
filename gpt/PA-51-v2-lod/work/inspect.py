import bpy,collections,math
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.open_mainfile(filepath=str(Path.cwd()/'PA-51-autumn-slope'/'Amber-Path-final.blend'))
s=bpy.context.scene;c=s.camera
print('cam',c.location[:],c.rotation_euler[:])
for coll in s.collection.children:
 obs=[o for o in coll.objects if o.type=='MESH']
 if not obs:continue
 print(coll.name,len(obs))
 for m in sorted({o.data for o in obs},key=lambda m:m.name):
  m.calc_loop_triangles()
  print(m.name,len(m.vertices),len(m.polygons),len(m.loop_triangles),len(m.materials),sum(o.data==m for o in obs), 'size', [round(max(v.co[i] for v in m.vertices)-min(v.co[i] for v in m.vertices),3) for i in range(3)])
 buckets=collections.Counter();tris=collections.Counter();vis=collections.Counter()
 for o in obs:
  d=(o.location-c.location).length
  key=int(d//2)*2
  buckets[key]+=1;tris[key]+=len(o.data.loop_triangles)
  from bpy_extras.object_utils import world_to_camera_view
  p=world_to_camera_view(s,c,o.location)
  if -.1<=p.x<=1.1 and -.1<=p.y<=1.1 and p.z>0:vis[key]+=1
 print('distance counts',sorted(buckets.items()),'tris',sorted(tris.items()),'visible',sorted(vis.items()))
