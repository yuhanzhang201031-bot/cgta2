from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import hashlib,numpy as np,json
P=Path(__file__).resolve().parent
names=['01-Unchanged-near-day.jpg','baseline/02-Far-day.jpg','02-Revised-far-day.jpg','03-Unchanged-near-night.jpg','baseline/04-Far-night.jpg','04-Revised-far-night.jpg']
imgs=[Image.open(P/n).convert('RGB') for n in names];assert all(i.size==(1030,1320) for i in imgs)
m=[np.asarray(Image.open(P/('silhouette-LOD'+str(i)+'.png')).convert('RGBA'))[:,:,3]>127 for i in (0,1)]
union=m[0]|m[1];inter=m[0]&m[1];r={'mask_resolution':[515,660],'silhouette_iou':float(inter.sum()/union.sum()),'near_render_copy_byte_match':{x:hashlib.sha256((P/x).read_bytes()).hexdigest()==hashlib.sha256((P/y).read_bytes()).hexdigest() for x,y in [(names[0],'baseline/01-Near-day.jpg'),(names[3],'baseline/03-Near-night.jpg')]}}
assert all(r['near_render_copy_byte_match'].values())
mask=np.asarray(Image.fromarray((inter*255).astype(np.uint8)).resize((1030,1320),Image.Resampling.NEAREST))>127
ys=[np.asarray(i,dtype=np.float32)@np.array([.2126,.7152,.0722]) for i in imgs]
for j,n in [(0,'day'),(3,'night')]:
 a,b,c=ys[j:j+3];means=[float(i[mask].mean()) for i in [a,b,c]];pix=[int(((i>170)&mask).sum()) for i in [a,b,c]]
 r[n]={'encoded_masked_mean_luminance_near_oldfar_newfar':means,'old_far_delta_percent':100*(means[1]/means[0]-1),'new_far_delta_percent':100*(means[2]/means[0]-1),'bright_pixels_near_oldfar_newfar':pix,'old_far_bright_pixel_delta_percent':100*(pix[1]/pix[0]-1),'new_far_bright_pixel_delta_percent':100*(pix[2]/pix[0]-1),'old_far_pixelwise_abs_luminance':float(np.abs(a-b)[mask].mean()),'new_far_pixelwise_abs_luminance':float(np.abs(a-c)[mask].mean()),'old_far_bright_mask_iou':float(((a>170)&(b>170)&mask).sum()/(((a>170)|(b>170))&mask).sum()),'new_far_bright_mask_iou':float(((a>170)&(c>170)&mask).sum()/(((a>170)|(c>170))&mask).sum())}
r['night_target_abs_percent_le_3']=abs(r['night']['new_far_delta_percent'])<=3
r['day_target_abs_percent_le_3']=abs(r['day']['new_far_delta_percent'])<=3
(P/'visual-compare.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
W=448;H=574;gap=16;c=Image.new('RGB',(3*W+4*gap,2*H+190),(21,28,37));d=ImageDraw.Draw(c);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for j,img in enumerate(imgs):
 x=gap+(j%3)*(W+gap);y=42+(j//3)*(H+60);label=['NEAR / UNCHANGED','OLD FAR','REVISED FAR'][j%3]+' / '+('DAY' if j<3 else 'NIGHT');d.text((x,y-31),label,font=font,fill='white');c.paste(img.resize((W,H),Image.Resampling.LANCZOS),(x,y))
 if j%3==1 or j%3==2:
  v=r['day' if j<3 else 'night'][('old' if j%3==1 else 'new')+'_far_delta_percent'];d.text((x,y+H+8),f'Masked mean luminance shift {v:+.2f}%',font=sm,fill=(198,217,229))
d.text((gap,2*H+160),'Same camera / unchanged light and colors. Near and old far are original PA59 Blender renders; revised far is newly rendered.',font=sm,fill=(175,192,207));c.save(P/'05-Same-camera-day-night.jpg',quality=92)
a,b=[Image.open(P/n).convert('RGB') for n in ['06-Corner-before.jpg','07-Corner-optional-overlay.jpg']];c=Image.new('RGB',(1340,550),(21,28,37));d=ImageDraw.Draw(c)
for j,img in enumerate([a,b]):
 x=10+j*665;lab=['BASE NEAR / NO PATCH','OPTIONAL CHAMFERED STRIP'][j];d.text((x,7),lab,font=font,fill='white');c.paste(img.resize((655,485),Image.Resampling.LANCZOS),(x,39))
d.text((10,529),'Separate optional visual overlay, same camera and lighting. Original near GLB remains unchanged.',font=sm,fill=(171,190,207));c.save(P/'08-Optional-corner-comparison.jpg',quality=93)
