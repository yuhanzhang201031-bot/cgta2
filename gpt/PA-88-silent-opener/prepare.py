from pathlib import Path
import hashlib,json,zipfile
P=Path(__file__).resolve().parent;R=P.parent
base=R/'PA-81-title-art/PA81-和平之翼英文斜体静态标题美术.zip'
def sha(x):return hashlib.sha256(x).hexdigest()
with base.open('rb') as f: zip_sha=hashlib.file_digest(f,'sha256').hexdigest()
assert zip_sha=='3bf27dc379d6f92b567cff5f593a3b8b7a2503f8e557bf0126a1a6c8897f1aba'
with zipfile.ZipFile(base) as z:
 assert z.testzip() is None
 raw=json.loads(z.read('sources.json'))
 for row in raw['source_scenes']:
  assert sha(z.read(row['local_image']))==row['source_image_sha256']
 for f in raw['typography']:assert sha(z.read(f['path']))==f['sha256']
 keep=['sources.json','assets/coast.jpg','assets/city.jpg','fonts/Jost_400Regular.ttf','fonts/Jost_700Bold_Italic.ttf','fonts/OFL.txt']+[n for n in z.namelist() if n.startswith('credits/') and not n.endswith('/')]
 rows=[]
 for n in keep:
  data=z.read(n);p=P/('PA81-sources.json' if n=='sources.json' else n)
  p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
  rows.append({'source_member':n,'file':str(p.relative_to(P)),'sha256':sha(data),'bytes':len(data)})
 (P/'sources.json').write_text(json.dumps({'source_archive':base.name,'source_archive_sha256':zip_sha,'source_original_scene_rows':raw['source_scenes'],'typography':raw['typography'],'source_members':rows,'added_external_media':False,'audio':'no audio, no sound, no third-party video'},ensure_ascii=False,indent=2))
print('Source archive CRC/sha,',len(rows),'source members copied exactly.')
