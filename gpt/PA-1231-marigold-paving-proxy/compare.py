from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
from scipy.ndimage import gaussian_filter as gf,maximum_filter,sobel
P=Path(__file__).resolve().parent
names=['01-Near-day.jpg','02-Proxy-day.jpg','03-Near-dusk.jpg','04-Proxy-dusk.jpg'];I=[Image.open(P/x).convert('RGB') for x in names]
assert all(i.size==(1180,805) for i in I)
# Fixed medium-ground image crop excluded house/glazing/sky; all same camera and no retouch.
ROI=(160,655,1035,780);X0,Y0,X1,Y1=ROI
L=[np.asarray(i,dtype=np.float64)@[.2126,.7152,.0722] for i in I]
def meas(a,b):
 a=a[Y0:Y1,X0:X1];b=b[Y0:Y1,X0:X1]
 A=gf(a,1.0);B=gf(b,1.0)
 def gr(x):return np.hypot(sobel(x,axis=0)/8,sobel(x,axis=1)/8)
 g,h=gr(A),gr(B);t=np.percentile(g,88);mg=g>=t;mh=h>=t
 return {'encoded_luma_mean_near':float(a.mean()),'encoded_luma_mean_proxy':float(b.mean()),'mean_luma_relative_percent':float((b.mean()/a.mean()-1)*100),'encoded_luma_mean_abs_pixel_difference':float(np.abs(a-b).mean()),'smoothed_major_edge_threshold_near_percentile88':float(t),'proxy_near_major_edge_count_ratio':float(mh.sum()/mg.sum()),'near_major_edge_within_2px_proxy_percent':float((mg&maximum_filter(mh,size=5)).sum()/mg.sum()*100),'average_edge_strength_proxy_near_ratio':float(h.mean()/g.mean())}
r={'roi_xyxy':ROI,'roi_pixels':(X1-X0)*(Y1-Y0),'actual_camera_same':True,'statistics_note':'Image-space comparisons only. Normalized encoded color; noise/lighting simulation residuals are not gameplay or metric material measurements. Smoothed grayscale Sobel, common near threshold, radius2px.', 'day':meas(*L[:2]),'dusk':meas(*L[2:])}
(P/'visual-compare.json').write_text(json.dumps(r,indent=2)+'\n');print(r)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
W=615;H=420
out=Image.new('RGB',(2*W+36,2*(H+50)+30),(23,30,39));d=ImageDraw.Draw(out)
for j,(i,t) in enumerate(zip(I,['ORIGINAL / DAY','REDUCED / DAY','ORIGINAL / BLUE HOUR','REDUCED / BLUE HOUR'])):
 x=12+j%2*(W+12);y=12+j//2*(H+50);d.text((x,y),t,font=font,fill=(237,243,248));out.paste(i.resize((W,H),Image.Resampling.LANCZOS),(x,y+32))
d.text((12,2*(H+50)+7),'Four actual fixed-camera Blender renders; no game screenshot or synthetic retouch.',font=font,fill=(165,181,192));out.save(P/'05-Medium-fixed-pair.jpg',quality=94)
W=875;H=125;out=Image.new('RGB',(W+24,4*(H+42)+24),(24,31,40));d=ImageDraw.Draw(out)
for j,(i,t) in enumerate(zip(I,['ORIGINAL / DAY','REDUCED / DAY','ORIGINAL / BLUE HOUR','REDUCED / BLUE HOUR'])):
 y=12+j*(H+42);d.text((12,y),t,font=font,fill=(237,243,248));out.paste(i.crop(ROI),(12,y+31))
out.save(P/'06-Pavement-ROI-comparison.jpg',quality=95)
