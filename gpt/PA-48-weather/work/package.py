import json,hashlib,zipfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
qa=json.loads((out/'QA.json').read_text());assert qa['candidate_sha256']==sha(out/'Northglass-Weather.blend')
fn=['clear.jpg','low-cloud.jpg','rose-gold.jpg'];imgs=[Image.open(out/f).convert('RGB') for f in fn]
assert all(im.size==(1120,720) for im in imgs)
qa['rendered_frames']={f:{'size_px':list(im.size),'bytes':(out/f).stat().st_size,'sha256':sha(out/f)} for f,im in zip(fn,imgs)}
qa['pairwise_image_MAE_8bit']={f'{fn[a]} versus {fn[b]}':round(float(np.abs(np.asarray(imgs[a],np.int16)-np.asarray(imgs[b],np.int16)).mean()),4) for a,b in [(0,1),(0,2),(1,2)]}
qa['render_note']='actual Blender Cycles CPU; 44/52/48 samples, same camera, source geometry/textures unchanged; distinct World photos and local artistic volume meshes'
sheet=Image.new('RGB',(930,1930),(22,28,31));d=ImageDraw.Draw(sheet);f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';title=ImageFont.truetype(f,28);label=ImageFont.truetype(f,21);small=ImageFont.truetype(f,17)
d.text((20,13),'NORTHGLASS CAPE / WEATHER ART',font=title,fill='#E2E9DE')
d.text((20,50),'Same camera and unchanged coast, genuine separate Blender scenes.',font=small,fill='#BCD0C9')
titles=['01  CLEAR / BLUE OPENING','02  LOW CLOUD / RIDGE VEIL','03  ROSE GOLD / AFTERLIGHT']
for i,im in enumerate(imgs):
 x=20;y=109+595*i;d.text((x,y-28),titles[i],font=label,fill='#DCEBE4');im=im.copy();im.thumbnail((890,570),Image.Resampling.LANCZOS);sheet.paste(im,(x,y))
sheet.save(out/'comparison.jpg',quality=94)
qa['comparison_sha256']=sha(out/'comparison.jpg')
(out/'QA.json').write_text(json.dumps(qa,indent=2,ensure_ascii=False))
docs=['README.md','SKY-SOURCES.json','SOURCES.md','sources.json','QA.json']
p=out/'PA-48-Northglass-Weather.zip'
def pack(path,files):
 with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in files:z.write(out/f,f)
 with zipfile.ZipFile(path) as z:assert z.testzip() is None
 return path.stat().st_size
files=docs+['Northglass-Weather.blend','comparison.jpg',*fn];n=pack(p,files)
if n>25_000_000:
 r=out/'PA-48-Northglass-Weather-Renders.zip'
 files=docs+['Northglass-Weather.blend'];n=pack(p,files);r_files=docs+['comparison.jpg',*fn];rn=pack(r,r_files)
 assert rn<=25_000_000
 print(r.resolve(),len(r_files),rn,sha(r))
assert n<=25_000_000
print(p.resolve(),len(files),n,sha(p),qa['pairwise_image_MAE_8bit'])
