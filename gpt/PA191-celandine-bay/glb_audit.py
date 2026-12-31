"""Read-only GLB byte comparison of this original static art candidate."""
import struct,json,hashlib
from pathlib import Path
from collections import Counter
import numpy as np
R=Path.cwd();P=R/'PA191-celandine-bay/pack';W=R/'PA191-celandine-bay/work'
def sha(b):return hashlib.sha256(b).hexdigest()
def read(file):
 b=file.read_bytes();tag,version,length=struct.unpack_from('<4sII',b,0);assert tag==b'glTF'and version==2 and length==len(b)
 n,t=struct.unpack_from('<II',b,12);assert t==0x4e4f534a;j=json.loads(b[20:20+n]);off=20+n;nn,bb=struct.unpack_from('<II',b,off);assert bb==0x004e4942;bin_=b[off+8:off+8+nn]
 assert not any('uri'in x and not x['uri'].startswith('data:')for typ in ('images','buffers')for x in j[typ])
 return j,bin_,sha(b)
dt={5120:np.int8,5121:np.uint8,5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def arr(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];d=np.dtype(dt[a['componentType']]);count=a['count'];n=dim[a['type']];offset=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',n*d.itemsize)
 return np.ndarray((count,n),dtype=d,buffer=b,offset=offset,strides=(stride,d.itemsize)).copy()
def rb(file):
 j,b,h=read(file);records={};total=0
 for m in j['meshes']:
  nm=m.get('name','')
  for p in m['primitives']:
   A=arr(j,b,p['attributes']['POSITION']);I=arr(j,b,p['indices']).reshape(-1);total+=len(I)//3
   if 'Recessed exterior glazing panels' in nm:
    UV=arr(j,b,p['attributes']['TEXCOORD_0']);mtri=np.concatenate([A[I],UV[I]],axis=1)
    # compare full actual triangle vertices + UV order; objects named and source positions are identical.
    rawhash=sha(mtri.tobytes());mat=j['materials'][p['material']]['name']
    records[mat]={'name':nm,'triangles':len(I)//3,'actual_tris_position_and_uv_SHA':rawhash,'color_emission':j['materials'][p['material']].get('emissiveFactor',[0,0,0])}
 imgs=[]
 for im in j['images']:
  v=j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);raw=b[o:o+v['byteLength']]
  imgs.append({'name':im.get('name'),'sha':sha(raw),'bytes':len(raw)})
 return {'file':file.name,'SHA':h,'bytes':file.stat().st_size,'triangles':total,'meshes':len(j['meshes']),'nodes':len(j['nodes']),'materials':len(j['materials']),'images':imgs,'window_material_triangles':records,'external_uris':[]}
near=rb(P/'CelandineBay-Near.glb');far=rb(P/'CelandineBay-Far.glb')
assert near['window_material_triangles']==far['window_material_triangles']
assert near['triangles']==json.loads((W/'Near-build-proof.json').read_text())['actual_source_triangles'] and far['triangles']==json.loads((W/'Far-build-proof.json').read_text())['actual_source_triangles']
assert sorted(v['sha']for v in near['images'])==sorted(v['sha']for v in far['images'])
out={'near':near,'far':far,'triangle_reduction_percent':(1-far['triangles']/near['triangles'])*100,'GLB_byte_reduction_percent':(1-far['bytes']/near['bytes'])*100,'actual_window_position_and_UV_and_emission_exact_each_material':True,'actual_window_panel_count':sum(v['triangles']//2 for v in near['window_material_triangles'].values()),'texture_bytes_same_both_tiers':True,'scope':'Independent static art meshes; no runtime, FPS, collision or physical/geographic/engineering validation.'}
(P/'GLB-audit.json').write_text(json.dumps(out,indent=2));print(json.dumps({k:v for k,v in out.items()if k not in ('near','far')},indent=2))
