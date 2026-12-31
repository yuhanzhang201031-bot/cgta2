from pathlib import Path
import json, zipfile, hashlib, shutil
from PIL import Image
from io import BytesIO
P=Path(__file__).resolve().parent; R=P.parent
h=lambda x:hashlib.sha256(x).hexdigest()
manifest=json.loads((R/'PA-62-cinematic-gallery/assets-manifest.json').read_text())
selected=[('coast','assets/cape-rose.jpg',R/'PA-48-weather/PA-48-Northglass-Weather.zip'),
          ('city','assets/street-dusk.jpg',R/'PA-1231-wetstreet-v2/PA-47-v2-雨线街远端背景修订.zip')]
out=[]
for name,src,p in selected:
 row=next(r for r in manifest if r['file']==src)
 assert p.stat().st_size>0
 with p.open('rb') as f: actual=hashlib.file_digest(f,'sha256').hexdigest()
 assert actual==row['archive_sha256'],(row, actual)
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  b=z.read(row['member']);assert len(b)==row['bytes'] and h(b)==row['sha256']
  assert list(Image.open(BytesIO(b)).size)==row['dimensions']
  (P/'assets'/f'{name}.jpg').write_bytes(b)
  docs=[]
  for n in z.namelist():
   if name=='coast':
    keep=n in ['README.md','SOURCES.md','SKY-SOURCES.json','sources.json']
   else:
    keep=n=='来源与许可.md' or n.startswith('source/credits/')
   if not keep or n.endswith('/'): continue
   bdoc=z.read(n); dst=P/'credits'/name/n;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(bdoc)
   docs.append({'source_member':n,'local_file':str(dst.relative_to(P)),'sha256':h(bdoc),'bytes':len(bdoc)})
  out.append({'name':name,'source_zip':str(p.relative_to(R)),'source_archive_sha256':actual,'source_member':row['member'],'source_image_sha256':h(b),'image_bytes':len(b),'image_dimensions':row['dimensions'],'local_image':f'assets/{name}.jpg','preserved_documents':docs})
fonts=[]
for fname in ['Jost_700Bold_Italic.ttf','Jost_400Regular.ttf','OFL.txt']:
 src=Path('/usr/share/fonts/truetype/artifacts/jost')/fname;dst=P/'fonts'/fname
 shutil.copyfile(src,dst);fonts.append({'path':'fonts/'+fname,'sha256':h(dst.read_bytes()),'bytes':dst.stat().st_size,'license': 'SIL OFL 1.1','author':'The Jost Project Authors','upstream':'https://github.com/indestructible-type/Jost'})
(P/'sources.json').write_text(json.dumps({'source_scenes':out,'typography':fonts,'new_models_or_media':False,'image_usage':'Original renders byte identical. Only image sizing/crop/overlay in UI art; no new 3D geometry or third-party background media.'},ensure_ascii=False,indent=2))
print([(x['name'],len(x['preserved_documents']),x['source_image_sha256']) for x in out])
