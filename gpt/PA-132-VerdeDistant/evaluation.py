from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import numpy as np,json,hashlib
P=Path(__file__).resolve().parent
def read(f): return np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)/255
def stats(x,y,z1,z2):
 a,b=x[:,:,3]>.5,y[:,:,3]>.5;common=a&b;union=a|b;lum=lambda q:q[:,:,:3]@np.array([.2126,.7152,.0722]);l1,l2=lum(x),lum(y)
 def one(e,f):
  # material-emission render pass. Ignore weak antialias fringes and transparent background.
  m=(np.max(e[:,:,:3],axis=2)>.12)&(f[:,:,3]>.5)
  return m
 m1,m2=one(z1,x),one(z2,y)
 d={'silhouetteIoU_pct':round(float(common.sum()/union.sum()*100),4),'meanLumaNear':round(float(l1[common].mean()),5),'meanLumaFar':round(float(l2[common].mean()),5),'lumaChangePct':round(float((l2[common].mean()/l1[common].mean()-1)*100),4),'absLumaDelta':round(float(abs(l1-l2)[common].mean()),5),'emitMaskThreshold':.12}
 st,en=np.where(union.any(axis=1))[0][[0,-1]];base=st+round((en-st+1)*.80)
 d['emit_by_projection_region']={}
 for n,sl in [('all',slice(st,en+1)),('upper80pct',slice(st,base)),('base20pct',slice(base,en+1))]:
  u,v=m1[sl,:],m2[sl,:];s=int(u.sum());t=int(v.sum());ints=int((u&v).sum());un=int((u|v).sum())
  d['emit_by_projection_region'][n]={'near_px':s,'far_px':t,'areaChangePct':round((t/s-1)*100,3) if s else None,'maskIoU_pct':round(100*ints/un,3) if un else None}
 return d

G=json.loads((P/'DistantCheck.json').read_text())
F=G['far'];N=G['near'];G['reductionPct']=round(100*(1-F['triangles']/N['triangles']),3)
def read_pair(view,emit=False):
 return [read(P/('emission' if emit else 'renders')/(f'DistantCheck-{lod}-{view}'+('-emit-0001' if emit else '')+'.png')) for lod in ['near','far']]
def simple(a,b):
 common=(a[:,:,3]>.5)&(b[:,:,3]>.5);u=(a[:,:,3]>.5)|(b[:,:,3]>.5)
 l1,l2=[x[:,:,:3]@np.array([.2126,.7152,.0722]) for x in (a,b)]
 return {'IoU_pct':round(100*float(common.sum()/u.sum()),4),'lumaDeltaPct':round(float((l2[common].mean()/l1[common].mean()-1)*100),4),'meanAbsLumaDelta':round(float(abs(l1-l2)[common].mean()),5)}
G['outside']=simple(*read_pair('outside'));G['day']=simple(*read_pair('day'));G['entrance']=simple(*read_pair('entrance'));G['dusk']=stats(*read_pair('dusk'),*read_pair('dusk',True))
def panels(name,views,w,h):
 C=Image.new('RGB',(2*w+24,len(views)*(h+50)+30),'#18242b');d=ImageDraw.Draw(C);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
 d.text((10,7),'VERDE CORNER OLD FAR vs DISTANT | old far / distant | matched camera and exposure',font=font,fill='#dbe8ec')
 for i,(view,emit) in enumerate(views):
  y=29+i*(h+50);d.text((10,y+5),view+(' direct emission' if emit else '')+' | actual Cycles render',font=font,fill='#dbe9f2')
  for j,(arr,tag) in enumerate(zip(read_pair(view,emit),['near','far'])):
   raw=Image.fromarray((arr*255+.5).astype('uint8'),'RGBA');raw.thumbnail((w-7,h));bg=Image.new('RGBA',raw.size,'#111c2c' if view=='dusk' else '#79858c');bg.alpha_composite(raw);C.paste(bg.convert('RGB'),(8+j*w+(w-bg.width)//2,y+42));d.text((10+j*w,y+23),('old far' if tag=='near' else 'distant')+' / '+str(G[tag]['triangles'])+' triangles',font=font,fill='#b9ccd5')
 C.save(P/('comparison-'+name+'.jpg'),quality=94,subsampling=0)
panels('exterior',[('day',False),('dusk',False),('dusk',True)],430,373)
panels('entrance',[('entrance',False)],500,252)
panels('outside',[('outside',False)],420,364)
(P/'evaluation.json').write_text(json.dumps(G,indent=2,ensure_ascii=False))
print(json.dumps(G,indent=2))
