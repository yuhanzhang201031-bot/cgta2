import json,hashlib,zipfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
qa=json.loads((out/'QA.json').read_text());assert qa['candidate_sha256']==sha(out/'Amber-Path-final.blend')
imgs=[Image.open(out/n).convert('RGB') for n in ('day.jpg','overcast.jpg')]
assert all(i.size==(1120,720) for i in imgs)
qa['actual_render_files']={n:{'sha256':sha(out/n),'dimensions_px':list(im.size),'bytes':(out/n).stat().st_size} for n,im in zip(('day.jpg','overcast.jpg'),imgs)}
qa['pairwise_same_camera_day_overcast_RGB_MAE']=round(float(np.abs(np.asarray(imgs[0],np.int16)-np.asarray(imgs[1],np.int16)).mean()),4)
qa['first_failed_iteration_preview_sha256']=sha(out/'first-preview.jpg');qa['first_preview_note']='prior low-resolution actual first preview, before camera and terrain revised; not same camera A/B'
sheet=Image.new('RGB',(1370,980),(20,26,31));d=ImageDraw.Draw(sheet);font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';ti=ImageFont.truetype(font,32);lb=ImageFont.truetype(font,21)
d.text((25,15),'AMBER PATH / COASTAL AUTUMN',font=ti,fill='#F2EBDE')
d.text((25,57),'Fictional static scenery | Same camera and geometry. Blender Cycles actual renders.',font=lb,fill='#CED8D2')
for i,im in enumerate(imgs):
 x=25+i*670;y=115;d.text((x,y-27),['DAY | golden dry grass','OVERCAST | muted brown-green'][i],font=lb,fill='#E3EDD6');im=im.copy();im.thumbnail((650,418),Image.Resampling.LANCZOS);sheet.paste(im,(x,y))
old=Image.open(out/'first-preview.jpg').convert('RGB');old.thumbnail((500,320),Image.Resampling.LANCZOS);sheet.paste(old,(25,590));d.text((25,548),'FIRST DRAFT — REJECTED BARE SLOPE (different viewpoint)',font=lb,fill='#E8CBB8')
d.text((585,603),'Refinement',font=ti,fill='#E3EDD6')
for i,t in enumerate(['Sculpted downhill trail.','Grass patches retain exposed soil and gravel.','Actual grass, dry shrub and stone geometry.','Foreground seed heads added in repeated review.','Not a real map, not a game screenshot.']):
 d.text((585,653+45*i),t,font=lb,fill='#C9D8CF')
sheet.save(out/'comparison.jpg',quality=94)
qa['comparison_sha256']=sha(out/'comparison.jpg')
(out/'QA.json').write_text(json.dumps(qa,indent=2,ensure_ascii=False))
docs=['README.md','SOURCES.md','sources.json','background-sources.md','sky-sources.json','sky-local-derivative.json','QA.json']
def pack(path,files):
 with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in files:z.write(out/f,f)
 with zipfile.ZipFile(path) as z:assert z.testzip() is None
 return path.stat().st_size
p=out/'PA-51-Amber-Path.zip';files=docs+['Amber-Path-final.blend','day.jpg','overcast.jpg','comparison.jpg','first-preview.jpg'];n=pack(p,files)
if n>25_000_000:
 f2=docs+['day.jpg','overcast.jpg','comparison.jpg','first-preview.jpg'];p2=out/'PA-51-Amber-Path-Renders.zip';n2=pack(p2,f2)
 assert n2<25_000_000;print(p2.resolve(),len(f2),n2,sha(p2))
 files=docs+['Amber-Path-final.blend'];n=pack(p,files)
assert n<25_000_000
print(p.resolve(),len(files),n,sha(p))
