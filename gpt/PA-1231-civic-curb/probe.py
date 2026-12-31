import bpy
from mathutils import Vector
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 if not any(q in o.name.lower() for q in ['stage','road','curb','pavement','plaza','walk','ground','median','asphalt','edge','baseplate']):continue
 if not (o.parent is None or 'stage' in o.name.lower()):continue
 q=[o.matrix_world@Vector(v) for v in o.bound_box]
 B=[[round(min(v[i] for v in q),3) for i in range(3)],[round(max(v[i] for v in q),3) for i in range(3)]]
 print(o.name,B,len(o.data.vertices),len(o.data.polygons),[(m.name,tuple(m.diffuse_color)) for m in o.data.materials])
