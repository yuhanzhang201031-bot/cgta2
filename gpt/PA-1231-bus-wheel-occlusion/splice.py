"""Surgical static GLB change: filter only audited source cabin triangles and append capped decorative trims."""
from pathlib import Path
import struct,json,copy,hashlib
import numpy as np
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-bus-wheel-atlas/Harbor-Teal-City-Bus-LOD0-PA72.glb'
source=P.read_bytes();sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(source)=='2186724aebb877943f57d7c51b9fe1f1478bf08eb00790ecc1c1e2c977d76d4b'
assert json.loads((R/'原始三角面顺序核对.json').read_text())['max_vertex_position_difference_m']==0
audit=json.loads((R/'cutout-geometry-audit.json').read_text())
assert all(all(k['after_welded'][j]==0 for j in ('boundary','nonmanifold','degenerate')) for k in audit['components'])
removed=set(audit['removed_source_polygon_ids'])
def parse(b):
 magic,version,total,n,kind=struct.unpack('<4sIII4s',b[:20]);assert magic==b'glTF' and version==2 and total==len(b) and kind==b'JSON';j=json.loads(b[20:20+n]);bl,k=struct.unpack_from('<I4s',b,20+n);assert k==b'BIN\x00';return j,b[28+n:28+n+bl]
def view(g,B,i):
 v=g['bufferViews'][i];start=v.get('byteOffset',0);return B[start:start+v['byteLength']]
def access(g,B,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];s=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=B,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*s),s)).copy()
g,B=parse(source);g0=copy.deepcopy(g);B2=bytearray(B)
cabin_node=next(n for n in g['nodes'] if n['name'].endswith(' | cabin'));mi=cabin_node['mesh'];m=g['meshes'][mi]
def append_view(data,old_view):
 while len(B2)%4:B2.append(0)
 a=copy.deepcopy(old_view);a['buffer']=0;a['byteOffset']=len(B2);a['byteLength']=len(data);B2.extend(data);g['bufferViews'].append(a);return len(g['bufferViews'])-1
removed_counts=[];offset=0;untouched_count=0
for p in m['primitives']:
 prev=g0['accessors'][p['indices']];tri=access(g0,B,p['indices']).ravel().reshape(-1,3);ids=np.arange(offset,offset+len(tri));mask=np.array([int(i) not in removed for i in ids]);n_removed=int((~mask).sum())
 if n_removed:
  keep=tri[mask].reshape(-1);v=append_view(keep.tobytes(),{'target':34963});ac=copy.deepcopy(prev);ac['bufferView']=v;ac['byteOffset']=0;ac['count']=int(len(keep));ac['min']=[int(keep.min())];ac['max']=[int(keep.max())];g['accessors'].append(ac);p['indices']=len(g['accessors'])-1
 offset+=len(tri);untouched_count+=int(mask.sum())
 removed_counts.append({'material':g0['materials'][p['material']]['name'],'original_triangles':len(tri),'removed_for_local_closed_trims':n_removed,'unchanged':int(mask.sum())})
assert offset==76612 and sum(x['removed_for_local_closed_trims'] for x in removed_counts)==len(removed)==5572
# Only geometry attribute/index bytes of the isolated 15 closed components
# are appended. No image/material/scene duplicates from temporary export.
ex,EB=parse((R/'only-corrected-cabin-islands.glb').read_bytes())
mv={n['name']:i for i,n in enumerate(g['materials'])};amap={};vmap={}
def add_access(i):
 if i in amap:return amap[i]
 a=copy.deepcopy(ex['accessors'][i]);v=a['bufferView']
 if v not in vmap:vmap[v]=append_view(view(ex,EB,v),ex['bufferViews'][v])
 a['bufferView']=vmap[v];g['accessors'].append(a);amap[i]=len(g['accessors'])-1;return amap[i]
added=[]
for node in ex['nodes']:
 if 'mesh' not in node:continue
 assert node.get('translation')==cabin_node.get('translation') and not node.get('rotation') and not node.get('scale')
 part=ex['meshes'][node['mesh']];part_count=0
 for p in part['primitives']:
  name=ex['materials'][p['material']]['name'];assert name in mv
  p2={'attributes':{k:add_access(v) for k,v in p['attributes'].items() if k in ['POSITION','NORMAL','TEXCOORD_0','TEXCOORD_1','COLOR_0']},'indices':add_access(p['indices']),'material':mv[name]}
  assert set(p2['attributes'])=={'POSITION','NORMAL','TEXCOORD_0','TEXCOORD_1','COLOR_0'}
  m['primitives'].append(p2);part_count+=ex['accessors'][p['indices']]['count']//3
 added.append({'component':node['name'],'triangles':part_count})
assert len(added)==17
while len(B2)%4:B2.append(0)
g['buffers'][0]['byteLength']=len(B2)
g['asset']['extras']['modifications']+=' PA76: static exterior viewing cutout only: localized closed interior decorative seat/floor islands trimmed behind four observed visual wheel-arch openings; original exterior/wheels/other cabin triangles unchanged.'
J=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();J+=b' '*((-len(J))%4)
final=struct.pack('<4sII',b'glTF',2,20+len(J)+8+len(B2))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B2),b'BIN\x00')+bytes(B2)
out=R/'Harbor-Teal-City-Bus-LOD0-PA76.glb';out.write_bytes(final);g1,B1=parse(final)
for key in ['nodes','materials','images','textures','samplers','scenes','scene']:
 assert g0[key]==g1[key],key
for i in range(len(g0['meshes'])):
 if i!=mi:assert g0['meshes'][i]==g1['meshes'][i],i
for i,q in enumerate(g0['bufferViews']):assert q==g1['bufferViews'][i] and view(g0,B,i)==view(g1,B1,i),i
assert g0['accessors']==g1['accessors'][:len(g0['accessors'])]
assert B1[:len(B)]==B
# Check the remaining cabin triangle indices still exactly preserve source
# original positions, normals, UVs, colors, materials and order.
i0=0
for a,b in zip(g0['meshes'][mi]['primitives'],g1['meshes'][mi]['primitives']):
 s=access(g0,B,a['indices']).reshape(-1,3);keep=np.array([i not in removed for i in range(i0,i0+len(s))]);t=access(g1,B1,b['indices']).reshape(-1,3)
 assert a['attributes']==b['attributes'] and a['material']==b['material'] and np.array_equal(s[keep],t)
 i0+=len(s)
assert i0==offset
total=sum(g1['accessors'][p['indices']]['count']//3 for n in g1['nodes'] if 'mesh' in n for p in g1['meshes'][n['mesh']]['primitives'])
rec={'prior_PA72_glb':{'bytes':len(source),'sha256':sha(source)},'revised_glb':{'file':out.name,'bytes':len(final),'sha256':sha(final)},'unchanged_original_Bin_prefix_bytes':len(B),'unchanged_original_buffer_views':len(g0['bufferViews']),'unchanged_other_meshes':len(g0['meshes'])-1,'unchanged_cabin_triangles':untouched_count,'filtered_cabin_original_triangles':len(removed),'added_closed_component_triangles':sum(p['triangles'] for p in added),'total_triangles_after':total,'material_indices_unchanged':True,'all_source_images_and_textures_identical':True,'geometry_replaced_components':added,'filtered_index_audit':removed_counts,'license':g1['asset']['extras']['license'],'author':g1['asset']['extras']['attribution'],'scope':'Only isolated decorative cabin geometry around four visible tire silhouettes; source bodywork, cabin untouched faces, wheel nodes, images, and original material parameters unchanged.'}
(R/'切口修补验证.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print(json.dumps({k:v for k,v in rec.items() if k!='geometry_replaced_components' and k!='filtered_index_audit'},indent=2))
