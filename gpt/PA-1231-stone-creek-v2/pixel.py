import bpy
from pathlib import Path
from mathutils import Vector
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Creek-v2-editable.blend'));S=bpy.context.scene;D=bpy.context.evaluated_depsgraph_get();cam=bpy.data.objects['02 Open arch from bank'];frame=cam.data.view_frame(scene=S)
print('frame',frame)
for X,Y in [(474,250),(462,251),(474,256),(465,258),(480,246),(470,248),(450,250),(481,253)]:
 x=X/616;y=1-Y/385
 mi=Vector((min(v.x for v in frame),min(v.y for v in frame),frame[0].z));ma=Vector((max(v.x for v in frame),max(v.y for v in frame),frame[0].z));q=Vector((mi.x+(ma.x-mi.x)*x,mi.y+(ma.y-mi.y)*y,mi.z));ray=(cam.matrix_world.to_quaternion()@q).normalized()
 hit,z,n,i,o,M=S.ray_cast(D,cam.location,ray,distance=150)
 print(X,Y,hit,tuple(z),o.name if hit else None)
