from pathlib import Path
import bpy,json,hashlib,struct,collections
P=Path(__file__).resolve().parent;O=P/'output'
p=json.loads((O/'proof.json').read_text())
def keys(ob,material=True):
 ob.data.calc_loop_triangles();r=collections.Counter()
 for f in ob.data.loop_triangles:
  coords=tuple(sorted(tuple(round(c,3)for c in ob.matrix_world@ob.data.vertices[i].co)for i in f.vertices))
  m=ob.data.materials[f.material_index].name if ob.data.materials[f.material_index]else'(none)'
  r[(coords,m if material else '')]+=1
 return r
def nm(o):return {'name':o.name,'triangles':len(o.data.loop_triangles),'slots':[x.material.name if x.material else None for x in o.material_slots]}
bpy.ops.wm.open_mainfile(filepath=str(P/'MITSkyscraper-Exterior-Comparison.blend'),load_ui=False,use_scripts=False)
s=bpy.context.scene;old=bpy.data.objects['Candidate source geometry only, material slot repaired'];new=bpy.data.objects['PA184 | finished upper exterior candidate'];sk=[o for o in s.objects if o.type=='MESH'and o.name.startswith('PA182 | ')];adds=[o for o in s.objects if o.type=='MESH'and o.name.startswith('PA184 | ')and o!=new]
assert len(sk)==8 and len(adds)==8 and old.hide_render and not new.hide_render and all(not x.hide_render for x in adds+sk)
orig=keys(old,False);nok=keys(new,False);assert orig==nok
nmat=keys(new);sk_old=collections.Counter();[sk_old.update(keys(o))for o in sk]
new_obs=[new]+sk+adds
counts=[nm(o)for o in new_obs];total=sum(x['triangles']for x in counts);assert total==70780
# Actual edited mesh visibility restore, existing skirt remains in both states.
old.hide_render=False;new.hide_render=True
for o in adds:o.hide_render=True
assert not old.hide_render and new.hide_render and all(not o.hide_render for o in sk)and all(o.hide_render for o in adds)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'MITSkyscraper-Exterior-Candidate.glb'))
bpy.context.view_layer.update();obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];base=next(o for o in obs if o.name=='PA184 | finished upper exterior candidate');sk2=[o for o in obs if o.name.startswith('PA182 | ')];assert len(sk2)==8
bkey=keys(base);sk_new=collections.Counter();[sk_new.update(keys(o))for o in sk2]
common=sum((bkey&nmat).values());sk_common=sum((sk_old&sk_new).values())
counts2=[]
for o in obs:o.data.calc_loop_triangles();counts2.append(nm(o))
assert sum(x['triangles']for x in counts2)==total and common==55440 and sk_common==14176
assert all(o.data.materials[p.material_index] is not None for o in obs for p in o.data.polygons)
result={'actualEditableReopen':counts,'actualGLBReimport':counts2,'totalTrianglesBoth':total,'sourceBasePositionTriangleKeyMatched':sum((orig&nok).values()),'newBasePositionAndMaterialRoundtripMatched':common,'approvedPriorSkirtPositionAndMaterialRoundtripMatched':sk_common,'noUnassignedMaterial':True,'visibilityReversalOnReopenedEditFile':True,'packedImages':[{'name':i.name,'packed':bool(i.packed_file)}for i in bpy.data.images if i.source!='VIEWER']}
(O/'format-proof.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print({k:v for k,v in result.items()if k not in ['actualEditableReopen','actualGLBReimport']})
