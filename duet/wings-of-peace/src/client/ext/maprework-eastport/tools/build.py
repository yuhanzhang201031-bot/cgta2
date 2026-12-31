"""Compile the isolated viewer from the listed assets. Pure Python 3, no network."""
import base64,json,hashlib,html,sys
from pathlib import Path
D=Path(__file__).resolve().parents[1]
def sha(b):return hashlib.sha256(b).hexdigest()
def encode(b):return base64.b64encode(b).decode('ascii')
def assemble():
 meta=json.loads((D/'licenses/sources.json').read_text());art={}
 for f in meta['art']:
  p=D/f['local'];b=p.read_bytes()
  assert len(b)==f['bytes'] and sha(b)==f['sha256'] and hashlib.sha1(('blob %d\0'%len(b)).encode()+b).hexdigest()==f['git_blob']
  if p.parent.name=='assets':art[p.name.split('_1K-')[0].split('_diffuse')[0].split('.')[0]]=encode(b)
 license=(D/'licenses/THREE-LICENSE.txt').read_bytes()
 assert sha(license)==meta['engine']['license_sha256']
 src=(D/'index.template').read_text()
 return src.replace('__MIT__',html.escape(license.decode())).replace('__THREE__',encode((D/'vendor/three.module.min.js').read_bytes())).replace('__BINARY__',json.dumps(art,separators=(',',':'))).replace('__JS__','\n'.join((D/p).read_text()for p in ['surface.js','district.js','view.js'])).encode()
if __name__=='__main__':
 out=Path(sys.argv[1] if len(sys.argv)>1 else D/'index.html')
 b=assemble();out.write_bytes(b);print(len(b),sha(b))
