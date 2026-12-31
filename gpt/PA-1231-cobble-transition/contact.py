from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
P=Path(__file__).resolve().parent
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20);W=640;H=425
choices=[('revision-initial/01-Transition-close.jpg','INITIAL / PALE STONE & HIGHER EDGE'),('01-Transition-close.jpg','FINAL / WARMER DAMP ART EDGE'),('revision-initial/02-Transition-medium.jpg','INITIAL / UNUSED REAR SAMPLE EDGE'),('02-Transition-medium.jpg','FINAL / SHORTER ORGANIC PROFILE')]
out=Image.new('RGB',(2*W+36,2*(H+45)+24),(25,32,40));d=ImageDraw.Draw(out)
for j,(n,t) in enumerate(choices):
 x=12+j%2*(W+12);y=12+j//2*(H+45);d.text((x,y),t,font=font,fill=(237,242,248))
 im=Image.open(P/n).convert('RGB');im.thumbnail((W,H),Image.Resampling.LANCZOS);out.paste(im,(x,y+29))
d.text((12,2*(H+45)+2),'Actual distinct-camera art review renders; no synthetic retouch, no fixed-camera quantitative claim.',font=font,fill=(167,181,194));out.save(P/'03-Actual-transition-review.jpg',quality=94)
