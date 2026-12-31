import struct,json,hashlib
from pathlib import Path
root=Path.cwd();p=root/'pack'
for k in [1,2]:
 f=p/f'CreekGarden_LOD{k}.glb';raw=f.read_bytes()
 magic,ver,length=struct.unpack_from('<4sII',raw);n,t=struct.unpack_from('<II',raw,12)
 oldbin=raw[20+n:];j=json.loads(raw[20:20+n]);orig=(root.parent/'PA-1231-greenery/pack'/f.name).read_bytes();origj=json.loads(orig[20:20+struct.unpack_from('<I',orig,12)[0]])
 prior={m['name']:m for m in origj['materials']}
 changed=[]
 for m in j['materials']:
  prior_m=prior[m['name']]
  if prior_m.get('alphaMode')=='MASK':
   changed.append(m['name']);m['alphaMode']='MASK';m['alphaCutoff']=prior_m['alphaCutoff'];m['doubleSided']=prior_m['doubleSided']
 assert len(changed)==2
 data=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();data+=b' '*((-len(data))%4)
 result=struct.pack('<4sII',magic,ver,20+len(data)+len(oldbin))+struct.pack('<II',len(data),t)+data+oldbin
 assert result[-len(oldbin):]==oldbin
 f.write_bytes(result)
 print('Preserved MASK .42:',f.name,changed,'unchanged binary SHA',hashlib.sha256(oldbin).hexdigest())
