import bpy,numpy as np,math
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=str(Path.cwd()/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend'));s=bpy.context.scene;ob=next(o for o in s.objects if o.name.startswith('Sea |'));m=ob.data;cam=s.camera
print('camera',cam.location[:],cam.rotation_euler[:],'lens',cam.data.lens,'clip',cam.data.clip_end)
print('sea',ob.name,'verts',len(m.vertices),'polys',len(m.polygons),'location',ob.location[:])
a=np.array([v.co[:] for v in m.vertices]);print('bounds',a.min(0),a.max(0),'attrs',[(x.name,x.domain,x.data_type,len(x.data)) for x in m.attributes])
t=np.array([x.color[:] for x in m.color_attributes['Tint'].data]);print('tint minmax',t.min(0),t.max(0))
for ww in ['01-Daybreaks','02-Overcast']:
 w=bpy.data.worlds[ww];print('WORLD',ww);print([(n.name,n.type,n.image.name if n.type=='TEX_ENVIRONMENT' else '') for n in w.node_tree.nodes]);print([(l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name) for l in w.node_tree.links])
 for n in w.node_tree.nodes:
  if n.type in ('MAPPING','BACKGROUND'):print(n.name,[(x.name,tuple(x.default_value) if hasattr(x.default_value,'__len__') else x.default_value) for x in n.inputs if hasattr(x,'default_value')])
mat=m.materials[0];nt=mat.node_tree
print('MAT',mat.name)
for n in nt.nodes:
 print(n.name,n.type,[(x.name,tuple(x.default_value) if hasattr(x.default_value,'__len__') else x.default_value) for x in n.inputs if hasattr(x,'default_value') and not x.is_linked and x.name in ('Scale','Strength','Roughness','IOR','Specular IOR Level','Metallic','Alpha','Transmission Weight')])
print([(l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name) for l in nt.links])
