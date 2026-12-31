from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib,zipfile,io
P=Path(__file__).resolve().parent
G=json.load(open(P/'geometry.json'))
assert G['new']['sha256']==hashlib.sha256((P/'Vesper-Far-v2.glb').read_bytes()).hexdigest()
def read(view,lod,emit=False):
 return np.asarray(Image.open(P/('emission' if emit else 'renders')/(f'Vesper-{lod}-{view}'+('-emit-0001' if emit else '')+'.png')).convert('RGBA'),dtype=np.float32)/255
def met(a,b,e,f):
 n,m=a[:,:,3]>.5,b[:,:,3]>.5;common=n&m;union=n|m;lum=lambda x:x[:,:,:3]@np.array([.2126,.7152,.0722]);l,k=lum(a),lum(b)
 s=dict(silhouetteIoU_pct=float(100*common.sum()/union.sum()),nearLuma=float(l[common].mean()),otherLuma=float(k[common].mean()),lumaDeltaPct=float(100*(k[common].mean()/l[common].mean()-1)),meanAbsLuma=float(abs(l-k)[common].mean()))
 if e is not None:
  g=(e[:,:,:3].max(axis=2)>.12)&n;h=(f[:,:,:3].max(axis=2)>.12)&m
  st,en=np.where(union.any(axis=1))[0][[0,-1]];base=st+round((en-st+1)*.80)
  s['emit']={}
  for name,sl in [('all',slice(st,en+1)),('upper80pct',slice(st,base)),('base20pct',slice(base,en+1))]:
   a,b=g[sl,:],h[sl,:];p,q=int(a.sum()),int(b.sum());s['emit'][name]=dict(near_px=p,other_px=q,areaDeltaPct=(100*(q/p-1)) if p else None,IoU=100*int((a&b).sum())/int((a|b).sum()) if (a|b).sum() else None)
 return s
R={}
for view in ['day','dusk','back-dusk']:
 R[view]={}
 for lod in ['old','new']:
  R[view][lod]=met(read(view,'near'),read(view,lod),read(view,'near',True) if view!='day' else None,read(view,lod,True) if view!='day' else None)
# Historical PA27 source audit: reproduced old exact pixels using same actual 20spp old lighting. 
p=P.parent/'PA-27-dusk/PA-27-dusk-QA.zip';compare=[]
if p.exists():
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  for lod,oldlod in [('near','near'),('old','far')]:
   for folder,suffix in [('renders','.png'),('emission','-emit-0001.png')]:
    n=f'{folder}/Vesper-{oldlod}-full{suffix}'
    if n not in z.namelist(): continue
    a=np.asarray(Image.open(io.BytesIO(z.read(n))).convert('RGBA'));b=np.asarray(Image.open(P/folder/f'Vesper-{lod}-dusk{suffix}').convert('RGBA'));compare.append(dict(source=n,identical=bool(np.array_equal(a,b)),maxChannelDelta=int(np.max(np.abs(a.astype(int)-b.astype(int))))));assert np.array_equal(a,b)
R['historicalPixelCheck']=compare
(P/'evaluation.json').write_text(json.dumps(R,indent=2,ensure_ascii=False))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
for stem,views in [('day',[('day',False)]),('dusk',[('dusk',False),('dusk',True)]),('back-dusk',[('back-dusk',False),('back-dusk',True)])]:
 w,h=340,405;im=Image.new('RGB',(3*w+24,len(views)*(h+44)+30),'#202b35');dr=ImageDraw.Draw(im);dr.text((10,8),'VESPER | old near / old far / revised far | actual matched Cycles',font=font,fill='#e3ebf1')
 for i,(view,emit) in enumerate(views):
  y=29+i*(h+44);dr.text((10,y+2),view+(' direct emission' if emit else ' normal light'),font=font,fill='#e3ebf1')
  for j,lod in enumerate(['near','old','new']):
   x=8+j*w;p=P/('emission' if emit else 'renders')/(f'Vesper-{lod}-{view}'+('-emit-0001' if emit else '')+'.png');a=Image.open(p).convert('RGBA');a.thumbnail((w-9,h));bg=Image.new('RGBA',a.size,'#141f2f' if view!='day' else '#79868b');bg.alpha_composite(a)
   dr.text((x,y+21),lod+' / '+str(G[lod]['triangles'])+' triangles',font=font,fill='#c6d8e4');im.paste(bg.convert('RGB'),(x+(w-bg.width)//2,y+40))
 im.save(P/f'comparison-{stem}.jpg',quality=94,subsampling=0)
print(json.dumps(R,indent=2))
