import json,hashlib,zipfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
qa=json.loads((out/'QA.json').read_text());assert qa['blend']['sha256']==sha(out/'Northglass-Cape-deliver.blend') and qa['glb']['sha256']==sha(out/'Northglass-Cape.glb')
fn=['day.jpg','overcast.jpg','rock-detail.jpg'];imgs=[]
for f in fn:
 p=out/f;im=Image.open(p).convert('RGB'); assert im.size==(1120,720);imgs.append(im)
qa['rendered_image_artifacts']={f:{'sha256':sha(out/f),'dimensions':list(im.size),'bytes':(out/f).stat().st_size} for f,im in zip(fn,imgs)}
qa['same_camera_day_overcast_mean_abs_rgb_difference']=round(float(np.abs(np.asarray(imgs[0],np.int16)-np.asarray(imgs[1],np.int16)).mean()),4)
# Same angle before/after real 2K color and normal maps. Full-resolution images attached separately.
old=Image.open(w/'day-1k.jpg').convert('RGB');new=imgs[0]
im=Image.new('RGB',(1336,590),(20,26,31));dr=ImageDraw.Draw(im);f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';ti=ImageFont.truetype(f,30);ft=ImageFont.truetype(f,21)
dr.text((22,16),'NORTHGLASS CAPE / TEXTURE CHECK',font=ti,fill='#E2E9DE')
for i,q in enumerate((old,new)):
 x=22+i*651;dr.text((x,60),('BEFORE / 1K ORIGINAL','AFTER / 2K ORIGINAL')[i],font=ft,fill='#BED0CA')
 im.paste(q.crop((305,230,945,710)),(x,92))
im.save(out/'texture-comparison.jpg',quality=94)
qa['texture_comparison']={'baseline_actual_render_sha256':sha(w/'day-1k.jpg'),'after_actual_render_sha256':sha(out/'day.jpg'),'same_camera_roi':[305,230,945,710],'comparison_sha256':sha(out/'texture-comparison.jpg')}
(out/'QA.json').write_text(json.dumps(qa,indent=2,ensure_ascii=False))
docs=['README.md','SOURCES.md','sources.json','sky-sources.json','QA.json']
members=[('PA-37-Northglass-Cape.zip',docs+['Northglass-Cape-deliver.blend','texture-comparison.jpg']+fn),('PA-37-Northglass-Cape-GLB.zip',docs+['Northglass-Cape.glb'])]
for name,files in members:
 p=out/name
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for n in files:z.write(out/n,n)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None
 assert p.stat().st_size<25_000_000
 print(p.resolve(),p.stat().st_size,len(files),sha(p))
