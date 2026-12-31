from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import hashlib,json
P=Path(__file__).resolve().parent
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',21);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
def montage(items,name,title):
 w,h=630,445;a=Image.new('RGB',(2*w,2*h+42),(25,33,42));d=ImageDraw.Draw(a);d.text((12,8),title,font=font,fill=(235,237,232))
 for i,(f,lab)in enumerate(items):
  im=Image.open(P/f).convert('RGB');im.thumbnail((w-20,h-40),Image.Resampling.LANCZOS);x=(i%2)*w;y=(i//2)*h+42;a.paste(im,(x+(w-im.width)//2,y+29));d.text((x+12,y+4),lab,font=small,fill=(235,237,232))
 a.save(P/name,quality=88,optimize=True)
montage([('01-day.jpg','01 overview / day'),('01-evening.jpg','01 overview / evening'),('02-day.jpg','02 lower art courtyard / day'),('02-evening.jpg','02 lower art courtyard / evening')],
'05-Actual-day-evening-review.jpg','Same art scene | two actual day/evening matched camera pairs')
montage([('preview-01.jpg','Rejected first overview'),('01-day.jpg','Final overview (new framing)'),('preview-02.jpg','Rejected first lower view - floating timber silhouettes'),('02-day.jpg','Final lower view (new framing)')],
'06-Initial-to-final-art-review.jpg','Actual artistic scene revisions | first staging and final, not fixed camera')
