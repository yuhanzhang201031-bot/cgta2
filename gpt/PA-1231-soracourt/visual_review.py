from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
imgs=[Image.open(P/n).convert('RGB') for n in ('revision-old/01-before-crowned-side-fix.jpg','01-Near-day.jpg','revision-old/06-before-sign-fix.jpg','06-Entry.jpg')]
# Crop from actual full rendered images of old and final side and entry.
# Entry cameras differ, so those views are labeled visual-only rather than a fixed-camera comparison.
c=Image.new('RGB',(1320,1070),(21,28,37));d=ImageDraw.Draw(c);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for j,i in enumerate(imgs[:2]):
 crop=i.crop((367,105,720,595)).resize((460,639),Image.Resampling.LANCZOS);x=14+j*474;c.paste(crop,(x,42));d.text((x,10),['Before: blank side','After: inset side bays'][j],font=font,fill='white')
for j,i in enumerate(imgs[2:]):
 thumb=i.resize((354,227),Image.Resampling.LANCZOS);x=961;y=66+j*320;c.paste(thumb,(x,y));d.text((x,y-29),['Before: label hidden','After: label visible'][j],font=small,fill='white')
d.text((14,709),'Actual Blender images. Left pair same camera, right pair different entry camera.',font=font,fill=(187,204,217))
d.text((14,750),'Review: add exposed high-side windows and cedar return accents; restore visible label and corner stones.',font=small,fill=(187,204,217))
for j,n in enumerate(['revision-old/01-before-final-corner-fill.jpg','01-Near-day.jpg']):
 i=Image.open(P/n).convert('RGB');crop=i.crop((625,1110,668,1264)).resize((72,257),Image.Resampling.LANCZOS);x=14+138*j;c.paste(crop,(x,800));d.text((x,777),['Corner before','Corner after'][j],font=small,fill='white')
d.text((310,845),'Detail check: extend corner stone through the minor upper seam.',font=font,fill=(219,229,235))
d.text((310,880),'These are enlarged crops of actual final and intermediate portrait renders.',font=small,fill=(167,185,204))
c.save(P/'08-Visual-review-comparison.jpg',quality=93)
