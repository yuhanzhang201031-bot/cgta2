import bpy,hashlib,json,struct
from pathlib import Path
p=Path(__file__).resolve().parent
from mathutils import Vector
out={'floors':{'lobby':1,'occupied_office_floors':16,'tiers':[7,5,4]},'scope':'Autonomous fictional art candidate; not a formal game scene.'}
for name in ['Arcstep-Near.glb','Arcstep-Far.glb']:
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/name));b=p.joinpath(name).read_bytes()
 assert b[:4]==b'glTF' and len(b)==int.from_bytes(b[8:12],'little')
 j=json.loads(b[20:20+int.from_bytes(b[12:16],'little')])
 uris=[i['uri'] for i in j.get('buffers',[])+j.get('images',[]) if 'uri' in i]
 assert not uris
 os=[o for o in bpy.context.scene.objects if o.type=='MESH']
 bounds=[o.matrix_world@Vector(v) for o in os for v in o.bound_box];r=[[round(min(v[i] for v in bounds),3),round(max(v[i] for v in bounds),3)] for i in range(3)]
 tris=sum(sum(len(poly.vertices)-2 for poly in obj.data.polygons) for obj in os);out[name]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'triangles':tris,'objects':len(os),'bounds':r,'externalReferences':uris,'materials':len(j['materials'])}
out['LOD_triangle_reduction']=round(1-out['Arcstep-Far.glb']['triangles']/out['Arcstep-Near.glb']['triangles'],4)
assert out['LOD_triangle_reduction']>.6 and all(abs(x[1]-y[1])<1 for x,y in zip(out['Arcstep-Far.glb']['bounds'],out['Arcstep-Near.glb']['bounds']))
open(p/'validation.json','w').write(json.dumps(out,ensure_ascii=False,indent=2))
