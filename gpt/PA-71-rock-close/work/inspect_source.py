import bpy,json,numpy as np
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
p=Path.cwd()/'PA-61-winter-ridge'/'Slate-Needle-final.blend'
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;cam=bpy.data.objects['Camera | low scree and snowy rock detail']
for o in sorted([o for o in s.objects if o.name.startswith('Snow-dusted loose rock')],key=lambda o:o.name):
 m=o.data;uv=m.uv_layers.active
 u=np.array([i.uv[:] for i in uv.data]);m.calc_loop_triangles()
 area=0
 for t in m.loop_triangles:
  a,b,c=u[list(t.loops)];area+=abs(np.cross(b-a,c-a))*.5
 ps=[world_to_camera_view(s,cam,o.matrix_world@Vector(v)) for v in o.bound_box]
 xs=[a.x for a in ps];ys=[a.y for a in ps];Z=sum(a.z for a in ps)/8
 lo=[min(xs),min(ys)];hi=[max(xs),max(ys)]
 vol=max(0,min(1,hi[0])-max(0,lo[0]))*max(0,min(1,hi[1])-max(0,lo[1]))
 if vol>.003 and Z>0:print(o.name,m.name,'location',tuple(np.round(o.location[:],2)),'normbbox',np.round([lo,hi],3).tolist(),'screenarea',round(vol,4),'dist',round(Z,2),'tris',len(m.loop_triangles),'UV minmax',np.round([u.min(0),u.max(0)],3).tolist(),'UV area sum',round(float(area),4))
