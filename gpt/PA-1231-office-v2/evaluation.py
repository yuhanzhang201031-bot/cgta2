from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import numpy as np,json,hashlib
P=Path(__file__).resolve().parent
POLD=P/'baseline'
G=json.loads((P/'Arcstep.json').read_text())
O=json.loads((POLD/'metrics.json').read_text())['Arcstep']
assert G['near']['sha256']==O['near']['sha256']=='3c5720c8ecb22e791ab449fd4520a21eb48d1838f300cc54f64d7b652bdf83c6'
assert G['near']['bytes']==O['near']['bytes']
assert not G['far']['externalURI']
G['reduction_pct']=round(100*(1-G['far']['triangles']/G['near']['triangles']),3)
assert G['reduction_pct']>=45
for view in ['full','entrance']:
 def read(p):
  return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)/255
 def get(lod):
  return read(P/'renders'/f'Arcstep-{lod}-{view}.png')
 n=get('near');f=get('far')
 old=read(POLD/'renders'/f'Arcstep-far-{view}.png')
 orig=read(POLD/'renders'/f'Arcstep-near-{view}.png')
 assert n.shape==orig.shape
 G['near-rerender-'+view+'-pixelL1']=float(np.mean(abs(n-orig)))
 def comp(x,y):
  a,b=x[:,:,3]>.5,y[:,:,3]>.5;union=a|b;common=a&b;lum=lambda q:q[:,:,:3]@np.array([.2126,.7152,.0722]);l1,l2=lum(x),lum(y)
  z={'IoU_pct':round(float(common.sum()/union.sum()*100),4),'areaDeltaPct':round(float(100*(b.sum()/a.sum()-1)),4),'meanLumaNear':round(float(l1[common].mean()),5),'meanLumaFar':round(float(l2[common].mean()),5),'relMeanLumaPct':round(float((l2[common].mean()/l1[common].mean()-1)*100),4),'absLumaDelta':round(float(abs(l1-l2)[common].mean()),5)}
  if view=='full':
   st,en=np.where(union.any(axis=1))[0][[0,-1]];sl=slice(st,st+round((en-st+1)*.25));z['top25pctIoU_pct']=round(float(common[sl,:].sum()/union[sl,:].sum()*100),4)
  return z
 G[view]={'original_far':comp(n,old),'v2_far':comp(n,f)}
 w,h=(260,304) if view=='full' else (440,178)
 pic=Image.new('RGB',(3*w+20,h+70),'#212a31');d=ImageDraw.Draw(pic);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
 d.text((9,8),'PA-11-v2 | Arcstep controlled '+view+' | unchanged near to prior/new far',font=font,fill='#e4ecef')
 for i,(a,tag) in enumerate([(n,'near original'),(old,'far old'),(f,'far v2')]):
  q=Image.fromarray((a*255+.5).astype('uint8'),'RGBA');q.thumbnail((w-8,h));bg=Image.new('RGBA',q.size,'#919da6');bg.alpha_composite(q);pic.paste(bg.convert('RGB'),(8+i*w+(w-bg.width)//2,49));d.text((9+i*w,30),tag,font=font,fill='#d7e2e9')
 pic.save(P/f'comparison-{view}.jpg',quality=95,subsampling=0)
(P/'evaluation.json').write_text(json.dumps(G,ensure_ascii=False,indent=2))
print(json.dumps(G,indent=2,ensure_ascii=False))
