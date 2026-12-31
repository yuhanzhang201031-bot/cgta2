from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,hashlib
from pathlib import Path
P=Path(__file__).resolve().parent
NAMES=['Rill','Loom','Aster','Harbor']
def read(q):return np.array(Image.open(q).convert('RGBA'),dtype=np.float32)/255
def get(n,l,v):return read(P/v/(n+'-'+l+'.png'))
def emit(n,l):return read(P/'emission'/(n+'-'+l+'-emit-0001.png'))
def compare(n,v):
 a,b=[get(n,l,v) for l in ['near','far']];x,y=a[:,:,3]>.5,b[:,:,3]>.5;u=x|y;c=x&y;L=lambda p:p[:,:,:3]@np.array([.2126,.7152,.0722])
 s,t=L(a),L(b)
 o={'silhouetteIoU_pct':round(float(c.sum()/u.sum()*100),4),'lumaChangePct':round(float((t[c].mean()/s[c].mean()-1)*100),4),'absLumaDelta':round(float(abs(s-t)[c].mean()),5)}
 if v=='dusk':
  ea,eb=[emit(n,l) for l in ['near','far']]
  m=(ea[:,:,:3].max(axis=2)>.12)&x;n2=(eb[:,:,:3].max(axis=2)>.12)&y
  o['emitMaskThreshold']=.12;o['emitAreaDeltaPct']=round(float((n2.sum()/m.sum()-1)*100),4) if m.sum() else None
  o['emitIoU_pct']=round(float((m&n2).sum()/(m|n2).sum()*100),4) if (m|n2).sum() else None
  o['emitPixels']=[int(m.sum()),int(n2.sum())]
 return o
orig={m['name']:m['near'] for m in json.loads((P/'baseline-near-validation.json').read_text())['modules']}
M=json.loads((P/'geometry.json').read_text())
for n in NAMES:
 a,b=M[n]['near'],M[n]['far'];assert a['sha256']==orig[n]['sha256'] and a['bytes']==orig[n]['bytes'];assert not b['externalURI']
 M[n]['nearIdenticalToPA39']=True;M[n]['nearFarBoundsMaxDelta']=max(abs(x-y) for u,v in zip(a['bounds'],b['bounds']) for x,y in zip(u,v))
 assert M[n]['nearFarBoundsMaxDelta']<.001
 M[n]['reductionPct']=round((1-b['triangles']/a['triangles'])*100,4)
 for v in ['day','dusk']:M[n][v]=compare(n,v)
M['Row']={v:compare('Row',v) for v in ['day','dusk']}
# Adjacent module bounding-width checks for both independently rendered rows.
for lod in ['near','far']:
 A=json.loads((P/('row-'+lod+'.json')).read_text())
 M['Row'][lod+'-tile-seams']=[round(float(y['bounds'][0][0]-x['bounds'][1][0]),8) for x,y in zip(A,A[1:])]
 assert max(abs(i) for i in M['Row'][lod+'-tile-seams'])<.001
(P/'evaluation.json').write_text(json.dumps(M,ensure_ascii=False,indent=2))
def contact(v):
 rows=NAMES if v!='Row' else ['day','dusk'];w,h=(280,310) if v!='Row' else (680,410)
 C=Image.new('RGB',(2*w+20,len(rows)*(h+58)+35),'#19232b');d=ImageDraw.Draw(C);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
 d.text((10,8),'RowShops LOD comparison | '+v,fill='#dce9e7',font=f)
 for i,n in enumerate(rows):
  y=33+i*(h+58)
  if v=='Row':
   mode=n;n='Row';q=M['Row'][mode];label=f'{mode} | silhouette {q["silhouetteIoU_pct"]}% | luma {q["lumaChangePct"]}%'
  elif v=='emit':
   mode='dusk';q=M[n]['dusk'];label=f'{n} | direct emit area Δ {q["emitAreaDeltaPct"]}% | overlap {q["emitIoU_pct"]}%'
  else:
   mode=v;q=M[n][v];label=f'{n} | silhouette {q["silhouetteIoU_pct"]}% | luma {q["lumaChangePct"]}%'
  d.text((10,y+4),label,fill='#dae9f4',font=f)
  for j,l in enumerate(['near','far']):
   a=emit(n,l) if v=='emit' else get(n,l,mode)
   im=Image.fromarray((a*255+.5).astype('uint8'),'RGBA');im.thumbnail((w-8,h));bg=Image.new('RGBA',im.size,'#07090c' if v=='emit' else '#141f30' if mode=='dusk' else '#929ea6');bg.alpha_composite(im);C.paste(bg.convert('RGB'),(7+j*w+(w-bg.width)//2,y+43))
   lab=l if n=='Row' else f'{l} {M[n][l]["triangles"]} triangles'
   d.text((10+j*w,y+22),lab,fill='#b8cdd7',font=f)
 C.save(P/('contact-'+v+'.jpg'),quality=93,subsampling=0)
for v in ['day','dusk','emit','Row']:contact(v)
for k in NAMES:print(k,M[k]['reductionPct'],M[k]['day'],M[k]['dusk'])
print(M['Row'])
