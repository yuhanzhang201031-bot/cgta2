import pathlib,json,hashlib,shutil
from PIL import Image
import numpy as np
P=pathlib.Path(__file__).resolve().parent;rec={}
for s in sorted((P/'src').iterdir()):
 if not s.is_dir() or not list(s.glob('*.gltf')):continue
 k=s.name;g=next(s.glob('*.gltf'));d=json.loads(g.read_text());o=P/'adapted'/k;o.mkdir(parents=True,exist_ok=True);(o/'textures').mkdir(exist_ok=True)
 a=np.asarray(Image.open(s/'alpha.png'),dtype=np.float32);a=Image.fromarray(np.uint8(np.clip(a/257,0,255)))
 for i in d['images']:
  f=s/i['uri']
  if '_diff_' in f.name:
   im=Image.open(f).convert('RGBA');im.putalpha(a.resize(im.size,Image.Resampling.LANCZOS));im.thumbnail((940,940),Image.Resampling.LANCZOS);dest=o/'textures'/(f.stem+'.png');im.save(dest,optimize=True);i['uri']='textures/'+dest.name;i.pop('mimeType',None)
  else:
   im=Image.open(f).convert('RGB');im.thumbnail((768,768) if 'nor_' in f.name else (640,640),Image.Resampling.LANCZOS);dest=o/'textures'/f.name;im.save(dest,quality=89,subsampling=0)
  rec[k+'/'+i['uri']]={'image_size':list(im.size),'alpha':('A'in im.getbands()),'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
 for m in d['materials']:m['alphaMode']='MASK';m['alphaCutoff']=.45;m['doubleSided']=True
 for b in d['buffers']:shutil.copy2(s/b['uri'],o/b['uri'])
 (o/g.name).write_text(json.dumps(d))
(P/'pack/alpha-conversion.json').write_text(json.dumps(rec,indent=2))
