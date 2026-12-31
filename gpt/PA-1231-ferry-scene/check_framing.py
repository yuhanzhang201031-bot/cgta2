import bpy,json,pathlib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
P=pathlib.Path(bpy.data.filepath).parent;s=bpy.context.scene;bpy.context.view_layer.update();o=s.objects['Oriel static art instance']
pts=[o.matrix_world@ob.matrix_world@Vector(v) for ob in o.instance_collection.all_objects if ob.type=='MESH' for v in ob.bound_box]
result={}
for name in ('01 | Ferry and shore closer scenic view','02 | Overall harbor artwork composition'):
 cam=s.objects[name];xy=[world_to_camera_view(s,cam,p) for p in pts];bounds=[[min(x[j] for x in xy) for j in range(2)],[max(x[j] for x in xy) for j in range(2)]]
 result[name]={'normalized_screen_bounds':bounds,'all_bbox_corners_inside':all(0<v<1 for row in bounds for v in row),'behind_camera':sum(v.z<=0 for v in xy)}
 assert result[name]['all_bbox_corners_inside'] and result[name]['behind_camera']==0
(P/'framing-check.json').write_text(json.dumps(result,indent=2));print(result)
