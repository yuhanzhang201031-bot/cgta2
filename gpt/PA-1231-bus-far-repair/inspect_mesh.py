from pathlib import Path
import bpy, numpy as np, json, collections, struct, hashlib, math
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'
b=P.read_bytes();l=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+l]);B=b[28+l:]; 
def access(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];s=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=B,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*s),s)).copy()
for im in g['images']:
 v=g['bufferViews'][im['bufferView']];start=v.get('byteOffset',0);(R/'original-livery.png').write_bytes(B[start:start+v['byteLength']]);print(im)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P));bpy.context.view_layer.update();S=bpy.context.scene
rec={}
for o in S.objects:
 if o.type!='MESH':continue
 m=o.data;v=np.array([tuple(o.matrix_world@p.co) for p in m.vertices]);print(o.name,len(m.polygons),v.min(0),v.max(0))
 q=np.round(v/1e-5).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True);par=np.arange(len(np.unique(inv)),dtype=np.int32)
 def find(i):
  while par[i]!=i:par[i]=par[par[i]];i=par[i]
  return i
 def union(i,j):
  a=find(i);b=find(j)
  if a!=b:par[b]=a
 # group components within material to distinguish panel and paint
 for f in m.polygons:
  ids=inv[list(f.vertices)];a=ids[0]
  for b in ids[1:]:union(a,b)
 groups=collections.defaultdict(list)
 for f in m.polygons:groups[find(inv[f.vertices[0]])].append(f.index)
 ar=[]
 for k,ps in groups.items():
  ids=np.unique(np.concatenate([np.array(m.polygons[i].vertices[:]) for i in ps]));a=v[ids];lo=a.min(0);hi=a.max(0)
  mat=collections.Counter(m.materials[m.polygons[i].material_index].name.split(' | ')[1] for i in ps)
  record={'id':int(k),'n':len(ps),'lo':lo.tolist(),'hi':hi.tolist(),'mat':dict(mat),'polys':ps};ar.append(record)
  if 'wheel' not in o.name and ('cabin' in o.name or len(ps)>20 or lo[1]>4.5 or hi[1]<-4.5): print(k,len(ps),np.round(lo,3),np.round(hi,3),dict(mat))
 rec[o.name]=ar
 if 'cabin' in o.name or 'bodywork' in o.name:
  node=next(n for n in g['nodes'] if n['name']==o.name);mesh=g['meshes'][node['mesh']]
  off=0;max_delta=0;V=np.array([tuple(x.co) for x in m.vertices])
  for p in mesh['primitives']:
   pts=access(p['attributes']['POSITION']);pts=pts[:,[0,2,1]];pts[:,1]*=-1;ids=access(p['indices']).ravel().reshape(-1,3);tris=pts[ids]
   bt=V[np.array([tuple(m.polygons[i].vertices) for i in range(off,off+len(tris))])]
   dist=np.max(np.min(np.linalg.norm(tris[:,:,None,:]-bt[:,None,:,:],axis=3),axis=2));max_delta=max(max_delta,float(dist));off+=len(tris)
  print('FACE_MAP',o.name,off,max_delta);assert max_delta<1e-5
(R/'components.json').write_text(json.dumps(rec,indent=1))
print('PASS')
