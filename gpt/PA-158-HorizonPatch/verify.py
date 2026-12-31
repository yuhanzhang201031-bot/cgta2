"""Read-only exact original ZIP/members and actual Cycles before/after pixel review."""
from pathlib import Path
import json,hashlib,zipfile,io,itertools
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output'
SHA=lambda b:hashlib.sha256(b).hexdigest()
base=json.loads((P/'base-reference.json').read_text());bp=R/base['archive'];assert SHA(bp.read_bytes())==base['archive_sha256']
deps=json.loads((P/'overlay-dependencies.json').read_text());checks=[]
for r in deps:
 p=R/r['archive'];assert p.stat().st_size==r['archive_bytes']and SHA(p.read_bytes())==r['archive_sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip()is None;b=z.read(r['member']);assert len(b)==r['asset_bytes']and SHA(b)==r['asset_sha256']
  for q in r['docs']:
   b=z.read(q['member']);assert len(b)==q['bytes']and SHA(b)==q['sha256']and b==(P/q['file']).read_bytes()
 checks.append({'key':r['key'],'sha256':r['archive_sha256'],'member':r['member'],'memberSHA':r['asset_sha256'],'exactRightsCount':len(r['docs'])})
base_dep=json.loads((P/'base-dependencies.json').read_text())
for r in base_dep:
 p=R/r['archive_path'];assert p.stat().st_size==r['archive_bytes']and SHA(p.read_bytes())==r['archive_sha256']
 with zipfile.ZipFile(p) as z:assert z.testzip() is None and SHA(z.read(r['member']))==r['glb_sha256']
proof=json.loads((O/'overlay-proof.json').read_text());assert proof['baseSceneBeforeAfterExact']and proof['baseWorldUnchanged']
source_geometry=json.loads((O/'geometry-proof.json').read_text())
names=['01-skyline-day','02-skyline-dusk','03-street-day','04-street-dusk'];keys=[r['key'] for r in source_geometry['buildings']];over=['back-library','back-meridian','back-oriel','back-ridge','back-ground','back-sky']
def load(b,mode='RGB'):return np.asarray(Image.open(io.BytesIO(b)).convert(mode))
def luma(x):return x.astype(float)@np.array([.2126,.7152,.0722])
def erode(m,size=5):return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MinFilter(size)))>127
def dilate(m,size=7):return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(size)))>127
def measure(a,b,m):
 if not m.any():return None
 a=a[m].astype(float);b=b[m].astype(float);l0=luma(a).mean();l1=luma(b).mean()
 return {'pixels':len(a),'rgbMAE_0_255':float(np.abs(a-b).mean()),'meanEncodedLumaBefore':float(l0),'meanEncodedLumaAfter':float(l1),'relativeLumaChangePercent':float((l1-l0)/l0*100)if l0 else None}
result=[]
with zipfile.ZipFile(bp) as z:
 assert z.testzip() is None and SHA(z.read('build_court.py'))==base['baseScriptSHA'] and SHA(z.read('dependencies.json'))==base['baseDependenciesSHA']
 oldgeo=json.loads(z.read('output/geometry-proof.json'));assert oldgeo==source_geometry,'Base geometry reconstruction differs from PA150 actual proof'
 # Original images and source masks may be loaded but are never altered/repacked as newer releases.
 for r in base['beforeEvidence']:
  b=z.read(r['member']);assert SHA(b)==r['sha256']and len(b)==r['bytes']
 contact=Image.new('RGB',(1440,1900),(24,30,38));dr=ImageDraw.Draw(contact)
 for q,name in enumerate(names):
  old=z.read('output/'+name+'.png');new=(O/(name+'.png')).read_bytes();A=load(old);B=load(new);assert A.shape==B.shape
  h,w=A.shape[:2];allA=np.zeros((h,w),bool);allB=allA.copy();per=[]
  for k in keys:
   a=load(z.read('output/'+name+'-id-'+k+'-0001.png'),'L')>127;b=load((O/(name+'-id-'+k+'-0001.png')).read_bytes(),'L')>127;allA|=a;allB|=b
   u=(a|b).sum();per.append({'key':k,'oldPixels':int(a.sum()),'newPixels':int(b.sum()),'idIoUPercent':float((a&b).sum()/u*100)if u else None,'interior':measure(A,B,erode(a&b))})
  nmask=erode(allA&allB,7);near=measure(A,B,nmask);bmask=np.zeros((h,w),bool);bmask[round(h*.83):]=True;fore=measure(A,B,bmask)
  # Identify the original hard ground/sky step within a predeclared tight row range independently from B.
  # Exclude original buildings/edges and pixels not actually displaying that old seam.
  excluded=dilate(allA,9);range_rows=range(377,395) if 'skyline' in name else range(583,601)
  lumA=A.astype(float);lumB=B.astype(float)
  suggestions=[]
  for y in range_rows:
   valid=~excluded[y-2:y+2].any(axis=0)
   d0=np.abs(lumA[y]-lumA[y-1]).mean(axis=1);d1=np.abs(lumB[y]-lumB[y-1]).mean(axis=1)
   sel=valid&(d0>12)
   if sel.any():suggestions.append((int(sel.sum()),y,sel,d0,d1))
  if not suggestions:raise RuntimeError('Could not locate old edge at frame '+name)
  count,y,ms,d0,d1=max(suggestions,key=lambda x:x[0])
  seam={'oldHorizontalStepRow':y,'analyzedNonBuildingColumns':count,'selection':'old row maximum count of non-building pixels with adjacent RGB mean difference >12, within fixed 18-row old horizon neighborhood; evaluate same pixels in B','meanSingleRowRGBJumpBefore':float(d0[ms].mean()),'meanSingleRowRGBJumpAfter':float(d1[ms].mean()),'medianJumpBefore':float(np.median(d0[ms])),'medianJumpAfter':float(np.median(d1[ms])),'countJumpOver12After':int((d1[ms]>12).sum())}
  ov=[]
  for k in over:
   b=(O/(name+'-id-'+k+'-0001.png')).read_bytes();m=load(b,'L')>127
   ov.append({'key':k,'pixels':int(m.sum()),'fractionPercent':float(m.mean()*100),'maskSHA':SHA(b)})
  result.append({'name':name,'size':[w,h],'oldSHA':SHA(old),'newSHA':SHA(new),'oldBuildings':per,'buildingInteriorAggregate':near,'nearPlazaBottom17Percent':fore,'horizonEdgeMeasure':seam,'overlayActualVisibleMasks':ov})
  for c,im in enumerate((A,B)):
   p=Image.fromarray(im);p.thumbnail((700,430),Image.Resampling.LANCZOS);x=10+720*c;y0=30+q*470;contact.paste(p,(x+(700-p.width)//2,y0));dr.text((x+5,y0-20),name+(' BEFORE original'if c==0 else ' AFTER backdrop'),fill=(225,225,225))
 contact.save(O/'same-camera-before-after.jpg',quality=93)
 # Actual rendered narrow crop comparisons around prior hard edge, no image invention.
 for k,n in [('skyline','01-skyline-day'),('street','03-street-day')]:
  A=Image.open(io.BytesIO(z.read('output/'+n+'.png'))).convert('RGB');B=Image.open(O/(n+'.png')).convert('RGB');y=385 if k=='skyline'else 590
  x0=0;x1=A.width;y0=y-75;y1=y+85
  sheet=Image.new('RGB',(A.width,2*(y1-y0)+36),(25,30,37));dr=ImageDraw.Draw(sheet);sheet.paste(A.crop((x0,y0,x1,y1)),(0,16));sheet.paste(B.crop((x0,y0,x1,y1)),(0,y1-y0+33));dr.text((10,1),'ORIGINAL HORIZON',fill='white');dr.text((10,y1-y0+19),'ACTUAL NEW HORIZON',fill='white');sheet.save(O/(k+'-old-edge-detail.jpg'),quality=91)
# Gates determine whether static-background candidate can be accepted. Real measured numbers only.
gates=[]
for r in result:
 min_iou=min(x['idIoUPercent'] for x in r['oldBuildings']if x['idIoUPercent']is not None)
 a=r['buildingInteriorAggregate'];f=r['nearPlazaBottom17Percent'];edge=r['horizonEdgeMeasure']
 gates.append({'name':r['name'],'minVisibleOldBuildingIoUPercent':min_iou,'buildingNotOccluded':min_iou>=99.8,'buildingMeanLumaPreserved':abs(a['relativeLumaChangePercent'])<=2.0,'nearPlazaMeanLumaPreserved':abs(f['relativeLumaChangePercent'])<=2.0,'hardEdgeMeanJumpReduced':edge['meanSingleRowRGBJumpAfter']<=edge['meanSingleRowRGBJumpBefore']*.65})
report={'scope':'Read-only actual before/after static art proof; no map/game/physical/geographic or FPS claims. Old original matte horizon step replaced by new camera-only legal visual layers. Dusk sky is day visual panorama recolored; not actual atmospheric data.','baseArchiveExactSHA':base['archive_sha256'],'baseSceneBeforeAfterExact':True,'baseGeometryProofJSONMatchedExactly':True,'baseDependencyArchivesVerified':len(base_dep),'newSourcesVerified':checks,'overlayProof':proof,'frames':result,'gates':gates}
(O/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(gates,indent=2))
for r in result:
 a=r['buildingInteriorAggregate'];f=r['nearPlazaBottom17Percent'];e=r['horizonEdgeMeasure'];print(r['name'],'build Δ%',a['relativeLumaChangePercent'],'rgbmae',a['rgbMAE_0_255'],'near Δ%',f['relativeLumaChangePercent'],'edge old/new',e['meanSingleRowRGBJumpBefore'],e['meanSingleRowRGBJumpAfter'],'new visible',[(x['key'],x['pixels'])for x in r['overlayActualVisibleMasks']])
