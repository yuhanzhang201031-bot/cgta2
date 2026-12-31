from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import numpy as np,json
P=Path(__file__).resolve().parent;names=['01-Near-day.jpg','02-Far-day.jpg','03-Near-night.jpg','04-Far-night.jpg'];imgs=[Image.open(P/x).convert('RGB') for x in names];assert all(i.size==(1030,1320) for i in imgs)
m=[np.asarray(Image.open(P/('silhouette-LOD'+str(i)+'.png')).convert('RGBA'))[:,:,3]>127 for i in (0,1)]
union=(m[0]|m[1]);inter=(m[0]&m[1])
qa={'silhouette_pixel_intersection_over_union':float(inter.sum()/union.sum()),'silhouette_pixel_disagreement_percent_of_union':float((m[0]!=m[1]).sum()/union.sum()*100),'mask_resolution':[515,660]};assert qa['silhouette_pixel_intersection_over_union']>.985
mask=np.asarray(Image.fromarray((inter*255).astype(np.uint8)).resize((1030,1320),Image.Resampling.NEAREST))>127
y=[np.asarray(i,dtype=np.float32)@np.array([.2126,.7152,.0722]) for i in imgs]
for idx in [0,2]:
 a,b=y[idx],y[idx+1];lit=np.where(mask & ((a>170)|(b>170)))
 qa['day' if idx==0 else 'night']={'masked_mean_luminance_difference_abs':float(np.abs(a-b)[mask].mean()),'mean_luminance_LOD0':float(a[mask].mean()),'mean_luminance_LOD1':float(b[mask].mean()),'bright_mask_pixels_LOD0':int(((a>170)&mask).sum()),'bright_mask_pixels_LOD1':int(((b>170)&mask).sum())}
(P/'visual-compare.json').write_text(json.dumps(qa,indent=2)+'\n');print(qa)
W=487;H=623;gap=12;canvas=Image.new('RGB',(4*W+5*gap,H+73),(21,28,37));d=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
for j,(i,label) in enumerate(zip(imgs,['NEAR / DAY','FAR / DAY','NEAR / NIGHT','FAR / NIGHT'])):
 x=gap+j*(W+gap);d.text((x,10),label,font=font,fill=(235,240,247));canvas.paste(i.resize((W,H),Image.Resampling.LANCZOS),(x,39))
d.text((12,H+48),'Four Blender renders, fixed camera and paired lighting. No game screenshots.',font=font,fill=(160,176,193));canvas.save(P/'05-Fixed-camera-comparison.jpg',quality=93)
