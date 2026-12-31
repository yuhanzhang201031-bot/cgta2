from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import hashlib,json
P=Path(__file__).resolve().parent;R=P.parent;old=R/'PA-1231-terrace-art'
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def sheet(items,filename,title):
 w,h=570,390;rows=(len(items)+1)//2;im=Image.new('RGB',(w*2,h*rows+42),(25,33,42));dr=ImageDraw.Draw(im);dr.text((10,8),title,font=font,fill=(235,238,234))
 for i,(fp,lab)in enumerate(items):
  a=Image.open(fp).convert('RGB');a.thumbnail((w-16,h-37),Image.Resampling.LANCZOS);x=(i%2)*w;y=(i//2)*h+42;im.paste(a,(x+(w-a.width)//2,y+28));dr.text((x+12,y+5),lab,font=small,fill=(235,238,234))
 im.save(P/filename,quality=88,optimize=True)
names=['01-day.jpg','02-day.jpg','01-evening.jpg','02-evening.jpg']
sheet([(P/n,n.replace('.jpg',''))for n in ['01-day.jpg','01-evening.jpg','02-day.jpg','02-evening.jpg']],'05-Actual-two-camera-day-evening.jpg','Real Blender renders / two exact original cameras')
items=[]
for n in names:items.extend([(old/n,'PA155 original '+n.replace('.jpg','')),(P/n,'PA162 background layer '+n.replace('.jpg',''))])
sheet(items,'06-Original-and-background-comparison.jpg','Matched original cameras / only background composition added')
