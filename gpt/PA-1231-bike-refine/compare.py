from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
a,b=[Image.open(P/n).convert('RGB') for n in ['01-Original-bike-close.jpg','02-Revised-bike-close.jpg']];assert a.size==b.size==(1320,880)
c=Image.new('RGB',(1544,604),(21,28,37));d=ImageDraw.Draw(c);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',25);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',18)
for j,i in enumerate([a,b]):
 x=10+j*769;d.text((x,8),['ORIGINAL PA73 / BLOCKY BODY','REVISED PA80 / ROUNDED COMMUTER BODY'][j],font=f,fill='white');c.paste(i.resize((759,506),Image.Resampling.LANCZOS),(x,44))
d.text((10,561),'Same camera and light, actual Blender render images. Rack hoops hidden in both detail views only.',font=sm,fill=(183,200,211))
d.text((10,584),'Original tires, rims, spokes, axle stubs, concrete pad and other props retained. Full context separately shown.',font=sm,fill=(183,200,211));c.save(P/'04-Fixed-camera-before-after.jpg',quality=94)
