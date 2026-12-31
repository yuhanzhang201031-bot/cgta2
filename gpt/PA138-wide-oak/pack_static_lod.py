"""Keep artist's exact leaves, textures, material settings, hierarchy, ground anchor;
replace only trunk primitive geometry with new static distant-only decimated mesh.
"""
import struct,json,hashlib,copy
from pathlib import Path
r=Path.cwd();o=r/'pack';raw=r/'raw'
h=lambda x:hashlib.sha256(x).hexdigest()
def read(f):
 b=f.read_bytes();jl=struct.unpack_from('<I',b,12)[0];assert b[:4]==b'glTF'
 return json.loads(b[20:20+jl]),b[28+jl:]
src=raw/'author-oak-tree.glb';tmp=raw/'temp-simplified-trunk.glb';A,B=read(src);C,D=read(tmp)
assert h(src.read_bytes())==h((raw/'github-oak-tree.glb').read_bytes())=='bb1280e5d6fcbb8f77cb9ca437c4b5ca1443b39395129e3b41255eea34952adc'
F=copy.deepcopy(A);F['bufferViews']=[];F['accessors']=[];out=bytearray();mapped={}
def addv(data,meta):
 out.extend(b'\0'*((-len(out))%4));m=copy.deepcopy(meta);m['buffer']=0;m['byteOffset']=len(out);m['byteLength']=len(data);F['bufferViews'].append(m);i=len(F['bufferViews'])-1;out.extend(data);return i
def view(J,S,i):
 v=J['bufferViews'][i];b=v.get('byteOffset',0);return S[b:b+v['byteLength']]
def getv(J,S,i,tag):
 k=(tag,i)
 if k not in mapped:mapped[k]=addv(view(J,S,i),J['bufferViews'][i])
 return mapped[k]
def acc(J,S,i,tag,slice_index=False):
 a=copy.deepcopy(J['accessors'][i]);v=a['bufferView']
 if slice_index:
  # Original leaf index accessor shares index view with unused trunk. Copy only exact leaf index bytes.
  assert a['type']=='SCALAR' and a['componentType']==5123
  t=a.get('byteOffset',0);bb=view(J,S,v)[t:t+a['count']*2];a['bufferView']=addv(bb,{'buffer':0,'byteLength':len(bb),'target':34963});a['byteOffset']=0
 else:a['bufferView']=getv(J,S,v,tag)
 F['accessors'].append(a);return len(F['accessors'])-1
# Original three images exactly, preserving names and encoded pixel data. 
for i,im in enumerate(F['images']):im['bufferView']=getv(A,B,A['images'][i]['bufferView'],'source-textures')
# New static trunk only. Assign original trunk material index and mode.
old_trunk=A['meshes'][0]['primitives'][0];new_trunk=C['meshes'][0]['primitives'][0]
assert set(old_trunk['attributes'])==set(new_trunk['attributes']) and old_trunk['material']==new_trunk['material']==0
P=F['meshes'][0]['primitives'][0]
P['attributes']={k:acc(C,D,i,'new-trunk')for k,i in new_trunk['attributes'].items()};P['indices']=acc(C,D,new_trunk['indices'],'new-trunk')
Q=F['meshes'][1]['primitives'][0];old_leaf=A['meshes'][1]['primitives'][0]
Q['attributes']={k:acc(A,B,i,'old-leaf')for k,i in old_leaf['attributes'].items()};Q['indices']=acc(A,B,old_leaf['indices'],'old-leaf',slice_index=True)
F['asset']['extras'].update({'modifications':'Distant static LOD derived by decimating only the Trunk to 40%; original Leaves mesh raw geometry/indices/normals/UV, original textures and material settings, hierarchy and scale are kept. Source near asset preserved byte-exact. This is not an author-provided LOD.','source_commit':'7b164e22a089f83f6723c22ede93fd64926096f3','source_sha256':h(src.read_bytes())})
F['asset']['extras']['title']='Oak Tree — distant static adaptation by Dot (original by vinish.dev)'
F['asset']['generator']='Static visual adaptation; original glTF asset credits retained'
F['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4))
jb=json.dumps(F,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4)
far=o/'PA138-Oak-Distant.glb';far.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(jb)+len(out),len(jb),0x4e4f534a)+jb+struct.pack('<II',len(out),0x004e4942)+out)
near=o/'PA138-Oak-Author.glb';near.write_bytes(src.read_bytes());E,G=read(far)
assert h(near.read_bytes())==h(src.read_bytes())
assert all(E[k]==A[k]for k in ['nodes','materials','textures','samplers','scenes'])
# Exact raw leaves and packed encoded images; new trunk proof byte counts and source position min/max.
def accessor_raw(J,S,i):
 a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];blob=view(J,S,a['bufferView']);c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];sz={5126:4,5123:2,5125:4}[a['componentType']]*c;t=a.get('byteOffset',0);st=v.get('byteStride',sz);return b''.join(blob[t+q*st:t+q*st+sz]for q in range(a['count']))
L=E['meshes'][1]['primitives'][0];proof={}
for n,i in old_leaf['attributes'].items():
 b=accessor_raw(A,B,i);g=accessor_raw(E,G,L['attributes'][n]);assert b==g;proof[n]=h(b)
b=accessor_raw(A,B,old_leaf['indices']);g=accessor_raw(E,G,L['indices']);assert b==g;proof['INDICES']=h(b)
imgs=[]
for x,y in zip(A['images'],E['images']):
 b=view(A,B,x['bufferView']);g=view(E,G,y['bufferView']);assert b==g;imgs.append({'name':x['name'],'mime':x['mimeType'],'bytes':len(b),'sha256':h(b)})
def mesh_info(J,S,m):
 p=J['meshes'][m]['primitives'][0];a=J['accessors'][p['attributes']['POSITION']];rawpos=accessor_raw(J,S,p['attributes']['POSITION']);pos=list(struct.iter_unpack('<3f',rawpos));idx=accessor_raw(J,S,p['indices']);ii=list(struct.iter_unpack('<H',idx));used=set(k[0]for k in ii);V=[pos[i]for i in used];zmin=min(x[1]for x in V)
 return {'triangles_index_count':J['accessors'][p['indices']]['count']//3,'positions_total':len(pos),'positions_referenced':len(used),'referenced_bounds_min_Yup':[min(v[k]for v in V)for k in range(3)],'referenced_bounds_max_Yup':[max(v[k]for v in V)for k in range(3)],'referenced_height_base_Y':zmin,'referenced_root_coords_y_lt_0_03':len(set(v for v in V if v[1]<.03))}
summary={'author_glb_sha256':h(near.read_bytes()),'distant_glb_sha256':h(far.read_bytes()),'author_glb_bytes':near.stat().st_size,'distant_glb_bytes':far.stat().st_size,'unchanged_exact_raw_leaf_accessors':proof,'original_encoded_images_unchanged':imgs,'materials_samplers_texture_settings_hierarchy_exact':True,'source_trunk':mesh_info(A,B,0),'distant_trunk':mesh_info(E,G,0),'source_leaves':mesh_info(A,B,1),'distant_leaves':mesh_info(E,G,1),'note':'Leaf raw source indices contain opposite-side faces; Blender glTF importer removes duplicate geometric faces, so actual reimport counts may differ from index count. No leaf geometry changed; only trunk decimation, preserve original source in both data and author notice.'}
(o/'geometry-and-source-proof.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))
