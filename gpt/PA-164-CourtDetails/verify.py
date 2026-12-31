from pathlib import Path
import json,hashlib,zipfile,io,itertools
from PIL import Image,ImageFilter,ImageDraw
import numpy as np
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output'
sha=lambda b:hashlib.sha256(b).hexdigest()
ref=json.loads((P/'base158-reference.json').read_text());base=R/ref['archive'];assert sha(base.read_bytes())==ref['archiveSHA256']
deps=json.loads((P/'detail-dependencies.json').read_text());check=[]
for q in deps:
 p=R/q['archive'];assert p.stat().st_size==q['archiveBytes']and sha(p.read_bytes())==q['archiveSHA']
 with zipfile.ZipFile(p)as z:
  assert z.testzip()is None
  for r in q['items']:
   b=z.read(r['member']);assert len(b)==r['bytes']and sha(b)==r['sha256']
  for r in q['docs']:
   b=z.read(r['member']);assert len(b)==r['bytes']and sha(b)==r['sha256']and b==(P/r['file']).read_bytes()
 check.append({'key':q['key'],'sourceSHA':q['archiveSHA'],'exactAssetMembers':len(q['items']),'exactRightsMembers':len(q['docs'])})
proof=json.loads((O/'detail-proof.json').read_text());assert proof['originalOtherStateExact']and proof['originalWorldAndCamerasExact']and proof['intentionalMaterialOverride']['actualAttachRevertTest']
assert max(x['contactResidual']for x in proof['newVisualInstances'])<.00002
basegeo=json.loads((O/'geometry-proof.json').read_text())
baseoverlay=json.loads((O/'overlay-proof.json').read_text())
oldkeys=[x['key']for x in basegeo['buildings']];bgkeys=['back-library','back-meridian','back-oriel','back-ridge','back-ground','back-sky']
newkeys=['detail-cafe-near','detail-cafe-far','detail-bin','detail-rack','detail-grate','detail-treepit']
names=['01-skyline-day','02-skyline-dusk','03-street-day','04-street-dusk']
def load(b,mode='RGB'):return np.asarray(Image.open(io.BytesIO(b)).convert(mode))
def erode(m,size=5):return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MinFilter(size)))>127
def luma(x):return x.astype(float)@np.array([.2126,.7152,.0722])
def measure(A,B,m):
 if not m.any():return None
 a=A[m].astype(float);b=B[m].astype(float);l0=luma(a).mean();l1=luma(b).mean();return {'pixels':len(a),'rgbMAE':float(np.abs(a-b).mean()),'meanBefore':float(l0),'meanAfter':float(l1),'encodedLumaRelativePercent':float((l1-l0)/l0*100)if l0 else None}
def maskbbox(m):
 y,x=np.where(m);return [int(x.min()),int(y.min()),int(x.max())+1,int(y.max())+1]if len(x) else None
records=[];crop_images=[]
contact=Image.new('RGB',(1440,1900),(28,34,40));dr=ImageDraw.Draw(contact)
with zipfile.ZipFile(base)as z:
 assert z.testzip()is None and sha(z.read('build_with_overlay.py'))==ref['baseBuildSHA256']and sha(z.read('backdrop.py'))==ref['baseBackdropSHA256']and sha(z.read('output/verification.json'))==ref['baseVerificationSHA256']
 assert basegeo==json.loads(z.read('output/geometry-proof.json'))
 assert baseoverlay==json.loads(z.read('output/overlay-proof.json'))
 for r in ref['evidence']:
  b=z.read(r['member']);assert sha(b)==r['sha256']and len(b)==r['bytes']
 for i,name in enumerate(names):
  old=z.read('output/'+name+'.png');new=(O/(name+'.png')).read_bytes();A=load(old);B=load(new);assert A.shape==B.shape
  H,W=A.shape[:2];allold=np.zeros((H,W),bool);allbg=np.zeros((H,W),bool);oldrows=[];bgrows=[];newrows=[];actualNewMasks={}
  for k in oldkeys+bgkeys:
   a=load(z.read('output/'+name+'-id-'+k+'-0001.png'),'L')>127;b=load((O/(name+'-id-'+k+'-0001.png')).read_bytes(),'L')>127;u=(a|b).sum()
   q={'key':k,'oldPixels':int(a.sum()),'newPixels':int(b.sum()),'iouPercent':float((a&b).sum()/u*100)if u else None}
   if k in oldkeys:oldrows.append(q);allold|=a&b
   else:bgrows.append(q);allbg|=a&b
  for k in newkeys:
   b=(O/(name+'-id-'+k+'-0001.png')).read_bytes();m=load(b,'L')>127;actualNewMasks[k]=m
   newrows.append({'key':k,'pixels':int(m.sum()),'fractionPercent':m.mean()*100,'bbox':maskbbox(m),'sha256':sha(b)})
  # Near objects were deliberately allowed real shadows/reflection, but do not alter building body/state.
  interior=measure(A,B,erode(allold,7));background=measure(A,B,erode(allbg,7))
  rows={'name':name,'size':[W,H],'beforeSHA':sha(old),'afterSHA':sha(new),'originalBuildingMasks':oldrows,'originalBackdropMasks':bgrows,'originalBuildingInterior':interior,'originalBackdropInterior':background,'newActualDetailMasks':newrows}
  if name=='03-street-day':
   # Fixed central front section of the pre-existing paving, away from furniture. Grain may be subtle; never inflate evidence.
   x0,x1,y0,y1=420,1030,790,880
   m=np.zeros((H,W),bool);m[y0:y1,x0:x1]=True
   for a in actualNewMasks.values():m &= ~a
   def rms(a):
    q=luma(a[y0:y1,x0:x1]);im=Image.fromarray(np.clip(q,0,255).astype(np.uint8));blur=np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(float);return float(np.sqrt(np.mean((q-blur)**2)))
   rows['fixedPavingGrainCrop']={'boundsXYXY':[x0,y0,x1,y1],'actualRealRenderRGBAndLuma':measure(A,B,m),'fineResidualRMSBefore':rms(A),'fineResidualRMSAfter':rms(B),'note':'Actual encoded luma 1.2px blur residual (texture + render noise; not real roughness). Original geometry and seams remain. No separately generated close-up. '}
   for k in ('detail-cafe-near','detail-cafe-far','detail-rack','detail-treepit'):
    b=maskbbox(actualNewMasks[k])
    if b is None:continue
    if k=='detail-treepit':
     # Two subinstances can be far apart. Focus on old left foreground tree bed actually visible in same street image.
     b=maskbbox(actualNewMasks[k]& (np.indices((H,W))[1]<W*.35)) or b
    padx=32;pady=28;x0b=max(0,b[0]-padx);x1b=min(W,b[2]+padx);y0b=max(0,b[1]-pady);y1b=min(H,b[3]+pady)
    crop_images.append((k,A[y0b:y1b,x0b:x1b],B[y0b:y1b,x0b:x1b],[x0b,y0b,x1b,y1b]))
   crop_images.append(('grain',A[y0:y1,x0:x1],B[y0:y1,x0:x1],[x0,y0,x1,y1]))
  records.append(rows)
  for c,img in enumerate((A,B)):
   im=Image.fromarray(img);im.thumbnail((700,430),Image.Resampling.LANCZOS);x=10+720*c;y=30+i*470;contact.paste(im,(x+(700-im.width)//2,y));dr.text((x+4,y-20),name+(' BEFORE PA158' if c==0 else ' AFTER PA164'),fill='white')
 contact.save(O/'same-camera-before-after.jpg',quality=91)
 # Same pixel crops enlarged only for readability, labeled explicitly.
 sheet=Image.new('RGB',(1200,5*330),(27,34,40));d=ImageDraw.Draw(sheet)
 for i,(k,a,b,rect)in enumerate(crop_images):
  for j,v in enumerate((a,b)):
   im=Image.fromarray(v);sf=min(560/im.width,290/im.height);im=im.resize((max(1,round(im.width*sf)),max(1,round(im.height*sf))),Image.Resampling.LANCZOS)
   x=10+j*600;y=28+i*330;sheet.paste(im,(x+(560-im.width)//2,y));d.text((x,y-20),k+(' original'if j==0 else ' after')+' same crop '+str(rect),fill=(235,235,235))
 sheet.save(O/'detail-actual-crops.jpg',quality=93)
gates=[]
for r in records:
 min_old=min(x['iouPercent']for x in r['originalBuildingMasks']if x['iouPercent']is not None)
 min_bg=min(x['iouPercent']for x in r['originalBackdropMasks']if x['iouPercent']is not None)
 gates.append({'frame':r['name'],'minOriginalBuildingIoU':min_old,'minOriginalBackdropIoU':min_bg,'architectureRetained':min_old>=99.0,'backdropRetained':min_bg>=98.0,'originalBuildingMeanLumaWithin2Percent':abs(r['originalBuildingInterior']['encodedLumaRelativePercent'])<=2.0})
street=next(r for r in records if r['name']=='03-street-day');newVis={r['key']:r for r in street['newActualDetailMasks']};cafe=newVis['detail-cafe-near'];b=cafe['bbox']
detail_gates={'bothCafeGroupsVisible':newVis['detail-cafe-near']['pixels']>80 and newVis['detail-cafe-far']['pixels']>40,'nearCafeNotClipped':bool(b and min(b[0],b[1],street['size'][0]-b[2],street['size'][1]-b[3])>8),'treepitVisible':newVis['detail-treepit']['pixels']>40,'someOtherStreetFurnitureVisible':newVis['detail-bin']['pixels']>0 and newVis['detail-rack']['pixels']>0,'pavingMeanLumaWithin5Percent':abs(street['fixedPavingGrainCrop']['actualRealRenderRGBAndLuma']['encodedLumaRelativePercent'])<=5}
report={'scope':'Actual same camera static civilian decorative art. No real site/engineering, functional road/drain or game test.','oldPA158SHA':ref['archiveSHA256'],'originalGeometryAndBackdropProofExact':True,'originalOtherStateExact':True,'sourcesVerified':check,'proof':proof,'frames':records,'architectureAndBackdropGates':gates,'localDetailGates':detail_gates}
(O/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(gates,indent=2));print('DETAIL GATES',detail_gates);print('STREET DAY NEW VISIBLE',[(r['key'],r['pixels'],r['bbox'])for r in street['newActualDetailMasks']]);print('GROUND',street['fixedPavingGrainCrop'])
