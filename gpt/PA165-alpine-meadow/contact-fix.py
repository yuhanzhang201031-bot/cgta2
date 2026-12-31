import bpy,json,os,hashlib
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
task=Path.cwd()/'PA165-alpine-meadow';src=task/'pack/PA165-AlpineMeadow-editable.blend';work=task/'work'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
terr=bpy.data.objects['Alpine grass verge | single decorative slope'];m=terr.data
bvh=BVHTree.FromPolygons([v.co for v in m.vertices],[p.vertices[:] for p in m.polygons])
def zmesh(x,y):return bvh.ray_cast(Vector((x,y,500)),Vector((0,0,-1)),1000)[0].z
ts={}
for o in s.objects:
 if o.name.startswith('Lower slope Fir'):ts.setdefault(' '.join(o.name.split()[:4]),[]).append(o)
proof=[]
for name,objs in ts.items():
 p=min((o.matrix_world@v.co for o in objs for v in o.data.vertices),key=lambda p:p.z); gap=p.z-zmesh(p.x,p.y)
 delta=-gap-.018
 for o in objs:o.location.z+=delta
 proof.append({'group':name,'previous_lowest_gap':gap,'translation_z_only':delta})
bpy.context.view_layer.update()
for e in proof:
 p=min((o.matrix_world@v.co for o in ts[e['group']] for v in o.data.vertices),key=lambda p:p.z);e['final_gap']=p.z-zmesh(p.x,p.y)
 assert abs(e['final_gap']+.018)<.0001
j=json.loads((work/'build-proof.json').read_text());j['static_fir_art_anchor_corrections']=proof;(work/'build-proof.json').write_text(json.dumps(j,ensure_ascii=False,indent=2));s.cycles.samples=48
s.render.filepath='';bpy.ops.wm.save_as_mainfile(filepath=str(src),compress=True)
