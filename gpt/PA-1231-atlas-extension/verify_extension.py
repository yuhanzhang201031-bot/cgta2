from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
import json,hashlib,re,os
from PIL import Image
P=Path(__file__).resolve().parent;root=P.parent
base=P if (P/'catalog.js').is_file() else Path(os.environ.get('PA156_DIR',str(root/'PA-1231-searchable-atlas')))
D=json.loads((P/'extension-manifest.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def data(p):
 s=p.read_text();i=s.index('const rows=')+len('const rows=');j=s.index(';if(typeof module',i);return json.loads(s[i:j])
for n,h in D['base_PA156']['selected_old_source_texts'].items():assert (base/n).is_file() and sha(base/n)==h,n
old=data(base/'catalog.js');new=data(P/'catalog-extension.js')
assert len(old)==8 and len(new)==18
old_local={x['file'] for r in old for x in r['images']}|{x['local'] for r in old for x in r['docs']}
new_local={x['file'] for r in new for x in r['images']}|{x['local'] for r in new for x in r['docs']}
assert not old_local&new_local
assert len({x['id'] for x in old+new})==26
assert len({x['sha256'] for r in old+new for x in r['images']})==48
for r in D['copied_members']:
 p=P/r['local'];assert p.exists() and p.stat().st_size==r['bytes'] and sha(p)==r['sha256']
 if r['role']=='existing actual static render':
  with Image.open(p) as im:assert list(im.size)==r['dimensions'];im.verify()
assert sum(x['role']=='existing actual static render' for x in D['copied_members'])==32
assert len(D['copied_members'])==132
verified={x['archive']:x['sha256'] for x in D['actual_verified_source_archives']}
for row in new:
 assert row['archive_sha256']==verified[row['archive']] and row['model_sha256']==verified[row['model_archive']]
 for im in row['images']:assert (P/im['file']).is_file() and sha(P/im['file'])==im['sha256']
 for doc in row['docs']:assert (P/doc['local']).is_file() and sha(P/doc['local'])==doc['sha256']
for r in old:
 for im in r['images']:assert (base/im['file']).is_file() and sha(base/im['file'])==im['sha256']
 for doc in r['docs']:assert (base/doc['local']).is_file() and sha(base/doc['local'])==doc['sha256']
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.refs=[];self.ids=set()
 def handle_starttag(self,t,a):
  d=dict(a)
  if 'id' in d:assert d['id'] not in self.ids;self.ids.add(d['id'])
  for k in ('href','src'):
   if k in d:self.refs.append(d[k])
parser=Parser();parser.feed((P/'index-expanded.html').read_text())
for ref in parser.refs:
 u=urlsplit(ref);assert not u.scheme and not u.netloc
 if u.path:assert (P/unquote(u.path)).is_file() or (base/unquote(u.path)).is_file(),ref
assert len(new)==18 and sum(len(r['images'])==1 for r in new)==4
for f in ['extension.css','index-expanded.html','model-extension.js','viewer-extension.js']:
 s=(P/f).read_text();assert 'http://' not in s and 'https://' not in s
# Check that no copied text includes the private identifiers/path patterns for this task.
private=re.compile(r'libfile_|C:[\\/]Users[\\/]|/workspace/(?:scratch|shared)/|/home/(?:agent|[^/]+/.codex)/|[A-Za-z0-9.+_-]+@gmail\.com|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY',re.I)
for p in (P/'credits').rglob('*'):
 if p.is_file():assert not private.search(p.read_text(errors='replace')),p.name
R={'old_entries':8,'new_entries':18,'all':26,'old_files_sha_match':True,'old_images_and_docs_match':True,'new_unique_images':32,'new_docs':100,'combined_unique_images':48,'missing_B':4,'new_local_data_files_disjoint_from_old':True,'html_local_refs_ok':len(parser.refs),'unique_ids':len(parser.ids),'private_identifier_path_scan':'no matching patterns in selected credit source texts; does not certify arbitrary files','browser_status':'No functioning local Chromium binary; Node/paths only; not browser/device'}
(P/'extension-local-verification.json').write_text(json.dumps(R,ensure_ascii=False,indent=2));print(R)
