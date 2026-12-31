import bpy,hashlib
from mathutils import Vector
s=bpy.context.scene
for n in ['Recessed masonry shell','Side clapboard','Side clapboard.001','Overlapping cedar clapboard','Timber post','Iron foot','Worn kiosk sill','Enamel fascia','Weathered zinc roof']:
 o=s.objects[n];print('OBJ',n,'slots',[m.name for m in o.data.materials])
 for m in o.data.materials:
  if not m.node_tree:continue
  print('MAT',m.name)
  for node in m.node_tree.nodes:
   if node.type=='BSDF_PRINCIPLED':print('BSDF',tuple(node.inputs['Base Color'].default_value),node.inputs['Metallic'].default_value,node.inputs['Roughness'].default_value)
   if node.type=='TEX_IMAGE':
    im=node.image;print('IMAGE',im.name,im.size[:],hashlib.sha256(bytes(im.packed_file.data)).hexdigest() if im.packed_file else 'NOT PACKED')
   if node.type=='MIX_RGB':print('MIX',node.blend_type)
o=s.objects['Recessed masonry shell']
print('BBOX',[(o.matrix_world@Vector(v))[:] for v in o.bound_box])
print('MESH',len(o.data.vertices),len(o.data.polygons))
