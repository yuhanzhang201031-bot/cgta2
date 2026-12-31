from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
W=800;H=545
out=Image.new('RGB',(2*W+36,H+90),(23,29,36));d=ImageDraw.Draw(out);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',21)
for j,(name,label) in enumerate([('01-Old-Courtyard-near.jpg','DAY / NEAR COURTYARD'),('02-Old-Courtyard-bluehour.jpg','BLUE HOUR / MEDIUM')]):
 i=Image.open(P/name).convert('RGB');i.thumbnail((W,H),Image.Resampling.LANCZOS);x=12+j*(W+12);d.text((x,11),label,font=font,fill=(241,244,248));out.paste(i,(x,44))
d.text((12,H+52),'Actual standalone Blender renders. No game, no new building count, no synthetic image retouch.',font=font,fill=(165,179,194));out.save(P/'05-Actual-Final-Contact.jpg',quality=93)
