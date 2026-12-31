from pathlib import Path
import bpy,hashlib,json
P=Path(__file__).resolve().parent
def ck(path,glb):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if glb:bpy.ops.import_scene.gltf(filepath=str(path))
 else:bpy.ops.wm.open_mainfile(filepath=str(path))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 paths=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
 assert not paths
 return {'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in obs),'meshObjects':len(obs),'missingExternalImage':paths}
out={}
for k in ['Near','Far']:
 a=ck(P/('SableSwitch-'+k+'.blend'),False);b=ck(P/('SableSwitch-'+k+'.glb'),True);assert a['triangles']==b['triangles'],(k,a,b);print(k,a['triangles'],a['meshObjects'],b['meshObjects']);out[k]={'editable':a,'glb':b}
(P/'editable-check.json').write_text(json.dumps(out,indent=2))
