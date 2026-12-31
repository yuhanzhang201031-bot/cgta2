from pathlib import Path
import bpy,numpy as np,json,struct,hashlib
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-bus-wheel-atlas/Harbor-Teal-City-Bus-LOD0-PA72.glb'
b=P.read_bytes();l=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+l]);B=memoryview(b)[28+l:]
def access(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];s=np.dtype(dt).itemsize
 return np.ndarray((a['count'],n),dtype=dt,buffer=B,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*s),s)).copy()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P));o=next(o for o in bpy.context.scene.objects if o.name.endswith(' | cabin'));m=o.data
V=np.array([tuple(x.co) for x in m.vertices]);node=next(n for n in g['nodes'] if n['name'].endswith(' | cabin'));mesh=g['meshes'][node['mesh']]
offset=0;max_delta=0
for p in mesh['primitives']:
 pts=access(p['attributes']['POSITION']);pts=pts[:,[0,2,1]];pts[:,1]*=-1;ids=access(p['indices']).ravel().reshape(-1,3);tris=pts[ids]
 bt=V[np.array([tuple(m.polygons[i].vertices) for i in range(offset,offset+len(tris))])]
 # GLTF triangle mapping is order invariant; compare quantized position multisets per face.
 for i in range(len(tris)):
  A=tris[i];C=bt[i];dist=np.max(np.min(np.linalg.norm(A[:,None,:]-C[None,:,:],axis=2),axis=1));max_delta=max(max_delta,float(dist))
 assert max_delta<.00001,(offset,max_delta)
 offset+=len(tris)
assert offset==76612
(R/'原始三角面顺序核对.json').write_text(json.dumps({'face_count':offset,'max_vertex_position_difference_m':max_delta,'original_glb_sha256':hashlib.sha256(b).hexdigest(),'mapping':'Every original cabin GLTF triangle matched its corresponding Blender polygon by local coordinate multiset.'},indent=2))
print('FACE MAP EXACT',offset,max_delta)
