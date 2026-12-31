from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
P=Path(__file__).resolve().parent
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',25);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
r={}
for k,a,b in [('Local','01-before-local.jpg','02-after-local.jpg'),('Context','03-before-context.jpg','04-after-context.jpg')]:
 ia=Image.open(P/'renders'/a).convert('RGB');ib=Image.open(P/'renders'/b).convert('RGB');assert ia.size==ib.size==(1180,760)
 c=Image.new('RGB',(1324,482),(21,28,37));d=ImageDraw.Draw(c)
 for j,img in enumerate([ia,ib]):
  x=10+j*656;d.text((x,8),['ORIGINAL PA47-v2 / '+k.upper(),'PA82 VISUAL REVISION / '+k.upper()][j],font=f,fill='white');c.paste(img.resize((644,415),Image.Resampling.LANCZOS),(x,40))
 d.text((10,461),'Original and revised actual Blender Cycles images; same camera and lighting inside each pair.',font=sm,fill=(180,199,210));c.save(P/f'06-{k}-before-after.jpg',quality=94)
 A=np.asarray(ia,dtype=np.int16);B=np.asarray(ib,dtype=np.int16);delta=np.abs(A-B).mean(axis=2);r[k]={'image_dimensions':list(ia.size),'mean_absolute_rgb_channel_difference':float(delta.mean()),'changed_pixels_gt12_channel_average_percent':float((delta>12).mean()*100),'note':'Encoded pixel comparison includes material, geometry, props and Monte Carlo render noise; not physical or gameplay metric.'}
(P/'render-comparison.json').write_text(json.dumps(r,indent=2)+'\n')
