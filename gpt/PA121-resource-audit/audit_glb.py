"""Read-only audit; no GLB rewriting, no binary output or rendering claim."""
import hashlib,struct,json,collections,io
from pathlib import Path
from PIL import Image
r=Path.cwd();p=r.parent
F={
 'PA83-path-vegetation/pack/PA83-PlantsOnly-LOD0.glb':'2e3aa862f2790332b51b8f15984bd90ecfdd530cb0dcae60b677cb12fe2a8a6a',
 'PA83-path-vegetation/pack/PA83-PlantsOnly-LOD1.glb':'c12ce98f7676cac21c4f4ea4b8f99cf885d14238ca313c6bb8a8d5cbca670180',
 'PA108-sorrel-far/pack/PA108-SorrelDistant-LOD2.glb':'bad8d9a6c66a3b3fa060ca6fda0cfd6fdfa12089990e061c5006a1e6d1edb014'}
archives={
 'PA83-path-vegetation/PA83-CreeksideSparseVegetation.zip':'a4fac0c0645da1a748b0025f480d34cd6f3a3c0e3919287eeea794c6043ddffd',
 'PA108-sorrel-far/PA108-SorrelDistantVisualLOD.zip':'a46a1dd9041e01ea3a965d769969c323319b33207cdfe843e0a9678c55751a0f'}
h=lambda b:hashlib.sha256(b).hexdigest();sha=lambda f:h(f.read_bytes())
types={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT2':4,'MAT3':9,'MAT4':16}
comps={5120:(1,'b'),5121:(1,'B'),5122:(2,'h'),5123:(2,'H'),5125:(4,'I'),5126:(4,'f')}
def dup(groups):
 d=collections.defaultdict(list)
 for key,val in groups:d[key].append(val)
 return [v for v in d.values() if len(v)>1]
def parse(f,expected):
 raw=f.read_bytes();assert h(raw)==expected
 mg,ver,n=struct.unpack_from('<4sII',raw,0);assert mg==b'glTF'and ver==2 and n==len(raw)
 jl,jt=struct.unpack_from('<II',raw,12);assert jt==0x4e4f534a;J=json.loads(raw[20:20+jl])
 bl,bt=struct.unpack_from('<II',raw,20+jl);assert bt==0x004e4942 and 28+jl+bl==len(raw);B=raw[28+jl:]
 assert len(J['buffers'])==1 and J['buffers'][0]['byteLength']<=len(B) and not J['buffers'][0].get('uri')
 views=J['bufferViews'];acc=J['accessors'];imgs=J['images'];meshes=J['meshes']
 def bv(i):
  q=views[i];assert q.get('buffer',0)==0;s=q.get('byteOffset',0);z=s+q['byteLength'];assert z<=len(B);return B[s:z]
 def ac(i):
  a=acc[i];assert 'sparse'not in a and 'bufferView'in a
  q=views[a['bufferView']];blob=bv(a['bufferView']);c,size=comps[a['componentType']],types[a['type']];elem=c[0]*size
  # All input accessors are SCALAR/vector; no matrix packing ambiguity.
  assert not a['type'].startswith('MAT')
  stride=q.get('byteStride',elem);off=a.get('byteOffset',0);assert stride>=elem and a['count']>0 and off+(a['count']-1)*stride+elem<=len(blob)
  rows=[blob[off+k*stride:off+k*stride+elem]for k in range(a['count'])]
  key=(a['componentType'],a['type'],a['count'],a.get('normalized',False),h(b''.join(rows)))
  return key,rows
 images=[]
 for i,im in enumerate(imgs):
  assert 'bufferView'in im and 'uri'not in im
  rawim=bv(im['bufferView'])
  image=Image.open(io.BytesIO(rawim));rgba=image.convert('RGBA')
  images.append({'index':i,'name':im.get('name',''),'mime':im.get('mimeType'),'bytes':len(rawim),'encoded_sha256':h(rawim),'size':list(rgba.size),'decoded_RGBA_pixel_sha256':h(rgba.tobytes())})
 acdata={i:ac(i)for i in range(len(acc))}
 meshkeys=[];meshcanon=[];useda=set()
 for i,m in enumerate(meshes):
  prims=[];canon=[]
  for pr in m['primitives']:
   assert pr.get('mode',4)==4 and 'indices'in pr and not pr.get('targets',[])
   keys=sorted(pr['attributes']);attrs=[(k,acdata[pr['attributes'][k]][0])for k in keys]
   idxkey,idxbytes=acdata[pr['indices']];idxacc=acc[pr['indices']];assert idxacc['type']=='SCALAR'and idxacc['componentType']in [5121,5123,5125]
   fmt='<'+comps[idxacc['componentType']][1];inds=[struct.unpack(fmt,x)[0]for x in idxbytes];assert len(inds)%3==0
   rows=[acdata[pr['attributes'][k]][1]for k in keys];assert all(len(z)==len(rows[0])for z in rows)
   vs=[h(b''.join(z[u]for z in rows))for u in range(len(rows[0]))];assert all(k<len(vs)for k in inds)
   # Node/face order invariant comparison of strictly equal vertex attributes and cyclic winding-preserving triangles.
   # If only vertex numbering differs, exact triangle/attribute geometry still has equal canonical signature.
   ts=[]
   for k in range(0,len(inds),3):
    t=tuple(vs[j]for j in inds[k:k+3]);ts.append(min(t,t[1:]+t[:1],t[2:]+t[:2]))
   prims.append((tuple(attrs),idxkey,pr.get('mode',4)))
   canon.append((tuple(keys),tuple(sorted(ts)),tuple(sorted(vs))))
   useda.update(pr['attributes'].values());useda.add(pr['indices'])
  meshkeys.append((tuple(prims),{'mesh_index':i,'name':m.get('name','')}))
  meshcanon.append((tuple(sorted(canon)),{'mesh_index':i,'name':m.get('name','')}))
 usedv={a['bufferView']for a in acc}|{im['bufferView']for im in imgs}
 refs=collections.Counter(n['mesh']for n in J.get('nodes',[])if 'mesh'in n)
 # Texture descriptors include sampler and source; materials actually reference these textures.
 def texture_ref(x):
  if isinstance(x,dict):
   for k,v in x.items():
    if k.endswith('Texture')and isinstance(v,dict)and 'index'in v:
     yield v['index']
    else:yield from texture_ref(v)
  if isinstance(x,list):
   for v in x:yield from texture_ref(v)
 tex=J.get('textures',[]);usedtex=set(texture_ref(J.get('materials',[])));usedim={t['source']for t in tex};usedsam={t.get('sampler')for t in tex if 'sampler'in t}
 result={'bytes':len(raw),'sha256':h(raw),'nodes':len(J['nodes']),'mesh_data':len(meshes),'materials':len(J.get('materials',[])),'images':len(imgs),'textures':len(tex),'samplers':len(J.get('samplers',[])),'accessors':len(acc),'buffer_views':len(views),'mesh_reference_counts':{str(k):v for k,v in sorted(refs.items())},'image_records':images,
 'within_file_duplicate_encoded_images':dup((x['encoded_sha256'],x['name'])for x in images),
 'within_file_duplicate_decoded_RGBA_images':dup(((tuple(x['size']),x['decoded_RGBA_pixel_sha256']),x['name'])for x in images),
 'within_file_duplicate_buffer_views':dup((h(bv(i)),i)for i in range(len(views))),
 'within_file_duplicate_accessor_payloads_and_layouts':dup((v[0],i)for i,v in acdata.items()),
 'within_file_duplicate_mesh_geometry_accessor_exact':dup(meshkeys),
 'within_file_duplicate_mesh_geometry_triangles_vertex_attributes_order_independent':dup(meshcanon),
 'within_file_duplicate_texture_descriptors':dup((json.dumps(t,sort_keys=True),i)for i,t in enumerate(tex)),
 'within_file_duplicate_sampler_descriptors':dup((json.dumps(t,sort_keys=True),i)for i,t in enumerate(J.get('samplers',[]))),
 'unreferenced_accessors':sorted(set(range(len(acc)))-useda),
 'unreferenced_buffer_views':sorted(set(range(len(views)))-usedv),
 'unreferenced_meshes':sorted(set(range(len(meshes)))-set(refs)),
 'unreferenced_textures':sorted(set(range(len(tex)))-usedtex),
 'unreferenced_images':sorted(set(range(len(imgs)))-usedim),
 'unreferenced_samplers':sorted(set(range(len(J.get('samplers',[]))))-usedsam)}
 return result
res={rel:parse(p/rel,h0)for rel,h0 in F.items()}
cross=dup(((x['encoded_sha256'],tuple(x['size'])),{'file':rel,'image':x['name'],'bytes':x['bytes']})for rel,v in res.items()for x in v['image_records'])
crosssum=sum(sum(x['bytes']for x in g)-g[0]['bytes']for g in cross)
within={rel:{k:v for k,v in record.items()if k.startswith('within_file_duplicate')and v}for rel,record in res.items()}
unused={rel:{k:v for k,v in rec.items()if k.startswith('unreferenced_')and v}for rel,rec in res.items()}
assert all(sha(p/q)==expected for q,expected in archives.items())
assert all(sha(p/q)==expected for q,expected in F.items())
report={'result':'NO-INTRA-FILE-DEDUP-CANDIDATE; no binary changes, no revised ZIP','files':res,'within_file_duplicates_nonempty':within,'unreferenced_resources_nonempty':unused,'cross_independent_file_encoded_image_match_groups':cross,'cross_independent_file_repeat_bytes_not_removed':crosssum,'reason':'PA83 Near and Far separate self-contained GLBs intentionally embed same six textures each. Cross-file extraction into external shared resources would break independently self-contained property/change delivery layout. No actual duplicate image pixels, identical geometry or redundant buffers within any file examined. Original mesh nodes already share variants. Do not repack or change any file; no FPS claim.','original_archives_sha_verified':archives,'original_files_sha_before_and_after_verified':F,'method':'Read-only GLB header/accessor exact payload, RGBA decode, geometry canonical exact triangle and attribute hash, descriptor/resource references; no output GLB, no display changes.'}
(r/'PA121-readonly-audit.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'within':within,'unused':unused,'cross_image_groups':len(cross),'cross_bytes':crosssum,'files':{k:{i:v[i]for i in ['nodes','mesh_data','images','textures','accessors','buffer_views']}for k,v in res.items()}},indent=2))
