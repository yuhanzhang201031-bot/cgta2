from pathlib import Path
import hashlib,zipfile,json,io
from PIL import Image,ImageDraw
import numpy as np
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
ref=json.loads((P/'study-reference.json').read_text());ars={q['key']:q for q in ref['sourceArchives']}
for q in ars.values():
 p=R/q['path'];assert p.stat().st_size==q['bytes'] and sha(p.read_bytes())==q['sha256']
 with zipfile.ZipFile(p)as z:
  assert z.testzip()is None
  for r in q.get('members',[]):
   b=z.read(r['member']);assert len(b)==r['bytes']and sha(b)==r['sha256']
  for r in ref['exactLicenseDocuments']:
   if r['archive']==q['key']:
    b=z.read(r['member']);assert len(b)==r['bytes']and sha(b)==r['sha256']and b==(P/r['file']).read_bytes()
with zipfile.ZipFile(R/ars['PA164']['path'])as z:
 for n in ('geometry-proof.json','overlay-proof.json'):
  assert json.loads(z.read('output/'+n))==json.loads((O/n).read_text()),'Original scene reconstructed proof not exact'
 original_detail=json.loads(z.read('output/detail-proof.json'));new_detail=json.loads((O/'detail-proof.json').read_text());agg='baseSceneFingerprintExcludingExactOneObjectSlotOverride';aggregate_compare={'oldAggregate':original_detail.pop(agg),'rebuildAggregate':new_detail.pop(agg)};aggregate_compare['exact']=aggregate_compare['oldAggregate']==aggregate_compare['rebuildAggregate'];assert original_detail==new_detail,'Detailed source prop or geometry placement proof differs'
 oldframes=[('PA164 original Day',z.read('output/03-street-day.png')),('PA164 original Dusk',z.read('output/04-street-dusk.png'))]
proof=json.loads((O/'actual-lighting-proof.json').read_text());states=proof['completedStates'];ids=[x['preset']['key']for x in states]
assert len(states)==4 and ids==['01-dawn','02-noon','03-dusk','04-night']
assert len({x['geometryAndCameraSHA']for x in states})==1 and len({x['originalSurfaceSHA']for x in states})==1
keys=[x['key']for x in json.loads((O/'geometry-proof.json').read_text())['buildings']]
L=lambda b:np.asarray(Image.open(io.BytesIO(b)).convert('RGB'))
luma=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
records=[];basemasks={};masks_by_id={};clipmax=0
contact=Image.new('RGB',(1440,1500),(25,34,44));dr=ImageDraw.Draw(contact)
passgrid=Image.new('RGB',(1120,1120),(24,29,36));dg=ImageDraw.Draw(passgrid)
for i,x in enumerate(states):
 k=x['preset']['key'];path=O/(k+'.png');b=path.read_bytes();assert sha(b)==x['renderSHA'];A=L(b);H,W=A.shape[:2];assert (W,H)==(1120,720)
 E=L((O/(k+'-emit-0001.png')).read_bytes());D=L((O/(k+'-direct-0001.png')).read_bytes());assert A.shape==E.shape==D.shape
 lum=luma(A);direct=luma(D);emit=E.max(axis=2);masks={};upper=np.zeros((H,W),bool);allm=upper.copy();per=[]
 for key in keys:
  p=O/(k+'-id-'+key+'-0001.png');m=np.asarray(Image.open(p).convert('L'))>127;masks[key]=m;allm|=m
  if i==0:basemasks[key]=m
  a=basemasks[key];u=(a|m).sum();yy,xx=np.where(m);up=np.zeros((H,W),bool)
  if len(yy):
   lo,hi=int(yy.min()),int(yy.max());up=m&(np.indices((H,W))[0]>lo+int((hi-lo)*.08))&(np.indices((H,W))[0]<hi-int((hi-lo)*.1));upper |= up
  bright=(emit>32)&up
  per.append({'key':key,'visiblePixels':int(m.sum()),'fixedIdIoUPercent':float((a&m).sum()/u*100)if u else None,'upperFacadePixels':int(up.sum()),'upperDirectEmitPixelsGT32':int(bright.sum()),'upperEmitSHA':sha((O/(k+'-emit-0001.png')).read_bytes())})
 bwindow=upper&(emit>32);non=upper&~(emit>32)
 # Keep fixed actual foreground crop + left-side pavement strip. Direct diffuse encoded pass is not a physical shadow instrument.
 gr=(320,625,820,708);left=(210,610,350,680)
 def region(q):
  x0,y0,x1,y1=q;a=lum[y0:y1,x0:x1];d=direct[y0:y1,x0:x1]
  return {'xyxy':q,'meanImageLuma':float(a.mean()),'p10ImageLuma':float(np.percentile(a,10)),'p90ImageLuma':float(np.percentile(a,90)),'meanDirectDiffuse':float(d.mean()),'p10DirectDiffuse':float(np.percentile(d,10)),'p90DirectDiffuse':float(np.percentile(d,90))}
 win_l=float(lum[bwindow].mean())if bwindow.any()else None;non_l=float(lum[non].mean())if non.any()else None
 rec={'key':k,'sha256':sha(b),'resolution':[W,H],'wholeMeanEncodedLuma':float(lum.mean()),'frameP95Luma':float(np.percentile(lum,95)),'frameAll3ClippedGE250Percent':float((A.min(axis=2)>=250).mean()*100),'frameAnyClippedGE250Percent':float((A.max(axis=2)>=250).mean()*100),'buildingAll3ClippedGE250Percent':float((A[allm].min(axis=1)>=250).mean()*100),'buildingMeanEncodedLuma':float(lum[allm].mean()),'upperFacadeDirectEmitterPixelsGT32':int(bwindow.sum()),'upperFacadeEmissiveMeanImageLuma':win_l,'upperFacadeNonEmitterMeanImageLuma':non_l,'emitterToNonEmitterLumaRatio':win_l/non_l if win_l is not None and non_l else None,'centralPavingCrop':region(gr),'sidePavingCrop':region(left),'buildingMasks':per,'emitPassSHA':sha((O/(k+'-emit-0001.png')).read_bytes()),'directDiffuseSHA':sha((O/(k+'-direct-0001.png')).read_bytes())}
 records.append(rec);masks_by_id[k]=masks
 # actual photo montage, exact source frames scaled not fabricated.
 im=Image.fromarray(A);im.thumbnail((700,448),Image.Resampling.LANCZOS);col=i%2;row=i//2;xx=10+col*720;yy=30+row*490;contact.paste(im,(xx+(700-im.width)//2,yy));dr.text((xx,yy-20),k+' | actual static lighting render',fill='white')
 # Side-by-side actual renderer output passes; show both color image crop near ground and direct-light crop with same area.
 a=Image.fromarray(D);a.thumbnail((540,253),Image.Resampling.LANCZOS);xx=10+(i%2)*560;yy=28+(i//2)*550;passgrid.paste(a,(xx+(540-a.width)//2,yy));dg.text((xx,yy-20),k+' direct diffuse pass',fill='white')
 ee=Image.fromarray(E);ee.thumbnail((540,253),Image.Resampling.LANCZOS);passgrid.paste(ee,(xx+(540-ee.width)//2,yy+275));dg.text((xx,yy+255),k+' direct emit pass',fill='white')
for i,(name,b)in enumerate(oldframes):
 im=Image.open(io.BytesIO(b)).convert('RGB');im.thumbnail((700,448),Image.Resampling.LANCZOS);xx=10+i*720;yy=1010;contact.paste(im,(xx+(700-im.width)//2,yy));dr.text((xx,yy-20),name+' | prior exact source, comparison only',fill='white')
contact.save(O/'four-static-light-choices.jpg',quality=91);passgrid.save(O/'actual-direct-and-emission-passes.jpg',quality=90)
# Actual same-camera image crops: window and plaza, independently fixed region across all four renders.
crop=Image.new('RGB',(1200,1200),(23,29,35));d=ImageDraw.Draw(crop)
for i,r in enumerate(records):
 A=Image.open(O/(r['key']+'.png')).convert('RGB')
 # left mixed-use tower upper facade and center foreground pavers, original street perspective.
 im=A.crop((25,125,390,430));im.thumbnail((560,245),Image.Resampling.LANCZOS);xx=10;yy=28+i*294;crop.paste(im,(xx+(560-im.width)//2,yy));d.text((xx,yy-20),r['key']+' actual original upper facade',fill='white')
 im=A.crop((200,560,970,710));im=im.resize((560,round(im.height*560/im.width)),Image.Resampling.LANCZOS);xx=620;crop.paste(im,(xx,yy+45));d.text((xx,yy-20),r['key']+' actual ground and shadows',fill='white')
crop.save(O/'same-area-window-and-ground-crops.jpg',quality=92)
night=records[-1];noon=records[1]
gates={'fixedGeometryCameraAndOriginalSurface4Of4':True,'allVisibleOldBuildingIDMasksOver99_8':min(x['fixedIdIoUPercent']for r in records for x in r['buildingMasks']if x['fixedIdIoUPercent']is not None)>=99.8,'noWholeFrameAll3ClippingOver0_2Percent':all(r['frameAll3ClippedGE250Percent']<.2 for r in records),'nightUpperFacadeActualEmitterPixelsOver300':night['upperFacadeDirectEmitterPixelsGT32']>300,'nightEmissiveContrastOver1_5':night['emitterToNonEmitterLumaRatio']>1.5,'nightCentralPavingLegibilityMeanAbove8':night['centralPavingCrop']['meanImageLuma']>8,'centralPavingNoonToNightClearlyDifferent':noon['centralPavingCrop']['meanImageLuma']>night['centralPavingCrop']['meanImageLuma']*1.8}
report={'scope':'Only four independent actual static scene lighting samples, no real place, time/weather/physical measurement, game logic or performance. Old PA164/158/150 preserved. Original PA150 geometry and PA158 backdrop proof JSONs exact; PA164 detailed prop records exact, aggregate cross-rebuild scene fingerprint not assumed identical.','exactOriginalGeometryAndBackdropProofJSONs':True,'exactPA164DetailRecordsExceptAggregate':True,'crossRebuildAggregateFingerprint':aggregate_compare,'originalArchives':ref['sourceArchives'],'originalRightsDocsExactCount':len(ref['exactLicenseDocuments']),'fourActualLightingProof':proof,'measurements':records,'gates':gates}
(O/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
for r in records:print(r['key'],'mean',r['wholeMeanEncodedLuma'],'clipRGB',r['frameAll3ClippedGE250Percent'],'clipAny',r['frameAnyClippedGE250Percent'],'building',r['buildingMeanEncodedLuma'],'upper emit_px',r['upperFacadeDirectEmitterPixelsGT32'],'contrast',r['emitterToNonEmitterLumaRatio'],'ground',r['centralPavingCrop'],'side',r['sidePavingCrop'])
print('GATES',gates)
