import bpy,struct,hashlib,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;R=P.parent;OLD=R/'PA-1231-marigold-courtyard';S=json.loads((P/'proxy-report.json').read_text())
hash=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(hash(R/k)==v for k,v in S['old_and_dependency_sha_before'].items()) and S['old_and_dependency_sha_before']==S['old_and_dependency_sha_after']
def glb(p):
 b=p.read_bytes();L=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+L]);buf=b[20+L+8:]
 assert not [(k,v['uri']) for k in ['images','buffers'] for v in j.get(k,[]) if v.get('uri')]
 imgs={}
 for i in j['images']:
  v=j['bufferViews'][i['bufferView']];start=v.get('byteOffset',0);l=v['byteLength'];imgs[i['name']]={'bytes':l,'sha256':hashlib.sha256(buf[start:start+l]).hexdigest()}
 return {'bytes':len(b),'sha256':hash(p),'images':imgs,'image_total_bytes':sum(i['bytes'] for i in imgs.values()),'external_URI_count':0}
def bounds(obs):
 v=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box];return [[min(p[k] for p in v) for k in range(3)],[max(p[k] for p in v) for k in range(3)]]
def tri(obs):
 n=0
 for o in obs:
  o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return n
r={}
for label,p in [('near',OLD/'FlagstoneCourtyard-ArtOnly.glb'),('proxy',P/'FlagstoneCourtyard-PA112-LOD1.glb')]:
 info=glb(p);bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];info.update({'actual_reimported_triangles':tri(obs),'actual_reimported_mesh_instances':len(obs),'bounds':bounds(obs)});r[label]=info
assert r['near']['images']==r['proxy']['images'] and len(r['near']['images'])==6
assert r['near']['actual_reimported_triangles']==S['original_triangles'] and r['proxy']['actual_reimported_triangles']==S['proxy_triangles'] and r['near']['bounds']==r['proxy']['bounds']
bpy.ops.wm.open_mainfile(filepath=str(P/'FlagstoneCourtyard-PA112-LOD1.blend'));obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(obs)==6 and tri(obs)==r['proxy']['actual_reimported_triangles'] and bounds(obs)==r['proxy']['bounds']
assert not bpy.data.libraries
imgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file and i.users}
assert len(imgs)==6 and all(imgs[k]==v['sha256'] for k,v in S['texture_resources'].items())
# Independent editable top face UV/coordinate fingerprint check from saved reduced mesh
# The first face in each contiguous cell is the saved original top polygon. Remaining n faces are a bevel band.
tops={}
for o in obs:
 if o.name=='PA112 unchanged courtyard visual base':continue
 assert o.name.startswith('PA112 visual proxy / ');key=o.name.removeprefix('PA112 visual proxy / ');me=o.data;uv=me.uv_layers.active;z=hashlib.sha256();k=0;ncell=0
 while k<len(me.polygons):
  p=me.polygons[k];n=len(p.vertices)
  for i in p.vertices:z.update(struct.pack('<fff',*me.vertices[i].co))
  for i in p.loop_indices:z.update(struct.pack('<ff',*uv.data[i].uv))
  k+=n+1;ncell+=1
 assert k==len(me.polygons)
 matches=[label for label,sha in S['near_top_coordinate_uv_sha'].items() if sha==z.hexdigest()]
 assert len(matches)==1 and matches[0] not in tops
 key=matches[0];assert S['groups'][key]['tile_count']==ncell
 tops[key]={'protected_cell_count':ncell,'coord_uv_sha':z.hexdigest(),'actual_proxy_name':o.name}
assert sum(a['protected_cell_count'] for a in tops.values())==1414
r['same_image_bytes_total']=r['near']['image_total_bytes'];r['reduction_percent']=S['reduction_percent'];r['proxy_glb_file_reduction_percent']=100*(1-r['proxy']['bytes']/r['near']['bytes']);r['editable_reopened']={'triangles':tri(obs),'mesh_instances':len(obs),'all_six_original_pack_hashes_same':True,'external_libraries':0,'protected_top_face_hashes':tops};r['source_hashes_rechecked']=len(S['old_and_dependency_sha_before'])
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n');print(r['editable_reopened'])
