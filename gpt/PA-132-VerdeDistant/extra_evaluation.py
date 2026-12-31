import json,hashlib,zipfile,io
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
P=Path(__file__).resolve().parent
def image(p):return np.asarray(Image.open(p).convert('RGBA'),dtype=np.float32)/255
a,b=[image(P/'renders'/f'DistantCheck-{x}-outside-dusk.png') for x in ['near','far']]
e,f=[image(P/'emission'/f'DistantCheck-{x}-outside-dusk-emit-0001.png') for x in ['near','far']]
m,n=a[:,:,3]>.5,b[:,:,3]>.5;u=m&n;lum=lambda x:x[:,:,:3]@np.array([.2126,.7152,.0722]);l,k=lum(a),lum(b);u1=(e[:,:,:3].max(axis=2)>.12)&m;u2=(f[:,:,:3].max(axis=2)>.12)&n
r=dict(silhouetteIoU=float(100*u.sum()/(m|n).sum()),lumaDeltaPct=float(100*(k[u].mean()/l[u].mean()-1)),emitAreaNear=int(u1.sum()),emitAreaFar=int(u2.sum()),emitAreaDeltaPct=float(100*(u2.sum()/u1.sum()-1)),emitIoU=float(100*(u1&u2).sum()/(u1|u2).sum()))
(P/'outside-dusk-evaluation.json').write_text(json.dumps(r,indent=2))
sha=lambda b:hashlib.sha256(b).hexdigest()
d=json.load(open(P/'dependency.json'));source=P.parent/d['archive'];assert sha(source.read_bytes())==d['zip_sha']
check=[]
with zipfile.ZipFile(source) as z:
 assert z.testzip() is None
 for mode in ['day','dusk','outside','entrance']:
  n=f'renders/VerdeCorner-far-{mode}.png';raw=z.read(n);new=(P/'renders'/f'DistantCheck-near-{mode}.png').read_bytes()
  a=np.asarray(Image.open(io.BytesIO(raw)).convert('RGBA'));b=np.asarray(Image.open(io.BytesIO(new)).convert('RGBA'));assert np.array_equal(a,b)
  check.append(dict(originalMember=n,originalSHA=sha(raw),rerenderSHA=sha(new),pixelSHA=sha(a.tobytes()),pixelIdentical=True))
(P/'old-far-pixel-check.json').write_text(json.dumps(check,indent=2))
w,h=450,390;im=Image.new('RGB',(2*w+24,2*(h+45)+30),'#16232e');dr=ImageDraw.Draw(im);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
dr.text((10,6),'VERDE CORNER | opposing exterior dusk | actual Cycles',font=font,fill='#dbe7ef')
for j,lod in enumerate(['near','far']):
 for i,(sub,title) in enumerate([('renders','shaded dusk'),('emission','direct emission')]):
  y=28+i*(h+45);x=10+j*w;name=f'DistantCheck-{lod}-outside-dusk'+('-emit-0001' if sub=='emission' else '')+'.png';f=Image.open(P/sub/name).convert('RGBA');f.thumbnail((w-8,h));bg=Image.new('RGBA',f.size,'#121d2c');bg.alpha_composite(f)
  dr.text((x,y+5),('old far 41116' if lod=='near' else 'distant 28235')+' | '+title,font=font,fill='#dbe7ef');im.paste(bg.convert('RGB'),(x,y+28))
im.save(P/'comparison-outside-dusk.jpg',quality=93,subsampling=0)
print(r)
