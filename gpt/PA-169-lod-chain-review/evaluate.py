"""Read-only comparison of per-tier exterior masks, native material semantics, and actual renders."""
import json, math, hashlib, collections, csv, re
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
DIR=Path(__file__).resolve().parent
p=json.loads((DIR/'source-proof.json').read_text())
g=json.loads((DIR/'blender-audit.json').read_text())
ms=np.load(DIR/'outer-masks.npz')
assert len(p['models'])==len(g['records'])==16
models={(r['identity'],r['tier']):r for r in p['models']}
geom={(r['identity'],r['tier']):r for r in g['records']}
def canon_name(n):return re.sub(r'\.\d{3}$','',n)
def mapm(x):
 mats=x['metadata']['materialDefinitions']
 mm={canon_name(m['name']):m for m in mats}
 assert len(mm)==len(mats),(len(mm),len(mats))
 return mm
def equiv(a,b,tol=1e-6):
 if isinstance(a,dict) and isinstance(b,dict):return a.keys()==b.keys() and all(equiv(a[k],b[k],tol) for k in a)
 if isinstance(a,list) and isinstance(b,list):return len(a)==len(b) and all(equiv(x,y,tol) for x,y in zip(a,b))
 if isinstance(a,(float,int)) and isinstance(b,(float,int)):return abs(a-b)<=tol
 return a==b
def norm(m):return {k:v for k,v in m['normalized'].items() if k!='name'}
def iou(a,b):
 u=np.count_nonzero(a|b);return 100*np.count_nonzero(a&b)/u if u else None
def change(a,b):return (100*(b-a)/a) if a else None
def cmp(ident,ta,tb):
 aa=models[ident,ta];bb=models[ident,tb];a=geom[ident,ta]['reimport'];b=geom[ident,tb]['reimport']
 mm,nn=mapm(aa),mapm(bb)
 shared=sorted(mm.keys()&nn.keys())
 real=[k for k in shared if not equiv(norm(mm[k]),norm(nn[k]))]
 precision=[k for k in shared if not real.count(k) and mm[k]['normalizedSHA']!=nn[k]['normalizedSHA']]
 compare={'identity':ident,'from':ta,'to':tb,'triangles':[a['triangles'],b['triangles']],'trianglePercent':change(a['triangles'],b['triangles']),'bytePercent':change(aa['bytes'],bb['bytes']),'boundsMaxAbsDiff':float(np.max(np.abs(np.array(a['bounds'])-np.array(b['bounds'])))),
 'sourceMaterialCounts':[len(mm),len(nn)],'importSlotCounts':[a['materialSlots'],b['materialSlots']],
 'materialRemoved':sorted(mm.keys()-nn.keys()),'materialAdded':sorted(nn.keys()-mm.keys()),
 'unchangedWithinTolerance':len(shared)-len(real),'renamedOrRoundingOnly':precision,
 'materialChangedMeaningfully':{k:{'from':norm(mm[k]),'to':norm(nn[k])} for k in real},
 'nativeGlassOrWindowAlphaPerMaterial':{k:{'from':[mm[k]['alphaMode'],mm[k]['alphaBase'],mm[k]['transmission']],'to':[nn[k]['alphaMode'],nn[k]['alphaBase'],nn[k]['transmission']]} for k in shared if any(s in k.lower() for s in ['glass','glaz','pane','window','interior shade','dusk ','interior'])},
 'embeddedImagesRemoved':sorted({x['sha256'] for x in aa['metadata']['imageSHA256']}-{x['sha256'] for x in bb['metadata']['imageSHA256']}),
 'embeddedImagesAdded':sorted({x['sha256'] for x in bb['metadata']['imageSHA256']}-{x['sha256'] for x in aa['metadata']['imageSHA256']}),
 'projection':{},'renders':[]}
 for v in ['front-oblique','opposite-oblique']:
  x=ms[f'{ident}_{ta}_{v}'];y=ms[f'{ident}_{tb}_{v}']
  assert x.shape==y.shape==(250,250)
  compare['projection'][v]={}
  for label,bit in [('outer',1),('namedWindow',2),('nativeEmission',4)]:
   ma=(x&bit)>0;mb=(y&bit)>0;na=int(ma.sum());nb=int(mb.sum())
   compare['projection'][v][label]={'fromPixels':na,'toPixels':nb,'areaChangePercent':change(na,nb),'IoUPercent':iou(ma,mb)}
 for rr in geom[ident,ta].get('renders',[]):
  ss=next((r for r in geom[ident,tb].get('renders',[]) if r['mode']==rr['mode']),None)
  if ss is None:continue
  assert rr['cameraPosition']==ss['cameraPosition'] and rr['cameraRotationEuler']==ss['cameraRotationEuler'] and rr['orthoScale']==ss['orthoScale']
  a_img,b_img=[np.asarray(Image.open(DIR/q['image']).convert('RGBA')).astype(float) for q in (rr,ss)]
  a_mask,b_mask=[q[:,:,3]>=128 for q in (a_img,b_img)];mask=a_mask & b_mask
  lum1,lum2=[np.sum(q[:,:,:3]*[.2126,.7152,.0722],2) for q in (a_img,b_img)]
  mean1=float(lum1[mask].mean());mean2=float(lum2[mask].mean())
  compare['renders'].append({'mode':rr['mode'],'from':rr['image'],'to':ss['image'],'pixelAlphaIoUPercent':iou(a_mask,b_mask),'commonCoveragePixels':int(mask.sum()),'encodedGreyMean':[mean1,mean2],
   'encodedGreyMeanChangePercent':change(mean1,mean2),'encodedGreyMAE':float(np.abs(lum1[mask]-lum2[mask]).mean()),'knownLimitations':'A single static camera, 24 samples, no denoising. Native materials, not physical photometry, not dynamic transition/frame rate.'})
 return compare
records=[]
for i in [x['id'] for x in json.loads((DIR/'config.json').read_text())['buildings']]:
 for a,b in [('near','mid'),('mid','far'),('near','far')]:records.append(cmp(i,a,b))
 if i=='foldlight':records.append(cmp(i,'near','rejected-old-far'))
(DIR/'comparisons.json').write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
with (DIR/'tier-chain.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['楼身份','名称','档位','三角','网格对象','实际材质槽','材质定义','内嵌图像','非OPAQUE材质数','transmission>0材质数','GLB字节','原包','原成员','sha256'])
 for key,r in models.items():
  s=geom[key]['reimport'];m=r['metadata']['materialDefinitions']
  w.writerow([r['identity'],r['title'],r['tier'],s['triangles'],s['meshObjects'],s['materialSlots'],len(m),len(r['metadata']['imageSHA256']),sum(x['alphaMode']!='OPAQUE' for x in m),sum(x['transmission']>0 for x in m),r['bytes'],r['archive'],r['member'],r['sha256']])
# New static photos only; old source images are indexed, not copied.
for identity,tiers in [('foldlight',['near','mid','far','rejected-old-far']),('helioarc',['near','mid','far'])]:
 w,h=360,400
 panel=Image.new('RGB',(w*len(tiers), (h+35)*2+24),(24,33,45));d=ImageDraw.Draw(panel)
 for j,label in enumerate(['day','dusk']):
  for i,t in enumerate(tiers):
   image=Image.open(DIR/'renders'/f'{identity}-{t}-{label}.png').convert('RGBA')
   bg=Image.new('RGBA',image.size,(190,201,213,255) if label=='day' else (25,33,49,255));bg.alpha_composite(image)
   y=j*(h+35)+24
   panel.paste(bg.convert('RGB'),(i*w,y))
   d.text((i*w+10,y+h+8),f'{t} | {label}',fill=(222,228,238))
 d.text((10,6),f'{identity}: actual independent GLB renders / fixed camera / no material changes',fill=(222,228,238))
 panel.save(DIR/f'{identity}-actual-render-contact.jpg',quality=90,optimize=True)
for c in records:
 print(c['identity'],c['from'],c['to'],round(c['trianglePercent'],2),'bounds', round(c['boundsMaxAbsDiff'],8),'material',list(c['materialChangedMeaningfully']),
 [(k,round(v['outer']['IoUPercent'],3),round(v['namedWindow']['areaChangePercent'],2),round(v['nativeEmission']['areaChangePercent'],2),round(v['namedWindow']['IoUPercent'],2),round(v['nativeEmission']['IoUPercent'],2)) for k,v in c['projection'].items()],
 [(r['mode'],round(r['encodedGreyMeanChangePercent'],2),round(r['encodedGreyMAE'],2)) for r in c['renders']])
