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

G=json.loads((P/'geometry.json').read_text())
M={'geometry':G}
def cmp(a,b):
 common=(a[:,:,3]>.5)&(b[:,:,3]>.5);u=(a[:,:,3]>.5)|(b[:,:,3]>.5)
 l1,l2=[x[:,:,:3]@np.array([.2126,.7152,.0722]) for x in (a,b)]
 return {'IoU_pct':round(100*float(common.sum()/u.sum()),4),'lumaDeltaPct':round(float((l2[common].mean()/l1[common].mean()-1)*100),4),'meanAbsLumaDelta':round(float(abs(l1-l2)[common].mean()),5)}
def get(view,lod,night=False,old=False,emit=False):
 p=P/'baseline' if old else P
 if night:
  fname='Foldlight-'+lod+'-full'+('-emit-0001' if emit else '')+'.png'
  return read(p/'dusk'/('emission' if emit else 'renders')/fname)
 return read(p/'day'/'renders'/f'Foldlight-{lod}-{view}.png')
def sheet(groups,view,name):
 # each group is a row (label, images)
 w,h=(310,368) if view=='full' else (440,178)
 canvas=Image.new('RGB',(w*3+24,(h+48)*len(groups)+28),'#1d2831');d=ImageDraw.Draw(canvas);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
 d.text((10,7),'PA-7-v2 | controlled review '+name,fill='#e6eef5',font=font)
 for i,(rowlabel,imgs) in enumerate(groups):
  y=27+i*(h+48);d.text((10,y),rowlabel,fill='#dfebf6',font=font)
  for j,(arr,tag) in enumerate(zip(imgs,['unchanged near','old far','new far'])):
   raw=Image.fromarray((arr*255+.5).astype('uint8'),'RGBA');raw.thumbnail((w-7,h));bg=Image.new('RGBA',raw.size,'#78828b' if rowlabel.startswith('day') else '#131e2a');bg.alpha_composite(raw);canvas.paste(bg.convert('RGB'),(8+j*w+(w-bg.width)//2,y+42));d.text((10+j*w,y+20),tag,fill='#a4bbcc',font=font)
 canvas.save(P/('comparison-'+name+'.jpg'),quality=93,subsampling=0)
day=[]
for v in ['full','entrance']:
 a=get(v,'near');b=get(v,'far',old=True);c=get(v,'far');orig=get(v,'near',old=True)
 M['day_'+v]={'old':cmp(a,b),'new':cmp(a,c),'near_rerender_L1':float(abs(a-orig).mean())}
 day.append((f'day {v}',[a,b,c]))
 sheet([day[-1]],v,'day-'+v)
a=get('full','near',night=True);b=get('full','far',night=True,old=True);c=get('full','far',night=True)
ea=get('full','near',night=True,emit=True);eb=get('full','far',night=True,old=True,emit=True);ec=get('full','far',night=True,emit=True)
M['dusk']={'old':stats(a,b,ea,eb),'new':stats(a,c,ea,ec),'near_rerender_L1':float(abs(a-get('full','near',night=True,old=True)).mean()),'near_emit_image_rerender_L1':float(abs(ea-get('full','near',night=True,old=True,emit=True)).mean())}
sheet([('dusk combined',[a,b,c]),('direct emission',[ea,eb,ec])],'full','dusk')
(P/'evaluation.json').write_text(json.dumps(M,ensure_ascii=False,indent=2))
print(json.dumps(M,indent=2))
