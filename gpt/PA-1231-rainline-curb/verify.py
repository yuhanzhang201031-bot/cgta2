import bpy,hashlib,json,struct,math
from pathlib import Path
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-wetstreet-v2';m=json.loads((P/'patch-record.json').read_text());rec=json.loads((P/'unchanged-meshes.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fp(o):
 me=o.data;h=hashlib.sha256();h.update(o.name.encode());h.update(struct.pack('<16d',*(v for a in o.matrix_world for v in a)))
 for v in me.vertices:h.update(struct.pack('<3f',*v.co))
 for f in me.polygons:h.update(struct.pack('<2I',len(f.vertices),f.material_index));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices))
 for u in me.uv_layers:
  h.update(u.name.encode())
  for x in u.data:h.update(struct.pack('<2f',*x.uv))
 for m in me.materials:h.update(m.name.encode())
 return h.hexdigest()
def polykey(o,f):return hashlib.sha256(repr(([tuple(o.data.vertices[i].co) for i in f.vertices],f.material_index)).encode()).hexdigest()
def matfp(m):
 if not m.use_nodes:return hashlib.sha256(repr((m.name,tuple(m.diffuse_color))).encode()).hexdigest()
 t=m.node_tree;v=[m.name,tuple(m.diffuse_color)]
 for n in sorted(t.nodes,key=lambda n:n.name):
  v.extend([n.name,n.type])
  for s in n.inputs:
   d=getattr(s,'default_value',None)
   if isinstance(d,(float,int,str)):v.append(d)
   else:
    try:v.append(tuple(d))
    except TypeError:pass
  if n.type=='TEX_IMAGE' and n.image:v.append((n.image.name,hashlib.sha256(n.image.packed_file.data).hexdigest() if n.image.packed_file else n.image.filepath))
 for lk in sorted(t.links,key=lambda l:(l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)):v.append((lk.from_node.name,lk.from_socket.name,lk.to_node.name,lk.to_socket.name))
 return hashlib.sha256(repr(v).encode()).hexdigest()
def lightcam(s):
 r={}
 for o in s.objects:
  if o.type in ['CAMERA','LIGHT']:
   d=o.data;r[o.name]={'type':o.type,'matrix':[[float(v) for v in a]for a in o.matrix_world]}
   if o.type=='LIGHT':r[o.name].update({'energy':d.energy,'color':tuple(d.color),'data_type':d.type})
   else:r[o.name].update({'lens':d.lens,'sensor_width':d.sensor_width,'data_type':d.type})
 return r
def tris(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
assert sha(B/'Rainline-Row-v2.blend')==m['original_PA47_v2_blend_sha256'];assert sha(B/'PA-47-v2-雨线街远端背景修订.zip')==m['original_PA47_v2_zip_sha256']
assert sha(P.parent/'PA-1231-streetdetails'/'PA-73-StreetDetails.zip')==m['PA73_zip_sha256']
for f,h in m['road_texture_source_hashes'].items():assert sha(P/'sources'/f)==h
bpy.ops.wm.open_mainfile(filepath=str(B/'Rainline-Row-v2.blend'));s=bpy.context.scene;s.frame_set(2);bpy.context.view_layer.update()
old_other={o.name:fp(o) for o in s.objects if o.type=='MESH' and o.name not in m['changed_original_ground_meshes']};assert old_other==rec['original']
oldmatnames={q.name for q in bpy.data.materials};oldmats={q.name:matfp(q) for q in bpy.data.materials};oldlights=lightcam(s);oldimg={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
for n,v in m['changed_original_ground_meshes'].items():assert fp(bpy.data.objects[n])==v['old_mesh_fingerprint']
oldtris=tris([o for o in s.objects if o.type=='MESH'])
bpy.ops.wm.open_mainfile(filepath=str(P/'Rainline-Curb-PA82.blend'));s=bpy.context.scene;s.frame_set(2);bpy.context.view_layer.update()
now={o.name:fp(o) for o in s.objects if o.type=='MESH' and o.name in old_other};assert old_other==now==rec['revised']
nowmats={q.name:matfp(q) for q in bpy.data.materials if q.name in oldmatnames};assert oldmats==nowmats
nowlights={n:v for n,v in lightcam(s).items() if n in oldlights};assert oldlights==nowlights
nowimgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.name in oldimg and i.packed_file};assert nowimgs==oldimg
changes={}
for n,v in m['changed_original_ground_meshes'].items():
 o=bpy.data.objects[n];assert fp(o)==v['revised_mesh_fingerprint']
 hashes=[polykey(o,f) for f in o.data.polygons[:v['exact_unmodified_faces']]];h=hashlib.sha256(''.join(hashes).encode()).hexdigest();assert h==v['kept_face_hashes_sha256']
 changes[n]={'unmodified_faces_exact':v['exact_unmodified_faces'],'removed_faces':v['removed_faces'],'replacement_extra_faces':v['replacement_extra_faces']}
props={}
for name,x in m['props'].items():
 assert sha(P/'sources'/x['file'])==x['SHA256'];root=bpy.data.objects[name+' root'];obs=[o for o in root.children if o.type=='MESH'];t=tris(obs);assert t==x['triangles']
 props[name]={'actual_tris':t,'local_source_GLBSHA256':x['SHA256']}
newtris=tris([o for o in s.objects if o.type=='MESH'])
p={'scope':'only fictional civilian visual curb and original decorative paint appearance','old_non_target_mesh_fingerprints_exact':len(old_other),'old_material_state_fingerprints_exact_frame2':len(oldmats),'old_lights_and_cameras_exact_frame2':len(oldlights),'old_packed_images_SHA256_match':len(oldimg),'old_ground_face_retentions':changes,'local_prop_sources':props,'original_scene_triangle_count':oldtris,'new_scene_triangle_count':newtris,'net_triangle_change':newtris-oldtris,'packed_images_new_scene':{i.name:{'packed':bool(i.packed_file),'size':list(i.size)} for i in bpy.data.images if i.users and i.source=='FILE'},'Blender':bpy.app.version_string}
assert all(v['packed'] for v in p['packed_images_new_scene'].values())
(P/'verification.json').write_text(json.dumps(p,indent=2)+'\n');print(json.dumps(p,indent=2))
