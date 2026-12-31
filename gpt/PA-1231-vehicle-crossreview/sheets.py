from pathlib import Path
from PIL import Image,ImageDraw
import hashlib,json
P=Path(__file__).resolve().parent;R=P/'renders';h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
# Match scale within all views. Labels are display annotations, not part of the real rendered images.
w,hh=1200,675;canvas=Image.new('RGB',(2*w,2*(hh+31)),(22,30,42));d=ImageDraw.Draw(canvas)
rows=[('near-front','far-front'),('near-rear','far-rear')]
for j,row in enumerate(rows):
 for i,key in enumerate(row):
  x=i*w;y=j*(hh+31);d.text((x+12,y+9),key+' | identical scale, actual render',fill=(248,248,248));img=Image.open(R/f'{key}.jpg').convert('RGB').resize((w,hh),Image.Resampling.LANCZOS);canvas.paste(img,(x,y+31))
canvas.save(P/'三车同尺度近远-四张实渲.jpg',quality=92,subsampling=0)
# Cropped actual image pixels; use the exact same crop rectangles and display magnification for each pair.
items=[('Bus: wheel arch / cabin trim','front',(400,405,700,690)),('Bus: front bumper colour','front',(140,634,380,747)),('Bus: rear grille vs flat panel','rear',(1240,720,1518,889)),('Microvan: white rear window rectangle','rear',(285,380,525,581))]
W=640;H=510;im=Image.new('RGB',(2*W,len(items)*H),(20,28,40));draw=ImageDraw.Draw(im)
for j,(title,view,xy) in enumerate(items):
 for i,l in enumerate(('near','far')):
  cr=Image.open(R/f'{l}-{view}.jpg').convert('RGB').crop(xy);cw,ch=cr.size;fac=min((W-25)/cw,(H-44)/ch);cr=cr.resize((int(cw*fac),int(ch*fac)),Image.Resampling.NEAREST)
  x=i*W;y=j*H;draw.text((x+9,y+10),f'{title} / {l} | crop magnified, not extra detail',fill=(248,248,248));im.paste(cr,(x+(W-cr.width)//2,y+37+(H-37-cr.height)//2))
im.save(P/'当前缺陷实渲裁片.jpg',quality=91,subsampling=0)
(P/'实渲_SHA.json').write_text(json.dumps({p.name:h(p) for p in R.glob('*.jpg') if not p.name.startswith('preview')},indent=2))
