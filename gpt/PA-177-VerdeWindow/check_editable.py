from pathlib import Path
import bpy,json
P=Path(__file__).resolve().parent
def verify(kind):
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];tri=0
 for o in obs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 m=[]
 for ob in obs:
  for q in ob.data.materials:
   if q and q not in m:m.append(q)
 vals=[]
 for q in m:
  for n in q.node_tree.nodes:
   if n.type=='BSDF_PRINCIPLED' and n.inputs.get('Transmission Weight') and n.inputs['Transmission Weight'].default_value>0:
    vals.append({'material':q.name,'transmission':n.inputs['Transmission Weight'].default_value})
 assert len(obs)==14 and tri==220 and vals and vals[0]['transmission']>=.8
 return {'format':kind,'meshes':len(obs),'triangles':tri,'glassMaterials':vals}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'VerdeWindow-Optional.glb'));a=verify('actual GLB reimport')
bpy.ops.wm.open_mainfile(filepath=str(P/'VerdeWindow-Optional.blend'),load_ui=False,use_scripts=False);b=verify('actual editable blend reopen')
(P/'output/format-reopen.json').write_text(json.dumps({'checks':[a,b]},indent=2)+'\n')
print(a,b)
