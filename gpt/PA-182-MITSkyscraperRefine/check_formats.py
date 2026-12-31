from pathlib import Path
import bpy,hashlib,json,struct,collections
P=Path(__file__).resolve().parent
def stats(obs):
 ts=0
 for o in obs:o.data.calc_loop_triangles();ts+=len(o.data.loop_triangles)
 return {'meshes':len(obs),'triangles':ts,'images':[{'name':q.name,'packed':bool(q.packed_file),'source':q.source}for q in bpy.data.images if q.source!='VIEWER'],'unassignedPolygonCount':sum(1 for o in obs for p in o.data.polygons if p.material_index>=len(o.data.materials)or o.data.materials[p.material_index]is None)}
def facekeys(ob):
 ob.data.calc_loop_triangles();r=collections.Counter()
 for f in ob.data.loop_triangles:
  xyz=tuple(sorted(tuple(round(c,3)for c in ob.matrix_world@ob.data.vertices[i].co) for i in f.vertices))
  k=ob.data.materials[f.material_index].name if ob.data.materials[f.material_index]else '(none)'
  r[(xyz,k)]+=1
 return r
bpy.ops.wm.open_mainfile(filepath=str(P/'MITSkyscraper-Podium-Comparison.blend'),load_ui=False,use_scripts=False)
s=bpy.context.scene;old=bpy.data.objects['Original wsparcie default, no modifications'];new=bpy.data.objects['Candidate source geometry only, material slot repaired'];de=[o for o in s.objects if o.type=='MESH' and o.name.startswith('PA182 | ')]
assert len(de)==8 and old.hide_render and not new.hide_render and all(not o.hide_render for o in de)
old.data.calc_loop_triangles();assert len(old.data.loop_triangles)==55440
stats_blend=stats([new]+de);assert stats_blend['triangles']==69616
k=facekeys(new)
# Source archive is independent; this editable comparison retains an old frozen geometry copy, not an untrusted executable.
old.hide_render=False;new.hide_render=True
for o in de:o.hide_render=True
assert not old.hide_render and new.hide_render and all(o.hide_render for o in de)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'MITSkyscraper-Podium-Candidate.glb'));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];bpy.context.view_layer.update()
st=stats(obs);assert st['meshes']==9 and st['triangles']==69616 and not st['unassignedPolygonCount']
newg=next(o for o in obs if o.name.startswith('Candidate source geometry only'))
kk=facekeys(newg);common=sum((k&kk).values())
# Round-trip file import without changing source; coordinate/material triangle keys tolerance (art-world 0.001).
assert len(newg.data.loop_triangles)==55440
rep={'actualEditableReopen':stats_blend,'actualGLBReimport':st,'baseTriangleCountOriginalAndImported':55440,'worldCoordinateAndMaterialTriangleKeyCommonAt3Decimals':common,'worldCoordinateAndMaterialTriangleKeyPercent':100*common/55440,'editableVisibilityReversalVerified':True,'noSourceFileWrite':True}
(P/'output/format-proof.json').write_text(json.dumps(rep,ensure_ascii=False,indent=2)+'\n');print(rep)
