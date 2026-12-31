import bpy,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'CrossHeight-Lineup.blend'))
sc=bpy.context.scene
r={}
for ID in ['PA32','PA38','PA43']:
 levels=3 if ID=='PA43' else 2
 for l in range(levels):
  k=ID+'-L'+str(l);c=next(x for x in bpy.data.collections if x.name.startswith(k+' | '));obs=[x for x in c.objects if x.type=='MESH'];root=c.objects[k+' art datum'];assert all(abs(a-1)<1e-6 for a in root.scale) and all(abs(x)<1e-6 for x in root.rotation_euler)
  mats=set(m for ob in obs for m in ob.data.materials if m);img=set(n.image for m in mats if m.use_nodes for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
  assert all(i.packed_file for i in img)
  t=0
  for ob in obs:ob.data.calc_loop_triangles();t+=len(ob.data.loop_triangles)
  lights=[m.name for m in mats if m.name.startswith(('Curtained pane amber','Curtained windows','Office interior shade'))]
  assert len(lights)==3,(k,lights)
  r[k]={'mesh_instances':len(obs),'triangles':t,'materials_used':len(mats),'used_packed_images':len(img),'root_translation':list(root.location),'root_rotation':list(root.rotation_euler),'root_scale':list(root.scale),'warm_material_names':sorted(lights)}
(P/'editable-reopen.json').write_text(json.dumps({'Blender':bpy.app.version_string,'reopened_groups':r},indent=2)+'\n');print('verified',len(r),'original and derived LOD collections')
