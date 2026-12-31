from PIL import Image
import json,pathlib,shutil,hashlib
p=pathlib.Path(__file__).resolve().parent;src=p/'src';opt=p/'adapted';records={}
for species in ['pine','maple']:
 s=src/species;o=opt/species;o.mkdir(parents=True,exist_ok=True);m={}
 for path in s.glob('*.png'):
  im=Image.open(path);alpha='A' in im.getbands(); name=path.stem;orig=list(im.size)
  if alpha:
   im=im.convert('RGBA');im.thumbnail((940,940),Image.Resampling.LANCZOS);f=o/path.name;im.save(f,format='PNG',optimize=True)
  else:
   size=1024 if 'baseColor' in name else 768 if 'normal' in name else 512
   im=im.convert('RGB');im.thumbnail((size,size),Image.Resampling.LANCZOS);f=o/(name+'.jpg');im.save(f,format='JPEG',quality=91 if 'baseColor' in name else 87,subsampling=0)
  m[path.name]=f.name;records[f'{species}/{path.name}']={'from':orig,'to':list(im.size),'adapted':f.name,'alpha_preserved':alpha,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()}
 for f in s.glob('*.bin'):shutil.copy2(f,o/f.name)
 for f in s.glob('*.gltf'):
  d=json.loads(f.read_text()); 
  for i in d['images']:
   i['uri']=m[i['uri']];i.pop('mimeType',None)
  for a in d['materials']:
   if a.get('alphaMode')=='BLEND':a['alphaMode']='MASK';a['alphaCutoff']=.43
  (o/f.name).write_text(json.dumps(d))
(p/'pack/texture-adaptation.json').write_text(json.dumps(records,indent=2))
