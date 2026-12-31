from pathlib import Path
import hashlib,zipfile,json,io
from PIL import Image,ImageDraw
import numpy as np
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
ref=json.loads((P/'source-reference.json').read_text());old=R/ref['archive']
assert old.stat().st_size==ref['bytes'] and sha(old.read_bytes())==ref['sha256']
with zipfile.ZipFile(old)as z:
 assert z.testzip()is None
 for r in ref['members']+ref['licenseDocuments']:
  b=z.read(r['member']);assert sha(b)==r['sha256'] and len(b)==r['bytes']
 for r in ref['licenseDocuments']:assert z.read(r['member'])==(P/r['member']).read_bytes()
 for n in ['geometry-proof.json','overlay-proof.json']:
  assert json.loads(z.read('output/'+n))==json.loads((O/n).read_text()),n
 original_d=json.loads(z.read('output/detail-proof.json'));new_d=json.loads((O/'detail-proof.json').read_text());agg='baseSceneFingerprintExcludingExactOneObjectSlotOverride';aggregate=(original_d.pop(agg),new_d.pop(agg));assert original_d==new_d
 archived=z.read('output/04-night.png')
 archived_emit=z.read('output/04-night-emit-0001.png')
 source_old_metrics=json.loads(z.read('output/verification.json'))['measurements'][-1]
proof=json.loads((O/'actual-lighting-proof.json').read_text());states=proof['completedStates'];assert len(states)==2
assert len({s['geometryAndCameraSHA'] for s in states})==1 and len({s['originalSurfaceSHA']for s in states})==1
assert all(s['samples']==22 and s['resolution']==[1120,720] and s['seed']==150 for s in states)
rev=json.loads((O/'reversible-layer-proof.json').read_text());assert all(rev[k]for k in ['originalLightsSameAfterRestore','originalLightsSameDuringCandidate','geometryCameraSameAfterRemoval','surfacesSameAfterRemoval'])
read=lambda b:np.asarray(Image.open(io.BytesIO(b)).convert('RGB'))
load=lambda n:read((O/n).read_bytes())
lum=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
A=read(archived);B=load('night-original.png');C=load('night-candidate.png')
E=load('night-original-emit-0001.png');F=load('night-candidate-emit-0001.png')
D=load('night-original-direct-0001.png');G=load('night-candidate-direct-0001.png')
H,W=A.shape[:2];assert all(x.shape==A.shape for x in [B,C,E,F,D,G])
keys=[q['key']for q in json.loads((O/'geometry-proof.json').read_text())['buildings']]
Y,X=np.indices((H,W));allb=np.zeros((H,W),bool);upper=allb.copy();ids=[]
for k in keys:
 prefix='night-original-id-'+k+'-0001.png';suffix='night-candidate-id-'+k+'-0001.png'
 m=load(prefix)[:,:,0]>127;n=load(suffix)[:,:,0]>127;allb |= m
 ys,xs=np.where(m)
 if len(ys):upper |= m&(Y>ys.min()+int((ys.max()-ys.min())*.08))&(Y<ys.max()-int((ys.max()-ys.min())*.10))
 ids.append({'key':k,'visiblePixels':int(m.sum()),'IoUPercent':float((m&n).sum()/(m|n).sum()*100)if(m|n).any()else None,'beforeSHA':sha((O/prefix).read_bytes()),'afterSHA':sha((O/suffix).read_bytes())})
w1=upper&(E.max(2)>32);w2=upper&(F.max(2)>32);uo=(w1|w2).sum();both=w1&w2
lA,lB,lC,lE,lF,lD,lG=map(lum,[A,B,C,E,F,D,G])
def region(im,d,box):
 x0,y0,x1,y1=box;p=im[y0:y1,x0:x1];q=d[y0:y1,x0:x1]
 return {'xyxy':list(box),'meanLuma':float(p.mean()),'p10Luma':float(np.percentile(p,10)),'p50Luma':float(np.median(p)),'p90Luma':float(np.percentile(p,90)),'pixelsBelow16Percent':float((p<16).mean()*100),'meanDirectDiffuse':float(q.mean()),'p90DirectDiffuse':float(np.percentile(q,90))}
regions={}
for k,q in [('foregroundPaving',(320,625,820,708)),('leftPaving',(210,610,350,680)),('skyControl',(445,12,820,100)),('farCourtControl',(730,368,800,450))]:
 a,b,c=[region(l,d,q)for l,d in [(lA,lD),(lB,lD),(lC,lG)]]
 a.pop('meanDirectDiffuse');a.pop('p90DirectDiffuse')
 regions[k]={'archivedOriginal':a,'matchedRebuildOriginal':b,'candidate':c,'candidateMeanDelta':c['meanLuma']-b['meanLuma'],'candidateRelativeDeltaPercent':(c['meanLuma']/max(b['meanLuma'],1e-9)-1)*100}
def full(im):
 l=lum(im);return {'meanLuma':float(l.mean()),'p95Luma':float(np.percentile(l,95)),'anyChannelGE250Percent':float((im.max(2)>=250).mean()*100),'all3GE250Percent':float((im.min(2)>=250).mean()*100),'upperFacadeMean':float(l[upper].mean()),'windowMean':float(l[both].mean())}
orig=full(B);cand=full(C)
win={'beforeDirectEmitterCount':int(w1.sum()),'afterDirectEmitterCount':int(w2.sum()),'directEmitterIoUPercent':float(both.sum()/max(1,uo)*100),'emitPassMeanAbsoluteDelta':float(np.abs(lF[upper]-lE[upper]).mean()),'cameraImageMeanAlreadyLitWindowDeltaPercent':(cand['windowMean']/orig['windowMean']-1)*100,'upperFacadeMeanDelta':cand['upperFacadeMean']-orig['upperFacadeMean']}
g=regions['foregroundPaving'];sf=regions['leftPaving'];sky=regions['skyControl'];far=regions['farCourtControl']
gates={'twoActualSameCameraAndSourceSurfaceMatches':True,'removableLightingLayerRestoresOriginal':True,'reconstructedBaselinePixelsExactlyArchived':bool(np.array_equal(A,B)), 'rebuildGroundWithinThreeLevelsOfArchived':abs(g['matchedRebuildOriginal']['meanLuma']-g['archivedOriginal']['meanLuma'])<3,
 'originalBuildingVisibleMasksOver99_8Percent':min(i['IoUPercent']for i in ids if i['IoUPercent'] is not None)>=99.8,
 'foregroundMeanIncreasesAtLeast8ButRemainsNightBelow55':g['candidateMeanDelta']>=8 and g['candidate']['meanLuma']<55,
 'foregroundPavingDarkFractionDropsAtLeast20Points':g['matchedRebuildOriginal']['pixelsBelow16Percent']-g['candidate']['pixelsBelow16Percent']>=20,
 'sidePavingNotDarker':sf['candidateMeanDelta']>=-1,
 'wholeFrameClippingStaysUnder0_2Percent':cand['anyChannelGE250Percent']<.2,
 'actualWindowEmissionIoUOver99Percent':win['directEmitterIoUPercent']>=99,
 'alreadyLitWindowMeanDriftUnder3Percent':abs(win['cameraImageMeanAlreadyLitWindowDeltaPercent'])<3,
 'upperFacadeMeanChangeUnder5Levels':abs(win['upperFacadeMeanDelta'])<5,
 'skyControlMeanChangeUnder0_5Levels':abs(sky['candidateMeanDelta'])<.5,
 'distantControlMeanChangeUnder2Levels':abs(far['candidateMeanDelta'])<2}
# Same fixed real renderer output crops; cannot infer the exact appearance of physical material from noise metrics.
contact=Image.new('RGB',(1120,1200),(22,27,33));dd=ImageDraw.Draw(contact)
for j,(arr,name)in enumerate([(A,'PA172 original archive'),(B,'Same-camera reconstructed original'),(C,'PA174 removable candidate')]):
 img=Image.fromarray(arr);img.thumbnail((1100,360),Image.Resampling.LANCZOS);y=28+j*395;contact.paste(img,((1120-img.width)//2,y));dd.text((12,y-19),name,fill='white')
contact.save(O/'same-camera-actual-night-comparison.jpg',quality=94)
cmp=Image.new('RGB',(1200,860),(24,29,34));dr=ImageDraw.Draw(cmp)
for i,(box,title)in enumerate([((200,555,1010,720),'Paving and furniture: fixed actual image crop'),((30,105,386,420),'Upper facade and window contrast'),((360,600,810,715),'Direct diffuse pass: same foreground crop')]):
 for j,arr in enumerate(([B,C]if i<2 else [D,G])):
  im=Image.fromarray(arr).crop(box);im.thumbnail((580,250),Image.Resampling.LANCZOS);x=j*600+10;y=i*285+25;cmp.paste(im,(x+(580-im.width)//2,y));dr.text((x,y-18),title+' | '+('Original'if j==0 else 'Candidate'),fill='white')
cmp.save(O/'actual-night-detail-comparison.jpg',quality=94)
recd={'sourceReference':ref,'originalGeometryAndBackdropProofJSONsEqual':True,'originalDetailedPropProofEqualExceptAggregate':True,'sourceDetailAggregateFingerprintCrossRebuild':{'archived':aggregate[0],'rebuild':aggregate[1],'same':aggregate[0]==aggregate[1]},'actualSourceImageSHA':sha(archived),'reconstructedOriginalRGBPixelsExactlyArchived':bool(np.array_equal(A,B)),'originalEmitRGBPixelsExactlyArchived':bool(np.array_equal(read(archived_emit),E)),'sameShotOriginalSHA':sha((O/'night-original.png').read_bytes()),'sameShotCandidateSHA':sha((O/'night-candidate.png').read_bytes()),'oldArchiveMean':source_old_metrics['centralPavingCrop']['meanImageLuma'],'reversibleLayer':rev,'actualMatchedRenderProof':proof,'originalVsCandidateIDMasks':ids,'measurements':{'originalFullFrame':orig,'candidateFullFrame':cand,'regions':regions,'actualUpperWindowEmission':win},'gates':gates,'allGatesPassed':all(gates.values()),'scope':'Encoded image intensities and actual rendered masks, not physical brightness or outdoor lighting standards; no actual game map, performance, operations, or navigation.'}
(O/'verification.json').write_text(json.dumps(recd,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'gates':gates,'regions':regions,'window':win,'full':[orig,cand]},indent=2))
