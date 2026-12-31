import bpy,bmesh
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='PA-1231-street-vehicles/sources/bicicletario.glb');o=next(o for o in bpy.context.scene.objects if o.type=='MESH');b=bmesh.new();b.from_mesh(o.data);b.verts.ensure_lookup_table();seen=set()
for v in b.verts:
 if v in seen:continue
 I=set();todo=[v];seen.add(v)
 while todo:
  u=todo.pop();I.add(u)
  for e in u.link_edges:
   w=e.other_vert(u)
   if w not in seen:seen.add(w);todo.append(w)
 P=[o.matrix_world@z.co for z in I];lo=[min(z[i] for z in P) for i in range(3)];hi=[max(z[i] for z in P) for i in range(3)];m=set(o.data.materials[p.material_index].name for z in I for p in z.link_faces)
 print(len(I),m,[round(x,3) for x in lo],[round(x,3) for x in hi])
