from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,hashlib,zipfile,json
p=Path(__file__).resolve().parent.parent
orig=p.parent/'PA-1231-coast'/'PA-1231-Coast.zip';sky=p.parent/'PA-1231-sky'/'PA-SKY-01-Stillwater.zip'
fn=['00-before-clear.jpg','01-Daybreaks.jpg','02-Overcast.jpg','03-Afterlight.jpg']
for n in fn:
 with Image.open(p/n) as im:im.verify()
frames={n:np.asarray(Image.open(p/n).convert('RGB'),dtype=np.int16) for n in fn}
assert all(a.shape==(696,1060,3) for a in frames.values())
qa=json.loads((p/'QA.json').read_text())
qa['images']={n:{'sha256':hashlib.sha256((p/n).read_bytes()).hexdigest(),'width_height':[1060,696],'mean_RGB':np.round(np.mean(a,axis=(0,1)),2).tolist()} for n,a in frames.items()}
qa['mean_absolute_RGB_difference_8bit']={f'{a[:-4]} vs {b[:-4]}':round(float(np.abs(frames[a]-frames[b]).mean()),3) for a,b in ((fn[0],fn[1]),(fn[1],fn[2]),(fn[1],fn[3]),(fn[2],fn[3]))}
qa['source_pack_sha256s']={x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in (orig,sky)}
for x in (orig,sky):assert zipfile.ZipFile(x).testzip() is None
(p/'QA.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2))
img=Image.new('RGB',(1336,998),(20,26,31));d=ImageDraw.Draw(img);font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';title=ImageFont.truetype(font,31);label=ImageFont.truetype(font,23);small=ImageFont.truetype(font,18)
d.text((25,16),'INTERTIDAL / CLOUDLIGHT',font=title,fill=(241,232,219))
d.text((26,56),'Same geometry, same camera. Cycles renders. Static civilian scenic artwork.',font=small,fill=(180,197,195))
titles=['00  ORIGINAL FOAM / CLEAR','01  REFINED FOAM / CLEAR','02  REFINED FOAM / OVERCAST','03  REFINED FOAM / DUSK']
for i,n in enumerate(fn):
 x=25+653*(i%2);y=103+430*(i//2)
 d.text((x,y-24),titles[i],font=label,fill=(207,229,221))
 im=Image.open(p/n);im.thumbnail((632,400),Image.Resampling.LANCZOS);img.paste(im,(x,y+8))
d.text((25,958),'Original frames supplied separately. Output is not a game screenshot.',font=small,fill=(180,197,195))
img.save(p/'comparison.jpg',quality=93)
f=p/'PA-22-Cloudlight.zip'
files=['README.md','COAST-SOURCES.md','coast-sources.json','sky-sources.json','QA.json','PA22-Intertidal-Cloudlight.blend','comparison.jpg',*fn]
with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for n in files:z.write(p/n,n)
with zipfile.ZipFile(f) as z: assert z.testzip() is None
assert f.stat().st_size<25_000_000
print(f.resolve(),f.stat().st_size,len(files),hashlib.sha256(f.read_bytes()).hexdigest(),qa['mean_absolute_RGB_difference_8bit'])
