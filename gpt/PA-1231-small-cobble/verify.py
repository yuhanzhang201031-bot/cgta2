import bpy,math,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;S=P/'sources';D=P/'derived';A=json.loads((P/'source-manifest.json').read_text());G=json.loads((P/'heightmesh.json').read_text());M=json.loads((P/'material-derivation.json').read_text())
hash=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for a in A['files']:
 b=(S/a['name']).read_bytes();assert len(b)==a['bytes'] and hashlib.sha256(b).hexdigest()==a['sha256'] and hashlib.md5(b).hexdigest()==a['official_md5']
assert all(hash(D/k)==v for k,v in M['derivative_sha256'].items())
g=P/'PA117-WetCobble-SingleTile.glb';raw=g.read_bytes();l=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+l]);bin=raw[20+l+8:]
assert len(doc['materials'])==1 and 'normalTexture' in doc['materials'][0] and 'metallicRoughnessTexture' in doc['materials'][0]['pbrMetallicRoughness'] and 'baseColorTexture' in doc['materials'][0]['pbrMetallicRoughness']
assert not [(k,v['uri']) for k in ['images','buffers'] for v in doc.get(k,[]) if v.get('uri')]
imgs={}
for a in doc['images']:
 v=doc['bufferViews'][a['bufferView']];x=v.get('byteOffset',0);z=v['byteLength'];b=bin[x:x+z];imgs[a['name']]={'bytes':z,'sha256':hashlib.sha256(b).hexdigest(),'mimeType':a['mimeType']}
assert len(imgs)==3 and imgs['normal-gl']['sha256']==hash(S/'normal-gl.jpg') and imgs['damp-diffuse']['sha256']==hash(D/'damp-diffuse.jpg')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(g));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==1 and obs[0].data.has_custom_normals
o=obs[0];m=o.data;m.calc_loop_triangles();assert len(m.loop_triangles)==8192
N=G['N'];L=G['tile_size'];d={};Ndict={};uv={};mwn=o.matrix_world.to_3x3().inverted().transposed()
for v in m.vertices:
 w=o.matrix_world@v.co;k=round(w.x/L*N),round(w.y/L*N);d[k]=w
for p in m.polygons:
 for li in p.loop_indices:
  vi=m.loops[li].vertex_index;v=o.matrix_world@m.vertices[vi].co;k=round(v.x/L*N),round(v.y/L*N)
  Ndict[k]=(mwn@m.corner_normals[li].vector).normalized();uv[k]=tuple(m.uv_layers.active.data[li].uv)
assert len(d)==(N+1)**2
zerr=max(abs(d[(0,j)].z-d[(N,j)].z) for j in range(N+1));zerr=max(zerr,max(abs(d[(i,0)].z-d[(i,N)].z) for i in range(N+1)))
normerr=max((Ndict[(0,j)]-Ndict[(N,j)]).length for j in range(N+1));normerr=max(normerr,max((Ndict[(i,0)]-Ndict[(i,N)]).length for i in range(N+1)))
uvx=max(abs((uv[(N,j)][0]-uv[(0,j)][0])-1) for j in range(N+1));uvy=max(abs(abs(uv[(i,N)][1]-uv[(i,0)][1])-1) for i in range(N+1))
assert zerr<1e-6 and normerr<.0025 and uvx<1e-6 and uvy<1e-6
r={'Blender':bpy.app.version_string,'glb_bytes':len(raw),'glb_sha256':hash(g),'reimport_mesh_instances':len(obs),'reimport_vertices':len(m.vertices),'reimport_triangles':len(m.loop_triangles),'embedded_images':imgs,'no_external_uris':True,'normal_texture_scale':doc['materials'][0]['normalTexture']['scale'],'metallicFactor':doc['materials'][0]['pbrMetallicRoughness'].get('metallicFactor'),'paired_edge_height_delta_max':zerr,'paired_edge_custom_normal_vector_delta_max':normerr,'paired_edge_uv_period_x_delta':uvx,'paired_edge_uv_period_y_delta':uvy,'actual_tile_bounds':[[min(v[j] for v in d.values()) for j in range(3)],[max(v[j] for v in d.values()) for j in range(3)]]}
bpy.ops.wm.open_mainfile(filepath=str(P/'PA117-WetCobble-editable.blend'));sc=bpy.context.scene
repeats=[o for o in sc.objects if o.type=='MESH' and o.data.name=='PA117 periodic original-source sculpted tile'];assert len(repeats)==16 and len({o.data.as_pointer() for o in repeats})==1
img={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
expect={'diffuse.jpg':hash(S/'diffuse.jpg'),'roughness.jpg':hash(S/'roughness.jpg'),'normal-gl.jpg':hash(S/'normal-gl.jpg'),'damp-diffuse.jpg':hash(D/'damp-diffuse.jpg'),'damp-roughness.png':hash(D/'damp-roughness.png')}
assert all(img[k]==v for k,v in expect.items()) and not bpy.data.libraries
r['editable']={'reopened':True,'tile_instances':len(repeats),'unique_tile_meshes':1,'packed_texture_hashes':img,'external_libraries':0,'source_dry_material_preserved':bpy.data.materials.get('Original CC0 Amal Kumar cobblestone dry appearance') is not None}
(P/'verify.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
