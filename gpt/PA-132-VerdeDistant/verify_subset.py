from pathlib import Path
import bpy,json,hashlib,collections,struct
from mathutils import Vector
P=Path(__file__).parent;SHA=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
original=P/'work/VerdeCorner-Far.glb';new=P/'VerdeCorner-Distant.glb';edit=P/'VerdeCorner-Distant.blend'
assert SHA(original)=='2f09a565ba5e6d358429f0daaca895285d90fb5e91bf5f61f1560aff98aa6d2b'
def read(p,fromblend=False):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if fromblend:bpy.ops.wm.open_mainfile(filepath=str(p))
 else:bpy.ops.import_scene.gltf(filepath=str(p))
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];tri=collections.defaultdict(collections.Counter);allv=[]
 for o in obs:
  m=o.data;m.calc_loop_triangles();uv=m.uv_layers.active;v=[o.matrix_world@x.co for x in m.vertices];allv.extend(v)
  for t in m.loop_triangles:
   name=m.materials[t.material_index].name if len(m.materials) else '(none)'
   # Rounded world coordinates/UVs, canonical cyclic order with winding preserved.
   k=tuple(tuple(round(float(q),5) for q in v[li.vertex_index])+tuple(round(float(q),5) for q in uv.data[i].uv) if uv else tuple(round(float(q),5) for q in v[li.vertex_index]) for i,li in [(i,m.loops[i]) for i in t.loops])
   k=min(k[i:]+k[:i] for i in range(3));tri[name][k]+=1
 lo=[min(v[i] for v in allv) for i in range(3)];hi=[max(v[i] for v in allv) for i in range(3)]
 return tri,dict(bytes=p.stat().st_size,sha256=SHA(p),triangles=sum(sum(c.values()) for c in tri.values()),objects=len(obs),bounds=[lo,hi],externalImages=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file])
O,orec=read(original);N,nrec=read(new);E,erec=read(edit,True)
assert nrec['triangles']==erec['triangles']==json.loads((P/'derivation.json').read_text())['newTriangleCount']
assert not nrec['externalImages'] and not erec['externalImages']
counts={}
for mat,c in O.items():
 cc=N.get(mat,collections.Counter());counts[mat]=dict(old=sum(c.values()),new=sum(cc.values()),retained=sum((c&cc).values()),newUnmatched=sum((cc-c).values()),dropped=sum((c-cc).values()))
assert set(N)<=set(O)
print('Unmatched by material',[(n,r['newUnmatched']) for n,r in counts.items() if r['newUnmatched']])
# Compare base and glazing / visible light triangles exactly. 
preserve=['Glazing dusk','Glazing sky','Curtain','Amber interior','Cream interior','Lobby light','Pavement']
for mat in preserve:
 assert mat in counts and counts[mat]['newUnmatched']==counts[mat]['dropped']==0,(mat,counts.get(mat))
assert all(a==b for u,v in zip(orec['bounds'],nrec['bounds']) for a,b in zip(u,v))
# Original/new image data bytes and glTF material properties normalize texture index to image hash.
def glb(p):
 raw=p.read_bytes();ln=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+ln]);blob=raw[20+ln+8:];ih={}
 for i,im in enumerate(j.get('images',[])):
  view=j['bufferViews'][im['bufferView']];start=view.get('byteOffset',0);end=start+view['byteLength'];ih[i]=hashlib.sha256(blob[start:end]).hexdigest()
 tex=[ih[j['textures'][i]['source']] for i in range(len(j.get('textures',[])))]
 def norm(obj,path=''):
  if isinstance(obj,dict):
   return {k:(tex[v] if k=='index' and path.lower().endswith('texture') else norm(v,k)) for k,v in obj.items()}
  if isinstance(obj,list):return [norm(x,path) for x in obj]
  return obj
 return {m['name']:norm(m) for m in j['materials']},sorted(ih.values())
mo,io=glb(original);mn,inn=glb(new)
assert io==inn,(io,inn)
assert mo==mn,(set(mo)-set(mn),set(mn)-set(mo))
out=dict(original=orec,distant=nrec,editable=erec,triangleCoordinateUVMaterialSubset=counts,totalUnmatched=sum(x['newUnmatched'] for x in counts.values()),preservedMaterials=preserve,imagesSHA=io,materialDefinitionsExactlyMatch=True,maxBoundsDifference=max(abs(a-b) for u,v in zip(orec['bounds'],nrec['bounds']) for a,b in zip(u,v)))
(P/'format-verify.json').write_text(json.dumps(out,indent=2,ensure_ascii=False))
print('Original/new/edited',orec['triangles'],nrec['triangles'],erec['triangles'],'unmatched',out['totalUnmatched'],'images exact',len(io))
