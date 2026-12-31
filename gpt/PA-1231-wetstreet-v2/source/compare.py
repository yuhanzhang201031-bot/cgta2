"""Actual original and revised same-camera JPG comparison. The horizon proxy samples all before-sky-like pixels in defined fixed ROIs."""
import numpy as np,hashlib,json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
r=Path(__file__).resolve().parent.parent;original=json.loads((r/'source/baseline-render-verification.json').read_text())['actualRenders']
spec=[
 ('day-wet','01-before-day-wet.jpg','02-after-day-wet.jpg','02-day-wet.jpg',(655,378,870,545),(725,392,755,445),(55,245,510,455)),
 ('evening-wet','03-before-evening-wet.jpg','04-after-evening-wet.jpg','03-evening-wet.jpg',(145,275,505,565),(235,320,390,430),(730,155,1080,420))
]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
out={};canvas=Image.new('RGB',(1400,1005),(25,32,36));d=ImageDraw.Draw(canvas)
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
d.text((14,9),'RAINLINE ROW v2  |  ACTUAL MATCHED RENDERS',font=f,fill=(238,240,234))
for i,(st,pre,post,b,roi,ref,near) in enumerate(spec):
 p,q=r/'renders'/pre,r/'renders'/post;assert sha(p)==original[b]['sha256']
 A=Image.open(p).convert('RGB');B=Image.open(q).convert('RGB');assert A.size==B.size==(1120,740)
 a=np.array(A,dtype=np.float64);z=np.array(B,dtype=np.float64);l=a@np.array([.2126,.7152,.0722]);m=z@np.array([.2126,.7152,.0722])
 x,y,x2,y2=ref;color=np.median(a[y:y2,x:x2,:],axis=(0,1));x,y,x2,y2=roi
 preblank=np.linalg.norm(a[y:y2,x:x2,:]-color,axis=2)<8;postblank=np.linalg.norm(z[y:y2,x:x2,:]-color,axis=2)<8
 removed=int((preblank&~postblank).sum());count=int(preblank.sum());area=int(preblank.size)
 xx,yy,xx2,yy2=near
 out[st]={'beforeSHA256':sha(p),'afterSHA256':sha(q),'fixedHorizonROI_px':roi,'beforeSkyReferenceRGB':color.tolist(),'beforeSkyReferenceROI':ref,'beforeFlatSkyLikePixels':count,'sameBeforeSkyPixelsNoLongerSkyLike':removed,'proxyRemovedFraction':removed/max(1,count),'beforeBlankSkyFractionOfROI':count/area,'afterBlankSkyFractionOfROI':int(postblank.sum())/area,'fixedHorizonMeanAbsoluteLumaDifference':float(np.abs(m[y:y2,x:x2]-l[y:y2,x:x2]).mean()),'foregroundCropROI':near,'foregroundMeanAbsLumaDifference':float(np.abs(m[yy:yy2,xx:xx2]-l[yy:yy2,xx:xx2]).mean()),'note':'Sky proxy color distance<8, not semantic segmentation or a physical fog/visibility model.'}
 for j,(im,lab) in enumerate([(A,'Original PA47 before'),(B,'PA47-v2 after')]):
  im.thumbnail((688,455));canvas.paste(im,(j*700+6,42+i*482));d.text((j*700+9,500+i*482),st+' | '+lab,font=small,fill=(230,239,231))
canvas.save(r/'街道终端前后实渲.jpg',quality=92)
(r/'render-comparison.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out,indent=2))
