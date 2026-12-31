# Append only three new frame primitives to exact original far GLB.
# Retains all prior buffers/accessors/nodes/material definitions; no whole-asset re-export drift.
from pathlib import Path
import json,struct,hashlib,copy
P=Path(__file__).resolve().parent;orig=P/'work/Vesper-far.glb';frame=P/'work/Vesper-reexport-frame-source.glb'
def split(p):
 b=p.read_bytes();magic,ver,length=struct.unpack_from('<4sII',b,0);assert magic==b'glTF' and ver==2 and length==len(b)
 n,typ=struct.unpack_from('<I4s',b,12);assert typ==b'JSON';j=json.loads(b[20:20+n]);q=20+n
 m,typ=struct.unpack_from('<I4s',b,q);assert typ==b'BIN\x00' and q+8+m==len(b)
 return j,b[q+8:]
O,oldbin=split(orig);T,tbin=split(frame);J=copy.deepcopy(O);data=bytearray(oldbin[:O['buffers'][0]['byteLength']])
assert len(O['buffers'])==len(T['buffers'])==1
assert not O.get('images') and not T.get('images')
materials={v['name']:i for i,v in enumerate(O['materials'])}
bvmap={};amap={}
def bv(i):
 if i in bvmap:return bvmap[i]
 v=copy.deepcopy(T['bufferViews'][i]);assert v['buffer']==0
 a=v.get('byteOffset',0);b=a+v['byteLength'];assert b<=len(tbin)
 data.extend(b'\x00'*((-len(data))%4));v['byteOffset']=len(data);data.extend(tbin[a:b])
 ix=len(J['bufferViews']);J['bufferViews'].append(v);bvmap[i]=ix;return ix
def ac(i):
 if i in amap:return amap[i]
 a=copy.deepcopy(T['accessors'][i]);assert 'sparse' not in a;a['bufferView']=bv(a['bufferView'])
 ix=len(J['accessors']);J['accessors'].append(a);amap[i]=ix;return ix
add=[]
for n in T['nodes']:
 if ' restored' not in n.get('name',''):continue
 assert 'mesh' in n and 'children' not in n and 'skin' not in n
 mesh=copy.deepcopy(T['meshes'][n['mesh']]);assert len(mesh['primitives'])==1
 for p in mesh['primitives']:
  assert set(p['attributes'])=={'POSITION','NORMAL'} and 'indices' in p
  p['attributes']={k:ac(v) for k,v in p['attributes'].items()};p['indices']=ac(p['indices'])
  p['material']=materials[T['materials'][p['material']]['name']]
  assert O['materials'][p['material']]['name'] in ('Bronze','FlutedSandstone','Patina','Travertine')
 ix=len(J['meshes']);J['meshes'].append(mesh)
 nn=copy.deepcopy(n);nn['mesh']=ix;idx=len(J['nodes']);J['nodes'].append(nn);J['scenes'][J.get('scene',0)]['nodes'].append(idx);add.append(nn['name'])
assert len(add) in (3,6,12)
J['buffers'][0]['byteLength']=len(data)
jsonb=json.dumps(J,ensure_ascii=False,separators=(',',':')).encode();jsonb+=b' '*((-len(jsonb))%4);data.extend(b'\x00'*((-len(data))%4))
payload=struct.pack('<4sII',b'glTF',2,12+8+len(jsonb)+8+len(data))+struct.pack('<I4s',len(jsonb),b'JSON')+jsonb+struct.pack('<I4s',len(data),b'BIN\x00')+data
out=P/'Vesper-Far-v2.glb';out.write_bytes(payload)
X,B=split(out)
assert all(X[k][:len(O[k])]==O[k] for k in ['meshes','nodes','accessors','bufferViews','materials'])
assert B[:O['buffers'][0]['byteLength']]==oldbin[:O['buffers'][0]['byteLength']]
assert X['materials']==O['materials']
r=dict(existingBinaryPrefixExactBytes=O['buffers'][0]['byteLength'],existingAccessorsExact=len(O['accessors']),existingBufferViewsExact=len(O['bufferViews']),existingMeshesExact=len(O['meshes']),existingNodesExact=len(O['nodes']),existingMaterialDefinitionsExact=len(O['materials']),appendedNodes=add,addedBufferViews=len(bvmap),addedAccessors=len(amap),oldSHA=hashlib.sha256(orig.read_bytes()).hexdigest(),newSHA=hashlib.sha256(payload).hexdigest())
(P/'merge-verification.json').write_text(json.dumps(r,indent=2));print(r)
