import bpy,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
def metrics(path,glb):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 extr=[];mats=[]
 if glb:
  bpy.ops.import_scene.gltf(filepath=str(path))
  b=path.read_bytes();assert b[:4]==b'glTF'
  d=json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]]);extr=[i['uri'] for i in d.get('buffers',[])+d.get('images',[]) if 'uri' in i];mats=[m.get('name') for m in d.get('materials',[])]
 else:bpy.ops.wm.open_mainfile(filepath=str(path))
 bpy.context.view_layer.update()
 os=[o for o in bpy.context.scene.objects if o.type=='MESH'];pt=[o.matrix_world@Vector(v) for o in os for v in o.bound_box]
 lo=[min(v[k] for v in pt) for k in range(3)];hi=[max(v[k] for v in pt) for k in range(3)]
 extimages=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file]
 assert not extr and not extimages and len(os)>0
 return {'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'meshes':len(os),'triangles':sum(sum(len(f.vertices)-2 for f in o.data.polygons) for o in os),'bounds':[lo,hi],'externalURI':extr,'externalImages':extimages,'materials':mats}
rows=[]
for n in ['Rill','Loom','Aster','Harbor']:
 a=metrics(P/'editable'/(n+'.blend'),False);b=metrics(P/'models'/(n+'.glb'),True)
 assert a['triangles']==b['triangles']
 assert max(abs(x-y) for q,r in zip(a['bounds'],b['bounds']) for x,y in zip(q,r))<.001
 assert b['bounds'][0][0]>=-3.401 and b['bounds'][1][0]<=3.401
 rows.append({'name':n,'near':b,'editable':a,'independentModuleWidth':6.8})
A=json.loads((P/'assembly.json').read_text())
spacing=[]
for x,y in zip(A,A[1:]):
 gap=y['bbox'][0][0]-x['bbox'][1][0];assert abs(gap)<.001
 spacing.append(dict(left=x['unit'],right=y['unit'],touchingTileGap=gap))
(P/'validation.json').write_text(json.dumps({'modules':rows,'assemblySeams':spacing},ensure_ascii=False,indent=2))
print([(r['name'],r['near']['triangles'],r['near']['meshes']) for r in rows])
