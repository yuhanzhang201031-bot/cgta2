from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
P=Path(__file__).resolve().parent
a=Image.open(P/'01-Dry-overcast.jpg').convert('RGB');b=Image.open(P/'02-After-rain.jpg').convert('RGB')
assert a.size==b.size==(1320,820)
w,h=a.size;x0,x1,y0,y1=round(.04*w),round(.50*w),round(.90*h),round(.98*h)
def y(im):return np.asarray(im,dtype=np.float32)@np.array([.2126,.7152,.0722])
A=y(a);B=y(b);reg=np.s_[y0:y1,x0:x1]
qa={'same_camera_renders_whole_image_mean_absolute_luminance_difference':float(np.abs(A-B).mean()),'road_crop_xyxy':[x0,y0,x1,y1],'dry_road_mean_encoded_luminance_0_255':float(A[reg].mean()),'wet_road_mean_encoded_luminance_0_255':float(B[reg].mean()),'road_crop_mean_absolute_luminance_difference':float(np.abs(A[reg]-B[reg]).mean()),'interpretation':'Encoded JPEG brightness, not physical luminance or material optical measurement.'}
assert qa['road_crop_mean_absolute_luminance_difference']>2
(P/'image-compare.json').write_text(json.dumps(qa,indent=2)+'\n')
W=900;H=round(W*h/w);out=Image.new('RGB',(2*W+30,H+78),(19,25,33));draw=ImageDraw.Draw(out)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for x,im,label in [(10,a,'01   DRY / OVERCAST'),(W+20,b,'02   AFTER RAIN / SAME CAMERA')]:
 draw.text((x,12),label,fill=(241,244,248),font=font);out.paste(im.resize((W,H),Image.Resampling.LANCZOS),(x,46))
draw.text((12,H+53),'Blender Cycles | Same camera, sky, lighting and geometry; wetness control 0 to 1.',fill=(156,171,188),font=small)
out.save(P/'04-Comparison-labelled.jpg',quality=92)
