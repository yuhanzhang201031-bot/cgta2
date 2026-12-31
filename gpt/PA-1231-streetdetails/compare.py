from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
a,b=[Image.open(P/n).convert('RGB') for n in ['01-Near-detail.jpg','02-Far-detail.jpg']];assert a.size==b.size==(1320,850)
c=Image.new('RGB',(1344,490),(21,28,37));d=ImageDraw.Draw(c);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for j,i in enumerate([a,b]):
 x=10+j*667;d.text((x,7),['NEAR / DETAILED PROP GEOMETRY','FAR / SIMPLIFIED PROP GEOMETRY'][j],font=f,fill='white');c.paste(i.resize((657,423),Image.Resampling.LANCZOS),(x,39))
d.text((10,466),'Actual Blender renders; same camera and lighting. Independent civilian visual props, no game or real site.',font=sm,fill=(180,198,210));c.save(P/'03-Near-far-comparison.jpg',quality=93)
i=Image.open(P/'revision-old/01-before-placement-review.jpg').convert('RGB');c=Image.new('RGB',(1344,490),(21,28,37));d=ImageDraw.Draw(c)
for j,im in enumerate([i,a]):
 x=10+j*667;d.text((x,7),['Before: raised grate / rear-facing bin','After: inset decorative grate / front-facing bin'][j],font=f,fill='white');c.paste(im.resize((657,423),Image.Resampling.LANCZOS),(x,39))
d.text((10,466),'Actual intermediate and revised Blender views with edited art framing; not a fixed-camera numerical comparison.',font=sm,fill=(180,198,210));c.save(P/'04-Placement-review.jpg',quality=93)
