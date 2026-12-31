from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).parent;W=650;H=419
out=Image.new('RGB',(W*2+36,H+85),(23,30,38));d=ImageDraw.Draw(out);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
for j,(name,t) in enumerate([('revision-old/01-Near-day.jpg','INTERMEDIATE - colored door panels'),('01-Near-day.jpg','FINAL - timber inset panels')]):
 i=Image.open(P/name).convert('RGB');x=12+j*(W+12);d.text((x,10),t,font=f,fill=(242,244,246));out.paste(i.resize((W,H),Image.Resampling.LANCZOS),(x,40))
d.text((12,H+48),'Actual paired Blender renders; unchanged camera and lighting.',font=f,fill=(167,178,188));out.save(P/'07-Intermediate-review.jpg',quality=94)
