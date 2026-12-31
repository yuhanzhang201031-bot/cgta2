from pathlib import Path,PurePosixPath
from PIL import Image
from html.parser import HTMLParser
from xml.etree import ElementTree as E
import json,hashlib,base64,re,zipfile
P=Path(__file__).resolve().parent; root=P.parent
sha=lambda a:hashlib.sha256(a).hexdigest()
src=json.loads((P/'sources.json').read_text()); actual=json.loads((P/'actual-readability.json').read_text()); layouts=json.loads((P/'layout.json').read_text())
proof=[]
for row in src['source_scenes']:
 p=root/row['source_zip']
 with p.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
 assert digest==row['source_archive_sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  b=z.read(row['source_member'])
  assert b==(P/row['local_image']).read_bytes() and sha(b)==row['source_image_sha256']
  for d in row['preserved_documents']:
   b=z.read(d['source_member']);assert sha(b)==d['sha256'] and b==(P/d['local_file']).read_bytes()
  proof.append({'scene':row['name'],'zip_sha256':digest,'image_sha256':row['source_image_sha256'],'docs_exact':len(row['preserved_documents']),'crc':True})
for f in src['typography']: assert sha((P/f['path']).read_bytes())==f['sha256']
SVG='{http://www.w3.org/2000/svg}'
HL='{http://www.w3.org/1999/xlink}href'
checks=[]
class Links(HTMLParser):
 def __init__(self):super().__init__();self.links=[]
 def handle_starttag(self,tag,atts):
  assert tag not in {'script','iframe','button','form','a'}
  d=dict(atts)
  for k in ['src','srcset','href']:
   if k in d:self.links.append(d[k])
  assert all(not k.startswith('on') for k in d)
for row in src['source_scenes']:
 name=row['name'];hp=Links();hp.feed((P/f'{name}.html').read_text())
 assert len(hp.links)==4
 for link in hp.links:assert not re.match(r'^(?:/|[a-zA-Z]+:)',link) and (P/link).is_file()
 for layout in [q for q in layouts if q['scene']==name]:
  stem=layout['scene']+'-'+layout['name'];p=P/'svg'/f'{stem}.svg'
  tree=E.parse(p);r=tree.getroot()
  assert r.attrib['viewBox']==f'0 0 {layout["w"]} {layout["h"]}'
  im=r.findall('.//'+SVG+'image');assert len(im)==1
  data=im[0].get(HL);assert data.startswith('data:image/jpeg;base64,')
  assert sha(base64.b64decode(data.split(',',1)[1],validate=True))==row['source_image_sha256']
  assert not r.findall('.//'+SVG+'script') and not r.findall('.//'+SVG+'foreignObject')
  aria={i.get('aria-label') for i in r.iter()}
  assert {'THE WING','OF PEACE','MADE BY CGTA'}<=aria
  assert len(r.findall('.//'+SVG+'path'))>40
  for i in r.iter():
   for key,value in i.attrib.items():
    if key in (HL,'href'): assert value.startswith('data:image/jpeg;base64,') or value.startswith('#')
  png=P/'preview'/f'{stem}.png'
  assert Image.open(png).size==(layout['w'],layout['h'])
  qa=next(q for q in actual['rows'] if q['stem']==stem)
  assert all(a['sample_pct_meeting_threshold']==100 for a in qa['labels'].values())
  assert qa['central_sample_foreground_coverage_percent']==0 and qa['checked_nonoverlapping']
  checks.append({'artboard':stem,'image_data_verified':True,'title_outlines':True,'local_html_links':len(hp.links),'png_sha256':sha(png.read_bytes()),'exact_size':[layout['w'],layout['h']],'all_glyph_samples_pass':True})
(P/'verification.json').write_text(json.dumps({'source_archives':proof,'font_and_license_sha_verified':True,'artboards':checks,'browser': 'not available; no live browser/device validation','game': 'not touched'},ensure_ascii=False,indent=2))
print('Verified originals, fonts, documents, six local SVGs & previews, actual raster readibility metrics:',len(checks))
