from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent;before=Image.open(P/'revision-old'/'01-before-repair.jpg').convert('RGB');after=Image.open(P/'01-Near-day.jpg').convert('RGB')
assert before.size==after.size==(1080,1320)
# Identical render framing, show mid façade and the shallow ground connection returns.
crop=(365,495,858,1207);a,b=[im.crop(crop) for im in [before,after]]
w,h=a.size;img=Image.new('RGB',(2*w+42,h+84),(22,27,34));d=ImageDraw.Draw(img);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for x,im,label in [(14,a,'INITIAL — coincident corner faces'),(w+28,b,'FINAL — separated stone and return walls')]:
 d.text((x,12),label,font=font,fill=(240,242,248));img.paste(im,(x,40))
d.text((14,h+51),'Matched crop from two actual Blender Cycles renders.',font=font,fill=(162,175,190));img.save(P/'07-Repair-comparison.jpg',quality=93)

# Entry close second-stage check, before/after are the same actual near camera.
a,b=[Image.open(P/n).convert('RGB') for n in ['revision-old/06-before-arch-fix.jpg','06-Entrance-detail.jpg']]
assert a.size==b.size==(1280,820)
crop=(88,70,1182,782);a,b=[i.crop(crop).resize((740,482),Image.Resampling.LANCZOS) for i in (a,b)]
w,h=a.size;out=Image.new('RGB',(2*w+42,h+82),(22,27,34));d=ImageDraw.Draw(out);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for x,im,label in [(14,a,'EARLIER — wall overlap / discontinuous course'),(w+28,b,'FINAL — stone reveals and continuous transition')]:
 d.text((x,12),label,font=font,fill=(240,242,248));out.paste(im,(x,40))
d.text((14,h+50),'Matched crop of real entrance render. Initial image is historical QA only.',font=font,fill=(164,180,190));out.save(P/'08-Entrance-repair-comparison.jpg',quality=93)
