import bpy,hashlib,json,math,struct
from pathlib import Path
from array import array
from collections import Counter
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
orig=root/'PA-51-autumn-slope'/'Amber-Path-final.blend';native=out/'Slate-Needle-final.blend';glb=out/'Slate-Needle-art-proxy.glb'
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
reference=json.loads((out/'reused-sources.json').read_text())
assert sha(orig)==reference['original_candidate_sha256']
def meshhash(m):
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);l=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',l)
 u=array('f')
 for a in m.uv_layers:
  t=array('f',[0])*2*len(a.data);a.data.foreach_get('uv',t);u.extend(t)
 return hashlib.sha256(v.tobytes()+l.tobytes()+u.tobytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(orig));scan={meshhash(m):m.name for m in bpy.data.meshes if m.name in reference['meshes']};assert len(scan)==6
bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene
mem={o.data for o in s.objects if o.type=='MESH'};obs=[o for o in s.objects if o.type=='MESH']
for m in mem:m.calc_loop_triangles()
tri=sum(len(o.data.loop_triangles) for o in obs)
def bounds(obs):
 vs=[o.matrix_world @ v.co for o in obs for v in o.data.vertices];return [[float(min(v[k] for v in vs)) for k in range(3)],[float(max(v[k] for v in vs)) for k in range(3)]]
before_b=bounds(obs);before_tri=tri
rocks=[o for o in bpy.data.collections['Frosted author scanned boulders'].objects];newscans={meshhash(o.data):o.data.name for o in rocks}
assert set(scan)==set(newscans)
source=json.loads((out/'sources.json').read_text());deriv=json.loads((out/'derivatives.json').read_text())
for row in source:
 p=w/'assets'/row['asset']/row['file'];assert p.stat().st_size==row['source_size'] and hashlib.md5(p.read_bytes()).hexdigest()==row['source_md5'] and sha(p)==row['sha256']
for row in deriv:assert sha(w/row['local_file'])==row['local_sha256']
imgs={i.name:{'sha256':hashlib.sha256(i.packed_file.data).hexdigest(),'px':list(i.size)} for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
assert len(imgs)==len([im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'])
hashes={x['sha256'] for x in imgs.values()};skyhash={a['sha256'] for a in reference['reused_worlds'].values()}
packed_new={x['local_sha256'] for x in deriv if x['local_sha256'] in hashes}
assert len(packed_new)==10 and skyhash<=hashes and hashes==packed_new|skyhash
terrain={}
for n in ('Distant folded mountain silhouettes','Slate Needle | principal carved ridge face','Granular foreground snow bank'):
 m=bpy.data.objects[n].data;co=np.empty(len(m.vertices)*3,dtype='float32');m.vertices.foreach_get('co',co);co=co.reshape(-1,3)
 color=np.empty(len(m.vertices)*4,dtype='float32');m.color_attributes['Snow mantle'].data.foreach_get('color',color);snow=color.reshape(-1,4)[:,0]
 assert snow.max()-snow.min()>.8 and co[:,2].max()-co[:,2].min()>6 and 'Rock and snow tone' in m.color_attributes
 terrain[n]={'triangles':len(m.loop_triangles),'vertices':len(m.vertices),'relief_art_units':round(float(np.ptp(co[:,2])),5),'snow_paint_minmax':[float(snow.min()),float(snow.max())],'snow_paint_mean':float(snow.mean()),'uv_layers':[a.name for a in m.uv_layers],'attributes':[a.name for a in m.color_attributes],'mesh_sha':meshhash(m)}
cams={o.name:{'matrix':[list(row) for row in o.matrix_world],'lens':o.data.lens} for o in s.objects if o.type=='CAMERA'}
report={'blender':bpy.app.version_string,'native_sha256':sha(native),'old_PA51_sha_unchanged':sha(orig),'native_reopened':True,'native_mesh_objects':len(obs),'native_distinct_mesh_datablocks':len(mem),'native_distinct_triangle_count':sum(len(m.loop_triangles) for m in mem),'native_expanded_triangle_count':tri,'native_world_bounds':before_b,'native_terrain':terrain,'native_packed_images':imgs,'actual_author_download_files_MD5_SHA_verified':len(source),'native_new_source_derived_images':len(packed_new),'native_reused_HDR_images':len(skyhash),'six_prior_scan_meshes_geometry_UV_exact_not_new_assets':True,'native_static_rock_instances':len(rocks),'camera':cams}
assert glb.exists()
blob=glb.read_bytes();magic,ver,total=struct.unpack_from('<4sII',blob);assert magic==b'glTF' and ver==2 and total==len(blob)
l,typ=struct.unpack_from('<I4s',blob,12);assert typ==b'JSON';j=json.loads(blob[20:20+l]);assert all('uri' not in b for b in j['buffers']);assert all('bufferView' in im and 'uri' not in im for im in j['images'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb))
s=bpy.context.scene;obs=[o for o in s.objects if o.type=='MESH'];mem={o.data for o in obs}
for m in mem:m.calc_loop_triangles()
bpy.context.view_layer.update();after_b=bounds(obs);after_tri=sum(len(o.data.loop_triangles) for o in obs)
assert after_tri==before_tri and len(obs)==report['native_mesh_objects']
bounds_diff=max(abs(a-b) for ra,rb in zip(before_b,after_b) for a,b in zip(ra,rb))
assert bounds_diff<.001
assert all(m.uv_layers for m in mem)
report.update({'glb_sha256':sha(glb),'glb_reimported':True,'glb_all_buffers_images_self_contained':True,'glb_role':'static color-baked art proxy; original editable material layers, normal/roughness maps, HDR and actual lighting retained only in native .blend; six scanned meshes share representative UV color bakes','glb_proxy_mesh_objects':len(obs),'glb_proxy_distinct_mesh_datablocks':len(mem),'glb_proxy_expanded_triangles':after_tri,'glb_proxy_world_bounds':after_b,'glb_proxy_max_bound_delta':bounds_diff,'glb_embedded_images':len(j['images']),'glb_serialized_meshes':len(j['meshes']),'glb_serialized_materials':len(j['materials']),'glb_extensionsUsed':j.get('extensionsUsed',[]),'scope':'static fictional civilian art only; not actual geodata, meteorology, geology, navigation, game or military simulation; no performance claims'})
(out/'QA.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('PASS',report['native_mesh_objects'],report['native_expanded_triangle_count'],report['glb_proxy_expanded_triangles'],report['glb_proxy_max_bound_delta'],len(imgs),len(j['images']),flush=True)
