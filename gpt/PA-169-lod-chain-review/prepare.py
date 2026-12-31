"""Read-only evidence. No original file is changed or extracted."""
from pathlib import Path
import json,hashlib,zipfile,struct,re,collections
ROOT=Path(__file__).resolve().parent.parent
DIR=Path(__file__).resolve().parent
def sha(x): return hashlib.sha256(x).hexdigest()
def canon(x): return json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':'))
def sha_file(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def parse_glb(b):
 magic,ver,total=struct.unpack_from('<4sII',b)
 assert magic==b'glTF' and ver==2 and total==len(b)
 chunks={};cursor=12
 while cursor<len(b):
  n,t=struct.unpack_from('<I4s',b,cursor);cursor+=8;chunks[t]=b[cursor:cursor+n];cursor+=n
 assert cursor==len(b)
 j=json.loads(chunks[b'JSON']);buf=chunks.get(b'BIN\x00',b'')
 outside=[x['uri'] for d in ('images','buffers') for x in j.get(d,[]) if 'uri' in x and not x['uri'].startswith('data:')]
 assert not outside
 def img_fingerprint(idx):
  img=j['images'][idx]; assert 'bufferView' in img
  bv=j['bufferViews'][img['bufferView']]; start=bv.get('byteOffset',0); stop=start+bv['byteLength']
  return {'sha256':sha(buf[start:stop]),'mimeType':img.get('mimeType')}
 def tx_fingerprint(idx):
  tx=j['textures'][idx]
  return {'image':img_fingerprint(tx['source']),'sampler':j['samplers'][tx['sampler']] if 'sampler'in tx else {}}
 def normalize(x,key=''):
  if isinstance(x,list):return [normalize(y,key) for y in x]
  if isinstance(x,dict):
   out={}
   for k,v in x.items():
    out[k] = tx_fingerprint(v) if k=='index' and key.lower().endswith('texture') else normalize(v,k)
   return out
  return x
 mats=[]
 uses=collections.Counter()
 for mesh in j.get('meshes',[]):
  for p in mesh['primitives']:
   assert p.get('mode',4)==4
   uses[p.get('material',-1)]+=j['accessors'][p['indices'] if 'indices' in p else p['attributes']['POSITION']]['count']//3
 for i,m in enumerate(j.get('materials',[])):
  n=normalize(m)
  alpha=m.get('alphaMode','OPAQUE')
  trans=m.get('extensions',{}).get('KHR_materials_transmission',{}).get('transmissionFactor',0)
  ext=m.get('extensions',{}).get('KHR_materials_emissive_strength',{}).get('emissiveStrength',1)
  alpha_base=m.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1])[-1]
  emission=m.get('emissiveFactor',[0,0,0])
  name=m.get('name',f'unnamed{i}')
  mats.append(dict(name=name,normalizedSHA=sha(canon(n).encode()),normalized=n,localPrimitiveTriangles=uses[i],alphaMode=alpha,alphaBase=alpha_base,transmission=trans,emission=emission,emissionStrength=ext))
 return {'materialDefinitions':mats,'localPrimitiveTriangleSum':sum(uses.values()),'imageSHA256':[img_fingerprint(i) for i in range(len(j.get('images',[])))],'outsideURIs':outside,'extensionsUsed':j.get('extensionsUsed',[]),'meshes':len(j.get('meshes',[])),'nodes':len(j.get('nodes',[]))}
cfg=json.loads((DIR/'config.json').read_text()); index=ROOT/'PA-148-highrise-final/selection.json'; prev=json.loads(index.read_text()); lookup={x['path']:x for x in prev['archives']}
proof={'referenceIndexSHA256':sha_file(index),'archives':{},'models':[],'rights':[],'historic':[]}
def arc(p):
 if p not in proof['archives']:
  path=ROOT/p; old=lookup[p]
  a=sha_file(path); assert a==old['sha256'],p
  assert path.stat().st_size==old['bytes']
  with zipfile.ZipFile(path) as z:
   assert z.testzip() is None,p
   assert len(z.namelist())==old['members'],p
  proof['archives'][p]={'path':p,'bytes':path.stat().st_size,'sha256':a,'members':old['members'],'crc':'passed'}
 return zipfile.ZipFile(ROOT/p)
for b in cfg['buildings']:
 for t in b['tiers']:
  p=t['archive']; prev_a=lookup[p]; old=next(x for x in prev['models'] if x['archiveKey']==prev_a['key'] and x['member']==t['member'])
  with arc(p) as z: data=z.read(t['member'])
  s=sha(data); assert s==old['sha256']; assert sha_file(ROOT/t['local'])==s
  row={'identity':b['id'],'title':b['name'],**t,'bytes':len(data),'sha256':s,'expectedSceneTriangles':old['triangles'],'priorSelection':old['state'],'metadata':parse_glb(data)}
  proof['models'].append(row)
 for archive,member,note in b['historic']:
  with arc(archive) as z:data=z.read(member)
  proof['historic'].append(dict(identity=b['id'],archive=archive,member=member,bytes=len(data),sha256=sha(data),note=note))
for p,a in proof['archives'].items():
 k=lookup[p]['key']
 with arc(p) as z:
  for d in prev['rightsDocuments']:
   if d['archiveKey']!=k:continue
   raw=z.read(d['member']); assert sha(raw)==d['sha256']
   # Retain originals for rights only (not duplicate QA).
   name=Path(d['member']).name
   if re.search('license|citation|来源|授权|说明|README|检索',name,re.I):
    out=DIR/'proof'/k/d['member'];out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(raw)
    proof['rights'].append({'archive':p,'member':d['member'],'sha256':sha(raw),'proof':str(out.relative_to(DIR))})
(DIR/'source-proof.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False)+'\n')
for m in proof['models']:
 print(m['identity'],m['tier'],m['expectedSceneTriangles'],[(x['name'],x['alphaMode'],x['transmission'],x['emission']) for x in m['metadata']['materialDefinitions'] if re.search('glass|glaz|window|pane|窗|玻',x['name'],re.I)])
print('ZIP',len(proof['archives']),'GLB',len(proof['models']),'rights',len(proof['rights']),'historic',len(proof['historic']))
