from pathlib import Path
import json,numpy as np
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
names=['01-Near-LOD0.jpg','02-Near-LOD1.jpg','03-Distant-LOD1.jpg','04-Distant-LOD2.jpg','05-Mid-night.jpg','06-Distant-night-ultra.jpg','07-Distant-night-LOD1-reference.jpg']
ims={n:Image.open(P/n).convert('RGB') for n in names};assert all(im.size==(1420,850) for im in ims.values())
a,b=[np.asarray(Image.open(P/('mask-HelioArc-LOD'+str(i)+'.png')).convert('RGBA'))[:,:,3]>127 for i in (1,2)]
union=a|b;inter=a&b;ys,xs=np.where(union)
mask=np.asarray(Image.fromarray((inter*255).astype(np.uint8)).resize((1420,850),Image.Resampling.NEAREST))>127
crop=(max(0,int(xs.min())*2-10),max(0,int(ys.min())*2-10),min(1420,int(xs.max()+1)*2+10),min(850,int(ys.max()+1)*2+10))
def y(n):return np.asarray(ims[n],dtype=np.float32)@np.array([.2126,.7152,.0722])
result={'ultra_far_fixed_pose_silhouette_IoU':float(inter.sum()/union.sum()),'silhouette_boundary_disagreement_percent':float((a!=b).sum()/union.sum()*100),'mask_size':[710,425],'crop_original_pixels':crop,'pairing':{}}
for label,n1,n2 in [('distant_day','03-Distant-LOD1.jpg','04-Distant-LOD2.jpg'),('distant_night','07-Distant-night-LOD1-reference.jpg','06-Distant-night-ultra.jpg')]:
 A,B=y(n1),y(n2);l1=(A>140)&mask;l2=(B>140)&mask
 result['pairing'][label]={'mean_encoded_luminance_LOD1':float(A[mask].mean()),'mean_encoded_luminance_LOD2':float(B[mask].mean()),'masked_mean_absolute_luminance_difference':float(np.abs(A-B)[mask].mean()),'bright_pixels_threshold140_LOD1':int(l1.sum()),'bright_pixels_threshold140_LOD2':int(l2.sum()),'bright_pixel_overlap_IoU':float((l1&l2).sum()/max(1,(l1|l2).sum()))}
result['near_comparison_full_image_mean_absolute_luminance_difference']=float(np.abs(y(names[0])-y(names[1])).mean())
result['interpretation']='Fixed pose encoded JPEG pixel brightness; threshold includes all bright surfaces, not a count of lit windows; no real-world luminance or game framerate claim.'
(P/'visual-qa.json').write_text(json.dumps(result,indent=2)+'\n')
w,h=(crop[2]-crop[0])*2,(crop[3]-crop[1])*2;gap=14
out=Image.new('RGB',(w*2+gap*3,h*2+gap*3+92),(21,30,39));d=ImageDraw.Draw(out);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
pairs=[('03-Distant-LOD1.jpg','DAY — original distant LOD1'),('04-Distant-LOD2.jpg','DAY — derived extreme LOD2'),('07-Distant-night-LOD1-reference.jpg','NIGHT — original distant LOD1'),('06-Distant-night-ultra.jpg','NIGHT — derived extreme LOD2')]
for ix,(n,label) in enumerate(pairs):
 x=gap+(ix%2)*(w+gap);yy=gap+(ix//2)*(h+gap+31)
 d.text((x,yy),label,fill=(235,242,247),font=font)
 i=ims[n].crop(crop).resize((w,h),Image.Resampling.NEAREST);out.paste(i,(x,yy+30))
d.text((gap,2*h+3*gap+65),'Matched crop, 2x display enlargement, from actual distant renders.',fill=(152,171,187),font=font);out.save(P/'08-Distant-detail-comparison.jpg',quality=94)
print(result)
