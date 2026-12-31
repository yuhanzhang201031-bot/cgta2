"""Read-only original; replace one decorative cabin mesh primitive and copy all unaffected GLB attributes/materials/images byte-exact."""
from pathlib import Path
import struct,json,copy,hashlib
R=Path(__file__).resolve().parent;src=R.parent/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD0.glb'
sha=lambda b:hashlib.sha256(b).hexdigest();source=src.read_bytes();assert sha(source)=='937a5d2a72bfd008cdbacebe9549dbafbb99665fc033de0dbd824517de2b6eae'
def parse(b):
 magic,version,total,n,kind=struct.unpack('<4sIII4s',b[:20]);assert magic==b'glTF' and version==2 and total==len(b) and kind==b'JSON';j=json.loads(b[20:20+n]);bl,k=struct.unpack_from('<I4s',b,20+n);assert k==b'BIN\x00';return j,b[28+n:28+n+bl]
def view(g,B,i):
 v=g['bufferViews'][i];start=v.get('byteOffset',0);return B[start:start+v['byteLength']]
g0,B=parse(source);ex,BE=parse((R/'simplified-components.glb').read_bytes());both={'old':(g0,B),'new':(ex,BE)}
g=copy.deepcopy(g0);g['accessors']=[];g['bufferViews']=[];B2=bytearray();vmap={};amap={}
def addview(which,i):
 key=(which,i)
 if key in vmap:return vmap[key]
 G,D=both[which];v=copy.deepcopy(G['bufferViews'][i]);assert v.get('buffer',0)==0 and not v.get('extensions');data=view(G,D,i)
 while len(B2)%4:B2.append(0)
 v['byteOffset']=len(B2);v['byteLength']=len(data);B2.extend(data);g['bufferViews'].append(v);j=len(g['bufferViews'])-1;vmap[key]=j;return j
def addacc(which,i):
 key=(which,i)
 if key in amap:return amap[key]
 G,D=both[which];a=copy.deepcopy(G['accessors'][i]);assert 'sparse' not in a;a['bufferView']=addview(which,a['bufferView']);g['accessors'].append(a);j=len(g['accessors'])-1;amap[key]=j;return j
newnodes={n['name']:n for n in ex['nodes']};assert len(newnodes)==2
for mi,m in enumerate(g0['meshes']):
 for pi,old_p in enumerate(m['primitives']):
  if (mi,pi)==(1,0):
   n=newnodes['PA144 decorative seats and trim'];assert n.get('translation')==g0['nodes'][mi].get('translation') and not n.get('rotation') and not n.get('scale')
   p=copy.deepcopy(ex['meshes'][n['mesh']]['primitives'][0]);assert ex['materials'][p['material']]['name']==g0['materials'][old_p['material']]['name']
   p['material']=old_p['material'];which='new'
  else:p=copy.deepcopy(old_p);which='old'
  p['attributes']={k:addacc(which,i) for k,i in p['attributes'].items()};p['indices']=addacc(which,p['indices']);g['meshes'][mi]['primitives'][pi]=p
for i,im in enumerate(g['images']):
 assert 'uri' not in im;im['bufferView']=addview('old',im['bufferView'])
while len(B2)%4:B2.append(0)
g['buffers'][0]['byteLength']=len(B2)
g['asset']['extras']['modifications']+=' PA144 independent conservative lighter static appearance candidate; only decorative cabin mesh simplification; original exterior remains byte-exact. Original glass, wheels, trim, all 12 images, original surface material definitions and transforms retained exactly. No actual vehicle or game functions.'
J=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();J+=b' '*((-len(J))%4)
final=struct.pack('<4sII',b'glTF',2,20+len(J)+8+len(B2))+struct.pack('<I4s',len(J),b'JSON')+J+struct.pack('<I4s',len(B2),b'BIN\x00')+bytes(B2)
out=R/'Sage-Cream-Microvan-LOD0-cabinlight-PA144.glb';out.write_bytes(final);G,D=parse(final)
for key in ['nodes','scenes','scene','materials','textures','samplers']:assert g0[key]==G[key]
assert all('uri' not in x for x in G['images']+G['buffers'])
assert not any(G.get(x) for x in ['animations','skins','cameras'])
def ac_equal(a0,a1):
 A=copy.deepcopy(g0['accessors'][a0]);C=copy.deepcopy(G['accessors'][a1]);v0=A.pop('bufferView');v1=C.pop('bufferView')
 return A==C and view(g0,B,v0)==view(G,D,v1)
untouched=[]
for mi,m in enumerate(g0['meshes']):
 for pi,p in enumerate(m['primitives']):
  if (mi,pi)==(1,0):continue
  t=G['meshes'][mi]['primitives'][pi]
  assert ac_equal(p['indices'],t['indices']) and p['material']==t['material'] and all(ac_equal(p['attributes'][k],t['attributes'][k]) for k in p['attributes'])
  untouched.append({'mesh':m['name'],'material':g0['materials'][p['material']]['name'],'triangles':g0['accessors'][p['indices']]['count']//3,'exact_all_attributes_indices':True})
imgs=[]
for a,b in zip(g0['images'],G['images']):
 A=copy.deepcopy(a);C=copy.deepcopy(b);v0=A.pop('bufferView');v1=C.pop('bufferView');old=view(g0,B,v0);new=view(G,D,v1)
 assert A==C and old==new;imgs.append({'name':A['name'],'sha256':sha(old),'bytes':len(old),'exact':True})
total=lambda X:sum(X['accessors'][p['indices']]['count']//3 for n in X['nodes'] if 'mesh' in n for p in X['meshes'][n['mesh']]['primitives'])
rec={'old_bytes':len(source),'old_sha256':sha(source),'old_triangles_per_instance_total':total(g0),'candidate_file':out.name,'candidate_bytes':len(final),'candidate_sha256':sha(final),'candidate_triangles_per_instance_total':total(G),'triangle_reduction_percent':100*(1-total(G)/total(g0)),'byte_reduction_percent':100*(1-len(final)/len(source)),'exact_unchanged_primitives':untouched,'exact_materials':len(g0['materials']),'exact_images':imgs,'all_transform_nodes_exact':len(G['nodes']),'static_only':True}
(R/'candidate-byte-geometry-audit.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print(json.dumps({k:v for k,v in rec.items() if k!='exact_images'},indent=2))
