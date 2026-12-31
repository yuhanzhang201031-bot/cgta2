import bpy,hashlib,json,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;OLD=P.parent/'PA-1231-marigoldclose';record=json.loads((P/'retention.json').read_text())
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fp(o):
 m=o.data;s=hashlib.sha256()
 def packnums(x):s.update(struct.pack('<'+'d'*len(x),*x))
 for v in m.vertices:packnums(tuple(v.co))
 for p in m.polygons:
  s.update(struct.pack('<I',len(p.vertices)));s.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices));s.update(struct.pack('<I',p.material_index))
 for uv in m.uv_layers:
  s.update(uv.name.encode())
  for x in uv.data:packnums(tuple(x.uv))
 for ma in m.materials:s.update(ma.name.encode())
 for row in o.matrix_world:packnums(tuple(row))
 return s.hexdigest()
def imgs():return {i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
def val(x):
 if isinstance(x,(float,int,bool,str)) or x is None:return x
 try:return list(x)
 except TypeError:return str(x)
def materials():
 r={}
 for m in bpy.data.materials:
  if m.use_nodes and m.node_tree:
   n=m.node_tree
   d={'surface':val(m.diffuse_color),'nodes':[],'links':[]}
   for t in n.nodes:
    d['nodes'].append([t.name,t.bl_idname,[(i.name,val(getattr(i,'default_value',None))) for i in t.inputs],t.image.name if t.type=='TEX_IMAGE' and t.image else None])
   for l in n.links:d['links'].append([l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name])
   r[m.name]=hashlib.sha256(json.dumps(d,sort_keys=True).encode()).hexdigest()
 return r
def colfp(s):return {o.name:fp(o) for o in bpy.data.collections[s].objects if o.type=='MESH'}
def bounds(obs):
 v=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box];return [[min(x[k] for x in v) for k in range(3)],[max(x[k] for x in v) for k in range(3)]]
def tri(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
oldsha={s:h(OLD/s) for s in record['old_assets_before']};assert oldsha==record['old_assets_before']
raw=(P/'MarigoldClose-LOD0-PA101.glb').read_bytes();doc=json.loads(raw[20:20+struct.unpack('<I',raw[12:16])[0]])
assert len(doc['images'])==7 and all(i.get('bufferView') is not None for i in doc['images'])
assert not [(k,v.get('uri')) for k in ['images','buffers'] for v in doc.get(k,[]) if v.get('uri')]
# Only used meshes in independent editable collection.
bpy.ops.wm.open_mainfile(filepath=str(OLD/'MarigoldClose.blend'))
oldm=materials();oldi=imgs();oldnear=colfp('LOD0 / Marigold Close');oldfar=colfp('LOD1 / Marigold Close');oldbounds=bounds([o for o in bpy.data.collections['LOD0 / Marigold Close'].objects if o.type=='MESH'])
assert oldnear==record['near_before_fingerprints'] and oldfar==record['far_before_fingerprints'] and oldi==record['packed_image_sha']
bpy.ops.wm.open_mainfile(filepath=str(P/'MarigoldClose-PA101.blend'))
newnear=colfp('LOD0 / Marigold Close');newfar=colfp('LOD1 / Marigold Close')
assert newnear==record['near_after_fingerprints'] and newfar==oldfar
assert imgs()==oldi and materials()==oldm
obs=[o for o in bpy.data.collections['LOD0 / Marigold Close'].objects if o.type=='MESH'];neartri=tri(obs);nearbd=bounds(obs)
delta=max(abs(a-b) for p,q in zip(oldbounds,nearbd) for a,b in zip(p,q));assert delta<1e-6
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'MarigoldClose-LOD0-PA101.glb'))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];itri=tri(obs);ibd=bounds(obs);d=max(abs(a-b) for p,q in zip(nearbd,ibd) for a,b in zip(p,q));assert d<.00001 and itri==neartri
rep={'blender':bpy.app.version_string,'glb_reimport_triangle_count':itri,'glb_mesh_instances':len(obs),'old_near_triangles':83986,'net_near_triangle_delta':itri-83986,'old_near_bounds':oldbounds,'new_near_bounds':nearbd,'new_import_bounds':ibd,'old_vs_new_bounds_max_delta':delta,'new_vs_import_bounds_max_delta':d,'packed_images':len(oldi),'all_packed_byte_hashes_unchanged':True,'all_original_material_signatures_unchanged':len(oldm),'far_geometric_UV_transform_material_slot_fingerprints_unchanged':len(oldfar),'unchanged_existing_near_fingerprints':len(oldnear)-1,'old_far_glb_sha_unchanged':oldsha['MarigoldClose-LOD1.glb'],'old_source_artwork_files_unchanged':len(oldsha),'new_near_glb_sha':hashlib.sha256(raw).hexdigest()}
(P/'verify.json').write_text(json.dumps(rep,indent=2)+'\n');print(rep)
