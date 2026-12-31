from pathlib import Path
import zipfile,json,hashlib,struct
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
P=Path(__file__).resolve().parent;R=P.parent;O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
d=json.loads((P/'dependency.json').read_text());src=R/d['sourceArchive'];assert sha(src.read_bytes())==d['sha256']
with zipfile.ZipFile(src)as z:
 assert z.testzip()is None and sha(z.read(d['member']))==d['memberSHA']
 for q in d['rights']:
  b=z.read(q['member']);assert len(b)==q['bytes'] and sha(b)==q['sha256'] and b==(P/q['file']).read_bytes()
v=json.loads((O/'actual-proof.json').read_text())
assert v['sourceRestoredAfterTrial'] and v['sourceFacesTemporarilyMasked']==28 and v['sourceGLBSHA']==d['memberSHA']
for q in v['images']:
 b=(O/q['file']).read_bytes();assert sha(b)==q['sha256']and len(b)==q['bytes']
b=(P/'VerdeWindow-Optional.glb').read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);assert all('uri'not in q for q in g.get('buffers',[])+g.get('images',[]))
ext=g.get('extensionsUsed',[]);mats=[{'name':q.get('name'),'alphaMode':q.get('alphaMode','OPAQUE'),'transmission':q.get('extensions',{}).get('KHR_materials_transmission',{}).get('transmissionFactor',0)}for q in g['materials']]
assert any(q['transmission']>.5 for q in mats)and 'KHR_materials_transmission'in ext
assert len(g['nodes'])==v['sampleObjects']
assert not g.get('animations') and not g.get('cameras')
triangles=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives']);assert triangles>0
# Project exact original model-pane outline into fixed camera raster, no invented region.
cam=np.linalg.inv(v['sameCamera']['matrix']);W,H=v['sameCamera']['resolution'];pix=W*v['sameCamera']['lens']/36
project=lambda q:((cam@np.array([*q,1]))[:3])
def screen(q):
 x,y,z=project(q)
 return (W/2+x/-z*pix,H/2-y/-z*pix)
mask={}
for t in v['targets']:
 x=t['x'];w=24.8/9-.44-.02;z=4.8+1.91;h=2.03-.02;y=-5.8+.358
 poly=[screen(q)for q in [(x-w/2,y,z-h/2),(x+w/2,y,z-h/2),(x+w/2,y,z+h/2),(x-w/2,y,z+h/2)]]
 im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon(poly,fill=255);mask[t['key']]=np.asarray(im.filter(ImageFilter.MinFilter(13)))>127
for q in mask.values():assert q.sum()>1000
# Exclude a conservative margin of the two changed apertures for surrounding-frame visual drift.
union=mask['cool']|mask['warm'];outside=np.asarray(Image.fromarray(union.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(53)))==0
load=lambda f:np.array(Image.open(O/f).convert('RGB'));luma=lambda a:a.astype(float)@np.array([.2126,.7152,.0722])
def metrics(a):
 return {'meanLuma':float(a.mean()),'p10Luma':float(np.percentile(a,10)),'p90Luma':float(np.percentile(a,90)),'contrastP90MinusP10':float(np.percentile(a,90)-np.percentile(a,10))}
records=[]
imgs=[load(n)for n in ('01-original-day.png','02-original-dusk.png','03-candidate-day.png','04-candidate-dusk.png')]
for i,time in enumerate(['day','dusk']):
 a,c=imgs[i],imgs[i+2];la,lc=luma(a),luma(c);md=[]
 for k,m in mask.items():
  old,new=metrics(la[m]),metrics(lc[m]);md.append({'key':k,'projectedMaskPixels':int(m.sum()),'original':old,'candidate':new,'peakContrastChange':new['contrastP90MinusP10']-old['contrastP90MinusP10'],'perPixelAbsoluteDifferenceMean':float(np.abs(lc[m]-la[m]).mean())})
 records.append({'role':time,'eachWindow':md,'outsideChangedAperturesMeanAbsLumaDifference':float(np.abs(la[outside]-lc[outside]).mean()),'frameAll3GE250OriginalPercent':float((a.min(axis=2)>=250).mean()*100),'frameAll3GE250CandidatePercent':float((c.min(axis=2)>=250).mean()*100),'frameAnyGE250OriginalPercent':float((a.max(axis=2)>=250).mean()*100),'frameAnyGE250CandidatePercent':float((c.max(axis=2)>=250).mean()*100)})
sheet=Image.new('RGB',(1420,1040),(25,32,39));dr=ImageDraw.Draw(sheet)
for i,im in enumerate([imgs[0],imgs[2],imgs[1],imgs[3]]):
 q=Image.fromarray(im);q.thumbnail((690,475),Image.Resampling.LANCZOS);x=i%2*710+10;y=i//2*520+26;sheet.paste(q,(x,y));dr.text((x,y-18),('DAY'if i<2 else 'DUSK')+' | '+('Original exact source'if i%2==0 else 'Optional art candidate'),fill='white')
sheet.save(O/'same-camera-two-window-actual.jpg',quality=94)
# actual fixed crops enlarged to show inset and layer geometry.
yp,xp=np.where(union);box=(max(0,int(xp.min())-25),max(0,int(yp.min())-25),min(W,int(xp.max())+25),min(H,int(yp.max())+25))
crop=Image.new('RGB',(1320,800),(27,32,36));dc=ImageDraw.Draw(crop)
for i,im in enumerate([imgs[0],imgs[2],imgs[1],imgs[3]]):
 q=Image.fromarray(im).crop(box);q.thumbnail((640,365),Image.Resampling.LANCZOS);xx=i%2*660+10;yy=i//2*400+25;crop.paste(q,(xx+(640-q.width)//2,yy));dc.text((xx,yy-19),('DAY'if i<2 else 'DUSK')+' | '+('Original'if i%2==0 else 'Candidate'),fill='white')
crop.save(O/'window-inset-actual-crops.jpg',quality=95)
report={'sourceArchiveUnchanged':True,'sourceGLBUnchanged':True,'sourceRightsExact':len(d['rights']),'actualBaseProof':v,'glb':{'bytes':len(b),'sha256':sha(b),'nodes':len(g['nodes']),'triangleCount':triangles,'materials':mats,'extensionsUsed':ext,'externalURI':False,'runtimeCompatibility':'Not established. OPAQUE with KHR_materials_transmission is a legitimate glTF material representation, not ordinary alpha blending. No game test.'},'matchedImageMetrics':records,'cropMasksNote':'Projected pane quadrilateral eroded 6px, includes existing mullions/shadows. Encoded intensities not measured physical optics.','scope':'Static visual swatch, not full-building replacement. Only explicit two-pane source-copy hide/restore. No actual room plan, game, map or operational use.'}
(O/'verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'glb':report['glb'],'records':records},ensure_ascii=False,indent=2))
