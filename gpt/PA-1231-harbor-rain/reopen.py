import bpy,json,hashlib,struct
from pathlib import Path
P=Path(__file__).resolve().parent
data=json.loads((P/'verify.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(P/'Harbour-Rain.blend'));sc=bpy.context.scene
def h(o):
 s=hashlib.sha256()
 for v in o.data.vertices:s.update(struct.pack('<3f',*v.co))
 for p in o.data.polygons:s.update(struct.pack('<I',len(p.vertices)));s.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for row in o.matrix_world:s.update(struct.pack('<4f',*row))
 return s.hexdigest()
q=data['mesh_geometry_hashes']['original_non_arcstep'];actual={o.name:h(o) for o in sc.objects if o.type=='MESH'};mismatch=[n for n in q if actual.get(n)!=q[n]];assert not mismatch
images=[(im.name, bool(im.packed_file),im.size[:]) for im in bpy.data.images if im.source=='FILE' and im.users>0]
assert len(images)>=8 and all(x[1] for x in images),images
G=bpy.data.node_groups['PA28 • Wetness control'];v=G.nodes['Wetness'];assert v.outputs[0].default_value==1.0
v.outputs[0].default_value=0.0;assert v.outputs[0].default_value==0
v.outputs[0].default_value=1.0
cam=sc.camera;assert max(abs(a-b) for a,b in zip(cam.location,data['same_camera']['location']))<1e-6
tris=0
for o in sc.objects:
 if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
data['reopened']={'blender':bpy.app.version_string,'unchanged_original_non_arcstep_geometry_objects':len(q),'geometry_hash_mismatch':mismatch,'scene_mesh_instances':len(actual),'scene_instance_triangles':tris,'packed_images':images,'controller_read_write_roundtrip':'passed 1 -> 0 -> 1','same_near_camera':'passed','filename':'Harbour-Rain.blend'}
(P/'verify.json').write_text(json.dumps(data,indent=2)+'\n')
print('reopened checks',data['reopened'])
