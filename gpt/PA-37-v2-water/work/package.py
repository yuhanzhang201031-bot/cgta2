from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib,zipfile
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
qa=json.loads((out/'QA.json').read_text());assert qa['candidate_blend_sha256']==sha(out/'Northglass-Cape-water-v2.blend')
assert qa['glb']['sha256']==sha(out/'Northglass-Cape-water-v2.glb')
fn=['day-before.jpg','day-after.jpg','overcast-before.jpg','overcast-after.jpg']
ims=[Image.open(out/n).convert('RGB') for n in fn];assert all(im.size==(1120,720) for im in ims)
qa['actual_frames']={n:{'sha256':sha(out/n),'size_px':[1120,720],'bytes':(out/n).stat().st_size,'role':'original verified render' if 'before' in n else 'new actual render'} for n in fn}
# Use lower foreground strip, verified visually to contain water, separated from the rocky shore.
vals=[]
for i,im in enumerate(ims):
 a=np.asarray(im,dtype=np.float32)[635:715,30:1090];mx=a.max(2);mn=a.min(2);sat=np.mean((mx-mn)/np.maximum(mx,.1));vals.append(float(sat))
qa['foreground_water_ROI_pixel_saturation']={'ROI':[30,635,1090,715],'day_before':vals[0],'day_after':vals[1],'overcast_before':vals[2],'overcast_after':vals[3],'note':'simple rendered pixel proxy only; artistic comparison, not measurement of water'}
assert vals[1]<vals[0] and vals[3]<vals[2]
qa['art_field_source']=json.loads((out/'water-art.json').read_text())
# Primary image comparison with data labels, originals preserved.
sheet=Image.new('RGB',(1400,1024),(20,26,31));dr=ImageDraw.Draw(sheet);font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';title=ImageFont.truetype(font,30);label=ImageFont.truetype(font,20)
dr.text((22,10),'NORTHGLASS CAPE / WATER APPEARANCE',font=title,fill='#E6ECE3')
dr.text((22,49),'Same cliff meshes, textures, camera and HDR lighting; only the sea appearance changed.',font=label,fill='#BACBC6')
titles=['DAY | PREVIOUS REPEATING RIPPLES','DAY | NEW IRREGULAR REFLECTION','OVERCAST | PREVIOUS COLOUR','OVERCAST | NEW SOFTER COLOUR']
for idx,im in enumerate(ims):
 x=22+(idx%2)*690;y=106+(idx//2)*458;dr.text((x,y-27),titles[idx],font=label,fill='#DAE5DD');im=im.copy();im.thumbnail((665,428),Image.Resampling.LANCZOS);sheet.paste(im,(x,y))
sheet.save(out/'comparison.jpg',quality=94)
qa['comparison_sha256']=sha(out/'comparison.jpg')
(out/'QA.json').write_text(json.dumps(qa,indent=2,ensure_ascii=False))
docs=['README.md','SOURCES.md','sources.json','sky-sources.json','QA.json','water-art.json']
groups=[('PA-37-v2-Water.zip',docs+['make-art-texture.py','Northglass-Cape-water-v2.blend','comparison.jpg',*fn]),('PA-37-v2-Water-GLB.zip',docs+['Northglass-Cape-water-v2.glb'])]
for name,files in groups:
 p=out/name
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for f in files:z.write(out/f,f)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None
 assert p.stat().st_size<25_000_000
 print(p.resolve(),len(files),p.stat().st_size,sha(p))
print('saturation',qa['foreground_water_ROI_pixel_saturation'])
