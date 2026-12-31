import bpy,pathlib,json,re,hashlib
s=bpy.context.scene
r={}
for c in s.collection.children:
 x=[o.name for o in c.objects if any(t in o.name.lower() for t in ('umbrella','parasol','shade','awning','bench','chair','furniture','table','stool','planter','cafe'))]
 if x:r[c.name]=x
print(json.dumps(r,ensure_ascii=False,indent=2))
p=pathlib.Path(__file__).resolve().parent
(p/'existing-coast-props.json').write_text(json.dumps({'coast_source':'Blue-Kiln-Quayside-MidFar.blend','sha256':hashlib.sha256(pathlib.Path(bpy.data.filepath).read_bytes()).hexdigest(),'matched_names':r,'note':'Keyword inventory and PA95 near/overall actual renders reviewed together; not proof of all hidden object semantics.'},ensure_ascii=False,indent=2))
