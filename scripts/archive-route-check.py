"""Check native museum link traversal and lazy-load bounds in the online build and its actual ZIP.
Usage: python3 scripts/archive-route-check.py /path/to/fresh-vite-output /path/to/offline.zip
This is a deterministic packaged-HTML navigation test, not a live phone or browser run."""
from html.parser import HTMLParser
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote,urlsplit
from zipfile import ZipFile
import sys,posixpath,re,json,base64
class Doc(HTMLParser):
 def __init__(self,source):
  super().__init__();self.tags=defaultdict(list); self.feed(source.decode());self.close()
 def handle_starttag(self,tag,attrs):self.tags[tag].append(dict(attrs))
def walk(base,href):
 u=urlsplit(href);assert not u.scheme and not u.netloc
 return posixpath.normpath(posixpath.join(posixpath.dirname(base),unquote(u.path)))
def inspect(get,mode,entry,gamecode):
 route='exhibits/archive.html'
 assert './'+route in gamecode and './exhibits/me262.html' in gamecode and './exhibits/f4c.html' in gamecode
 assert '#b-offline' in gamecode and '#b-missions' in gamecode
 lib=get(route);doc=Doc(lib);art=doc.tags['a']; opens={a['data-id']:a['href'] for a in art if 'data-id' in a}
 ids={'j5','mig15bis','britannia','f104c','f4c','me262'};assert set(opens)==ids and len(doc.tags['article'])==6
 assert len(lib)<48*1024 and not any(doc.tags[k] for k in ('iframe','link','script','source','video','object','embed'))
 imgs=doc.tags['img'];assert len(imgs)==6
 for im in imgs:
  assert im['src'].startswith('data:image/webp;base64,');b=base64.b64decode(im['src'].split(',')[1],validate=True);assert b[:4]==b'RIFF' and b[8:12]==b'WEBP' and 96<len(b)<10*1024
 assert sum(a.get('href','').startswith('https:') for a in art)==6
 assert walk(route,next(a['href'] for a in art if a.get('id')=='back'))==entry
 data=0
 for key,link in sorted(opens.items()):
  dest=walk(route,link);leaf=get(dest);assert len(leaf)>10000
  assert key not in {'j5','mig15bis','f104c','britannia'} or 'models/'+key+'.html' not in gamecode
  node=Doc(leaf); aa=node.tags['a']
  assert any(a.get('href','').startswith('https://') for a in aa)
  for tag in ('img','script','link','iframe','source','video','audio','object','embed'):
   for r in node.tags[tag]:
    h=r.get('src') or r.get('href');assert not h or h.startswith(('data:','#','blob:')),(key,tag)
  if key in {'me262','f4c'}:
   assert walk(dest,next(a['href'] for a in aa if a.get('id')=='back'))==entry
   assert any(walk(dest,a['href'])==route for a in aa if not a['href'].startswith('http'))
  else:
   back=next(a['href'] for a in aa if a.get('class')=='shLeafBack')
   assert back.endswith('#card-'+key) and walk(dest,back)==route
   assert any(t.get('id')=='card-'+key for t in doc.tags['article']); data+=len(leaf)
  if key=='f104c':assert len(node.tags['template'])==len([b for b in node.tags['button'] if 'data-view' in b])==6
  else:assert len(node.tags['canvas'])>=1
 return {'mode':mode,'catalogueBytes':len(lib),'distinctExhibits':len(opens),'modelFilesAtMenuLoad':0,'modelFilesAtCatalogueLoad':0,'deferredNewPageBytes':data,'returnPaths':6,'legacyDirectEntrances':2}
build=Path(sys.argv[1]);pack=Path(sys.argv[2]);entry='index.html'
clientjs=''.join(f.read_text() for f in (build/'assets').glob('*.js'))
out=[inspect(lambda f:(build/f).read_bytes(),'hosted build',entry,clientjs)]
with ZipFile(pack) as z:
 assert z.testzip() is None
 entry='Steel Horizon Offline.html';off=z.read(entry);out.append(inspect(z.read,'direct-open ZIP',entry,off.decode()))
 assert len(off)<8*1024*1024
 for f in ('j5','mig15bis','f104c','britannia'):
  leaf='exhibits/models/'+f+'.html'
  assert z.read(leaf)==(build/leaf).read_bytes()
  assert z.read(leaf)[len(z.read(leaf))//2:len(z.read(leaf))//2+512] not in off
print(json.dumps(out,ensure_ascii=False,indent=2))
