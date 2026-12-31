import bpy,json,math,pathlib
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
s=bpy.context.scene
cam=s.camera;g=bpy.context.evaluated_depsgraph_get();frame=cam.data.view_frame(scene=s)
# camera frame corners from local projected geometry: use ordered UV extrema
left=min(v.x for v in frame);right=max(v.x for v in frame);bottom=min(v.y for v in frame);top=max(v.y for v in frame);z=frame[0].z
w=s.render.resolution_x;h=s.render.resolution_y
def ray(px,py):
 u=(px+.5)/w;v=1-(py+.5)/h
 local=Vector((left+(right-left)*u,bottom+(top-bottom)*v,z));p=cam.matrix_world@local
 d=(p-cam.location).normalized();hit,loc,n,idx,obj,m=s.ray_cast(g,cam.location,d)
 return {'pixel':[px,py],'name':obj.name if hit else None,'loc':list(loc) if hit else None,'normal':list(n) if hit else None,'face':idx}
def project(p):
 q=world_to_camera_view(s,cam,Vector(p));return [(q.x*w),(1-q.y)*h]
q=[]
for y in range(-68,-23,2):
 print('edge',y,project((-8.0,y,0)),project((-8.0,y,-.08)))
for x in [24,113,220,360,500,635,770,895,1020]:
 pass
# Sample rays at projected road-edge pixels and near band top/bottom.
for y in range(-64,-34,2):
 for zz in [-.07,-.04,-.012,.01]:
  x,py=project((-8,y,zz))
  if 0<=x<w and 0<=py<h:
   rr=ray(round(x),round(py));rr['sample_y']=y;rr['edge_z']=zz;q.append(rr)
print('RAYS')
for x in q:print(x)
(pathlib.Path(__file__).resolve().parent/'edge-ray-samples.json').write_text(json.dumps(q,indent=2))
