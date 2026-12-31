"""Recover exact authorized inputs locally from two previously supplied archives and bundled rock originals.
No network access, no game files, no overwrite of different existing files.
Run from the newly extracted candidate root, supplying paths to the prior A texture and PA70 ZIP.
"""
from pathlib import Path
from zipfile import ZipFile
import argparse,hashlib,json,struct
p=argparse.ArgumentParser();p.add_argument('--wet-archive',required=True);p.add_argument('--moss-archive',required=True);p.add_argument('--destination',default='rebuild-deps');args=p.parse_args()
root=Path.cwd();meta=json.loads((root/'sources-and-dependencies.json').read_text());dst=root/args.destination
def sha(b):return hashlib.sha256(b).hexdigest()
def checked_write(path,b,expected):
 assert sha(b)==expected,(path,sha(b),expected)
 path.parent.mkdir(parents=True,exist_ok=True)
 if path.exists() and sha(path.read_bytes())!=expected:raise RuntimeError('different existing file, not overwriting: '+str(path))
 path.write_bytes(b)
def check_archive(path,expected_name):
 j=next(x for x in meta['prior_archives']if x['filename']==expected_name);b=Path(path).read_bytes();assert len(b)==j['bytes']and sha(b)==j['sha256'];return Path(path)
wetname='PA64-02-brown_mud_03-A-source-textures.zip';w=check_archive(args.wet_archive,wetname)
ww=dst/'PA64-earth-materials/src/brown_mud_03'
with ZipFile(w) as z:
 for k in ['color','normal','arm','height','roughness']:
  i=meta['sources']['wet']['files'][k];checked_write(ww/i['file'],z.read('textures/brown_mud_03/'+i['file']),i['sha256'])
 b=z.read('textures/brown_mud_03/sources.json')
 assert json.loads(b)==meta['sources']['wet'];checked_write(ww/'sources.json',b,sha(b))
m=check_archive(args.moss_archive,'PA70-TileVisual-UV-Study.zip')
with ZipFile(m) as z:
 b=z.read('MossPhaseBlendProxy.glb');n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);data=b[20+n+8:]
 for im in j['images']:
  v=j['bufferViews'][im['bufferView']];o=v.get('byteOffset',0);d=data[o:o+v['byteLength']];h=sha(d)
  match=[k for k,v in meta['sources']['moss_PA70_derivatives'].items()if v==h];assert len(match)==1
  checked_write(dst/'PA70-tile-visual/textures'/match[0],d,h)
 a=z.read('sources-and-derivatives.json');checked_write(dst/'PA70-tile-visual/pack/sources-and-derivatives.json',a,sha(a))
for rec in meta['sources']['rocks']['files']:
 f=root/'dependencies/rock_moss_set_01'/rec['file'];checked_write(dst/'PA-51-autumn-slope/work/assets/rock_moss_set_01'/rec['file'],f.read_bytes(),rec['sha256'])
raw=json.dumps(meta['sources']['rocks']['files'],indent=2).encode('utf-8')
checked_write(dst/'PA-51-autumn-slope/sources.json',raw,sha(raw))
raw=json.dumps(meta['prior_archives'],indent=2).encode('utf-8');checked_write(dst/'prior_archives.json',raw,sha(raw))
(root/'textures').mkdir(exist_ok=True);(root/'pack').mkdir(exist_ok=True)
print('Original paths recovered in:',dst)
