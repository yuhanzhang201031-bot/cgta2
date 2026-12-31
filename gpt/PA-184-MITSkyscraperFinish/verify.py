from pathlib import Path
import json,zipfile,hashlib,struct,io
import numpy as np
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
d=json.loads((P/'dependency.json').read_text());a=R/d['sourceArchive'];assert sha(a.read_bytes())==d['sha256']
with zipfile.ZipFile(a)as z:
 assert z.testzip()is None and sha(z.read(d['member']))==d['memberSHA']
 for r in d['exactRights']:
  b=z.read(r['member']);assert sha(b)==r['sha256']and len(b)==r['bytes']and b==(P/r['file']).read_bytes()
 archived=z.read('output/far-candidate.png')
v=json.loads((O/'proof.json').read_text());q=json.loads((O/'format-proof.json').read_text())
assert v['baseShapeUVAndTopologyUnchanged'] and v['sourceArchiveUnchanged'] and v['reversibleSwitchVerified'] and q['sourceBasePositionTriangleKeyMatched']==55440 and q['approvedPriorSkirtPositionAndMaterialRoundtripMatched']==14176
assert q['totalTrianglesBoth']==70780 and q['noUnassignedMaterial']
rr=v['renderRecords'];assert len(rr)==8
for i in range(0,len(rr),2):
 assert rr[i]['sameCameraMatrix']==rr[i+1]['sameCameraMatrix']and rr[i]['orthoScale']==rr[i+1]['orthoScale']and rr[i]['resolution']==rr[i+1]['resolution']
for x in rr:assert sha((O/x['file']).read_bytes())==x['sha256']
b=(P/'MITSkyscraper-Exterior-Candidate.glb').read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b);n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);assert not any('uri'in x for x in g.get('buffers',[])+g.get('images',[]))
tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives']);assert tri==70780
assert len(g['nodes'])==17 and len(g.get('images',[]))==1
read=lambda x:np.asarray(Image.open(io.BytesIO(x)).convert('RGB'))
load=lambda n:read((O/n).read_bytes())
lo=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
old=load('wide-day-original.png');new=load('wide-day-candidate.png')
assert np.array_equal(old,read(archived))
A=old[155:535,316:413,:].astype(float);B=new[155:535,316:413,:].astype(float)
def color(a):
 return {'meanBlueDominanceBMinusMaxRG':float((a[:,:,2]-np.maximum(a[:,:,0],a[:,:,1])).mean()),'meanRGBSaturation':float(((a.max(2)-a.min(2))/np.maximum(a.max(2),1)).mean()),'meanLuma':float(lo(a).mean())}
oC,nC=color(A),color(B)
mask=lambda n:np.asarray(Image.open(O/n).convert('L'))>127
sk0=mask('wide-dusk-original-id-existing-skirt-0001.png');sk1=mask('wide-dusk-candidate-id-existing-skirt-0001.png');base0=mask('wide-dusk-original-id-main-0001.png');base1=mask('wide-dusk-candidate-id-main-0001.png');emit0=load('wide-dusk-original-emit-0001.png');emit1=load('wide-dusk-candidate-emit-0001.png')
common=sk0&sk1;oldS=sk0&(emit0.max(2)>32);newS=sk1&(emit1.max(2)>32);upper=np.indices(base0.shape)[0]<535;um0=upper&base0&(emit0.max(2)>32);um1=upper&base1&(emit1.max(2)>32)
iou=lambda x,y:float((x&y).sum()/max((x|y).sum(),1)*100)
d0=load('wide-dusk-original.png');d1=load('wide-dusk-candidate.png')
night={'existingSkirtIDMaskIoUPercent':iou(sk0,sk1),'existingSkirtActualEmitGT32OriginalPixels':int(oldS.sum()),'existingSkirtActualEmitGT32CandidatePixels':int(newS.sum()),'existingSkirtActualEmitIoUPercent':iou(oldS,newS),'existingSkirtDirectEmitMeanAbsLumaDifference':float(np.abs(lo(emit0)[common]-lo(emit1)[common]).mean()),'existingSkirtLitPixelMeanOriginal':float(lo(d0)[oldS&newS].mean()),'existingSkirtLitPixelMeanCandidate':float(lo(d1)[oldS&newS].mean()),'upperMainEmitGT32OriginalPixels':int(um0.sum()),'upperMainEmitGT32CandidatePixels':int(um1.sum()),'mainIDMaskIoUPercent':iou(base0,base1),'newWarmArtFaceCount':v['newWarmWindowArtFaces'],'note':'Actual camera direct emit pixels, not number of rooms/windows or physical measurements.'}
records=[]
for n in ['wide-day','entry-day','roof-day','wide-dusk']:
 aa=load(n+'-original.png');bb=load(n+'-candidate.png')
 records.append({'name':n,'originalAnyChannelGE250Percent':float((aa.max(2)>=250).mean()*100),'candidateAnyChannelGE250Percent':float((bb.max(2)>=250).mean()*100)})
 im=Image.new('RGB',(1320,775),(24,30,37));draw=ImageDraw.Draw(im)
 for i,a0 in enumerate([aa,bb]):
  p=Image.fromarray(a0);p.thumbnail((650,740),Image.Resampling.LANCZOS);x=5+i*660;y=25;im.paste(p,(x+(650-p.width)//2,y));draw.text((x,y-18),n+' | '+('Original PA182'if i==0 else'PA184 exterior candidate'),fill='white')
 im.save(O/(n+'-comparison.jpg'),quality=93)
# Direct emitter proof (same matching camera, original raw render passes).
im=Image.new('RGB',(1000,1000),(25,29,35));dr=ImageDraw.Draw(im)
for i,a0 in enumerate([emit0,emit1]):
 p=Image.fromarray(a0);p.thumbnail((480,950),Image.Resampling.LANCZOS);x=10+i*500;im.paste(p,(x,28));dr.text((x,10),'Actual direct Emit | '+('Existing PA182'if i==0 else'PA184 candidate'),fill='white')
im.save(O/'actual-dusk-emitter-comparison.jpg',quality=91)
res={'sourceArchiveUnchanged':True,'sourceArchiveSHA':d['sha256'],'sourceRightsExact':len(d['exactRights']),'sameFixedDayBaselinePixelsMatchPA182':True,'actualGLB':{'bytes':len(b),'sha256':sha(b),'triangles':tri,'meshes':len(g['nodes']),'embeddedImages':len(g['images']),'externalURI':False},'geometry':{'baseSourceTriangles':55440,'previousApprovedSkirtTriangles':14176,'newDecorationTriangles':v['newDecorationTriangles'],'materialIndexChangeFaces':v['changedMaterialFaceTotal'],'newWarmWindowArtFaces':v['newWarmWindowArtFaces'],'allBaseCoordinateTriangleKeysMatched':55440,'allPriorDetailCoordinateAndMaterialKeysMatched':14176,'retainedOldSourceAndSkirt':True},'renderProofSHA':sha((O/'proof.json').read_bytes()),'formatProofSHA':sha((O/'format-proof.json').read_bytes()),'frameSaturationControl':{'regionXYXY':[316,155,413,535],'original':oC,'candidate':nC},'nightWindowConsistency':night,'clipping':records,'scope':'Static artistic colors, not actual physical optical behavior, new building identity, LOD/FPS, room, real city, map or gameplay.'}
(O/'verification.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n');print(json.dumps(res,ensure_ascii=False,indent=2))
