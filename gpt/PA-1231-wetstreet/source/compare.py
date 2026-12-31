"""Three original Cycles previews; compare actual same-camera day dry/wet pixel regions."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageStat
import numpy as np,hashlib,json
r=Path(__file__).resolve().parent.parent
names=['01-day-dry.jpg','02-day-wet.jpg','03-evening-wet.jpg'];images={};raw={}
for n in names:
 p=r/'renders'/n;im=Image.open(p).convert('RGB');im.load();raw[n]=im;images[n]={'pixelDimensions':list(im.size),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'meanImageLuminance':round(ImageStat.Stat(im.convert('L')).mean[0],4)}
a=np.array(raw[names[0]],dtype=np.float64);b=np.array(raw[names[1]],dtype=np.float64);assert a.shape==b.shape
# Road-centric rectangular ROI based on fixed camera, chosen before viewing the repaired images.
h,w=a.shape[:2];roi=(int(.29*w),int(.74*h),int(.72*w),int(.965*h));x1,y1,x2,y2=roi
l=a@np.array([.2126,.7152,.0722]);m=b@np.array([.2126,.7152,.0722]);d=np.abs(l-m);part=d[y1:y2,x1:x2]
me={'dryWetSameCameraROI_px':[x1,y1,x2,y2],'roiLabel':'lower-center road-focused patch, may contain a few curb/road marks; no physical wetness measurement','dayMeanLumaDifferenceOverall':float(d.mean()),'dayRoadROI_AbsoluteLumaDifference':float(part.mean()),'dayRoadROI_MeanDryLuma':float(l[y1:y2,x1:x2].mean()),'dayRoadROI_MeanWetLuma':float(m[y1:y2,x1:x2].mean()),'roadROI_FractionOver10LumaDelta':float((part>10).mean()),'nightDifferentCameraNoPixelComparison':True}
assert me['dayRoadROI_AbsoluteLumaDifference']>4
(r/'render-verification.json').write_text(json.dumps({'actualRenders':images,'dryWetComparison':me},indent=2))
# Contact image derived only from the three genuine rendered images.
canvas=Image.new('RGB',(1440,1030),(24,32,35));d=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
d.text((18,12),'RAINLINE ROW | THREE ACTUAL RENDERS',font=font,fill=(234,238,230))
for i,n in enumerate(names[:2]):
 im=raw[n].copy();im.thumbnail((704,466));x=i*720+(720-im.width)//2;canvas.paste(im,(x,50));d.text((i*720+14,518),['01  DRY DAY','02  WET DAY / SAME CAMERA'][i],font=small,fill=(238,240,234))
im=raw[names[2]].copy();im.thumbnail((1080,460));canvas.paste(im,((1440-im.width)//2,553));d.text((17,1002),'03  WET EVENING / OTHER PEDESTRIAN-HEIGHT VIEW',font=small,fill=(238,240,234))
canvas.save(r/'三张实渲对照.jpg',quality=93)
print(me)
