from pathlib import Path
import bpy,json,hashlib
P=Path(__file__).resolve().parent
def ck(path,glb):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if glb:bpy.ops.import_scene.gltf(filepath=str(path))
 else:bpy.ops.wm.open_mainfile(filepath=str(path))
 ob=[o for o in bpy.context.scene.objects if o.type=='MESH']
 paths=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
 assert not paths
 return {'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in ob),'meshObjects':len(ob),'missingExternalImage':paths}
a=ck(P/'Foldlight-Far-v2.blend',False);b=ck(P/'Foldlight-Far-v2.glb',True);c=ck(P/'Foldlight-Near.glb',True);assert a['triangles']==b['triangles'];assert c['sha256']=='93aef46086ed046203ace667c593137d7ea97440c832fa9e43c12b22f76b6ab3'
data={'editable':a,'far':b,'unchanged_near':c,'reductionPct':round(100*(1-b['triangles']/c['triangles']),3)}
(P/'geometry.json').write_text(json.dumps(data,indent=2))
print(json.dumps(data))
