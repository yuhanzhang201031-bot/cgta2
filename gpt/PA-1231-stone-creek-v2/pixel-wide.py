import bpy
from pathlib import Path
from mathutils import Vector
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-v2-editable.blend'));S=bpy.context.scene;D=bpy.context.evaluated_depsgraph_get();cam=bpy.data.objects['01 Creek village wide'];frame=cam.data.view_frame(scene=S)
print('frame',frame)
for X,Y in [(108,330),(112,332),(110,335),(111,326),(114,334),(107,334),(105,324),(110,326)]:
 x=X/1120;y=1-Y/700
 mi=Vector((min(v.x for v in frame),min(v.y for v in frame),frame[0].z));ma=Vector((max(v.x for v in frame),max(v.y for v in frame),frame[0].z));q=Vector((mi.x+(ma.x-mi.x)*x,mi.y+(ma.y-mi.y)*y,mi.z));ray=(cam.matrix_world.to_quaternion()@q).normalized()
 hit,z,n,i,o,M=S.ray_cast(D,cam.location,ray,distance=150)
 print(X,Y,hit,tuple(z),o.name if hit else None)
