from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
# Original and corrected renders are from same studio direction, but slightly different ortho framing.
a=Image.open(P/'revision-old/01-before-parapet-join.jpg').convert('RGB');b=Image.open(P/'01-Near-day.jpg').convert('RGB')
c=Image.new('RGB',(1324,640),(21,28,37));d=ImageDraw.Draw(c);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',25);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for j,img in enumerate([a,b]):
 x=10+j*656;d.text((x,7),['Before: cap corner overlap','After: non-overlapping butt joints'][j],font=f,fill='white')
 c.paste(img.resize((644,517),Image.Resampling.LANCZOS),(x,42))
d.text((10,580),'Actual Blender intermediate vs final. Same angle but wider final framing, so not a numerical fixed-camera comparison.',font=small,fill=(181,201,214))
d.text((10,608),'The final day/night LOD comparison is separate and uses one fixed camera.',font=small,fill=(181,201,214));c.save(P/'07-Parapet-review.jpg',quality=93)
