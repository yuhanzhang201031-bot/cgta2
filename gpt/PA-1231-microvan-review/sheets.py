from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
R=Path(__file__).resolve().parent;D=R/'renders'
f='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';f_b='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';font=ImageFont.truetype(f,21);small=ImageFont.truetype(f,17);title=ImageFont.truetype(f_b,29)
def board(name,heading,subtitle,rows,w):
 n=len(rows[0]);H=[max(round(Image.open(D/a[0]).height*w/Image.open(D/a[0]).width) for a in row)+58 for row in rows];page=Image.new('RGB',(20+n*(w+20),107+sum(H)),(19,25,33));draw=ImageDraw.Draw(page)
 draw.text((20,14),heading,font=title,fill=(241,247,252));draw.text((20,60),subtitle,font=small,fill=(157,180,199))
 y=107
 for row,h in zip(rows,H):
  for i,(fn,label) in enumerate(row):
   x=20+i*(w+20);draw.text((x,y+5),label,font=font,fill=(227,236,245));img=Image.open(D/fn).convert('RGB');img=img.resize((w,round(img.height*w/img.width)),Image.Resampling.LANCZOS);page.paste(img,(x,y+36))
  y+=h
 page.save(R/name,quality=91,subsampling=0,optimize=True)
board('PA144-后窗原因对照.jpg','PA144 | Rear window source diagnosis','Same camera. Green floor is an external diagnostic, not a vehicle texture.',[
[('diag-near-gray.png','PA60 V2 near / neutral floor'),('diag-near-color.png','Same near / green floor')],
[('diag-author-gray.png','Original author model (diagnosis only)'),('diag-far-gray.png','PA60 V2 far / neutral floor')]],820)
board('PA144-首稿拒收及保守候选.jpg','PA144 | Static appearance review','Matched Blender renders. A visibly distorts the stripe. B leaves the original exterior intact.',[
[('before-front.png','Original near / front'),('rejected-A-front.png','REJECTED A / front'),('light-front.png','Conservative B / front')],
[('before-opening-side.png','Original near / side opening'),('rejected-A-opening-side.png','REJECTED A / side opening'),('light-opening-side.png','Conservative B / side opening')],
[('before-rear.png','Original near / rear'),('rejected-A-rear.png','REJECTED A / rear'),('light-rear.png','Conservative B / rear')]],660)
mask=np.load(R/'sampled-appearance-mask.npz');res={}
for k in mask.files:
 vals=mask[k];x,y=vals[:,0],vals[:,1]
 a=np.array(Image.open(D/f'before-{k}.png').convert('RGB')).astype(float)[y,x]
 rec={}
 for key,fn in [('rejected_A',f'rejected-A-{k}.png'),('conservative_B',f'light-{k}.png')]:
  b=np.array(Image.open(D/fn).convert('RGB')).astype(float)[y,x];dif=np.abs(a-b);lum=a@np.array([.2126,.7152,.0722]);lum2=b@np.array([.2126,.7152,.0722]);rec[key]={'samples':len(a),'mean_absolute_rgb_channel_delta_0_255':float(dif.mean()),'mean_rgb_delta_per_pixel_90th_percentile':float(np.percentile(dif.mean(1),90)),'mean_luma_difference_percent':float(100*(lum2.mean()/lum.mean()-1)),'note':'Actual render values include stochastic noise and shading from interior simplification, not real vehicle performance.'}
 res[k]=rec
(R/'render-difference-metrics.json').write_text(json.dumps(res,indent=2));print(json.dumps(res,indent=2))
