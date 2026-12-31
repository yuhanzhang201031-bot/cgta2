from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
from PIL import Image
import json,hashlib
P=Path(__file__).resolve().parent
D=json.loads((P/'source-manifest.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
for r in D['copied_members']:
 p=P/r['local'];assert p.is_file() and p.stat().st_size==r['bytes'] and sha(p)==r['sha256']
 if r['role']=='original actual render':
  with Image.open(p) as im:assert list(im.size)==r['dimensions'];im.verify()
assert sum(x['role']=='original actual render' for x in D['copied_members'])==16
assert sum(x['role']=='original rights / report text' for x in D['copied_members'])==64
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.refs=[];self.ids=set()
 def handle_starttag(self,t,a):
  a=dict(a)
  if 'id' in a:assert a['id'] not in self.ids;self.ids.add(a['id'])
  for k in ['href','src']:
   if k in a:self.refs.append((t,k,a[k]))
h=Parser();h.feed((P/'index.html').read_text())
for t,k,r in h.refs:
 u=urlsplit(r);assert not u.scheme and not u.netloc
 if u.path:assert (P/unquote(u.path)).is_file(),r
catalog=(P/'catalog.js').read_text()
prefix='(function(g){const rows=';suffix=';if(typeof module==='
a=catalog.index(prefix)+len(prefix);b=catalog.index(suffix,a)
rows=json.loads(catalog[a:b]);assert len(rows)==8 and {r['category'] for r in rows}=={'city','nature','vehicle'}
document_refs=0;images=0
for row in rows:
 for im in row['images']:
  p=P/im['file'];assert p.is_file() and sha(p)==im['sha256'];images+=1
 for doc in row['docs']:
  p=P/doc['local'];assert p.is_file() and sha(p)==doc['sha256'];document_refs+=1
assert document_refs==64 and images==16
for f in ['style.css','viewer.js','model.js','index.html']:
 text=(P/f).read_text()
 # Runtime scripts/style have no actual external URL loading path.
 assert 'http://' not in text and 'https://' not in text
review={'source_images_byte_exact':images,'source_docs_byte_exact':document_refs,'source_archive_verified':len(D['source_archives']),'prior_read_only_archives':len(D['prior_design_archives_read_only']),'static_HTML_ref_count':len(h.refs),'static_HTML_unique_ids':len(h.ids),'catalog_sources_all_local':True,'external_URLs_are_plain_text_only_in_catalog':True,'browser':'Chromium wrapper present, execution binary unavailable. No real browser or device.','scope':'Original source images/rights and offline visual catalogue only.'}
(P/'local-verification.json').write_text(json.dumps(review,indent=2,ensure_ascii=False));print(review)
