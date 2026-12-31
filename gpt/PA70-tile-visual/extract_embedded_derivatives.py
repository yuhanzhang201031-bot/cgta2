"""Extract only embedded derivative texture JPEGs from the two delivered local GLBs."""
from pathlib import Path
import json,struct,hashlib
root=Path.cwd();out=root/'extracted-derivatives';out.mkdir(exist_ok=True)
for f in [root/'DryContinuousProxy.glb',root/'MossPhaseBlendProxy.glb']:
 raw=f.read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);buf=raw[20+n+8:]
 for i in j['images']:
  assert i['mimeType']=='image/jpeg';v=j['bufferViews'][i['bufferView']];offset=v.get('byteOffset',0);data=buf[offset:offset+v['byteLength']]
  name=i['name'].replace('/','_').replace('\\','_');q=out/(name+'.jpg');q.write_bytes(data);print(q.name,hashlib.sha256(data).hexdigest())
