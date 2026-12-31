from pathlib import Path
import hashlib, zipfile, json, shutil
from PIL import Image
P=Path(__file__).resolve().parent;BASE=P.parent
A={
 'PA81': (BASE/'PA-81-title-art'/'PA81-和平之翼英文斜体静态标题美术.zip','3bf27dc379d6f92b567cff5f593a3b8b7a2503f8e557bf0126a1a6c8897f1aba'),
 'PA88': (BASE/'PA-88-silent-opener'/'PA88-和平之翼静音开屏动效.zip','b7158b0175a1668f0c62f18c1d0bd11953fe04c161de29405cd00979e16cc02f'),
 'PA140': (BASE/'PA-1231-responsive-title'/'PA-140-海岬标题自适应静态美术.zip','b6e27df809723295f9693ae1a75c53029a72c3a8d31e391abb9d9c3909226cc8'),
 'UI1': (BASE/'PA-1231-ui.zip','dcd51c2a360b544952aa967825d5a3680091260a03b546c1c77b5318853113ee')}
def sha(b):return hashlib.sha256(b).hexdigest()
zips={};srcs={};out=[]
for k,(path,s) in A.items():
 assert sha(path.read_bytes())==s,(k,path)
 z=zipfile.ZipFile(path);assert z.testzip() is None;zips[k]=z
 srcs[k]={'archive':path.name,'bytes':path.stat().st_size,'sha256':s,'members':len(z.namelist()),'CRC':'PASS'}
def take(k,member,local):
 z=zips[k]
 b=z.read(member);f=P/local;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
 assert f.read_bytes()==b
 d={'source':k,'member':member,'file':local,'bytes':len(b),'sha256':sha(b)}
 if f.suffix.lower() in ('.png','.jpg'):
  with Image.open(f) as im:d['pixels']=im.size;im.verify()
 out.append(d)
for m in ['preview/comparison.jpg','preview/coast-mobile-landscape.png','preview/city-mobile-landscape.png','actual-readability.json','verification.json','README.md','sources.json']:
 take('PA81',m,'PA81/'+m)
for m in zips['PA81'].namelist():
 if m.startswith('credits/') and not m.endswith('/'):take('PA81',m,'sources/'+m)
for m in ['fonts/OFL.txt','fonts/Jost_400Regular.ttf','fonts/Jost_700Bold_Italic.ttf']:
 take('PA81',m,'sources/'+m)
 assert zips['PA81'].read(m)==zips['PA88'].read(m)==zips['PA140'].read(m),m
for m in ['PA88-The-Wing-of-Peace-silent-title.mp4','frames/02-middle-coast-title.jpg','frames/decoded-contact-sheet.jpg','README.md','verification.json','sources.json','ffprobe.json','timeline.json']:
 take('PA88',m,'PA88/'+m)
for m in ['proof/768x1024-full.png','proof/old-768x1024.png','proof/568x320-full.png','proof/old-568x320.png','proof/390x844-full.png','svg/390x844-full.svg','index.html','data.js','responsive.js','actual-layout-check.json','old-contain-model.json','说明-验收.md','exact-source-sha.json']:
 take('PA140',m,'PA140/'+m)
for m in zips['UI1'].namelist():take('UI1',m,'UI1/'+m)
# Compare extracted source chain to original exact SHA records already present in PA81/PA88
old=json.loads(zips['PA81'].read('sources.json'))
bg=[]
for row in old['source_scenes']:
 m=row['local_image'];b=zips['PA81'].read(m);assert sha(b)==row['source_image_sha256'];assert b==zips['PA88'].read(m)
 if row['name']=='coast':assert b==zips['PA140'].read('assets/coast.jpg')
 bg.append({'title':row['name'],'members':m,'sha256':sha(b),'size':row['image_dimensions'],'source_archive':row['source_zip'],'source_member':row['source_member'],'upstream_sha256':row['source_archive_sha256'],'byte_equality_PA81_PA88':True,'byte_equality_PA140':row['name']=='coast'})
# License texts same also between archive copies; PA140 contains relevant coast subset
licences=[]
for m in zips['PA81'].namelist():
 if not m.startswith('credits/') or m.endswith('/'):continue
 a=zips['PA81'].read(m);assert a==zips['PA88'].read(m)
 if m.startswith('credits/coast/'):assert a==zips['PA140'].read(m)
 licences.append({'member':m,'sha256':sha(a),'PA81_PA88_exact':True,'PA140_coast_exact':m.startswith('credits/coast/')})
manifest={'source_archives':srcs,'selected_files':out,'background_source_equivalence':bg,'license_text_equivalence':licences,'role':'Evidence and standalone examples only: no fresh scene/video frames and no game integration.'}
(P/'来源与证据.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
for z in zips.values():z.close()
print('SOURCE CRC CHECK',len(srcs),'COPY',len(out),'BYTES',sum(r['bytes'] for r in out))
